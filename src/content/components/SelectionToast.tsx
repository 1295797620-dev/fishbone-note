import React from 'react';
import type { ToastMessage } from '../../types/fishbone';
import { PixelStarIcon } from './PixelArt';

interface SelectionToastProps {
  toast: ToastMessage | null;
}

export const SelectionToast: React.FC<SelectionToastProps> = ({ toast }) => {
  if (!toast) return null;

  const hasCoords = typeof toast.x === 'number' && typeof toast.y === 'number';
  const clampedX = hasCoords
    ? Math.min(Math.max(16, (toast.x as number) + 12), window.innerWidth - 260)
    : undefined;
  const clampedY = hasCoords
    ? Math.min(Math.max(16, (toast.y as number) - 42), window.innerHeight - 52)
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

  return (
    <div
      style={style}
      className={`fb-toast-animate pointer-events-none fixed z-[2147483647] flex max-w-[310px] items-center gap-2 border-2 px-2.5 py-1.5 text-[11px] font-bold shadow-[3px_3px_0_#0f172a] ${palette}`}
    >
      <PixelStarIcon className="h-3.5 w-3.5 shrink-0" />
      <span className="leading-snug">{toast.text}</span>
    </div>
  );
};
