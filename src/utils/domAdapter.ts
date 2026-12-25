import type { ChatMessage, PlatformType } from '../types/fishbone';
import { detectPlatform } from './session';

const EXTENSION_HOST_ID = 'fishbone-note-host';

function isInsideExtension(node: Element): boolean {
  return Boolean(node.closest(`#${EXTENSION_HOST_ID}`));
}

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractCleanElementText(element: Element): string {
  const clone = element.cloneNode(true) as HTMLElement;
  // Strip visually-hidden accessibility labels, buttons, and copy-code toolbars
  clone
    .querySelectorAll(
      '.sr-only, button, svg, style, script, [aria-hidden="true"], .copy-button, mat-icon',
    )
    .forEach((el) => el.remove());

  const text = clone.innerText || clone.textContent || '';
  return cleanText(text);
}

function extractChatGptMessages(): ChatMessage[] {
  const messages: ChatMessage[] = [];

  // Primary strategy: official semantic role attribute
  const roleNodes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-message-author-role]'),
  ).filter((el) => !isInsideExtension(el));

  if (roleNodes.length > 0) {
    for (const node of roleNodes) {
      const roleAttr = node.getAttribute('data-message-author-role');
      if (roleAttr !== 'user' && roleAttr !== 'assistant') continue;

      const contentRoot =
        node.querySelector('.markdown, .whitespace-pre-wrap') ?? node;
      const text = extractCleanElementText(contentRoot);
      if (text) {
        messages.push({ role: roleAttr, text });
      }
    }
    return messages;
  }

  // Fallback strategy: conversation turn articles
  const turnNodes = Array.from(
    document.querySelectorAll<HTMLElement>('article[data-testid^="conversation-turn-"]'),
  ).filter((el) => !isInsideExtension(el));

  turnNodes.forEach((turn, idx) => {
    const text = extractCleanElementText(turn);
    if (!text) return;
    const isUser =
      Boolean(turn.querySelector('[data-message-author-role="user"]')) ||
      idx % 2 === 0;
    messages.push({ role: isUser ? 'user' : 'assistant', text });
  });

  return messages;
}

function extractGeminiMessages(): ChatMessage[] {
  const messages: ChatMessage[] = [];

  // Primary strategy: Angular custom elements rendered in strict chronological DOM order
  const semanticNodes = Array.from(
    document.querySelectorAll<HTMLElement>('user-query, model-response'),
  ).filter((el) => !isInsideExtension(el));

  if (semanticNodes.length > 0) {
    for (const node of semanticNodes) {
      const tag = node.tagName.toLowerCase();
      if (tag === 'user-query') {
        const queryRoot =
          node.querySelector('.query-text, .user-query-container, [data-test-id="user-query"]') ??
          node;
        const text = extractCleanElementText(queryRoot);
        if (text) {
          messages.push({ role: 'user', text });
        }
      } else if (tag === 'model-response') {
        const respRoot =
          node.querySelector('message-content, .markdown, .response-content, .model-response-text') ??
          node;
        const text = extractCleanElementText(respRoot);
        if (text) {
          messages.push({ role: 'assistant', text });
        }
      }
    }
    return messages;
  }

  // Fallback strategy: data-test-id / aria containers
  const fallbackNodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-test-id="user-query"], [data-test-id="model-response"], .query-content, .response-container-content',
    ),
  ).filter((el) => !isInsideExtension(el));

  for (const node of fallbackNodes) {
    const text = extractCleanElementText(node);
    if (!text) continue;
    const isUser =
      node.getAttribute('data-test-id') === 'user-query' ||
      node.classList.contains('query-content');
    messages.push({ role: isUser ? 'user' : 'assistant', text });
  }

  return messages;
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

  if (platform === 'chatgpt') {
    raw = extractChatGptMessages();
  } else if (platform === 'gemini') {
    raw = extractGeminiMessages();
  } else {
    // Generic fallback for local test pages
    raw = extractChatGptMessages();
    if (raw.length === 0) {
      raw = extractGeminiMessages();
    }
  }

  if (raw.length === 0) {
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
