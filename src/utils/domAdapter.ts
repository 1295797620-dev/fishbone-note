import type { ChatMessage, PlatformType } from '../types/fishbone';
import { detectPlatform } from './session';

const EXTENSION_HOST_ID = 'fishbone-note-host';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'SVG',
  'PATH',
  'BUTTON',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'MAT-ICON',
  'AUDIO',
  'VIDEO',
  'CANVAS',
]);

const BLOCK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'TR',
  'UL',
]);

const NOISE_CLASS_PATTERNS = /\b(sr-only|visually-hidden|cdk-visually-hidden|copy-button|tts-button|feedback-button)\b/i;

function isInsideExtension(node: Node): boolean {
  let curr: Node | null = node;
  while (curr) {
    if (curr instanceof HTMLElement && curr.id === EXTENSION_HOST_ID) {
      return true;
    }
    if (curr instanceof ShadowRoot) {
      curr = curr.host;
    } else {
      curr = curr.parentNode;
    }
  }
  return false;
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u200B/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isHiddenElement(el: HTMLElement): boolean {
  if (el.id === EXTENSION_HOST_ID) return true;
  if (el.hidden) return true;
  if (el.getAttribute('hidden') !== null) return true;
  if (typeof el.className === 'string' && NOISE_CLASS_PATTERNS.test(el.className)) {
    return true;
  }
  try {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return true;
    }
  } catch {
    // Ignore detached nodes
  }
  return false;
}

/**
 * Recursively extracts visible text from a live DOM subtree, piercing open Shadow DOMs
 * without calling cloneNode (which loses Shadow DOM content) and without stripping
 * [aria-hidden="true"] wrappers that may contain valid text.
 */
function extractVisibleTextDeep(root: Node): string {
  const parts: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue;
      if (value) {
        parts.push(value);
      }
      return;
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.id === EXTENSION_HOST_ID) return;
      if (SKIP_TAGS.has(el.tagName)) return;
      if (el.getAttribute('role') === 'button') return;
      if (isHiddenElement(el)) return;

      if (el.tagName === 'BR') {
        parts.push('\n');
        return;
      }

      const isBlock = BLOCK_TAGS.has(el.tagName);
      if (isBlock) parts.push('\n');

      // Pierce open Shadow DOM if present
      if (el.shadowRoot) {
        el.shadowRoot.childNodes.forEach(walk);
      }
      el.childNodes.forEach(walk);

      if (isBlock) parts.push('\n');
      return;
    }

    if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
      node.childNodes.forEach(walk);
    }
  };

  walk(root);
  const deepText = cleanText(parts.join(''));
  if (deepText) return deepText;

  // Ultimate fallback: direct innerText / textContent on the live element
  if (root instanceof HTMLElement) {
    return cleanText(root.innerText || root.textContent || '');
  }
  return cleanText(root.textContent || '');
}

/**
 * Deeply queries elements across Light DOM and open Shadow DOMs in document order,
 * strictly skipping the Fishbone Note extension host.
 */
function querySelectorAllDeep<T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
): T[] {
  const results: T[] = [];
  const seen = new Set<HTMLElement>();

  const collectFromRoot = (currentRoot: ParentNode) => {
    let matched: NodeListOf<Element>;
    try {
      matched = currentRoot.querySelectorAll(selector);
    } catch {
      return;
    }

    matched.forEach((el) => {
      if (el instanceof HTMLElement && !seen.has(el) && !isInsideExtension(el)) {
        seen.add(el);
        results.push(el as T);
      }
    });

    // Traverse into open shadow roots
    const allElements = currentRoot.querySelectorAll('*');
    allElements.forEach((el) => {
      if (el instanceof HTMLElement) {
        if (el.id === EXTENSION_HOST_ID) return;
        if (el.shadowRoot) {
          collectFromRoot(el.shadowRoot);
        }
      }
    });
  };

  collectFromRoot(root);
  return results;
}

/**
 * Extracts text from preferred inner content selectors (joining all non-empty matches),
 * automatically falling back to the full container node if sub-selectors miss or are empty.
 */
