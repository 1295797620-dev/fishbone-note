import React from 'react';
import { X } from 'lucide-react';
import type { Position } from '../../types/fishbone';
import { useDraggable } from '../../hooks/useDraggable';
import { PixelFishHead } from './PixelArt';

interface FloatingBallProps {
  position: Position;
  totalNotes: number;
  activeStageTitle: string;
  isTranslucent: boolean;
  onPositionChange: (pos: Position) => void;
  onDragEnd: (pos: Position) => void;
  onExpand: () => void;
  onClose: () => void;
}

export const FloatingBall: React.FC<FloatingBallProps> = ({
  position,
  totalNotes,
  activeStageTitle,
  isTranslucent,
  onPositionChange,
  onDragEnd,
  onExpand,
  onClose,
}) => {
  const { isDragging, handlePointerDown, consumeDragFlag } = useDraggable({
    position,
    elementWidth: 52,
    elementHeight: 48,
    margin: 10,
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
      className={`group fixed z-[2147483646] select-none transition-opacity duration-150 ${
        isTranslucent ? 'fb-ghost-mode opacity-20' : 'opacity-100'
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="展开 Fishbone Note 像素鱼骨图"
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpand();
          }
        }}
        className={`px-btn relative flex h-12 w-12 items-center justify-center bg-[#fffdf5] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab hover:bg-[#e0f2fe]'
        }`}
      >
        <PixelFishHead className="h-8 w-10" />

        {totalNotes > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center border-2 border-[#231942] bg-[#fb7185] px-1 text-[9px] font-bold leading-none text-white shadow-[1px_1px_0_#231942]">
            {totalNotes > 99 ? '99+' : totalNotes}
          </span>
        )}
      </div>

      {/* Tiny Close Button revealed on hover */}
      <button
        type="button"
        data-no-drag="true"
        title="关闭鱼骨图（按 Ctrl+M 随时召唤）"
        aria-label="关闭鱼骨图"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute -left-2 -top-2 hidden h-4 w-4 items-center justify-center border border-[#231942] bg-[#fffdf5] text-[#231942] hover:bg-[#fb7185] hover:text-white group-hover:flex"
      >
        <X className="h-2.5 w-2.5" />
      </button>

      {/* Pixel RPG Hover Tooltip */}
      <div className="px-card pointer-events-none absolute right-14 top-1/2 hidden -translate-y-1/2 whitespace-nowrap bg-[#fffdf5] px-2.5 py-1.5 text-[11px] text-[#231942] group-hover:block">
        <div className="font-bold text-[#231942]">★ Fishbone Note</div>
        <div className="mt-0.5 text-[10px] text-[#475569]">
          激活：<span className="bg-[#fde047] px-1 font-bold text-[#231942]">{activeStageTitle}</span>
        </div>
        <div className="mt-0.5 text-[10px] text-[#64748b]">
          Ctrl+划词捕获 · Ctrl+M 召唤/关闭
        </div>
      </div>
    </div>
  );
};
