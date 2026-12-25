import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X, Check } from 'lucide-react';
import type { AiConfig, AiProviderFormat } from '../../types/fishbone';

interface SettingsPopoverProps {
  config: AiConfig;
  onSave: (next: AiConfig) => void;
  onClose: () => void;
}

interface ProviderPresetMeta {
  label: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  basePlaceholder: string;
  modelPlaceholder: string;
  keyPlaceholder: string;
}

const PROVIDER_PRESETS: Record<AiProviderFormat, ProviderPresetMeta> = {
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    basePlaceholder: 'https://api.deepseek.com/v1',
    modelPlaceholder: 'deepseek-chat 或 deepseek-reasoner',
    keyPlaceholder: 'sk-... (DeepSeek API Key)',
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.0-flash',
    suggestedModels: ['gemini-2.0-flash', 'gemini-2.5-flash'],
    basePlaceholder: 'https://generativelanguage.googleapis.com/v1beta',
    modelPlaceholder: 'gemini-2.0-flash / gemini-2.5-flash',
    keyPlaceholder: 'AIza... (Gemini API Key)',
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o'],
    basePlaceholder: 'https://api.openai.com/v1',
    modelPlaceholder: 'gpt-4o-mini / gpt-4o',
    keyPlaceholder: 'sk-... (OpenAI API Key)',
  },
  custom: {
    label: '自定义 (Custom)',
    baseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    basePlaceholder: 'https://your-endpoint.com/v1 (OpenAI 兼容)',
    modelPlaceholder: '输入自定义模型名称',
    keyPlaceholder: '输入对应接口的 API Key',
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

  const handleProviderChange = (nextProvider: AiProviderFormat) => {
    setProvider(nextProvider);
    if (nextProvider !== 'custom') {
      const nextPreset = PROVIDER_PRESETS[nextProvider];
      setApiBaseUrl(nextPreset.baseUrl);
      setModelName(nextPreset.defaultModel);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = PROVIDER_PRESETS[provider];
    onSave({
      provider,
      apiBaseUrl: apiBaseUrl.trim() || preset.baseUrl,
      apiKey: apiKey.trim(),
      modelName: modelName.trim() || preset.defaultModel,
      autoExtractStages,
    });
    onClose();
  };

  const preset = PROVIDER_PRESETS[provider];

  return (
    <div
      data-no-drag="true"
      onClick={(e) => e.stopPropagation()}
      className="px-card pointer-events-auto absolute right-0 top-full z-50 mt-2 w-[288px] bg-[#fffdf5] p-2.5 text-[11px] text-[#231942]"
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
        {/* Provider Preset Dropdown */}
        <div>
          <label className="mb-0.5 block text-[10px] font-bold text-[#475569]">
            服务商预设 (Provider)
          </label>
          <select
            value={provider}
            onChange={(e) =>
              handleProviderChange(e.target.value as AiProviderFormat)
            }
            className="w-full cursor-pointer border-2 border-[#231942] bg-[#e0f2fe] px-1.5 py-1 text-[11px] font-bold text-[#231942] outline-none focus:bg-[#bae6fd]"
          >
            <option value="deepseek">DeepSeek</option>
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="custom">自定义 (Custom)</option>
          </select>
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
              placeholder={preset.keyPlaceholder}
              className="w-full border-2 border-[#231942] bg-white py-1 pl-1.5 pr-7 text-[11px] text-[#231942] outline-none focus:bg-[#f0f9ff]"
            />
            <button
              type="button"
              title={showKey ? '隐藏密钥' : '显示密钥'}
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-1.5 text-[#64748b] hover:text-[#231942]"
            >
              {showKey ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Model Name + Quick Preset Pills (e.g. deepseek-chat / deepseek-reasoner) */}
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
          {preset.suggestedModels.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {preset.suggestedModels.map((m) => {
                const selected = modelName.trim() === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModelName(m)}
                    className={`border border-[#231942] px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                      selected
                        ? 'bg-[#fb7185] text-white'
                        : 'bg-[#fffdf5] text-[#231942] hover:bg-[#fde047]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          )}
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
