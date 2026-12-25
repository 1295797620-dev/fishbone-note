import type {
  AiConfig,
  FishboneSessionData,
  FishboneStage,
  UiPreferences,
} from '../types/fishbone';

const SESSION_PREFIX = 'fishbone_session::';
const UI_PREFS_KEY = 'fishbone_ui_prefs';
export const AI_CONFIG_KEY = 'fishbone_ai_config';

export const DEFAULT_STAGE_TITLES = ['需求定义', '方案设计', '落地执行'];

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createDefaultSessionData(sessionKey: string): FishboneSessionData {
  const stages: FishboneStage[] = DEFAULT_STAGE_TITLES.map((title, idx) => ({
    id: `stage_default_${idx + 1}`,
    title,
    items: [],
  }));

  return {
    sessionKey,
    projectTitle: '项目鱼骨图',
    stages,
    activeStageId: stages[0].id,
    updatedAt: Date.now(),
  };
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function storageGet<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        if (chrome.runtime?.lastError) {
          resolve(null);
          return;
        }
        resolve((result[key] as T | undefined) ?? null);
      });
    });
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function storageSet<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => {
        resolve();
      });
    });
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

export async function hasStoredSession(sessionKey: string): Promise<boolean> {
  const stored = await storageGet<FishboneSessionData>(`${SESSION_PREFIX}${sessionKey}`);
  return Boolean(stored && Array.isArray(stored.stages) && stored.stages.length > 0);
}

export async function loadSessionData(sessionKey: string): Promise<FishboneSessionData> {
  const stored = await storageGet<FishboneSessionData>(`${SESSION_PREFIX}${sessionKey}`);
  if (!stored || !Array.isArray(stored.stages) || stored.stages.length === 0) {
    return createDefaultSessionData(sessionKey);
  }

  const validActive = stored.stages.some((s) => s.id === stored.activeStageId)
    ? stored.activeStageId
    : stored.stages[0].id;

  return {
    sessionKey,
    projectTitle: stored.projectTitle || '项目鱼骨图',
    stages: stored.stages.map((stage) => ({
      id: stage.id,
      title: stage.title,
      items: Array.isArray(stage.items) ? stage.items : [],
    })),
    activeStageId: validActive,
    updatedAt: stored.updatedAt || Date.now(),
  };
}

export async function saveSessionData(data: FishboneSessionData): Promise<void> {
  await storageSet(`${SESSION_PREFIX}${data.sessionKey}`, {
    ...data,
    updatedAt: Date.now(),
  });
}

export function getDefaultUiPreferences(): UiPreferences {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const compactWidth = Math.min(540, Math.max(320, vw - 36));
  return {
    collapsed: false,
    panelPos: {
      x: Math.max(16, vw - compactWidth - 20),
      y: 12,
    },
    ballPos: {
      x: Math.max(16, vw - 70),
      y: 72,
    },
  };
}

export async function loadUiPreferences(): Promise<UiPreferences> {
  const defaults = getDefaultUiPreferences();
  const stored = await storageGet<Partial<UiPreferences>>(UI_PREFS_KEY);
  if (!stored) return defaults;

  return {
    collapsed: typeof stored.collapsed === 'boolean' ? stored.collapsed : defaults.collapsed,
    panelPos:
      stored.panelPos && typeof stored.panelPos.x === 'number' && typeof stored.panelPos.y === 'number'
        ? stored.panelPos
        : defaults.panelPos,
    ballPos:
      stored.ballPos && typeof stored.ballPos.x === 'number' && typeof stored.ballPos.y === 'number'
        ? stored.ballPos
        : defaults.ballPos,
  };
}

export async function saveUiPreferences(prefs: UiPreferences): Promise<void> {
  await storageSet(UI_PREFS_KEY, prefs);
}

export async function resetUiPreferences(): Promise<UiPreferences> {
  const defaults = getDefaultUiPreferences();
  await saveUiPreferences(defaults);
  return defaults;
}

export function getDefaultAiConfig(): AiConfig {
  return {
    provider: 'openai',
    apiBaseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    modelName: 'gpt-4o-mini',
    autoExtractStages: false,
  };
}

export async function loadAiConfig(): Promise<AiConfig> {
  const defaults = getDefaultAiConfig();
  const stored = await storageGet<Partial<AiConfig>>(AI_CONFIG_KEY);
  if (!stored) return defaults;

  return {
    provider: stored.provider === 'gemini' ? 'gemini' : 'openai',
    apiBaseUrl:
      typeof stored.apiBaseUrl === 'string' && stored.apiBaseUrl.trim()
        ? stored.apiBaseUrl.trim()
        : defaults.apiBaseUrl,
    apiKey: typeof stored.apiKey === 'string' ? stored.apiKey.trim() : '',
    modelName:
      typeof stored.modelName === 'string' && stored.modelName.trim()
        ? stored.modelName.trim()
        : defaults.modelName,
    autoExtractStages: Boolean(stored.autoExtractStages),
  };
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  await storageSet<AiConfig>(AI_CONFIG_KEY, {
    provider: config.provider === 'gemini' ? 'gemini' : 'openai',
    apiBaseUrl: config.apiBaseUrl.trim(),
    apiKey: config.apiKey.trim(),
    modelName: config.modelName.trim(),
    autoExtractStages: Boolean(config.autoExtractStages),
  });
}
