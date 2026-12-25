import { useState, type SyntheticEvent } from 'react';
import { DIFFICULTY_CONFIG } from '../../domain/types';
import { formatShiftTime } from '../../engine/simulation';
import { useDesktopStore } from '../../store/desktopStore';
import { useGameStore } from '../../store/gameStore';

function computeCursorPosition(text: string, selectionStart: number): { line: number; col: number } {
  const before = text.slice(0, selectionStart);
  const lines = before.split('\n');
  const lastLine = lines[lines.length - 1] ?? '';
  return {
    line: lines.length,
    col: lastLine.length + 1,
  };
}

export function NotepadApp() {
  const difficulty = useGameStore((s) => s.sim.difficulty);
  const shiftMinutes = useGameStore((s) => s.sim.shiftMinutes);
  const notepadText = useDesktopStore((s) => s.notepadText);
  const setNotepadText = useDesktopStore((s) => s.setNotepadText);

  const [wordWrap, setWordWrap] = useState(true);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const fileName = DIFFICULTY_CONFIG[difficulty].hasOnboarding
    ? 'onboarding_notes.txt'
    : 'shift_memo.txt';

  const handleSelectionUpdate = (e: SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    setCursor(computeCursorPosition(target.value, target.selectionStart ?? 0));
  };

  const handleInsertTimestamp = () => {
    const stamp = `[${formatShiftTime(shiftMinutes)}] `;
    const next = notepadText.endsWith('\n') || notepadText.length === 0
      ? `${notepadText}${stamp}`
      : `${notepadText}\n${stamp}`;
    setNotepadText(next);
  };

  return (
    <div className="flex h-full flex-col bg-white text-slate-900">
      <div className="flex h-8 shrink-0 items-end gap-1 border-b border-slate-200 bg-[#ECEFF3] px-2 pt-1">
        <div className="flex items-center gap-2 rounded-t-md border border-b-0 border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-800">
          <span>{fileName}</span>
        </div>
      </div>

      <div className="flex h-7 shrink-0 items-center justify-between border-b border-slate-200 bg-[#F9FAFB] px-2 text-xs text-slate-700">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setNotepadText('')}
            title="Clear document contents"
            className="rounded px-2 py-0.5 transition-colors hover:bg-slate-200/80"
          >
            File
          </button>
          <button
            type="button"
            onClick={handleInsertTimestamp}
            title="Append shift timestamp"
            className="rounded px-2 py-0.5 transition-colors hover:bg-slate-200/80"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setWordWrap((prev) => !prev)}
            title="Toggle word wrap"
            className={`rounded px-2 py-0.5 transition-colors hover:bg-slate-200/80 ${
              wordWrap ? 'font-medium text-slate-900' : 'text-slate-500'
            }`}
          >
            View
          </button>
        </div>

        <span className="pr-1 text-[11px] text-slate-400">
          {wordWrap ? 'Word Wrap: On' : 'Word Wrap: Off'}
        </span>
      </div>

      <textarea
        aria-label="Notepad editor"
        value={notepadText}
        onChange={(e) => {
          setNotepadText(e.target.value);
          setCursor(computeCursorPosition(e.target.value, e.target.selectionStart ?? 0));
        }}
        onSelect={handleSelectionUpdate}
        onKeyUp={handleSelectionUpdate}
        onClick={handleSelectionUpdate}
        spellCheck={false}
        wrap={wordWrap ? 'soft' : 'off'}
        className="font-mono-office min-h-0 flex-1 resize-none border-0 bg-white p-3 text-[13px] leading-relaxed text-slate-800 select-text focus:outline-none"
      />

      <div className="flex h-6 shrink-0 items-center justify-between border-t border-slate-200 bg-[#F3F4F6] px-3 text-[11px] text-slate-600">
        <div className="flex items-center gap-4 tabular-nums">
          <span>
            Ln {cursor.line}, Col {cursor.col}
          </span>
          <span>{notepadText.length} characters</span>
        </div>
        <div className="flex items-center gap-4">
          <span>100%</span>
          <span className="hidden sm:inline">Windows (CRLF)</span>
          <span>UTF-8</span>
        </div>
      </div>
    </div>
  );
}
