import React from 'react';
import type { FishboneStage, ToastMessage } from '../../types/fishbone';
import { PixelStarIcon } from './PixelArt';

interface SelectionToastProps {
  toast: ToastMessage | null;
  stages: FishboneStage[];
  onReassignStage?: (fromStageId: string, toStageId: string, itemId: string) => void;
  onUndoCapture?: (stageId: string, itemId: string) => void;
  onPauseTimer?: () => void;
  onResumeTimer?: () => void;
}

export const SelectionToast: React.FC<SelectionToastProps> = ({
  toast,
  stages,
  onReassignStage,
  onUndoCapture,
  onPauseTimer,
  onResumeTimer,
}) => {
  if (!toast) return null;

  const isInteractive = Boolean(toast.captureMeta);
  const hasCoords = typeof toast.x === 'number' && typeof toast.y === 'number';
  const clampedX = hasCoords
    ? Math.min(Math.max(12, (toast.x as number) + 10), window.innerWidth - 330)
    : undefined;
  const clampedY = hasCoords
    ? Math.min(Math.max(12, (toast.y as number) - (isInteractive ? 68 : 42)), window.innerHeight - 92)
    : undefined;

  const style: React.CSSProperties = hasCoords
    ? { left: clampedX, top: clampedY }
    : { left: '50%', top: 18, transform: 'translateX(-50%)' };

  const palette =
    toast.type === 'success'
      ? 'bg-[#231942] text-[#fffdf5] border-[#fde047]'
      : toast.type === 'warning'
        ? 'bg-[#7c2d12] text-[#fef3c7] border-[#fb923c]'
        : 'bg-[#1e3a8a] text-[#f0f9ff] border-[#7dd3fc]';

  const captureMeta = toast.captureMeta;
  const otherStages = captureMeta
    ? stages.filter((s) => s.id !== captureMeta.stageId)
    : [];

  const reasonBadge =
    captureMeta?.matchReason === 'context'
      ? '上下文识别'
      : captureMeta?.matchReason === 'keyword'
        ? '语义匹配'
        : '当前阶段';

  return (
    <div
      style={style}
      onMouseEnter={isInteractive ? onPauseTimer : undefined}
      onMouseLeave={isInteractive ? onResumeTimer : undefined}
      className={`fb-toast-animate fixed z-[2147483647] max-w-[326px] border-2 px-2.5 py-1.5 text-[11px] font-bold shadow-[3px_3px_0_#0f172a] ${
        isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
      } ${palette}`}
    >
      <div className="flex items-center gap-1.5">
        <PixelStarIcon className="h-3.5 w-3.5 shrink-0" />
        <span className="leading-snug">{toast.text}</span>
        {captureMeta && (
          <span className="ml-auto shrink-0 border border-[#fde047]/60 bg-[#fde047]/15 px-1 py-0 text-[9px] text-[#fde047]">
            {reasonBadge}
          </span>
        )}
      </div>

      {/* One-click stage correction bar right next to the cursor after Ctrl-selection */}
      {captureMeta && (otherStages.length > 0 || onUndoCapture) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-white/15 pt-1.5 text-[10px]">
          {otherStages.length > 0 && (
            <>
              <span className="text-[#cbd5e1]">改至:</span>
              {otherStages.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReassignStage?.(
                      captureMeta.stageId,
                      target.id,
                      captureMeta.itemId,
                    );
                  }}
                  className="border border-[#fde047]/70 bg-[#fffdf5] px-1.5 py-0.5 text-[10px] font-bold text-[#231942] hover:bg-[#fde047]"
                >
                  {target.title}
                </button>
              ))}
            </>
          )}

          {onUndoCapture && (
            <button
              type="button"
              title="撤销刚才的划词捕获"
              onClick={(e) => {
                e.stopPropagation();
                onUndoCapture(captureMeta.stageId, captureMeta.itemId);
              }}
              className="ml-auto border border-[#fb7185]/80 bg-[#fb7185]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#fda4af] hover:bg-[#fb7185] hover:text-white"
            >
              撤销
            </button>
          )}
        </div>
      )}
    </div>
  );
};
