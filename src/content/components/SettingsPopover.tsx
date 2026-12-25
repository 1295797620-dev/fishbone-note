import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X, Check } from 'lucide-react';
import type { AiConfig, AiProviderFormat } from '../../types/fishbone';

interface SettingsPopoverProps {
  config: AiConfig;
  onSave: (next: AiConfig) => void;
  onClose: () => void;
}

const PROVIDER_DEFAULTS: Record<
  AiProviderFormat,
  { baseUrl: string; modelName: string; basePlaceholder: string; modelPlaceholder: string }
> = {
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    modelName: 'gpt-4o-mini',
    basePlaceholder: 'https://api.openai.com/v1 或 DeepSeek/中转地址',
    modelPlaceholder: 'gpt-4o-mini / deepseek-chat',
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    modelName: 'gemini-2.0-flash',
    basePlaceholder: 'https://generativelanguage.googleapis.com/v1beta',
    modelPlaceholder: 'gemini-2.0-flash / gemini-2.5-flash',
  },
};

export const SettingsPopover: React.FC<SettingsPopoverProps> = ({
  config,
  onSave,
  onClose,
}) => {
  const [provider, setProvider] = useState<AiProviderFormat>(config.provider);
  const [apiBaseUrl, setApiBaseUrl] = useState(config.apiBaseUrl);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [modelName, setModelName] = useState(config.modelName);
  const [autoExtractStages, setAutoExtractStages] = useState(config.autoExtractStages);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleProviderSwitch = (nextProvider: AiProviderFormat) => {
    if (nextProvider === provider) return;
    const prevDefaults = PROVIDER_DEFAULTS[provider];
    const nextDefaults = PROVIDER_DEFAULTS[nextProvider];

    if (!apiBaseUrl.trim() || apiBaseUrl.trim() === prevDefaults.baseUrl) {
      setApiBaseUrl(nextDefaults.baseUrl);
    }
    if (!modelName.trim() || modelName.trim() === prevDefaults.modelName) {
      setModelName(nextDefaults.modelName);
    }
    setProvider(nextProvider);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fallback = PROVIDER_DEFAULTS[provider];
    onSave({
      provider,
      apiBaseUrl: apiBaseUrl.trim() || fallback.baseUrl,
      apiKey: apiKey.trim(),
      modelName: modelName.trim() || fallback.modelName,
      autoExtractStages,
    });
    onClose();
  };

  const preset = PROVIDER_DEFAULTS[provider];

  return (
    <div
      data-no-drag="true"
      onClick={(e) => e.stopPropagation()}
      className="px-card pointer-events-auto absolute right-0 top-full z-50 mt-2 w-[280px] bg-[#fffdf5] p-2.5 text-[11px] text-[#231942]"
    >
      <div className="flex items-center justify-between border-b-2 border-[#231942] pb-1.5">
        <span className="font-bold tracking-tight text-[#231942]">
          ★ AI 模型配置
        </span>
        <button
          type="button"
          title="关闭设置"
          onClick={onClose}
          className="p-0.5 text-[#64748b] hover:text-[#231942]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-2 space-y-2">
        {/* Protocol Selector */}
        <div>
          <label className="mb-1 block text-[10px] font-bold text-[#475569]">
            接口格式
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleProviderSwitch('openai')}
              className={`border-2 border-[#231942] py-1 text-[10px] font-bold transition-colors ${
                provider === 'openai'
                  ? 'bg-[#38bdf8] text-[#231942]'
                  : 'bg-white text-[#475569] hover:bg-[#e0f2fe]'
              }`}
            >
              OpenAI 兼容
            </button>
            <button
              type="button"
              onClick={() => handleProviderSwitch('gemini')}
              className={`border-2 border-[#231942] py-1 text-[10px] font-bold transition-colors ${
                provider === 'gemini'
                  ? 'bg-[#38bdf8] text-[#231942]'
                  : 'bg-white text-[#475569] hover:bg-[#e0f2fe]'
              }`}
            >
              Gemini 原生
            </button>
          </div>
        </div>

        {/* API Base URL */}
        <div>
          <label className="mb-0.5 block text-[10px] font-bold text-[#475569]">
            API Base URL
          </label>
          <input
            type="text"
            value={apiBaseUrl}
            onChange={(e) => setApiBaseUrl(e.target.value)}
            placeholder={preset.basePlaceholder}
            className="w-full border-2 border-[#231942] bg-white px-1.5 py-1 text-[11px] text-[#231942] outline-none focus:bg-[#f0f9ff]"
          />
        </div>

        {/* API Key */}
        <div>
          <label className="mb-0.5 block text-[10px] font-bold text-[#475569]">
            API Key（仅存于本地浏览器）
          </label>
          <div className="relative flex items-center">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-... 或 AIza..."
              className="w-full border-2 border-[#231942] bg-white py-1 pl-1.5 pr-7 text-[11px] text-[#231942] outline-none focus:bg-[#f0f9ff]"
            />
            <button
              type="button"
              title={showKey ? '隐藏密钥' : '显示密钥'}
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-1.5 text-[#64748b] hover:text-[#231942]"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Model Name */}
        <div>
          <label className="mb-0.5 block text-[10px] font-bold text-[#475569]">
            Model Name
          </label>
          <input
            type="text"
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            placeholder={preset.modelPlaceholder}
            className="w-full border-2 border-[#231942] bg-white px-1.5 py-1 text-[11px] text-[#231942] outline-none focus:bg-[#f0f9ff]"
          />
        </div>

        {/* Optional Auto Extract Toggle */}
        <label className="flex cursor-pointer items-center gap-1.5 border border-[#231942]/30 bg-[#f8fafc] px-2 py-1.5">
          <input
            type="checkbox"
            checked={autoExtractStages}
            onChange={(e) => setAutoExtractStages(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#fb7185]"
          />
          <span className="text-[10px] font-bold text-[#231942]">
            对话更新后自动防抖识别阶段（6s）
          </span>
        </label>

        {/* Actions */}
        <div className="flex items-center justify-end gap-1.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-btn bg-white px-2 py-1 text-[10px] font-bold text-[#475569]"
          >
            取消
          </button>
          <button
            type="submit"
            className="px-btn flex items-center gap-1 bg-[#fde047] px-2.5 py-1 text-[10px] font-bold text-[#231942]"
          >
            <Check className="h-3 w-3" />
            <span>保存配置</span>
          </button>
        </div>
      </form>
    </div>
  );
};
