import type { FishboneStage } from '../types/fishbone';

export interface StageMatchResult {
  stageId: string;
  stageTitle: string;
  reason: 'context' | 'keyword' | 'active';
}

const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';
const MESSAGE_BOUNDARY_SELECTOR =
  '[data-message-author-role], [data-testid^="conversation-turn-"], user-query, model-response, .conversation-container, article';

/** Built-in synonym clusters for common project/research stages */
const STAGE_SYNONYM_GROUPS: string[][] = [
  ['需求', '定义', '背景', '目标', '问题', '痛点', '调研', '立项', '范围', '假设', 'requirement', 'goal', 'background', 'problem', 'scope'],
  ['方案', '设计', '架构', '思路', '策略', '选型', '模型', '原理', '机制', '算法', '路线', '结构', 'design', 'architecture', 'plan', 'method', 'approach'],
  ['落地', '执行', '实施', '开发', '编码', '实现', '部署', '上线', '推进', '排期', '行动', '实验', '操作', '步骤', 'implement', 'execute', 'deploy', 'action', 'build'],
  ['测试', '验证', '评估', '验收', '指标', '基准', '结果', '分析', '数据', '复盘', 'test', 'verify', 'evaluate', 'validation', 'benchmark', 'result'],
  ['风险', '问题', '挑战', '局限', '优化', '改进', '迭代', '排查', 'bug', 'risk', 'issue', 'optimize', 'limit'],
];

function cleanSnippet(raw: string, maxLen: number = 160): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

/**
 * Extracts the nearest preceding section heading (h1-h6 or bold lead-in) and immediate paragraph
 * around the user's current text selection within the same chat message turn.
 */
export function extractSelectionContext(selection: Selection): {
  heading: string;
  paragraph: string;
} {
  try {
    if (selection.rangeCount === 0) {
      return { heading: '', paragraph: '' };
    }

    const range = selection.getRangeAt(0);
    const anchorNode = range.startContainer;
    const anchorEl =
      anchorNode.nodeType === Node.ELEMENT_NODE
        ? (anchorNode as HTMLElement)
        : anchorNode.parentElement;

    if (!anchorEl) {
      return { heading: '', paragraph: '' };
    }

    const paragraphEl = anchorEl.closest('p, li, blockquote, pre, td, div');
    const paragraph = paragraphEl ? cleanSnippet(paragraphEl.textContent || '', 260) : '';

    // Check if selection itself is inside a heading
    const selfHeading = anchorEl.closest(HEADING_SELECTOR);
    if (selfHeading) {
      return {
        heading: cleanSnippet(selfHeading.textContent || '', 120),
        paragraph,
      };
    }

    // Walk up within the same message turn to find the nearest preceding heading
    const boundary = anchorEl.closest(MESSAGE_BOUNDARY_SELECTOR) ?? document.body;
    let cursor: HTMLElement | null = anchorEl;

    while (cursor && cursor !== boundary) {
      let prev: Element | null = cursor.previousElementSibling;
      while (prev) {
        if (prev.matches(HEADING_SELECTOR)) {
          const text = cleanSnippet(prev.textContent || '', 120);
          if (text) return { heading: text, paragraph };
        }
        // Also check headings nested inside a preceding wrapper (take the last one closest to selection)
        const nestedHeadings = prev.querySelectorAll(HEADING_SELECTOR);
        if (nestedHeadings.length > 0) {
          const lastHeading = nestedHeadings[nestedHeadings.length - 1];
          const text = cleanSnippet(lastHeading.textContent || '', 120);
          if (text) return { heading: text, paragraph };
        }
        // Check short standalone bold lead-in paragraph like "**2. 方案设计**"
        if (prev.tagName === 'P') {
          const bold = prev.querySelector('strong, b');
          const fullText = cleanSnippet(prev.textContent || '', 80);
          const boldText = bold ? cleanSnippet(bold.textContent || '', 60) : '';
          if (boldText && fullText.length <= 42 && boldText.length >= fullText.length * 0.6) {
            return { heading: fullText, paragraph };
          }
        }
        prev = prev.previousElementSibling;
      }
      cursor = cursor.parentElement;
    }

    // Check if the selection's own paragraph starts with a bold label like "**落地执行**：..."
    if (paragraphEl) {
      const firstStrong = paragraphEl.querySelector('strong, b');
      if (firstStrong) {
        const strongText = cleanSnippet(firstStrong.textContent || '', 60);
        if (strongText && strongText.length <= 28) {
          return { heading: strongText, paragraph };
        }
      }
    }

    return { heading: '', paragraph };
  } catch {
    return { heading: '', paragraph: '' };
  }
}

/**
 * Extracts meaningful 2-char CJK bigrams and alphanumeric tokens for lightweight Chinese/English matching.
 */
