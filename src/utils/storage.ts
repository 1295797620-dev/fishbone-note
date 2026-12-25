import type {
  AiConfig,
  FishboneSessionData,
  FishboneStage,
  UiPreferences,
} from '../types/fishbone';

const SESSION_PREFIX = 'fishbone_session::';
const UI_PREFS_KEY = 'fishbone_ui_prefs';
export const AI_CONFIG_KEY = 'fishbone_ai_config';
const LAST_PRUNE_KEY = 'fishbone_last_prune_at';

export const SESSION_RETENTION_DAYS = 30;
export const SESSION_RETENTION_MS = SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 12 * 60 * 60 * 1000;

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

async function storageRemove(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, () => {
        resolve();
      });
    });
  }

  try {
    for (const key of keys) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore fallback errors
  }
}

async function storageGetAll(): Promise<Record<string, unknown>> {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.get(null, (items) => {
        if (chrome.runtime?.lastError || !items) {
          resolve({});
          return;
        }
        resolve(items as Record<string, unknown>);
      });
    });
  }

  const all: Record<string, unknown> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const raw = window.localStorage.getItem(k);
      if (raw) {
        try {
          all[k] = JSON.parse(raw);
        } catch {
          // ignore non-json keys
        }
      }
    }
  } catch {
    // ignore
  }
  return all;
}

export async function removeSessionData(sessionKey: string): Promise<void> {
  await storageRemove([`${SESSION_PREFIX}${sessionKey}`]);
}

/**
 * Automatically deletes fishbone session records that have not been updated for over 30 days
 * to reclaim chrome.storage.local space. Strictly preserves AI config and UI preferences.
 */
export async function pruneExpiredSessions(options?: {
  force?: boolean;
  retentionMs?: number;
}): Promise<{ removedSessionKeys: string[] }> {
  const now = Date.now();
  const retentionMs = options?.retentionMs ?? SESSION_RETENTION_MS;

  if (!options?.force) {
    const lastPruned = await storageGet<number>(LAST_PRUNE_KEY);
    if (typeof lastPruned === 'number' && now - lastPruned < PRUNE_INTERVAL_MS) {
      return { removedSessionKeys: [] };
    }
  }

  const allItems = await storageGetAll();
  const expiredStorageKeys: string[] = [];
  const removedSessionKeys: string[] = [];

  for (const [storageKey, value] of Object.entries(allItems)) {
    if (!storageKey.startsWith(SESSION_PREFIX)) continue;
    if (!value || typeof value !== 'object') continue;

    const record = value as Partial<FishboneSessionData>;
    const updatedAt = typeof record.updatedAt === 'number' ? record.updatedAt : 0;

    if (updatedAt > 0 && now - updatedAt > retentionMs) {
      expiredStorageKeys.push(storageKey);
      removedSessionKeys.push(storageKey.slice(SESSION_PREFIX.length));
    }
  }

  if (expiredStorageKeys.length > 0) {
    await storageRemove(expiredStorageKeys);
    console.debug(
      `[Fishbone Note] Auto-pruned ${expiredStorageKeys.length} expired fishbone session(s) (> ${SESSION_RETENTION_DAYS} days without updates).`,
    );
  }

  await storageSet(LAST_PRUNE_KEY, now);
  return { removedSessionKeys };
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
    visible: true,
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
    visible: typeof stored.visible === 'boolean' ? stored.visible : defaults.visible,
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

function normalizeProvider(raw: unknown): AiConfig['provider'] {
  if (raw === 'deepseek' || raw === 'gemini' || raw === 'openai' || raw === 'custom') {
    return raw;
  }
  return 'deepseek';
}

export function getProviderPreset(provider: AiConfig['provider']): {
  apiBaseUrl: string;
  modelName: string;
} {
  switch (provider) {
    case 'deepseek':
      return {
        apiBaseUrl: 'https://api.deepseek.com/v1',
        modelName: 'deepseek-chat',
      };
    case 'gemini':
      return {
        apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        modelName: 'gemini-2.0-flash',
      };
    case 'openai':
      return {
        apiBaseUrl: 'https://api.openai.com/v1',
        modelName: 'gpt-4o-mini',
      };
    case 'custom':
    default:
      return {
        apiBaseUrl: '',
        modelName: '',
      };
  }
}

export function getDefaultAiConfig(): AiConfig {
  return {
    provider: 'deepseek',
    apiBaseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    modelName: 'deepseek-chat',
    autoExtractStages: false,
  };
}

export async function loadAiConfig(): Promise<AiConfig> {
  const defaults = getDefaultAiConfig();
  const stored = await storageGet<Partial<AiConfig>>(AI_CONFIG_KEY);
  if (!stored) return defaults;

  const provider = normalizeProvider(stored.provider);
  const preset = getProviderPreset(provider);

  return {
    provider,
    apiBaseUrl:
      typeof stored.apiBaseUrl === 'string' && stored.apiBaseUrl.trim()
        ? stored.apiBaseUrl.trim()
        : preset.apiBaseUrl,
    apiKey: typeof stored.apiKey === 'string' ? stored.apiKey.trim() : '',
    modelName:
      typeof stored.modelName === 'string' && stored.modelName.trim()
        ? stored.modelName.trim()
        : preset.modelName,
    autoExtractStages: Boolean(stored.autoExtractStages),
  };
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  const provider = normalizeProvider(config.provider);
  await storageSet<AiConfig>(AI_CONFIG_KEY, {
    provider,
    apiBaseUrl: config.apiBaseUrl.trim(),
    apiKey: config.apiKey.trim(),
    modelName: config.modelName.trim(),
    autoExtractStages: Boolean(config.autoExtractStages),
  });
}
