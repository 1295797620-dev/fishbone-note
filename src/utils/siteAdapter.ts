import type { PlatformType } from '../types/fishbone';
import { detectPlatform } from './session';

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function setNativeTextareaValue(textarea: HTMLTextAreaElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    'value',
  );
  if (descriptor?.set) {
    descriptor.set.call(textarea, value);
  } else {
    textarea.value = value;
  }
  textarea.focus();
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.dispatchEvent(new Event('change', { bubbles: true }));
}

function setContentEditableLines(element: HTMLElement, text: string): boolean {
  try {
    element.focus();

    // Clear existing content cleanly
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    // Try insertText first so ProseMirror / Quill internal editors capture state cleanly
    const inserted = document.execCommand('insertText', false, text);
    if (inserted && element.textContent && element.textContent.trim().length > 0) {
      element.classList.remove('ql-blank');
      element.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    // Fallback: populate paragraph nodes directly
    element.innerHTML = '';
    const lines = text.split('\n');
    for (const line of lines) {
      const p = document.createElement('p');
      if (line.length === 0) {
        p.appendChild(document.createElement('br'));
      } else {
        p.textContent = line;
      }
      element.appendChild(p);
    }
    element.classList.remove('ql-blank');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  } catch {
    return false;
  }
}

export function fillChatInput(text: string): { filled: boolean; platform: PlatformType } {
  const platform = detectPlatform();

  if (platform === 'chatgpt') {
    const selectors = [
      '#prompt-textarea',
      'div.ProseMirror[contenteditable="true"]',
      'textarea[data-id="root"]',
    ];
    for (const selector of selectors) {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) continue;
      if (el instanceof HTMLTextAreaElement) {
        setNativeTextareaValue(el, text);
        return { filled: true, platform };
      }
      if (el.isContentEditable) {
        return { filled: setContentEditableLines(el, text), platform };
      }
    }
  }

  if (platform === 'gemini') {
    const selectors = [
      '.ql-editor[contenteditable="true"]',
      'rich-textarea [contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
    ];
    for (const selector of selectors) {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) continue;
      if (el instanceof HTMLTextAreaElement) {
        setNativeTextareaValue(el, text);
        return { filled: true, platform };
      }
      if (el.isContentEditable) {
        return { filled: setContentEditableLines(el, text), platform };
      }
    }
  }

  return { filled: false, platform };
}

export async function exportPromptToAi(text: string): Promise<{
  copied: boolean;
  filled: boolean;
  platform: PlatformType;
}> {
  const copied = await copyToClipboard(text);
  const { filled, platform } = fillChatInput(text);
  return { copied, filled, platform };
}
