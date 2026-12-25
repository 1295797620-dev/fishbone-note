import type { PlatformType } from '../types/fishbone';

export function detectPlatform(url: string = window.location.href): PlatformType {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === 'chatgpt.com' || host.endsWith('.chatgpt.com')) {
      return 'chatgpt';
    }
    if (host === 'gemini.google.com') {
      return 'gemini';
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export function getSessionKey(url: string = window.location.href): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '') || '/';

    if (host === 'chatgpt.com' || host.endsWith('.chatgpt.com')) {
      const gptChatMatch = path.match(/^\/g\/([^/]+)\/c\/([^/]+)/);
      if (gptChatMatch) {
        return `chatgpt:g:${gptChatMatch[1]}:${gptChatMatch[2]}`;
      }
      const chatMatch = path.match(/^\/c\/([^/]+)/);
      if (chatMatch) {
        return `chatgpt:${chatMatch[1]}`;
      }
      const shareMatch = path.match(/^\/share\/([^/]+)/);
      if (shareMatch) {
        return `chatgpt:share:${shareMatch[1]}`;
      }
      return 'chatgpt:draft';
    }

    if (host === 'gemini.google.com') {
      // Handle optional multi-account prefix like /u/1/app/<id>
      const normalizedPath = path.replace(/^\/u\/\d+/, '') || '/';
      const gemMatch = normalizedPath.match(/^\/gem\/([^/]+)\/([^/]+)/);
      if (gemMatch) {
        return `gemini:gem:${gemMatch[1]}:${gemMatch[2]}`;
      }
      const appMatch = normalizedPath.match(/^\/app\/([^/]+)/);
      if (appMatch) {
        return `gemini:${appMatch[1]}`;
      }
      return 'gemini:draft';
    }

    return `site:${host}:${path}`;
  } catch {
    return 'unknown:draft';
  }
}

export function isDraftSession(sessionKey: string): boolean {
  return sessionKey.endsWith(':draft');
}

export function getSessionDisplayLabel(sessionKey: string): string {
  if (sessionKey.startsWith('chatgpt:')) {
    if (sessionKey === 'chatgpt:draft') return 'ChatGPT · 新对话';
    const tail = sessionKey.split(':').pop() ?? '';
    return `ChatGPT · ${tail.slice(0, 8)}`;
  }
  if (sessionKey.startsWith('gemini:')) {
    if (sessionKey === 'gemini:draft') return 'Gemini · 新对话';
    const tail = sessionKey.split(':').pop() ?? '';
    return `Gemini · ${tail.slice(0, 8)}`;
  }
  return '当前会话';
}

/**
 * Reliable SPA URL observer inside MV3 Isolated World:
 * Combines popstate/hashchange, click-triggered checks, and a low-frequency 1000ms fallback poll
 * so idle pages stay light and lag-free.
 */
export function subscribeUrlChange(onChange: (nextUrl: string) => void): () => void {
  let lastUrl = window.location.href;

  const checkUrl = () => {
    const current = window.location.href;
    if (current !== lastUrl) {
      lastUrl = current;
      onChange(current);
    }
  };

  const handleNavClick = () => {
    window.setTimeout(checkUrl, 80);
    window.setTimeout(checkUrl, 320);
  };

  window.addEventListener('popstate', checkUrl);
  window.addEventListener('hashchange', checkUrl);
  document.addEventListener('click', handleNavClick, true);
  const timerId = window.setInterval(checkUrl, 1000);

  return () => {
    window.removeEventListener('popstate', checkUrl);
    window.removeEventListener('hashchange', checkUrl);
    document.removeEventListener('click', handleNavClick, true);
    window.clearInterval(timerId);
  };
}
