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
      data-no-drag="true"
      onDragStart={handleDragStart}
      onDragEnd={onDragEndItem}
      className="group relative flex items-start gap-1 border-2 border-[#231942] bg-[#fffdf5] px-1.5 py-1 text-[11px] text-[#231942] shadow-[2px_2px_0_#231942] transition-colors hover:bg-[#e0f2fe]"
    >
      {/* Pixel bone diamond bullet */}
      <span className="mt-1 h-1.5 w-1.5 shrink-0 bg-[#fb7185]" />

      <div
        className="min-w-0 flex-1 cursor-pointer"
        title={item.text}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((prev) => !prev);
        }}
      >
        <p
          className={`break-words leading-snug text-[#231942] ${
            expanded ? 'whitespace-pre-wrap' : 'line-clamp-1'
          }`}
        >
          {item.text}
        </p>
      </div>

      {/* Compact Hover Controls */}
      <div className="hidden shrink-0 items-center gap-0.5 bg-inherit pl-0.5 group-hover:flex">
        <span
          title="拖拽到其他阶段"
          className="cursor-grab text-[#475569] hover:text-[#231942] active:cursor-grabbing"
        >
          <GripVertical className="h-3 w-3" />
        </span>

        {otherStages.length > 0 && (
          <button
            type="button"
            title="移动到其他阶段"
            onClick={(e) => {
              e.stopPropagation();
              setShowMoveMenu((prev) => !prev);
            }}
            className="text-[#0284c7] hover:text-[#231942]"
          >
            <ArrowRightLeft className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          title="删除这条鱼刺"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(stageId, item.id);
          }}
          className="text-[#e11d48] hover:text-[#9f1239]"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Pixel Quick Move Popover */}
      {showMoveMenu && otherStages.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-card-sm absolute right-0 top-full z-40 mt-1 min-w-[126px] bg-[#fffdf5] p-1"
        >
          <div className="border-b border-[#231942]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#64748b]">
            移至阶段
          </div>
          {otherStages.map((target) => (
            <button
              key={target.id}
              type="button"
              onClick={() => {
                onMove(stageId, target.id, item.id);
                setShowMoveMenu(false);
              }}
              className="flex w-full items-center justify-between px-1.5 py-1 text-left text-[11px] font-semibold text-[#231942] hover:bg-[#fde047]"
            >
              <span className="truncate">{target.title}</span>
              <span className="ml-1.5 bg-[#231942] px-1 text-[9px] text-[#fffdf5]">
                {target.items.length}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
