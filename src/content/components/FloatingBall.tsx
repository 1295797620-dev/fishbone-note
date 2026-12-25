import React from 'react';
import type { Position } from '../../types/fishbone';
import { useDraggable } from '../../hooks/useDraggable';

interface FloatingBallProps {
  position: Position;
  totalNotes: number;
  activeStageTitle: string;
  onPositionChange: (pos: Position) => void;
  onDragEnd: (pos: Position) => void;
  onExpand: () => void;
}

export const FloatingBall: React.FC<FloatingBallProps> = ({
  position,
  totalNotes,
  activeStageTitle,
  onPositionChange,
  onDragEnd,
  onExpand,
}) => {
  const { isDragging, handlePointerDown, consumeDragFlag } = useDraggable({
    position,
    elementWidth: 56,
    elementHeight: 56,
    margin: 12,
    onPositionChange,
    onDragEnd,
  });

  const handleClick = () => {
    if (consumeDragFlag()) return;
    onExpand();
  };

  return (
    <div
      style={{ left: position.x, top: position.y }}
      className="group fixed z-[2147483646] select-none"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="展开 Fishbone Note 鱼骨图"
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpand();
          }
        }}
        className={`relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 via-cyan-600 to-sky-700 text-white shadow-ball transition-transform duration-150 ${
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
        }`}
      >
        {/* Minimal Fishbone Icon */}
        <svg
          viewBox="0 0 28 28"
          className="h-7 w-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="4" y1="14" x2="22" y2="14" />
          <polyline points="20,9 25,14 20,19" />
          <line x1="9" y1="14" x2="6" y2="9" />
          <line x1="9" y1="14" x2="6" y2="19" />
          <line x1="15" y1="14" x2="12" y2="8" />
          <line x1="15" y1="14" x2="12" y2="20" />
        </svg>

        {totalNotes > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-amber-500 px-1 text-[10px] font-bold text-white shadow">
            {totalNotes > 99 ? '99+' : totalNotes}
          </span>
        )}
      </div>

      {/* Hover Tooltip */}
      <div className="pointer-events-none absolute right-16 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs text-slate-700 shadow-lg backdrop-blur group-hover:block">
        <div className="font-semibold text-slate-900">Fishbone Note</div>
        <div className="text-[11px] text-slate-500">
          激活：<span className="font-medium text-teal-700">{activeStageTitle}</span>
        </div>
        <div className="text-[10px] text-slate-400">Shift + 划词自动记录 · 点击展开</div>
      </div>
    </div>
  );
};