function tokenizeForMatching(text: string): string[] {
  const lower = text.toLowerCase();
  const tokens = new Set<string>();

  // English / numeric words (>= 2 chars)
  const latinMatches = lower.match(/[a-z0-9]{2,}/g);
  if (latinMatches) {
    latinMatches.forEach((w) => tokens.add(w));
  }

  // CJK contiguous runs -> whole words (if short) + 2-char bigrams
  const cjkRuns = lower.match(/[\u4e00-\u9fff]{2,}/g);
  if (cjkRuns) {
    for (const run of cjkRuns) {
      if (run.length <= 6) {
        tokens.add(run);
      }
      for (let i = 0; i < run.length - 1; i++) {
        tokens.add(run.slice(i, i + 2));
      }
    }
  }

  return Array.from(tokens);
}

function getExpandedKeywordsForStage(stageTitle: string): {
  exactTitle: string;
  titleTokens: string[];
  synonymTokens: string[];
} {
  const exactTitle = stageTitle
    .replace(/^[0-9一二三四五六七八九十]+[\.\、\)\s-]+/, '')
    .trim()
    .toLowerCase();
  const titleTokens = tokenizeForMatching(exactTitle);

  const synonyms = new Set<string>();
  for (const group of STAGE_SYNONYM_GROUPS) {
    const matchedGroup = group.some(
      (kw) => exactTitle.includes(kw) || titleTokens.includes(kw),
    );
    if (matchedGroup) {
      group.forEach((kw) => synonyms.add(kw));
    }
  }

  return {
    exactTitle,
    titleTokens,
    synonymTokens: Array.from(synonyms),
  };
}

function scoreTextAgainstStage(
  text: string,
  stageTitle: string,
  weightMultiplier: number,
): number {
  if (!text.trim()) return 0;
  const lower = text.toLowerCase();
  const { exactTitle, titleTokens, synonymTokens } =
    getExpandedKeywordsForStage(stageTitle);

  let score = 0;

  // Direct stage title substring match is the strongest signal
  if (exactTitle.length >= 2 && lower.includes(exactTitle)) {
    score += 10 * weightMultiplier;
  }

  // Title bigram / token overlap
  let tokenHits = 0;
  for (const tok of titleTokens) {
    if (lower.includes(tok)) {
      tokenHits += 1;
    }
  }
  if (tokenHits > 0) {
    score += Math.min(tokenHits * 2.5, 8) * weightMultiplier;
  }

  // Synonym keyword overlap
  let synHits = 0;
  for (const syn of synonymTokens) {
    if (lower.includes(syn)) {
      synHits += 1;
    }
  }
  if (synHits > 0) {
    score += Math.min(synHits * 1.4, 5) * weightMultiplier;
  }

  return score;
}

/**
 * Matches a captured text selection to the most appropriate stage using:
 * 1. Nearest section heading in the chat DOM (highest weight)
 * 2. Selected text itself (medium weight)
 * 3. Surrounding paragraph (light weight)
 * Falls back cleanly to the currently active stage when confidence is ambiguous.
 */
export function matchBestStageForSelection(
  stages: FishboneStage[],
  activeStageId: string,
  selectedText: string,
  context: { heading: string; paragraph: string },
): StageMatchResult {
  const activeStage =
    stages.find((s) => s.id === activeStageId) ?? stages[0];

  if (!activeStage || stages.length <= 1) {
    return {
      stageId: activeStage?.id ?? '',
      stageTitle: activeStage?.title ?? '',
      reason: 'active',
    };
  }

  const scored = stages.map((stage) => {
    const headingScore = scoreTextAgainstStage(context.heading, stage.title, 2.2);
    const selectionScore = scoreTextAgainstStage(selectedText, stage.title, 1.3);
    const paragraphScore = scoreTextAgainstStage(context.paragraph, stage.title, 0.5);
    const total = headingScore + selectionScore + paragraphScore;
    return {
      stage,
      headingScore,
      selectionScore,
      total,
    };
  });

  scored.sort((a, b) => b.total - a.total);
  const best = scored[0];
  const second = scored[1];
  const margin = best.total - (second?.total ?? 0);

  // Strong match from surrounding section heading (e.g. selecting under "### 2. 方案设计")
  if (best.headingScore >= 4.5 && margin >= 2.0) {
    return {
      stageId: best.stage.id,
      stageTitle: best.stage.title,
      reason: 'context',
    };
  }

  // Clear semantic/keyword match in the selected text itself
  if (best.total >= 5.0 && margin >= 2.2) {
    return {
      stageId: best.stage.id,
      stageTitle: best.stage.title,
      reason: 'keyword',
    };
  }

  // Ambiguous -> respect user's currently active stage
  return {
    stageId: activeStage.id,
    stageTitle: activeStage.title,
    reason: 'active',
  };
}
