import type {
  AiConfig,
  AiReportResult,
  AiStagesExtractionResult,
  BackgroundRequest,
  BackgroundResponse,
  ChatMessage,
  FishboneSessionData,
} from '../types/fishbone';

const AI_CONFIG_KEY = 'fishbone_ai_config';
const SESSION_PREFIX = 'fishbone_session::';
const LAST_PRUNE_KEY = 'fishbone_last_prune_at';
const SESSION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 12 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 65000;

async function pruneExpiredSessionsInBackground(force: boolean = false): Promise<void> {
  try {
    const now = Date.now();
    const allItems = await new Promise<Record<string, unknown>>((resolve) => {
      chrome.storage.local.get(null, (items) => {
        if (chrome.runtime?.lastError || !items) {
          resolve({});
          return;
        }
        resolve(items as Record<string, unknown>);
      });
    });

    if (!force) {
      const lastPruned = allItems[LAST_PRUNE_KEY];
      if (typeof lastPruned === 'number' && now - lastPruned < PRUNE_INTERVAL_MS) {
        return;
      }
    }

    const expiredKeys: string[] = [];
    for (const [key, value] of Object.entries(allItems)) {
      if (!key.startsWith(SESSION_PREFIX)) continue;
      if (!value || typeof value !== 'object') continue;
      const updatedAt = (value as { updatedAt?: unknown }).updatedAt;
      if (typeof updatedAt === 'number' && updatedAt > 0 && now - updatedAt > SESSION_RETENTION_MS) {
        expiredKeys.push(key);
      }
    }

    if (expiredKeys.length > 0) {
      await new Promise<void>((resolve) => {
        chrome.storage.local.remove(expiredKeys, () => resolve());
      });
    }

    await new Promise<void>((resolve) => {
      chrome.storage.local.set({ [LAST_PRUNE_KEY]: now }, () => resolve());
    });
  } catch {
    // Ignore storage cleanup errors in background worker
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void pruneExpiredSessionsInBackground(true);
});

chrome.runtime.onStartup.addListener(() => {
  void pruneExpiredSessionsInBackground(false);
});

// Lightweight throttled check whenever the service worker wakes up
void pruneExpiredSessionsInBackground(false);

function normalizeProvider(raw: unknown): AiConfig['provider'] {
  if (raw === 'deepseek' || raw === 'gemini' || raw === 'openai' || raw === 'custom') {
    return raw;
  }
  return 'deepseek';
}

function getProviderDefaults(provider: AiConfig['provider']): {
  baseUrl: string;
  modelName: string;
} {
  switch (provider) {
    case 'deepseek':
      return {
        baseUrl: 'https://api.deepseek.com/v1',
        modelName: 'deepseek-chat',
      };
    case 'gemini':
      return {
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        modelName: 'gemini-2.0-flash',
      };
    case 'openai':
      return {
        baseUrl: 'https://api.openai.com/v1',
        modelName: 'gpt-4o-mini',
      };
    case 'custom':
    default:
      return {
        baseUrl: '',
        modelName: '',
      };
  }
}

async function readAiConfigFromStorage(): Promise<AiConfig> {
  return new Promise((resolve) => {
    chrome.storage.local.get([AI_CONFIG_KEY], (result) => {
      const stored = (result[AI_CONFIG_KEY] as Partial<AiConfig> | undefined) ?? {};
      const provider = normalizeProvider(stored.provider);
      const defaults = getProviderDefaults(provider);

      resolve({
        provider,
        apiBaseUrl:
          typeof stored.apiBaseUrl === 'string' && stored.apiBaseUrl.trim()
            ? stored.apiBaseUrl.trim()
            : defaults.baseUrl,
        apiKey: typeof stored.apiKey === 'string' ? stored.apiKey.trim() : '',
        modelName:
          typeof stored.modelName === 'string' && stored.modelName.trim()
            ? stored.modelName.trim()
            : defaults.modelName,
        autoExtractStages: Boolean(stored.autoExtractStages),
      });
    });
  });
}

function formatConversationTranscript(messages: ChatMessage[]): string {
  if (messages.length === 0) {
    return '（当前页面暂未读取到对话文本，请重点参考下方鱼骨图已有节点与用户划词记录）';
  }
  return messages
    .map((m, i) => `[${i + 1}] ${m.role === 'user' ? 'User' : 'Assistant'}:\n${m.text}`)
    .join('\n\n---\n\n');
}

function formatExistingFishbone(data: FishboneSessionData): string {
  return JSON.stringify(
    {
      projectTitle: data.projectTitle,
      stages: data.stages.map((s) => ({
        title: s.title,
        items: s.items.map((item) => ({
          id: item.id,
          text: item.text,
          currentStageTitle: s.title,
          ...(item.sourceHeading ? { sourceHeading: item.sourceHeading } : {}),
          ...(item.userAssigned ? { userAssigned: true } : {}),
        })),
      })),
    },
    null,
    2,
  );
}

