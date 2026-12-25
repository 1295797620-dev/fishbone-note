import React, { useState } from 'react';
import { RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { resetUiPreferences } from '../utils/storage';

export const Popup: React.FC = () => {
  const [resetDone, setResetDone] = useState(false);

  const handleResetLayout = async () => {
    await resetUiPreferences();
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 2000);
  };

  return (
    <div className="w-[300px] bg-white p-4 text-slate-800">
      <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-sky-700 text-white shadow-sm">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="12" x2="19" y2="12" />
            <polyline points="17,8 21,12 17,16" />
            <line x1="8" y1="12" x2="5" y2="7" />
            <line x1="8" y1="12" x2="5" y2="17" />
            <line x1="13" y1="12" x2="10" y2="7" />
            <line x1="13" y1="12" x2="10" y2="17" />
          </svg>
        </div>
        <div>
          <h1 className="text-sm font-bold text-slate-900">Fishbone Note</h1>
          <p className="text-[11px] text-slate-500">ChatGPT & Gemini 鱼骨图灵感助手</p>
        </div>
      </div>

      <div className="mt-3 space-y-2.5 text-xs text-slate-600">
        <div className="rounded-lg border border-teal-100 bg-teal-50/70 p-2.5">
          <div className="font-semibold text-teal-900">支持站点</div>
          <div className="mt-1 flex gap-1.5 text-[11px]">
            <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-700 shadow-sm">
              chatgpt.com
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-700 shadow-sm">
              gemini.google.com
            </span>
          </div>
        </div>

        <ul className="space-y-1.5 text-[11px] leading-relaxed">
          <li className="flex items-start gap-1.5">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>
              按住 <strong className="text-slate-800">Shift</strong> 并在对话中划词，自动添加到当前激活阶段。
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>支持拖拽鱼刺跨阶段移动，所有记录按对话 URL 自动隔离持久化。</span>
          </li>
          <li className="flex items-start gap-1.5">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>点击「导出给 AI 总结」自动复制并尝试填入聊天输入框。</span>
          </li>
        </ul>

        <button
          type="button"
          onClick={() => void handleResetLayout()}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
        >
          {resetDone ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
              <span>已重置悬浮面板位置并展开</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置悬浮面板位置 / 展开视图</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