function extractFromContainerWithPreferredSelectors(
  container: HTMLElement,
  preferredSelectors: string[],
): string {
  for (const selector of preferredSelectors) {
    const subNodes = querySelectorAllDeep(container, selector);
    if (subNodes.length === 0) continue;

    // Avoid double-counting nested matches (e.g. a .markdown inside a message-content)
    const topLevelSubs = subNodes.filter(
      (el) => !subNodes.some((other) => other !== el && other.contains(el)),
    );

    const texts = topLevelSubs
      .map((sub) => extractVisibleTextDeep(sub))
      .filter((t) => t.length > 0);

    if (texts.length > 0) {
      return cleanText(texts.join('\n\n'));
    }
  }

  return extractVisibleTextDeep(container);
}

function dedupeAdjacentMessages(messages: ChatMessage[]): ChatMessage[] {
  const result: ChatMessage[] = [];
  for (const msg of messages) {
    const text = cleanText(msg.text);
    if (!text) continue;
    const prev = result[result.length - 1];
    if (prev && prev.role === msg.role && prev.text === text) {
      continue;
    }
    result.push({ role: msg.role, text });
  }
  return result;
}

function extractChatGptMessages(): ChatMessage[] {
  // Strategy 1: Official semantic author-role attribute
  const roleNodes = querySelectorAllDeep(document, '[data-message-author-role]');
  if (roleNodes.length > 0) {
    const messages: ChatMessage[] = [];
    for (const node of roleNodes) {
      const roleAttr = node.getAttribute('data-message-author-role');
      if (roleAttr !== 'user' && roleAttr !== 'assistant') continue;

      const text = extractFromContainerWithPreferredSelectors(node, [
        '.markdown',
        '.whitespace-pre-wrap',
        '[data-message-content]',
      ]);
      if (text) {
        messages.push({ role: roleAttr, text });
      }
    }
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  // Strategy 2: Conversation turn containers (article, div, or section)
  const turnNodes = querySelectorAllDeep(
    document,
    '[data-testid^="conversation-turn-"]',
  );
  if (turnNodes.length > 0) {
    const messages: ChatMessage[] = [];
    turnNodes.forEach((turn, idx) => {
      const text = extractFromContainerWithPreferredSelectors(turn, [
        '[data-message-author-role]',
        '.markdown',
        '.whitespace-pre-wrap',
      ]);
      if (!text) return;

      const turnAttr = turn.getAttribute('data-turn');
      const hasUserRole =
        turnAttr === 'user' ||
        Boolean(turn.querySelector('[data-message-author-role="user"]'));
      const hasAssistantRole =
        turnAttr === 'assistant' ||
        Boolean(turn.querySelector('[data-message-author-role="assistant"]'));

      const role: 'user' | 'assistant' = hasUserRole
        ? 'user'
        : hasAssistantRole
          ? 'assistant'
          : idx % 2 === 0
            ? 'user'
            : 'assistant';
      messages.push({ role, text });
    });
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  // Strategy 3: Newer data-turn or data-message-id nodes
  const altNodes = querySelectorAllDeep(
    document,
    '[data-turn="user"], [data-turn="assistant"], [data-message-id]',
  );
  if (altNodes.length > 0) {
    const messages: ChatMessage[] = [];
    altNodes.forEach((node, idx) => {
      const text = extractVisibleTextDeep(node);
      if (!text) return;
      const turnAttr = node.getAttribute('data-turn');
      const role: 'user' | 'assistant' =
        turnAttr === 'user'
          ? 'user'
          : turnAttr === 'assistant'
            ? 'assistant'
            : idx % 2 === 0
              ? 'user'
              : 'assistant';
      messages.push({ role, text });
    });
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  return [];
}

function extractGeminiMessages(): ChatMessage[] {
  // Strategy 1: Angular custom elements rendered in strict chronological DOM order
  const semanticNodes = querySelectorAllDeep(
    document,
    'user-query, model-response',
  );
  if (semanticNodes.length > 0) {
    const messages: ChatMessage[] = [];
    for (const node of semanticNodes) {
      const tag = node.tagName.toLowerCase();
      if (tag === 'user-query') {
        const text = extractFromContainerWithPreferredSelectors(node, [
          '.query-text',
          '.query-text-line',
          'user-query-content',
          '.user-query-container',
          '[data-test-id="user-query"]',
        ]);
        if (text) {
          messages.push({ role: 'user', text });
        }
      } else if (tag === 'model-response') {
        const text = extractFromContainerWithPreferredSelectors(node, [
          'message-content .markdown',
          'message-content',
          '.model-response-text',
          '.markdown',
          '.response-content',
          'response-container',
        ]);
        if (text) {
          messages.push({ role: 'assistant', text });
        }
      }
    }
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  // Strategy 2: Conversation turn wrappers (.conversation-container)
  const convContainers = querySelectorAllDeep(document, '.conversation-container');
  if (convContainers.length > 0) {
    const messages: ChatMessage[] = [];
    for (const container of convContainers) {
      const userEl = container.querySelector<HTMLElement>(
        'user-query, user-query-content, [data-test-id="user-query"], .query-content, .query-text',
      );
      if (userEl) {
        const uText = extractVisibleTextDeep(userEl);
        if (uText) messages.push({ role: 'user', text: uText });
      }

      const modelEl = container.querySelector<HTMLElement>(
        'model-response, message-content, response-container, [data-test-id="model-response"], .response-container-content, .markdown',
      );
      if (modelEl) {
        const mText = extractVisibleTextDeep(modelEl);
        if (mText) messages.push({ role: 'assistant', text: mText });
      }
    }
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  // Strategy 3: Direct content tags & data-test-id attributes (deep across shadow roots)
  const fallbackNodes = querySelectorAllDeep(
    document,
    'user-query-content, message-content, [data-test-id="user-query"], [data-test-id="model-response"], .query-content, .response-container-content',
  );
  if (fallbackNodes.length > 0) {
    // Filter nested matches to prevent duplication
    const topNodes = fallbackNodes.filter(
      (el) => !fallbackNodes.some((other) => other !== el && other.contains(el)),
    );
    const messages: ChatMessage[] = [];
    for (const node of topNodes) {
      const text = extractVisibleTextDeep(node);
      if (!text) continue;
      const tag = node.tagName.toLowerCase();
      const isUser =
        tag === 'user-query-content' ||
        node.getAttribute('data-test-id') === 'user-query' ||
        node.classList.contains('query-content');
      messages.push({ role: isUser ? 'user' : 'assistant', text });
    }
    const deduped = dedupeAdjacentMessages(messages);
    if (deduped.length > 0) return deduped;
  }

  return [];
}

const EXCLUDE_ANCESTOR_SELECTOR =
  'nav, aside, header, footer, form, [role="navigation"], [contenteditable="true"], rich-textarea, input-container, .input-area-container, #prompt-textarea, #fishbone-note-host';

function hasExcludedAncestorDeep(node: Node): boolean {
  let curr: Node | null = node;
  while (curr) {
    if (curr instanceof HTMLElement && curr.matches(EXCLUDE_ANCESTOR_SELECTOR)) {
      return true;
    }
    if (curr instanceof ShadowRoot) {
      curr = curr.host;
    } else {
      curr = curr.parentNode;
    }
  }
  return false;
}

/**
 * Ultimate platform-agnostic fallback: extracts visible conversation text from the main chat
 * viewport while excluding sidebars, headers, composer inputs, and the Fishbone extension itself.
 */
function extractMainAreaFallback(): ChatMessage[] {
  const candidateRoots = [
    ...querySelectorAllDeep(
      document,
      'infinite-scroller, chat-window, main, [role="main"]',
    ),
  ];

  const root =
    candidateRoots.find((el) => {
      if (hasExcludedAncestorDeep(el)) return false;
      const text = extractVisibleTextDeep(el);
      return text.length >= 12;
    }) ?? document.body;

  if (!root) return [];

  // Try to find distinct message-like blocks inside root
  const blockCandidates = querySelectorAllDeep(
    root,
    'article, [role="listitem"], .markdown, .prose, .conversation-container, p, pre, li',
  ).filter((el) => !hasExcludedAncestorDeep(el));

  const topBlocks = blockCandidates.filter(
    (el) => !blockCandidates.some((other) => other !== el && other.contains(el)),
  );

  const chunks: string[] = [];
  for (const block of topBlocks) {
    const text = extractVisibleTextDeep(block);
    if (text.length >= 2) {
      chunks.push(text);
    }
  }

  if (chunks.length > 0) {
    // Group extracted chunks into a single coherent transcript block when roles are unknown
    return [
      {
        role: 'assistant',
        text: cleanText(chunks.join('\n\n')),
      },
    ];
  }

  // Last resort: raw visible text of the main container minus composer
  const fullText = extractVisibleTextDeep(root);
  if (fullText.length >= 8) {
    return [{ role: 'assistant', text: fullText }];
  }

  return [];
}

/**
 * Extracts ordered User & Assistant messages from the active ChatGPT or Gemini conversation.
 * Applies safe context budgeting (keeping earliest context + latest turns) so prompts stay fast & reliable.
 */
export function extractConversationMessages(
  maxTotalChars: number = 24000,
): { platform: PlatformType; messages: ChatMessage[] } {
  const platform = detectPlatform();
  let raw: ChatMessage[] = [];
  let sourceStrategy = 'none';

  if (platform === 'chatgpt') {
    raw = extractChatGptMessages();
    if (raw.length > 0) sourceStrategy = 'chatgpt';
  } else if (platform === 'gemini') {
    raw = extractGeminiMessages();
    if (raw.length > 0) sourceStrategy = 'gemini';
  } else {
    raw = extractChatGptMessages();
    if (raw.length > 0) {
      sourceStrategy = 'chatgpt-generic';
    } else {
      raw = extractGeminiMessages();
      if (raw.length > 0) sourceStrategy = 'gemini-generic';
    }
  }

  // Cross-platform & main-area fallback if primary platform selectors returned empty
  if (raw.length === 0) {
    raw = platform === 'chatgpt' ? extractGeminiMessages() : extractChatGptMessages();
    if (raw.length > 0) sourceStrategy = 'cross-platform';
  }

  if (raw.length === 0) {
    raw = extractMainAreaFallback();
    if (raw.length > 0) sourceStrategy = 'main-fallback';
  }

  if (raw.length === 0) {
    console.debug('[Fishbone Note] extractConversationMessages: 0 messages found', {
      platform,
      url: window.location.href,
    });
    return { platform, messages: [] };
  }

  // Per-message soft cap so one huge code dump doesn't crowd out the whole discussion
  const normalized = raw.map((msg) => ({
    role: msg.role,
    text:
      msg.text.length > 3500
        ? `${msg.text.slice(0, 2600)}\n...(已省略过长中间内容)...\n${msg.text.slice(-600)}`
        : msg.text,
  }));

  console.debug('[Fishbone Note] extractConversationMessages:', {
    platform,
    sourceStrategy,
    count: normalized.length,
    totalChars: normalized.reduce((s, m) => s + m.text.length, 0),
  });

  const totalLen = normalized.reduce((sum, m) => sum + m.text.length, 0);
  if (totalLen <= maxTotalChars) {
    return { platform, messages: normalized };
  }

  // Keep the first 2 messages (project kickoff) + as many trailing messages as fit budget
  const head = normalized.slice(0, 2);
  let remainingBudget =
    maxTotalChars - head.reduce((sum, m) => sum + m.text.length, 0);
  const tail: ChatMessage[] = [];

  for (let i = normalized.length - 1; i >= 2; i--) {
    const msg = normalized[i];
    if (msg.text.length <= remainingBudget) {
      tail.unshift(msg);
      remainingBudget -= msg.text.length;
    } else if (remainingBudget > 400) {
      tail.unshift({
        role: msg.role,
        text: msg.text.slice(0, remainingBudget),
      });
      break;
    } else {
      break;
    }
  }

  return {
    platform,
    messages: [...head, ...tail],
  };
}

/**
 * Lightweight heuristic to check whether ChatGPT/Gemini is currently streaming a response,
 * preventing premature auto-extraction mid-generation.
 */
export function isAiCurrentlyStreaming(): boolean {
  const platform = detectPlatform();
  if (platform === 'chatgpt') {
    return Boolean(
      document.querySelector(
        'button[data-testid="stop-button"], button[aria-label*="Stop"], .result-streaming',
      ),
    );
  }
  if (platform === 'gemini') {
    return Boolean(
      document.querySelector(
        'button[aria-label*="Stop"], button[aria-label*="停止"], .loading-indicator, mat-progress-bar',
      ),
    );
  }
  return false;
}

/**
 * Computes a stable lightweight fingerprint of conversation turns for debounced auto-extract detection.
 */
export function getConversationFingerprint(messages: ChatMessage[]): string {
  if (messages.length === 0) return 'empty';
  const last = messages[messages.length - 1];
  const totalChars = messages.reduce((sum, m) => sum + m.text.length, 0);
  return `${messages.length}:${totalChars}:${last.role}:${last.text.slice(-80)}`;
}
