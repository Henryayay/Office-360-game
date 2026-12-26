import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileSpreadsheet,
  Flag,
  FunctionSquare,
  Table,
} from 'lucide-react';
import type { SheetDefect, SheetTask } from '../../domain/types';
import { formatShiftTime } from '../../engine/simulation';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';

interface CellCoord {
  rowIndex: number;
  colKey: string;
}

interface AuditFeedback {
  tone: 'error' | 'success';
  message: string;
  kpiDelta?: number;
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

function isExcelErrorValue(val: string | number | undefined): boolean {
  if (typeof val !== 'string') {
    return false;
  }
  return /^#(REF|NAME|VALUE|DIV\/0|N\/A)[!?]?$/i.test(val.trim());
}

function getCellFormulaBarValue(sheet: SheetTask, coord: CellCoord): string {
  const defect = findDefectAt(sheet, coord.rowIndex, coord.colKey);
  if (defect && !defect.fixed && defect.brokenFormulaDisplay) {
    return defect.brokenFormulaDisplay;
  }
  if (defect && defect.fixed && defect.auditKind === 'formula_pick') {
    return String(defect.expectedValue);
  }
  const formulaKey = `${coord.rowIndex}:${coord.colKey}`;
  const storedFormula = sheet.cellFormulas?.[formulaKey];
  if (storedFormula) {
    return storedFormula;
  }
  const raw = sheet.rows[coord.rowIndex]?.[coord.colKey];
  return raw !== undefined ? String(raw) : '';
}

function buildFallbackFormulaChoices(sheet: SheetTask, coord: CellCoord): string[] {
  const colIdx = Math.max(0, sheet.columns.findIndex((c) => c.key === coord.colKey));
  const letter = colIndexToLetter(colIdx);
  const dataEndRow = Math.max(1, sheet.rows.length - 1);
  if (coord.rowIndex >= sheet.rows.length - 1) {
    const prevLetter = colIndexToLetter(Math.max(1, colIdx - 1));
    return [
      `=SUM(${letter}1:${letter}${dataEndRow})`,
      `=AVERAGE(${letter}1:${letter}${dataEndRow})`,
      `=MAX(${letter}1:${letter}${dataEndRow})`,
      `=SUM(${prevLetter}1:${prevLetter}${dataEndRow})`,
    ];
  }
  const rowNum = coord.rowIndex + 1;
  const endCol = colIndexToLetter(Math.max(1, sheet.columns.length - 2));
  return [
    `=SUM(B${rowNum}:${endCol}${rowNum})`,
    `=AVERAGE(B${rowNum}:${endCol}${rowNum})`,
    `=MAX(B${rowNum}:${endCol}${rowNum})`,
    `=COUNT(B${rowNum}:${endCol}${rowNum})`,
  ];
}

export function SheetsApp() {
  const sim = useGameStore((s) => s.sim);
  const submitSheetCell = useGameStore((s) => s.submitSheetCell);
  const submitSheetAnomalyFlag = useGameStore((s) => s.submitSheetAnomalyFlag);
  const focusedApp = useDesktopStore((s) => s.focusedApp);

  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<CellCoord | null>(null);
  const [editingCell, setEditingCell] = useState<CellCoord | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [showFormulaPicker, setShowFormulaPicker] = useState(false);
  const [feedback, setFeedback] = useState<AuditFeedback | null>(null);
  const [copiedCell, setCopiedCell] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const inlineInputRef = useRef<HTMLInputElement | null>(null);
  const fxInputRef = useRef<HTMLInputElement | null>(null);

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
    setShowFormulaPicker(false);
    setFeedback(null);
    setCopiedCell(false);
    setCopiedRef(false);
    if (!activeSheet) {
      setSelectedCell(null);
      setDraftValue('');
      return;
    }

    if (activeSheet.guided) {
      const firstDefect = activeSheet.defects.find((d) => !d.fixed);
      if (firstDefect) {
        const coord = { rowIndex: firstDefect.rowIndex, colKey: firstDefect.colKey };
        setSelectedCell(coord);
        setDraftValue(getCellFormulaBarValue(activeSheet, coord));
        return;
      }
    }

    if (activeSheet.columns[0]) {
      const coord = { rowIndex: 0, colKey: activeSheet.columns[0].key };
      setSelectedCell(coord);
      setDraftValue(getCellFormulaBarValue(activeSheet, coord));
    }
  }, [activeSheetId]);

  useEffect(() => {
    if (editingCell && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [editingCell]);

  const isGuided = Boolean(activeSheet?.guided);

  const selectCell = (rowIndex: number, colKey: string, openInlineEditor: boolean) => {
    if (!activeSheet) {
      return;
    }
    const coord = { rowIndex, colKey };
    setSelectedCell(coord);
    setFeedback(null);
    setShowFormulaPicker(false);
    setCopiedCell(false);
    setDraftValue(getCellFormulaBarValue(activeSheet, coord));

    const defect = findDefectAt(activeSheet, rowIndex, colKey);
    const alreadyFixed = Boolean(defect?.fixed);
    if (openInlineEditor && activeSheet.status === 'pending' && !alreadyFixed) {
      setEditingCell(coord);
    } else {
      setEditingCell(null);
    }
  };

  const advanceAfterResolution = useCallback(
    (sheetId: string, resultStateTasks: typeof sim.tasks, coord: CellCoord, completed: boolean) => {
      setEditingCell(null);
      setShowFormulaPicker(false);
      const updatedSheet = resultStateTasks.find(
        (t): t is SheetTask => t.app === 'sheets' && t.id === sheetId
      );

      if (completed) {
        const cleanBonus = updatedSheet && updatedSheet.auditErrors === 0;
        setFeedback({
          tone: 'success',
          message: cleanBonus
            ? 'Workbook reconciled with 0 errors (+40 pts, +1 KPI Clean-Sheet Bonus).'
            : 'Workbook audit complete.',
        });
        const nextPending = resultStateTasks
          .filter((t): t is SheetTask => t.app === 'sheets' && t.status === 'pending')
          .sort((a, b) => a.dueAtMin - b.dueAtMin)[0];
        if (nextPending) {
          setSelectedSheetId(nextPending.id);
        } else if (updatedSheet) {
          setDraftValue(getCellFormulaBarValue(updatedSheet, coord));
        }
        return;
      }

      setFeedback({
        tone: 'success',
        message: 'Cell reconciled. Continue auditing remaining issues.',
      });

      if (updatedSheet?.guided) {
        const nextDefect = updatedSheet.defects.find((d) => !d.fixed);
        if (nextDefect) {
          const nextCoord = { rowIndex: nextDefect.rowIndex, colKey: nextDefect.colKey };
          setSelectedCell(nextCoord);
          setDraftValue(getCellFormulaBarValue(updatedSheet, nextCoord));
          return;
        }
      }

      if (updatedSheet) {
        setDraftValue(getCellFormulaBarValue(updatedSheet, coord));
      }
    },
    []
  );

  const handleSubmitCellValue = (coord: CellCoord, rawValue: string) => {
    if (!activeSheet || activeSheet.status !== 'pending') {
      return;
    }
    const trimmed = rawValue.trim();
    if (trimmed.length === 0) {
      return;
    }
    const result = submitSheetCell(activeSheet.id, coord.rowIndex, coord.colKey, trimmed);
    if (!result.accepted) {
      setFeedback({
        tone: 'error',
        message: result.reason ?? '#AUDIT_ERR! Submitted fix does not reconcile this cell.',
        kpiDelta: result.kpiDelta,
      });
      if (editingCell && inlineInputRef.current) {
        inlineInputRef.current.focus();
        inlineInputRef.current.select();
      } else if (fxInputRef.current) {
        fxInputRef.current.focus();
        fxInputRef.current.select();
      }
      return;
    }

    advanceAfterResolution(activeSheet.id, result.state.tasks, coord, result.completed);
  };

  const handleFlagSelectedRow = useCallback(
    (coord: CellCoord | null) => {
      if (!activeSheet || activeSheet.status !== 'pending' || !coord) {
        return;
      }
      const result = submitSheetAnomalyFlag(activeSheet.id, coord.rowIndex, coord.colKey);
      if (!result.accepted) {
        setFeedback({
          tone: 'error',
          message:
            result.reason ??
            'Row is policy-compliant — false anomaly flag.',
          kpiDelta: result.kpiDelta,
        });
        return;
      }
      advanceAfterResolution(activeSheet.id, result.state.tasks, coord, result.completed);
    },
    [activeSheet, submitSheetAnomalyFlag, advanceAfterResolution]
  );

  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (focusedApp !== 'sheets' || !activeSheet || activeSheet.status !== 'pending' || !selectedCell) {
        return;
      }
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        handleFlagSelectedRow(selectedCell);
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [focusedApp, activeSheet, selectedCell, handleFlagSelectedRow]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, coord: CellCoord) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmitCellValue(coord, draftValue);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingCell(null);
      setFeedback(null);
      if (activeSheet) {
        setDraftValue(getCellFormulaBarValue(activeSheet, coord));
      }
    }
  };

  const handleCopyText = (value: string, kind: 'cell' | 'ref') => {
    try {
      void navigator.clipboard?.writeText(value);
    } catch {
      return;
    }
    if (kind === 'cell') {
      setCopiedCell(true);
      window.setTimeout(() => setCopiedCell(false), 1600);
    } else {
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 1800);
    }
  };

  const activeDefect =
    activeSheet && selectedCell
      ? findDefectAt(activeSheet, selectedCell.rowIndex, selectedCell.colKey)
      : undefined;

  const isSelectedAlreadyFixed = Boolean(activeDefect?.fixed);

  const selectedRefLabel =
    activeSheet && selectedCell ? getCellRef(activeSheet, selectedCell) : 'A1';

  const selectedDisplayValue =
    activeSheet && selectedCell
      ? String(activeSheet.rows[selectedCell.rowIndex]?.[selectedCell.colKey] ?? '')
      : '';

  const remainingDefects = activeSheet ? countRemainingDefects(activeSheet) : 0;

  const activeFormulaChoices = useMemo(() => {
    if (!activeSheet || !selectedCell || activeSheet.status !== 'pending' || isSelectedAlreadyFixed) {
      return [];
    }
    if (
      activeDefect &&
      !activeDefect.fixed &&
      activeDefect.auditKind === 'formula_pick' &&
      activeDefect.formulaChoices &&
      activeDefect.formulaChoices.length > 0
    ) {
      return activeDefect.formulaChoices;
    }
    return buildFallbackFormulaChoices(activeSheet, selectedCell);
  }, [activeSheet, selectedCell, activeDefect, isSelectedAlreadyFixed]);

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

  const canModifySelected =
    Boolean(activeSheet && selectedCell && activeSheet.status === 'pending' && !isSelectedAlreadyFixed);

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
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[#107C41] border-b-2 border-[#107C41] py-1.5">
            Audit
          </span>
          {activeSheet && activeSheet.status === 'pending' && selectedCell && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canModifySelected}
                onClick={() => setShowFormulaPicker((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  showFormulaPicker
                    ? 'border-[#107C41] bg-[#107C41] text-white'
                    : 'border-[#C8C6C4] bg-white text-[#201F1E] hover:border-[#107C41] hover:text-[#107C41]'
                }`}
              >
                <FunctionSquare className="h-3 w-3" />
                <span>Fix Formula</span>
              </button>
              <button
                type="button"
                disabled={!canModifySelected}
                onClick={() => handleFlagSelectedRow(selectedCell)}
                title="Flag selected row as a policy or duplicate anomaly (Shortcut: F)"
                className="inline-flex items-center gap-1 rounded border border-[#D2D0CE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#A4262C] transition-colors hover:border-[#A4262C] hover:bg-[#FDF2F3] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Flag className="h-3 w-3" />
                <span>Flag Row (F)</span>
              </button>
            </div>
          )}
        </div>

        {activeSheet && (
          <div className="flex items-center gap-2 text-[11px] tabular-nums">
            {activeSheet.status === 'pending' && (
              <span
                className={`rounded px-1.5 py-0.5 font-medium ${
                  activeSheet.auditErrors === 0
                    ? 'bg-[#E6F4EA] text-[#107C41]'
                    : 'bg-[#FDE7E9] text-[#A4262C]'
                }`}
              >
                {activeSheet.auditErrors === 0
                  ? 'Clean Audit Bonus'
                  : `${activeSheet.auditErrors} ${activeSheet.auditErrors === 1 ? 'error' : 'errors'}`}
              </span>
            )}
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
                {remainingDefects} {remainingDefects === 1 ? 'issue' : 'issues'} remaining
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-1.5 border-b border-[#E1DFDD] bg-white px-2 text-[12px]">
        <div className="flex h-6 w-12 shrink-0 items-center justify-center rounded-xs border border-[#D2D0CE] bg-[#FAF9F8] font-mono text-[11px] font-semibold text-[#323130] tabular-nums">
          {selectedRefLabel}
        </div>
        <div className="mx-0.5 flex items-center text-[12px] font-serif italic font-semibold text-[#605E5C]">
          fx
        </div>
        {canModifySelected && selectedCell ? (
          <input
            ref={fxInputRef}
            type="text"
            value={draftValue}
            onChange={(e) => {
              const nextVal = e.target.value;
              setDraftValue(nextVal);
              setFeedback(null);
              if (nextVal.startsWith('=') && !showFormulaPicker) {
                setShowFormulaPicker(true);
              }
            }}
            onKeyDown={(e) => handleInputKeyDown(e, selectedCell)}
            placeholder="Edit value or formula and press Enter"
            className="h-6 flex-1 select-text rounded-xs border border-[#107C41]/45 bg-white px-2 font-mono text-[12px] text-[#201F1E] outline-none focus:border-[#107C41] tabular-nums"
          />
        ) : (
          <div className="flex h-6 flex-1 items-center truncate rounded-xs border border-[#EDEBE9] bg-[#FAF9F8] px-2 font-mono text-[12px] text-[#323130] tabular-nums">
            {draftValue}
          </div>
        )}
        {selectedCell && selectedDisplayValue.length > 0 && (
          <button
            type="button"
            onClick={() => handleCopyText(selectedDisplayValue, 'cell')}
            title={`Copy ${selectedRefLabel} value (${selectedDisplayValue})`}
            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-xs border border-[#D2D0CE] bg-[#FAF9F8] px-2 text-[11px] font-medium text-[#323130] transition-colors hover:border-[#107C41] hover:bg-[#E6F4EA] hover:text-[#107C41]"
          >
            {copiedCell ? (
              <>
                <Check className="h-3 w-3 text-[#107C41]" />
                <span className="text-[#107C41]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-[#605E5C]" />
                <span>Copy Cell</span>
              </>
            )}
          </button>
        )}
      </div>

      {activeSheet && activeSheet.status === 'pending' && (
        <div className="flex shrink-0 flex-col gap-1.5 border-b border-[#E1DFDD] bg-[#FAF9F8] px-3 py-2 text-[12px]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <ClipboardCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#107C41]" />
              <div className="min-w-0 leading-snug text-[#323130]">
                <span className="font-semibold text-[#201F1E]">Audit Brief: </span>
                <span>{activeSheet.auditBrief}</span>
              </div>
            </div>
            {!isGuided && (
              <span className="shrink-0 text-[10.5px] text-[#605E5C]">
                Wrong edits/flags incur KPI penalty
              </span>
            )}
          </div>

          {isGuided && activeDefect && !activeDefect.fixed && (
            <div className="flex items-center gap-2 rounded border border-[#F2D398] bg-[#FFF8E6] px-2.5 py-1 text-[11.5px] text-[#7A4F01]">
              <Calculator className="h-3.5 w-3.5 shrink-0 text-[#8A5A00]" />
              <span className="font-semibold">{activeDefect.issueLabel}:</span>
              <span className="font-mono text-[#323130]">{activeDefect.formulaHint}</span>
            </div>
          )}

          {showFormulaPicker && canModifySelected && selectedCell && activeFormulaChoices.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded border border-[#B7DFC2] bg-[#F2FBF4] px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-[#0B5A2E]">
                Formula Picker ({selectedRefLabel}):
              </span>
              {activeFormulaChoices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handleSubmitCellValue(selectedCell, choice)}
                  className="rounded border border-[#107C41]/45 bg-white px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#107C41] shadow-2xs transition-colors hover:border-[#107C41] hover:bg-[#107C41] hover:text-white"
                >
                  {choice}
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-center justify-between gap-2 rounded px-2.5 py-1 text-[11.5px] font-medium ${
                feedback.tone === 'error'
                  ? 'border border-[#F1C1C9] bg-[#FDE7E9] text-[#A4262C]'
                  : 'border border-[#B7DFC2] bg-[#DFF6DD] text-[#107C41]'
              }`}
            >
              <span>{feedback.message}</span>
              {feedback.tone === 'error' &&
                typeof feedback.kpiDelta === 'number' &&
                feedback.kpiDelta < 0 && (
                  <span className="shrink-0 rounded bg-[#A4262C] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white tabular-nums">
                    {feedback.kpiDelta} KPI
                  </span>
                )}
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

            {isGuided && activeSheet.referenceKey && (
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
                    onClick={() => handleCopyText(activeSheet.referenceKey!.value, 'ref')}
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
                    const isSummaryRow = rowIndex === activeSheet.rows.length - 1;
                    const isRowSelected = selectedCell?.rowIndex === rowIndex;
                    return (
                      <tr
                        key={rowIndex}
                        className={isSummaryRow ? 'bg-[#FAF9F8] font-semibold' : 'bg-white'}
                      >
                        <td
                          className={`w-10 border-r border-b border-[#E1DFDD] py-2 text-center text-[11px] tabular-nums ${
                            isRowSelected
                              ? 'bg-[#E6F4EA] font-semibold text-[#107C41]'
                              : 'bg-[#F3F2F1] text-[#605E5C]'
                          }`}
                        >
                          {rowIndex + 1}
                        </td>
                        {activeSheet.columns.map((col) => {
                          const cellVal = row[col.key];
                          const defect = findDefectAt(activeSheet, rowIndex, col.key);
                          const isGuidedUnfixed =
                            isGuided &&
                            activeSheet.status === 'pending' &&
                            Boolean(defect && !defect.fixed);
                          const isFixedDefect = Boolean(defect && defect.fixed);
                          const isSelected =
                            selectedCell?.rowIndex === rowIndex &&
                            selectedCell?.colKey === col.key;
                          const isEditing =
                            editingCell?.rowIndex === rowIndex &&
                            editingCell?.colKey === col.key;
                          const isRightAligned = col.align === 'right';
                          const isErrorToken = isExcelErrorValue(cellVal);

                          return (
                            <td
                              key={col.key}
                              onClick={() => {
                                if (isEditing) {
                                  if (document.activeElement !== inlineInputRef.current) {
                                    inlineInputRef.current?.focus();
                                  }
                                  return;
                                }
                                selectCell(rowIndex, col.key, false);
                              }}
                              onDoubleClick={() => {
                                if (isEditing) {
                                  return;
                                }
                                selectCell(rowIndex, col.key, true);
                              }}
                              className={`relative border-r border-b border-[#E1DFDD] px-3 py-2 last:border-r-0 transition-colors ${
                                isEditing ? 'cursor-text' : 'cursor-cell'
                              } ${
                                isRightAligned ? 'text-right tabular-nums' : 'text-left'
                              } ${
                                isGuidedUnfixed
                                  ? 'bg-[#FFF8E6] hover:bg-[#FFF1CC]'
                                  : isFixedDefect
                                    ? 'bg-[#DFF6DD]/55'
                                    : 'hover:bg-[#F3F2F1]/60'
                              } ${
                                isSelected ? 'outline-2 -outline-offset-2 outline-[#107C41]' : ''
                              }`}
                            >
                              {isGuidedUnfixed && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute top-0 left-0 h-0 w-0 border-t-[8px] border-r-[8px] border-t-[#D83B01] border-r-transparent"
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
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setDraftValue(nextVal);
                                    setFeedback(null);
                                    if (nextVal.startsWith('=') && !showFormulaPicker) {
                                      setShowFormulaPicker(true);
                                    }
                                  }}
                                  onKeyDown={(e) =>
                                    handleInputKeyDown(e, { rowIndex, colKey: col.key })
                                  }
                                  aria-label={`Edit cell ${getCellRef(activeSheet, { rowIndex, colKey: col.key })}`}
                                  className={`w-full select-text cursor-text bg-white px-1 py-0 font-mono text-[12.5px] font-semibold text-[#201F1E] outline-none tabular-nums ${
                                    isRightAligned ? 'text-right' : 'text-left'
                                  }`}
                                />
                              ) : (
                                <span
                                  className={
                                    isFixedDefect
                                      ? 'font-semibold text-[#107C41]'
                                      : isErrorToken
                                        ? 'font-mono font-semibold text-[#A4262C]'
                                        : isGuidedUnfixed
                                          ? 'font-semibold text-[#7A4F01]'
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

            {activeSheet.status === 'pending' && (
              <div className="flex items-center justify-between text-[11px] text-[#605E5C]">
                <span>
                  Click any cell to inspect <span className="font-mono">fx</span> · Double-click or edit in formula bar to fix · Press <kbd className="rounded border border-[#D2D0CE] bg-white px-1 font-mono text-[10px]">F</kbd> to flag selected row
                </span>
              </div>
            )}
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
            Cells: {activeSheet ? activeSheet.rows.length * activeSheet.columns.length : 0}
          </span>
          <span>100%</span>
        </div>
      </footer>
    </div>
  );
}