function extractJsonObject<T>(rawText: string): T {
  // Strip UTF-8 BOM and optional <think>...</think> reasoning blocks (e.g. deepseek-reasoner)
  const cleaned = rawText
    .replace(/^\uFEFF/, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();

  if (!cleaned) {
    throw new Error('模型返回内容为空，请重试');
  }

  // 1. Direct parse
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // continue
  }

  // 2. Markdown ```json ... ``` or ``` ... ``` fenced code block cleanup
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null = fenceRegex.exec(cleaned);
  while (match !== null) {
    const block = match[1]?.trim();
    if (block) {
      try {
        return JSON.parse(block) as T;
      } catch {
        // try next block or fallback
      }
    }
    match = fenceRegex.exec(cleaned);
  }

  // 3. Strip dangling leading/trailing markdown fences if model truncated closing ```
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch {
    // continue
  }

  // 4. Outer-most braces fallback
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as T;
    } catch {
      // fall through
    }
  }

  throw new Error('模型返回格式非有效 JSON，请更换支持 JSON 输出的模型或重试');
}

function buildFriendlyHttpError(status: number, bodyText: string): string {
  const snippet = bodyText.replace(/\s+/g, ' ').slice(0, 180);
  if (status === 401 || status === 403) {
    return `API 鉴权失败 (HTTP ${status})，请检查 API Key 是否正确或有效`;
  }
  if (status === 404) {
    return `接口地址或模型名称不存在 (HTTP 404)，请检查 Base URL 与 Model Name`;
  }
  if (status === 429) {
    return `API 请求频率超限或余额不足 (HTTP 429)，请稍后重试`;
  }
  if (status >= 500) {
    return `模型服务端异常 (HTTP ${status})，请稍后重试`;
  }
  return `模型接口请求失败 (HTTP ${status})${snippet ? `: ${snippet}` : ''}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('模型请求超时（超过 65 秒），请检查网络或更换响应更快的模型');
    }
    throw new Error(
      `网络请求失败：${err instanceof Error ? err.message : '请检查 API Base URL 与网络连接'}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

function resolveOpenAiEndpoint(baseUrl: string): string {
  // Trim trailing slashes and collapse any accidental duplicate /v1/v1 segments
  const clean = baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/(\/v1){2,}(?=\/|$)/gi, '/v1');

  if (/\/chat\/completions$/i.test(clean)) {
    return clean;
  }
  return `${clean}/chat/completions`;
}

