import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { FishboneStage } from '../../types/fishbone';
import { StageBranch } from './StageBranch';

interface DragPayload {
  itemId: string;
  fromStageId: string;
}

interface FishboneCanvasProps {
  stages: FishboneStage[];
  activeStageId: string;
  totalNotes: number;
  onSelectStage: (stageId: string) => void;
  onRenameStage: (stageId: string, newTitle: string) => void;
  onDeleteStage: (stageId: string) => void;
  onDeleteItem: (stageId: string, itemId: string) => void;
  onMoveItem: (fromStageId: string, toStageId: string, itemId: string) => void;
  onExportSummary: () => void;
}

export const FishboneCanvas: React.FC<FishboneCanvasProps> = ({
  stages,
  activeStageId,
  totalNotes,
  onSelectStage,
  onRenameStage,
  onDeleteStage,
  onDeleteItem,
  onMoveItem,
  onExportSummary,
}) => {
  const [draggingItem, setDraggingItem] = useState<DragPayload | null>(null);

  const canDeleteStage = stages.length > 1;

  return (
    <div className="fb-scroll relative overflow-x-auto overflow-y-hidden bg-gradient-to-b from-slate-50/70 via-white to-slate-50/70 px-4 py-3">
      <div className="inline-flex min-w-full items-center">
        {/* Fish Tail (Left End of Spine) */}
        <div className="flex shrink-0 flex-col items-center pr-1">
          <svg
            width="28"
            height="44"
            viewBox="0 0 28 44"
            className="text-teal-500/75"
            fill="currentColor"
          >
            <path d="M2 6 L26 22 L2 38 L10 22 Z" />
          </svg>
        </div>

        {/* Fishbone Body: Spine + Alternating Top / Bottom Stage Branches */}
        <div className="relative flex flex-1 flex-col">
          {/* Top Row (Even index stages: 0, 2, 4...) */}
          <div className="flex items-end gap-4 pb-1">
            {stages.map((stage, index) => {
              const isTop = index % 2 === 0;
              if (!isTop) {
                // Keep subtle diagonal stagger spacing so bottom stages align along the spine
                return <div key={`top-spacer-${stage.id}`} className="w-[100px] shrink-0" />;
              }

              const isActive = stage.id === activeStageId;
              return (
                <div
                  key={stage.id}
                  className="flex flex-col items-center"
                >
                  <StageBranch
                    stage={stage}
                    index={index}
                    position="top"
                    isActive={isActive}
                    canDelete={canDeleteStage}
                    allStages={stages}
                    draggingItem={draggingItem}
                    onSelect={onSelectStage}
                    onRename={onRenameStage}
                    onDeleteStage={onDeleteStage}
                    onDeleteItem={onDeleteItem}
                    onMoveItem={onMoveItem}
                    onDragStartItem={setDraggingItem}
                    onDragEndItem={() => setDraggingItem(null)}
                  />
                  {/* Diagonal Rib Connector Down to Spine */}
                  <svg
                    width="36"
                    height="24"
                    viewBox="0 0 36 24"
                    className={isActive ? 'text-teal-500' : 'text-slate-300'}
                    fill="none"
                  >
                    <line
                      x1="12"
                      y1="0"
                      x2="26"
                      y2="24"
                      stroke="currentColor"
                      strokeWidth={isActive ? '2.5' : '2'}
                    />
                  </svg>
                </div>
              );
            })}
          </div>

          {/* Horizontal Main Spine (主干) */}
          <div className="relative flex h-5 items-center">
            <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-teal-400 via-cyan-500 to-sky-600 shadow-sm" />

            {/* Spine Milestone Dots */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-around px-6">
              {stages.map((stage) => {
                const isActive = stage.id === activeStageId;
                return (
                  <span
                    key={`dot-${stage.id}`}
                    className={`h-3 w-3 rounded-full border-2 border-white transition ${
                      isActive
                        ? 'scale-125 bg-teal-600 ring-2 ring-teal-300'
                        : 'bg-slate-400'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Bottom Row (Odd index stages: 1, 3, 5...) */}
          <div className="flex items-start gap-4 pt-1">
            {stages.map((stage, index) => {
              const isBottom = index % 2 === 1;
              if (!isBottom) {
                return <div key={`bottom-spacer-${stage.id}`} className="w-[100px] shrink-0" />;
              }

              const isActive = stage.id === activeStageId;
              return (
                <div
                  key={stage.id}
                  className="flex flex-col items-center"
                >
                  {/* Diagonal Rib Connector Up to Spine */}
                  <svg
                    width="36"
                    height="24"
                    viewBox="0 0 36 24"
                    className={isActive ? 'text-teal-500' : 'text-slate-300'}
                    fill="none"
                  >
                    <line
                      x1="26"
                      y1="0"
                      x2="12"
                      y2="24"
                      stroke="currentColor"
                      strokeWidth={isActive ? '2.5' : '2'}
                    />
                  </svg>
                  <StageBranch
                    stage={stage}
                    index={index}
                    position="bottom"
                    isActive={isActive}
                    canDelete={canDeleteStage}
                    allStages={stages}
                    draggingItem={draggingItem}
                    onSelect={onSelectStage}
                    onRename={onRenameStage}
                    onDeleteStage={onDeleteStage}
                    onDeleteItem={onDeleteItem}
                    onMoveItem={onMoveItem}
                    onDragStartItem={setDraggingItem}
                    onDragEndItem={() => setDraggingItem(null)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Fish Head (Right End: Summary Goal Node) */}
        <div className="flex shrink-0 items-center pl-1">
          <button
            type="button"
            onClick={onExportSummary}
            title="点击将鱼骨图导出为 AI 总结指令"
            className="group relative flex h-[84px] w-[108px] flex-col items-center justify-center rounded-r-[44px] rounded-l-xl border-2 border-sky-600/80 bg-gradient-to-br from-teal-500 via-cyan-600 to-sky-700 px-3 text-white shadow-md transition hover:scale-[1.03] hover:shadow-lg"
          >
            <Sparkles className="mb-1 h-4 w-4 text-amber-200 transition group-hover:rotate-12" />
            <span className="text-xs font-bold tracking-wide">AI 总结</span>
            <span className="mt-0.5 text-[10px] text-cyan-100">
              {totalNotes} 条灵感
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
