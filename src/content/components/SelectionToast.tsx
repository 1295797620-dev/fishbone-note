import React from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import type { ToastMessage } from '../../types/fishbone';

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
    ? Math.min(Math.max(16, (toast.y as number) - 44), window.innerHeight - 56)
    : undefined;

  const style: React.CSSProperties = hasCoords
    ? { left: clampedX, top: clampedY }
    : { left: '50%', top: 20, transform: 'translateX(-50%)' };

  const palette =
    toast.type === 'success'
      ? 'bg-slate-900/95 text-white border-teal-400/50'
      : toast.type === 'warning'
        ? 'bg-amber-950/95 text-amber-50 border-amber-400/60'
        : 'bg-slate-800/95 text-slate-50 border-sky-400/50';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'warning'
        ? AlertTriangle
        : Info;

  const iconColor =
    toast.type === 'success'
      ? 'text-teal-400'
      : toast.type === 'warning'
        ? 'text-amber-400'
        : 'text-sky-400';

  return (
    <div
      style={style}
      className={`fb-toast-animate pointer-events-none fixed z-[2147483647] flex max-w-[320px] items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium shadow-xl backdrop-blur-md ${palette}`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
      <span className="leading-snug">{toast.text}</span>
    </div>
  );
};
