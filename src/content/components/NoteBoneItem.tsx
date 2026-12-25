import React, { useState } from 'react';
import { GripVertical, X, ArrowRightLeft } from 'lucide-react';
import type { FishboneItem, FishboneStage } from '../../types/fishbone';

interface NoteBoneItemProps {
  item: FishboneItem;
  stageId: string;
  allStages: FishboneStage[];
  onDelete: (stageId: string, itemId: string) => void;
  onMove: (fromStageId: string, toStageId: string, itemId: string) => void;
  onDragStartItem: (payload: { itemId: string; fromStageId: string }) => void;
  onDragEndItem: () => void;
}

export const NoteBoneItem: React.FC<NoteBoneItemProps> = ({
  item,
  stageId,
  allStages,
  onDelete,
  onMove,
  onDragStartItem,
  onDragEndItem,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showMoveMenu, setShowMoveMenu] = useState(false);

  const otherStages = allStages.filter((s) => s.id !== stageId);

  const handleDragStart = (event: React.DragEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const payload = { itemId: item.id, fromStageId: stageId };
    try {
      event.dataTransfer.setData('application/x-fishbone-item', JSON.stringify(payload));
      event.dataTransfer.setData('text/plain', item.text);
      event.dataTransfer.effectAllowed = 'move';
    } catch {
      // Fallback relies on React state in FishboneCanvas
    }
    onDragStartItem(payload);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEndItem}
      className="group relative flex items-start gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2 py-1.5 text-xs text-slate-700 shadow-sm transition hover:border-teal-400 hover:shadow"
    >
      {/* Left mini bone tick */}
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500/80" />

      <div
        className="min-w-0 flex-1 cursor-pointer"
        title={item.text}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((prev) => !prev);
        }}
      >
        <p
          className={`break-words leading-relaxed text-slate-700 ${
            expanded ? 'whitespace-pre-wrap' : 'line-clamp-2'
          }`}
        >
          {item.text}
        </p>
      </div>

      {/* Hover Action Controls */}
      <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition group-hover:opacity-100">
        <span
          title="拖拽到其他阶段"
          className="cursor-grab rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </span>

        {otherStages.length > 0 && (
          <button
            type="button"
            title="移动到其他阶段"
            onClick={(e) => {
              e.stopPropagation();
              setShowMoveMenu((prev) => !prev);
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-teal-50 hover:text-teal-700"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          title="删除这条鱼刺"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(stageId, item.id);
          }}
          className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Move Popover */}
      {showMoveMenu && otherStages.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-1 top-full z-30 mt-1 min-w-[140px] rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          <div className="px-2 py-1 text-[10px] font-medium text-slate-400">
            移动到阶段
          </div>
          {otherStages.map((target) => (
            <button
              key={target.id}
              type="button"
              onClick={() => {
                onMove(stageId, target.id, item.id);
                setShowMoveMenu(false);
              }}
              className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs text-slate-700 hover:bg-teal-50 hover:text-teal-800"
            >
              <span className="truncate">{target.title}</span>
              <span className="ml-2 text-[10px] text-slate-400">
                {target.items.length}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
