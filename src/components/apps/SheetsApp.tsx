import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  Flag,
  Table,
} from 'lucide-react';
import type { SheetAuditKind, SheetDefect, SheetTask } from '../../domain/types';
import { formatShiftTime } from '../../engine/simulation';
import { useGameStore } from '../../store/gameStore';

interface CellCoord {
  rowIndex: number;
  colKey: string;
}

function colIndexToLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

function getCellRef(sheet: SheetTask, coord: CellCoord): string {
  const colIdx = sheet.columns.findIndex((c) => c.key === coord.colKey);
  const letter = colIdx >= 0 ? colIndexToLetter(colIdx) : 'A';
  return `${letter}${coord.rowIndex + 1}`;
}

function findDefectAt(sheet: SheetTask, rowIndex: number, colKey: string): SheetDefect | undefined {
  return sheet.defects.find((d) => d.rowIndex === rowIndex && d.colKey === colKey);
}

function countRemainingDefects(sheet: SheetTask): number {
  let remaining = 0;
  for (const defect of sheet.defects) {
    if (!defect.fixed) {
      remaining += 1;
    }
  }
  return remaining;
}

const AUDIT_KIND_BADGE: Record<
  SheetAuditKind,
  { label: string; className: string }
> = {
  value_fix: {
    label: 'Value Fix',
    className: 'bg-[#FFF4CE] text-[#7A4F01] border-[#F2D398]',
  },
  formula_pick: {
    label: 'Formula Pick',
    className: 'bg-[#E6F4EA] text-[#0B5A2E] border-[#B7DFC2]',
  },
  flag_anomaly: {
    label: 'Anomaly Flag',
    className: 'bg-[#FDE7E9] text-[#A4262C] border-[#F1C1C9]',
  },
};

