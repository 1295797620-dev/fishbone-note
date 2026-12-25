import React, { useState } from 'react';
import { RotateCcw, CheckCircle2 } from 'lucide-react';
import { resetUiPreferences } from '../utils/storage';
import { PixelFishHead, PixelStarIcon } from '../content/components/PixelArt';

export const Popup: React.FC = () => {
  const [resetDone, setResetDone] = useState(false);

  const handleResetLayout = async () => {
    await resetUiPreferences();
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 2000);
  };

  return (
    <div
      className="w-[312px] bg-[#fffdf5] p-3.5 text-[#231942]"
      style={{
        fontFamily:
          '"Consolas", "Courier New", "PingFang SC", "Microsoft YaHei", monospace, sans-serif',
      }}
    >
      <div className="flex items-center gap-2.5 border-b-2 border-[#231942] pb-2.5">
        <div className="flex h-10 w-10 items-center justify-center border-2 border-[#231942] bg-[#e0f2fe] shadow-[2px_2px_0_#231942]">
          <PixelFishHead className="h-7 w-9" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-[#231942]">
            Fishbone Note <span className="text-[10px] text-[#0284c7]">v0.2</span>
          </h1>
          <p className="text-[11px] text-[#475569]">像素动漫风 · 一聊一图 & Word 报告</p>
        </div>
      </div>

      <div className="mt-3 space-y-2.5 text-xs">
        <div className="border-2 border-[#231942] bg-[#e0f2fe] p-2 shadow-[2px_2px_0_#231942]">
          <div className="text-[11px] font-bold text-[#231942]">支持站点（按会话 ID 自动隔离）</div>
          <div className="mt-1 flex gap-1.5 text-[11px]">
            <span className="border border-[#231942] bg-[#fffdf5] px-1.5 py-0.5 font-bold text-[#231942]">
              chatgpt.com
            </span>
            <span className="border border-[#231942] bg-[#fffdf5] px-1.5 py-0.5 font-bold text-[#231942]">
              gemini.google.com
            </span>
          </div>
        </div>

        <ul className="space-y-1.5 text-[11px] leading-relaxed text-[#334155]">
          <li className="flex items-start gap-1.5">
            <PixelStarIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              按{' '}
              <strong className="border border-[#231942] bg-[#bae6fd] px-1 text-[#231942]">
                Ctrl + M
              </strong>{' '}
              一键召唤或关闭鱼骨图，关闭后完全释放页面性能零卡顿。
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <PixelStarIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              按住{' '}
              <strong className="border border-[#231942] bg-[#fde047] px-1 text-[#231942]">
                Ctrl
              </strong>{' '}
              鼠标划词，智能匹配所属阶段，且弹窗支持一键纠偏改阶段。
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <PixelStarIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              点鱼头旁 <strong>设置齿轮</strong> 配置 DeepSeek / Gemini / OpenAI，一键 AI 识别阶段或导出 <code>.docx</code> 报告。
            </span>
          </li>
        </ul>

        <button
          type="button"
          onClick={() => void handleResetLayout()}
          className="mt-2 flex w-full items-center justify-center gap-1.5 border-2 border-[#231942] bg-[#fde047] px-3 py-1.5 text-xs font-bold text-[#231942] shadow-[2px_2px_0_#231942] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:bg-[#fef08a]"
        >
          {resetDone ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803d]" />
              <span>已召唤并重置像素鱼骨图位置</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>召唤鱼骨图 / 重置默认位置</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