function resolveGeminiEndpoint(baseUrl: string, modelName: string, apiKey: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  const normalizedModel = modelName.replace(/^models\//, '');
  if (clean.includes(':generateContent')) {
    const sep = clean.includes('?') ? '&' : '?';
    return clean.includes('key=') ? clean : `${clean}${sep}key=${encodeURIComponent(apiKey)}`;
  }
  return `${clean}/models/${encodeURIComponent(normalizedModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

async function callModelJson<T>(
  config: AiConfig,
  systemPrompt: string,
  userPrompt: string,
): Promise<T> {
  if (!config.apiKey) {
    throw new Error('尚未配置 API Key，请先点击鱼头旁的设置图标完成配置');
  }
  if (!config.apiBaseUrl) {
    throw new Error('尚未配置 API Base URL，请检查设置');
  }
  if (!config.modelName) {
    throw new Error('尚未配置 Model Name，请检查设置');
  }

  const isGeminiNative =
    config.provider === 'gemini' ||
    (config.apiBaseUrl.includes('generativelanguage.googleapis.com') &&
      !config.apiBaseUrl.includes('/openai'));

  if (isGeminiNative) {
    const endpoint = resolveGeminiEndpoint(
      config.apiBaseUrl,
      config.modelName,
      config.apiKey,
    );
    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
        },
      }),
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(buildFriendlyHttpError(res.status, text));
    }

    let parsedResp: {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    try {
      parsedResp = JSON.parse(text);
    } catch {
      throw new Error('Gemini API 响应体解析失败');
    }

    const content =
      parsedResp.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('') ?? '';
    return extractJsonObject<T>(content);
  }

  // OpenAI-compatible protocol (DeepSeek / OpenAI / Qwen / OpenRouter / Custom / Ollama etc.)
  const endpoint = resolveOpenAiEndpoint(config.apiBaseUrl);
  const isReasonerModel = /reasoner|\bo1\b|\bo3\b/i.test(config.modelName);

  const makeOpenAiRequest = async (useResponseFormat: boolean) => {
    const body: Record<string, unknown> = {
      model: config.modelName,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    };
    if (!isReasonerModel) {
      body.temperature = 0.25;
    }
    if (useResponseFormat && !isReasonerModel) {
      body.response_format = { type: 'json_object' };
    }

    return fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
    });
  };

  let res = await makeOpenAiRequest(!isReasonerModel);
  let bodyText = await res.text();

  // Some OpenAI-compatible endpoints or models reject `response_format: json_object` with 400
  if (!isReasonerModel && res.status === 400 && /response_format|json_object/i.test(bodyText)) {
    res = await makeOpenAiRequest(false);
    bodyText = await res.text();
  }

  if (!res.ok) {
    throw new Error(buildFriendlyHttpError(res.status, bodyText));
  }

  let parsedResp: {
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> };
    }>;
  };
  try {
    parsedResp = JSON.parse(bodyText);
  } catch {
    throw new Error('OpenAI 兼容接口响应体解析失败');
  }

  const rawContent = parsedResp.choices?.[0]?.message?.content;
  const content =
    typeof rawContent === 'string'
      ? rawContent
      : Array.isArray(rawContent)
        ? rawContent.map((part) => part.text ?? '').join('')
        : '';

  return extractJsonObject<T>(content);
}

async function handleExtractStages(
  messages: ChatMessage[],
  currentData: FishboneSessionData,
): Promise<AiStagesExtractionResult> {
  const config = await readAiConfigFromStorage();

  const systemPrompt = [
    '你是一个资深项目结构分析助手，负责把用户与 AI 的讨论梳理成清晰的「鱼骨图项目阶段」。',
    '你必须只返回严格合法的 JSON 对象，不要包含任何额外的解释、前缀或 Markdown 注释。',
    '输出 JSON Schema：',
    '{',
    '  "projectTitle": "简洁的项目主题名称（4-14个中文字）",',
    '  "stages": [',
    '    { "title": "阶段名称（3-8个中文字）", "itemIds": ["已有的用户划词条目ID"] }',
    '  ]',
    '}',
    '严格约束：',
    '1. 阶段数量控制在 3 到 6 个，按项目推进或逻辑层次先后排序，名称精炼专业。',
    '2. 必须完整保留已有鱼骨图中的每一条用户划词（按其原始 id 分配到最契合的阶段的 itemIds 数组中），严禁丢弃、篡改或编造 id。',
    '3. 归类每条划词时，务必综合判断其 text 语义、所属上下文标题 sourceHeading 以及在聊天记录中的位置，精准归入真正对应的阶段，切忌全部堆入第一个阶段；若某条划词标注了 userAssigned: true，请优先尊重用户手动归类（放入与 currentStageTitle 语义最一致的阶段）。',
    '4. 若对话尚未展开，则结合已有阶段给出合理微调。',
  ].join('\n');

  const userPrompt = [
    '## 当前已有鱼骨图（含用户手动划词收集的分支 ID 与文本）',
    formatExistingFishbone(currentData),
    '',
    '## 当前聊天记录',
    formatConversationTranscript(messages),
  ].join('\n');

  const raw = await callModelJson<Partial<AiStagesExtractionResult>>(
    config,
    systemPrompt,
    userPrompt,
  );

  const stages = Array.isArray(raw.stages)
    ? raw.stages
        .map((s) => ({
          title: typeof s?.title === 'string' ? s.title.trim() : '',
          itemIds: Array.isArray(s?.itemIds)
            ? s.itemIds.filter((id): id is string => typeof id === 'string')
            : [],
        }))
        .filter((s) => s.title.length > 0)
    : [];

  if (stages.length === 0) {
    throw new Error('模型未能识别出有效的项目阶段，请确认对话已有足够内容后重试');
  }

  return {
    projectTitle:
      typeof raw.projectTitle === 'string' && raw.projectTitle.trim()
        ? raw.projectTitle.trim()
        : currentData.projectTitle,
    stages,
  };
}

async function handleGenerateReport(
  messages: ChatMessage[],
  currentData: FishboneSessionData,
): Promise<AiReportResult> {
  const config = await readAiConfigFromStorage();

  const systemPrompt = [
    '你是一位资深项目顾问与技术文档专家，负责根据聊天讨论记录、鱼骨图阶段以及用户重点划词收集的灵感，输出一份用于直接排版生成 Word (.docx) 文档的结构化项目总结报告。',
    '你必须只返回严格合法的 JSON 对象，不要包含任何额外的解释、前缀或 Markdown 注释。',
    '输出 JSON Schema：',
    '{',
    '  "reportTitle": "专业清晰的报告主标题",',
    '  "backgroundAndGoals": ["项目背景与核心目标段落1", "段落2"],',
    '  "stageConclusions": [',
    '    {',
    '      "stageTitle": "阶段名称",',
    '      "summary": "该阶段的核心结论（1-2句凝练概括）",',
    '      "keyPoints": ["关键要点1", "关键要点2", "关键要点3"]',
    '    }',
    '  ],',
    '  "highlightedInsights": [',
    '    {',
    '      "stageTitle": "所属阶段名称",',
    '      "quote": "原样保留用户通过 Ctrl 划词收集的原句文本",',
    '      "insight": "结合讨论上下文对该划词要点的深化解读、风险提醒或落地建议"',
    '    }',
    '  ],',
    '  "actionPlan": [',
    '    {',
    '      "priority": "P0 或 P1 或 P2",',
    '      "task": "具体可执行的下一步行动任务",',
    '      "stageOrOwner": "对应项目阶段或建议负责角色",',
    '      "deliverable": "明确可验收的预期交付物"',
    '    }',
    '  ]',
    '}',
    '严格约束：',
    '1. 全部内容使用清晰专业的中文（保留必要英文专业术语）。',
    '2. stageConclusions 应覆盖鱼骨图中的所有主要阶段。',
    '3. highlightedInsights 必须忠实保留用户划词原句（quote 字段），并给出高质量建议。若用户暂无划词，则从对话中提炼 2-3 条关键洞察并在 quote 标注核心原话。',
    '4. actionPlan 给出 3-6 条按优先级排序的具体可执行任务。',
  ].join('\n');

  const userPrompt = [
    '## 鱼骨图阶段与用户 Ctrl 划词收集的关键分支',
    formatExistingFishbone(currentData),
    '',
    '## 当前对话聊天记录',
    formatConversationTranscript(messages),
  ].join('\n');

  const raw = await callModelJson<Partial<AiReportResult>>(
    config,
    systemPrompt,
    userPrompt,
  );

  const reportTitle =
    typeof raw.reportTitle === 'string' && raw.reportTitle.trim()
      ? raw.reportTitle.trim()
      : `${currentData.projectTitle || '项目'}总结报告`;

  const backgroundAndGoals = Array.isArray(raw.backgroundAndGoals)
    ? raw.backgroundAndGoals
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim())
    : ['本次讨论围绕核心项目目标与阶段推进路径展开，以下为综合聊天上下文与鱼骨图记录生成的结构化总结。'];

  const stageConclusions = Array.isArray(raw.stageConclusions)
    ? raw.stageConclusions
        .filter((s) => s && typeof s.stageTitle === 'string' && s.stageTitle.trim())
        .map((s) => ({
          stageTitle: s.stageTitle.trim(),
          summary: typeof s.summary === 'string' ? s.summary.trim() : '',
          keyPoints: Array.isArray(s.keyPoints)
            ? s.keyPoints
                .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
                .map((k) => k.trim())
            : [],
        }))
    : [];

  const highlightedInsights = Array.isArray(raw.highlightedInsights)
    ? raw.highlightedInsights
        .filter((h) => h && typeof h.quote === 'string' && h.quote.trim())
        .map((h) => ({
          stageTitle:
            typeof h.stageTitle === 'string' && h.stageTitle.trim()
              ? h.stageTitle.trim()
              : '未分类阶段',
          quote: h.quote.trim(),
          insight: typeof h.insight === 'string' ? h.insight.trim() : '',
        }))
    : [];

  const actionPlan = Array.isArray(raw.actionPlan)
    ? raw.actionPlan
        .filter((a) => a && typeof a.task === 'string' && a.task.trim())
        .map((a) => ({
          priority:
            typeof a.priority === 'string' && a.priority.trim()
              ? a.priority.trim()
              : 'P1',
          task: a.task.trim(),
          stageOrOwner:
            typeof a.stageOrOwner === 'string' && a.stageOrOwner.trim()
              ? a.stageOrOwner.trim()
              : '待分配',
          deliverable:
            typeof a.deliverable === 'string' && a.deliverable.trim()
              ? a.deliverable.trim()
              : '阶段性文档/验证结果',
        }))
    : [];

  return {
    reportTitle,
    backgroundAndGoals,
    stageConclusions,
    highlightedInsights,
    actionPlan,
  };
}

chrome.runtime.onMessage.addListener(
  (
    request: BackgroundRequest,
    _sender,
    sendResponse: (response: BackgroundResponse) => void,
  ) => {
    if (!request || typeof request !== 'object' || !('type' in request)) {
      return false;
    }

    if (request.type === 'AI_EXTRACT_STAGES') {
      void handleExtractStages(
        request.payload.messages,
        request.payload.currentData,
      )
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'AI 识别阶段失败',
          }),
        );
      return true;
    }

    if (request.type === 'AI_GENERATE_REPORT') {
      void handleGenerateReport(
        request.payload.messages,
        request.payload.currentData,
      )
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '生成项目总结失败',
          }),
        );
      return true;
    }

    return false;
  },
);