export function SheetsApp() {
  const sim = useGameStore((s) => s.sim);
  const submitSheetCell = useGameStore((s) => s.submitSheetCell);
  const submitSheetAnomalyFlag = useGameStore((s) => s.submitSheetAnomalyFlag);

  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<CellCoord | null>(null);
  const [editingCell, setEditingCell] = useState<CellCoord | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [cellError, setCellError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const allSheets = useMemo(() => {
    const sheets = sim.tasks.filter((t): t is SheetTask => t.app === 'sheets');
    const pending = sheets
      .filter((s) => s.status === 'pending')
      .sort((a, b) => a.dueAtMin - b.dueAtMin);
    const completed = sheets.filter((s) => s.status === 'completed').reverse();
    const missed = sheets.filter((s) => s.status === 'missed').reverse();
    return [...pending, ...completed, ...missed];
  }, [sim.tasks]);

  const activeSheet = useMemo(() => {
    if (selectedSheetId) {
      const found = allSheets.find((s) => s.id === selectedSheetId);
      if (found) {
        return found;
      }
    }
    return allSheets[0] ?? null;
  }, [allSheets, selectedSheetId]);

  useEffect(() => {
    if (activeSheet && activeSheet.id !== selectedSheetId) {
      setSelectedSheetId(activeSheet.id);
    } else if (!activeSheet && selectedSheetId !== null) {
      setSelectedSheetId(null);
    }
  }, [activeSheet, selectedSheetId]);

  const activeSheetId = activeSheet?.id ?? null;

  useEffect(() => {
    setEditingCell(null);
    setCellError(null);
    setCopiedRef(false);
    if (!activeSheet) {
      setSelectedCell(null);
      setDraftValue('');
      return;
    }
    const firstDefect = activeSheet.defects.find((d) => !d.fixed);
    if (firstDefect) {
      const coord = { rowIndex: firstDefect.rowIndex, colKey: firstDefect.colKey };
      setSelectedCell(coord);
      const raw = activeSheet.rows[firstDefect.rowIndex]?.[firstDefect.colKey];
      setDraftValue(raw !== undefined ? String(raw) : '');
    } else if (activeSheet.columns[0]) {
      const coord = { rowIndex: 0, colKey: activeSheet.columns[0].key };
      setSelectedCell(coord);
      const raw = activeSheet.rows[0]?.[activeSheet.columns[0].key];
      setDraftValue(raw !== undefined ? String(raw) : '');
    }
  }, [activeSheetId]);

  useEffect(() => {
    if (editingCell && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [editingCell]);

  const selectCell = (rowIndex: number, colKey: string, openEditorIfDefect: boolean) => {
    if (!activeSheet) {
      return;
    }
    const coord = { rowIndex, colKey };
    setSelectedCell(coord);
    setCellError(null);

    const cellValue = activeSheet.rows[rowIndex]?.[colKey];
    const stringVal = cellValue !== undefined ? String(cellValue) : '';
    setDraftValue(stringVal);

    const defect = findDefectAt(activeSheet, rowIndex, colKey);
    if (
      openEditorIfDefect &&
      activeSheet.status === 'pending' &&
      defect &&
      !defect.fixed &&
      defect.auditKind !== 'flag_anomaly'
    ) {
      setEditingCell(coord);
    } else {
      setEditingCell(null);
    }
  };

  const advanceAfterResolution = (
    updatedTasks: SheetTask['id'],
    resultStateTasks: typeof sim.tasks,
    coord: CellCoord
  ) => {
    setCellError(null);
    const updatedSheet = resultStateTasks.find(
      (t): t is SheetTask => t.app === 'sheets' && t.id === updatedTasks
    );
    const nextDefect = updatedSheet?.defects.find((d) => !d.fixed);
    if (nextDefect && updatedSheet) {
      const nextCoord = { rowIndex: nextDefect.rowIndex, colKey: nextDefect.colKey };
      const nextVal = updatedSheet.rows[nextDefect.rowIndex]?.[nextDefect.colKey];
      setSelectedCell(nextCoord);
      setDraftValue(nextVal !== undefined ? String(nextVal) : '');
      setEditingCell(nextDefect.auditKind === 'flag_anomaly' ? null : nextCoord);
      return;
    }

    setEditingCell(null);
    const nextPending = resultStateTasks
      .filter((t): t is SheetTask => t.app === 'sheets' && t.status === 'pending')
      .sort((a, b) => a.dueAtMin - b.dueAtMin)[0];
    if (nextPending) {
      setSelectedSheetId(nextPending.id);
    } else if (updatedSheet) {
      const updatedVal = updatedSheet.rows[coord.rowIndex]?.[coord.colKey];
      setDraftValue(updatedVal !== undefined ? String(updatedVal) : '');
    }
  };

  const handleSubmitDefectValue = (coord: CellCoord, rawValue: string) => {
    if (!activeSheet || activeSheet.status !== 'pending') {
      return;
    }
    const result = submitSheetCell(activeSheet.id, coord.rowIndex, coord.colKey, rawValue);
    if (!result.accepted) {
      setCellError('#VALUE! Double-check formula hint');
      if (inlineInputRef.current) {
        inlineInputRef.current.focus();
        inlineInputRef.current.select();
      }
      return;
    }

    advanceAfterResolution(activeSheet.id, result.state.tasks, coord);
  };

  const handleFlagAnomaly = (coord: CellCoord) => {
    if (!activeSheet || activeSheet.status !== 'pending') {
      return;
    }
    const result = submitSheetAnomalyFlag(activeSheet.id, coord.rowIndex, coord.colKey);
    if (!result.accepted) {
      setCellError('Cell is not an active anomaly.');
      return;
    }
    advanceAfterResolution(activeSheet.id, result.state.tasks, coord);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, coord: CellCoord) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmitDefectValue(coord, draftValue);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingCell(null);
      setCellError(null);
      if (activeSheet) {
        const original = activeSheet.rows[coord.rowIndex]?.[coord.colKey];
        setDraftValue(original !== undefined ? String(original) : '');
      }
    }
  };

  const handleCopyReference = (value: string) => {
    try {
      void navigator.clipboard?.writeText(value);
    } catch {
      return;
    }
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1800);
  };

  const activeDefect =
    activeSheet && selectedCell
      ? findDefectAt(activeSheet, selectedCell.rowIndex, selectedCell.colKey)
      : undefined;

  const isSelectedDefectOpen =
    activeSheet?.status === 'pending' && Boolean(activeDefect && !activeDefect.fixed);

  const selectedRefLabel =
    activeSheet && selectedCell ? getCellRef(activeSheet, selectedCell) : 'A1';

  const remainingDefects = activeSheet ? countRemainingDefects(activeSheet) : 0;

  const refKeyBlockedByUnfixedDefect = useMemo(() => {
    if (!activeSheet || !activeSheet.referenceKey) {
      return false;
    }
    return activeSheet.defects.some(
      (d) =>
        !d.fixed &&
        getCellRef(activeSheet, { rowIndex: d.rowIndex, colKey: d.colKey }) ===
          activeSheet.referenceKey?.cellRef
    );
  }, [activeSheet]);

  return (
    <div className="flex h-full flex-col bg-white text-[#201F1E] select-none font-sans text-[13px]">
      <div className="flex h-10 shrink-0 items-center justify-between bg-[#107C41] px-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-white/95" />
          <span className="font-semibold tracking-tight">Sheets 365</span>
          {activeSheet && (
            <>
              <span className="text-white/45">—</span>
              <span className="truncate text-[12px] font-normal text-white/95">
                {activeSheet.fileName}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/90 tabular-nums">
          <span>AutoSave On</span>
          <span className="text-white/40">|</span>
          <span>{formatShiftTime(sim.shiftMinutes)}</span>
        </div>
      </div>

      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#E1DFDD] bg-[#F3F2F1] px-3 text-[12px]">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-[#107C41] border-b-2 border-[#107C41] py-1.5">
            Home
          </span>
          <span className="text-[#605E5C]">Formulas</span>
          <span className="text-[#605E5C]">Audit</span>
        </div>
        {activeSheet && (
          <div className="flex items-center gap-2 text-[11px] tabular-nums">
            {activeSheet.status === 'completed' ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#DFF6DD] px-2 py-0.5 font-medium text-[#107C41]">
                <CheckCircle2 className="h-3 w-3" />
                Audit Complete
              </span>
            ) : activeSheet.status === 'missed' ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#FDE7E9] px-2 py-0.5 font-medium text-[#A4262C]">
                SLA Missed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-[#FFF4CE] px-2 py-0.5 font-medium text-[#8A5A00]">
                <AlertTriangle className="h-3 w-3" />
                {remainingDefects} {remainingDefects === 1 ? 'issue' : 'issues'} to fix
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex h-8 shrink-0 items-center border-b border-[#E1DFDD] bg-white px-2 text-[12px]">
        <div className="flex h-6 w-14 shrink-0 items-center justify-center rounded-xs border border-[#D2D0CE] bg-[#FAF9F8] font-mono text-[11px] font-semibold text-[#323130] tabular-nums">
          {selectedRefLabel}
        </div>
        <div className="mx-2 flex items-center text-[12px] font-serif italic font-semibold text-[#605E5C]">
          fx
        </div>
        {activeSheet &&
        selectedCell &&
        isSelectedDefectOpen &&
        activeDefect?.auditKind !== 'flag_anomaly' ? (
          <input
            type="text"
            value={draftValue}
            onChange={(e) => {
              setDraftValue(e.target.value);
              setCellError(null);
            }}
            onKeyDown={(e) => handleInputKeyDown(e, selectedCell)}
            placeholder={
              activeDefect?.auditKind === 'formula_pick'
                ? 'Pick a formula below or type and press Enter'
                : 'Enter corrected value and press Enter'
            }
            className="h-6 flex-1 rounded-xs border border-[#107C41]/50 bg-white px-2 font-mono text-[12px] text-[#201F1E] outline-none focus:border-[#107C41] tabular-nums"
          />
        ) : (
          <div className="flex h-6 flex-1 items-center truncate rounded-xs border border-[#EDEBE9] bg-[#FAF9F8] px-2 font-mono text-[12px] text-[#323130] tabular-nums">
            {activeDefect && activeDefect.fixed
              ? `${String(activeSheet?.rows[selectedCell!.rowIndex]?.[selectedCell!.colKey] ?? '')}  (${activeDefect.formulaHint})`
              : draftValue}
          </div>
        )}
      </div>

      {isSelectedDefectOpen && activeDefect && selectedCell && (
        <div
          className={`flex shrink-0 flex-col gap-1.5 border-b px-3 py-2 text-[12px] ${
            activeDefect.auditKind === 'flag_anomaly'
              ? 'border-[#F1C1C9] bg-[#FDF2F3]'
              : 'border-[#F2D398] bg-[#FFF8E6]'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                  AUDIT_KIND_BADGE[activeDefect.auditKind].className
                }`}
              >
                {AUDIT_KIND_BADGE[activeDefect.auditKind].label}
              </span>
              {activeDefect.auditKind === 'flag_anomaly' ? (
                <Flag className="h-3.5 w-3.5 shrink-0 text-[#A4262C]" />
              ) : (
                <Calculator className="h-3.5 w-3.5 shrink-0 text-[#8A5A00]" />
              )}
              <span
                className={`font-semibold ${
                  activeDefect.auditKind === 'flag_anomaly'
                    ? 'text-[#A4262C]'
                    : 'text-[#7A4F01]'
                }`}
              >
                {activeDefect.issueLabel}:
              </span>
              <span className="truncate font-mono text-[11.5px] text-[#323130]">
                {activeDefect.formulaHint}
              </span>
            </div>

            {cellError ? (
              <span className="shrink-0 rounded bg-[#FDE7E9] px-2 py-0.5 text-[11px] font-semibold text-[#A4262C]">
                {cellError}
              </span>
            ) : activeDefect.auditKind === 'flag_anomaly' ? (
              <button
                type="button"
                onClick={() => handleFlagAnomaly(selectedCell)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#A4262C] px-2.5 py-1 text-[11.5px] font-semibold text-white shadow-2xs transition-colors hover:bg-[#8A1F24]"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Flag &amp; Remove Anomaly</span>
              </button>
            ) : activeDefect.auditKind === 'formula_pick' ? (
              <span className="shrink-0 text-[11px] text-[#605E5C]">
                Select formula pill or type in fx bar
              </span>
            ) : (
              <span className="shrink-0 text-[11px] text-[#605E5C]">
                Click cell or edit above · Enter to apply
              </span>
            )}
          </div>

          {activeDefect.auditKind === 'formula_pick' &&
            activeDefect.formulaChoices &&
            activeDefect.formulaChoices.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-medium text-[#605E5C]">
                  Formula AutoComplete:
                </span>
                {activeDefect.formulaChoices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => handleSubmitDefectValue(selectedCell, choice)}
                    className="rounded border border-[#107C41]/45 bg-white px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#107C41] shadow-2xs transition-colors hover:border-[#107C41] hover:bg-[#107C41] hover:text-white"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            )}
        </div>
      )}

      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#E1DFDD] bg-[#FAF9F8] px-2 py-1.5">
        {allSheets.length === 0 ? (
          <span className="px-2 text-[11px] text-[#605E5C]">No open workbooks</span>
        ) : (
          allSheets.map((sheet) => {
            const isSelected = activeSheet?.id === sheet.id;
            const issuesLeft = countRemainingDefects(sheet);
            return (
              <button
                key={sheet.id}
                type="button"
                onClick={() => setSelectedSheetId(sheet.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 text-[11.5px] transition-colors ${
                  isSelected
                    ? 'border-[#107C41] bg-white font-semibold text-[#107C41] shadow-2xs'
                    : 'border-[#E1DFDD] bg-[#F3F2F1] text-[#323130] hover:bg-white'
                }`}
              >
                <Table className="h-3 w-3 shrink-0" />
                <span>{sheet.fileName}</span>
                {sheet.status === 'pending' ? (
                  <span className="rounded-full bg-[#FFF4CE] px-1.5 py-0.5 text-[10px] font-semibold text-[#8A5A00] tabular-nums">
                    {issuesLeft} {issuesLeft === 1 ? 'issue' : 'issues'}
                  </span>
                ) : sheet.status === 'completed' ? (
                  <span className="rounded-full bg-[#DFF6DD] px-1.5 py-0.5 text-[10px] font-semibold text-[#107C41]">
                    Clean
                  </span>
                ) : (
                  <span className="rounded-full bg-[#FDE7E9] px-1.5 py-0.5 text-[10px] font-semibold text-[#A4262C]">
                    Missed
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-[#FAF9F8] p-3">
        {!activeSheet ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-[#605E5C]">
            <FileSpreadsheet className="mb-2 h-8 w-8 text-[#C8C6C4]" />
            <div className="text-[13px] font-semibold text-[#323130]">
              No audit workbooks queued
            </div>
            <div className="mt-1 text-[12px]">
              Financial spreadsheets will open here when assigned during your shift.
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[14px] font-semibold text-[#201F1E]">{activeSheet.title}</h2>
                <div className="text-[11px] text-[#605E5C] tabular-nums">
                  Sheet: {activeSheet.sheetTab} · Assigned {formatShiftTime(activeSheet.createdAtMin)}
                </div>
              </div>
              {activeSheet.status === 'pending' && (
                <div className="inline-flex items-center gap-1 rounded border border-[#E1DFDD] bg-white px-2 py-1 text-[11px] text-[#323130] tabular-nums">
                  <Clock className="h-3 w-3 text-[#107C41]" />
                  Due by {formatShiftTime(activeSheet.dueAtMin)}
                </div>
              )}
            </div>

            {activeSheet.referenceKey && (
              <div className="flex items-center justify-between gap-3 rounded border border-[#D2D0CE] bg-white px-3 py-2 text-[12px] shadow-2xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded bg-[#E6F4EA] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#107C41]">
                    {activeSheet.referenceKey.cellRef}
                  </span>
                  <span className="truncate font-medium text-[#323130]">
                    {activeSheet.referenceKey.label}:
                  </span>
                  {refKeyBlockedByUnfixedDefect ? (
                    <span className="text-[11.5px] italic text-[#8A5A00]">
                      Fix cell {activeSheet.referenceKey.cellRef} to verify figure
                    </span>
                  ) : (
                    <span className="font-mono font-semibold text-[#201F1E] tabular-nums select-text">
                      {activeSheet.referenceKey.value}
                    </span>
                  )}
                </div>
                {!refKeyBlockedByUnfixedDefect && (
                  <button
                    type="button"
                    onClick={() => handleCopyReference(activeSheet.referenceKey!.value)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[#C8C6C4] bg-[#FAF9F8] px-2 py-1 text-[11px] font-medium text-[#201F1E] transition-colors hover:border-[#107C41] hover:bg-[#E6F4EA]"
                  >
                    {copiedRef ? (
                      <>
                        <Check className="h-3 w-3 text-[#107C41]" />
                        <span className="text-[#107C41]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-[#605E5C]" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="overflow-x-auto rounded border border-[#D2D0CE] bg-white shadow-2xs">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#F3F2F1] text-[11px] font-semibold text-[#605E5C]">
                    <th className="w-10 border-r border-b border-[#D2D0CE] bg-[#EDEBE9] py-1 text-center" />
                    {activeSheet.columns.map((col, idx) => (
                      <th
                        key={col.key}
                        className="border-r border-b border-[#D2D0CE] px-3 py-1 text-center font-semibold last:border-r-0"
                      >
                        {colIndexToLetter(idx)}
                      </th>
                    ))}
                  </tr>
                  <tr className="bg-[#FAF9F8] text-[12px] font-semibold text-[#323130]">
                    <th className="w-10 border-r border-b border-[#D2D0CE] bg-[#F3F2F1] py-1.5 text-center text-[11px] font-normal text-[#605E5C]">
                      Hdr
                    </th>
                    {activeSheet.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`border-r border-b border-[#D2D0CE] px-3 py-1.5 last:border-r-0 ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeSheet.rows.map((row, rowIndex) => {
                    const isTotalRow = rowIndex === activeSheet.rows.length - 1;
                    return (
                      <tr
                        key={rowIndex}
                        className={isTotalRow ? 'bg-[#FAF9F8] font-semibold' : 'bg-white'}
                      >
                        <td className="w-10 border-r border-b border-[#E1DFDD] bg-[#F3F2F1] py-2 text-center text-[11px] text-[#605E5C] tabular-nums">
                          {rowIndex + 1}
                        </td>
                        {activeSheet.columns.map((col) => {
                          const cellVal = row[col.key];
                          const defect = findDefectAt(activeSheet, rowIndex, col.key);
                          const isUnfixedDefect =
                            activeSheet.status === 'pending' && Boolean(defect && !defect.fixed);
                          const isAnomalyDefect =
                            isUnfixedDefect && defect?.auditKind === 'flag_anomaly';
                          const isFixedDefect = Boolean(defect && defect.fixed);
                          const isSelected =
                            selectedCell?.rowIndex === rowIndex &&
                            selectedCell?.colKey === col.key;
                          const isEditing =
                            editingCell?.rowIndex === rowIndex &&
                            editingCell?.colKey === col.key;
                          const isRightAligned = col.align === 'right';

                          return (
                            <td
                              key={col.key}
                              onClick={(e) => {
                                if (
                                  e.target instanceof HTMLElement &&
                                  e.target.closest('button')
                                ) {
                                  return;
                                }
                                selectCell(rowIndex, col.key, true);
                              }}
                              className={`relative border-r border-b border-[#E1DFDD] px-3 py-2 last:border-r-0 cursor-cell transition-colors ${
                                isRightAligned ? 'text-right tabular-nums' : 'text-left'
                              } ${
                                isAnomalyDefect
                                  ? 'bg-[#FDE7E9]/75 hover:bg-[#FBD5D9]/85'
                                  : isUnfixedDefect
                                    ? 'bg-[#FFF8E6] hover:bg-[#FFF1CC]'
                                    : isFixedDefect
                                      ? 'bg-[#DFF6DD]/50'
                                      : ''
                              } ${
                                isSelected
                                  ? isAnomalyDefect
                                    ? 'outline-2 -outline-offset-2 outline-[#A4262C]'
                                    : 'outline-2 -outline-offset-2 outline-[#107C41]'
                                  : ''
                              }`}
                            >
                              {isUnfixedDefect && (
                                <span
                                  aria-hidden="true"
                                  title={defect?.issueLabel}
                                  className={`pointer-events-none absolute top-0 left-0 h-0 w-0 border-t-[8px] border-r-[8px] border-r-transparent ${
                                    isAnomalyDefect
                                      ? 'border-t-[#A4262C]'
                                      : 'border-t-[#D83B01]'
                                  }`}
                                />
                              )}
                              {isFixedDefect && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute top-0 left-0 h-0 w-0 border-t-[7px] border-r-[7px] border-t-[#107C41] border-r-transparent"
                                />
                              )}

                              {isEditing ? (
                                <input
                                  ref={inlineInputRef}
                                  type="text"
                                  value={draftValue}
                                  onChange={(e) => {
                                    setDraftValue(e.target.value);
                                    setCellError(null);
                                  }}
                                  onKeyDown={(e) =>
                                    handleInputKeyDown(e, { rowIndex, colKey: col.key })
                                  }
                                  aria-label={`Edit cell ${getCellRef(activeSheet, { rowIndex, colKey: col.key })}`}
                                  className={`w-full bg-white px-1 py-0 font-mono text-[12.5px] font-semibold text-[#201F1E] outline-none tabular-nums ${
                                    isRightAligned ? 'text-right' : 'text-left'
                                  }`}
                                />
                              ) : isAnomalyDefect ? (
                                <div
                                  className={`flex items-center gap-2 ${
                                    isRightAligned ? 'justify-end' : 'justify-between'
                                  }`}
                                >
                                  <span className="font-semibold text-[#A4262C]">
                                    {cellVal !== undefined ? String(cellVal) : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleFlagAnomaly({ rowIndex, colKey: col.key })
                                    }
                                    className="inline-flex shrink-0 items-center gap-1 rounded bg-[#A4262C] px-1.5 py-0.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#8A1F24]"
                                  >
                                    <Flag className="h-2.5 w-2.5" />
                                    Flag
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className={
                                    isUnfixedDefect
                                      ? 'font-semibold text-[#7A4F01]'
                                      : isFixedDefect
                                        ? 'font-semibold text-[#107C41]'
                                        : 'text-[#201F1E]'
                                  }
                                >
                                  {cellVal !== undefined ? String(cellVal) : ''}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[#E1DFDD] bg-[#F3F2F1] px-3 text-[11px] text-[#605E5C] tabular-nums">
        <div className="flex items-center gap-3">
          {activeSheet ? (
            <>
              <span className="rounded-xs border border-[#D2D0CE] bg-white px-2 py-0.5 font-semibold text-[#107C41]">
                {activeSheet.sheetTab}
              </span>
              <span>Issues remaining: {remainingDefects}</span>
              <span>Due by {formatShiftTime(activeSheet.dueAtMin)}</span>
            </>
          ) : (
            <span>Ready</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span>
            Count: {activeSheet ? activeSheet.rows.length * activeSheet.columns.length : 0}
          </span>
          <span>100%</span>
        </div>
      </footer>
    </div>
  );
}
