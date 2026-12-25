export interface FishboneItem {
  id: string;
  text: string;
  createdAt: number;
  /** Nearest heading or paragraph context captured from the chat DOM for accurate stage matching */
  sourceHeading?: string;
  /** True when user explicitly moved or picked the stage for this item */
  userAssigned?: boolean;
}

export interface FishboneStage {
  id: string;
  title: string;
  items: FishboneItem[];
}

export interface FishboneSessionData {
  sessionKey: string;
  projectTitle: string;
  stages: FishboneStage[];
  activeStageId: string;
  updatedAt: number;
}

export interface Position {
  x: number;
  y: number;
}

export interface UiPreferences {
  visible: boolean;
  collapsed: boolean;
  panelPos: Position;
  ballPos: Position;
}

export type PlatformType = 'chatgpt' | 'gemini' | 'unknown';

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'info' | 'warning';
  x?: number;
  y?: number;
  /** Optional interactive stage-reassignment metadata shown right after Ctrl-selection */
  captureMeta?: {
    itemId: string;
    stageId: string;
    stageTitle: string;
    matchReason: 'context' | 'keyword' | 'active';
  };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export type AiProviderFormat = 'deepseek' | 'gemini' | 'openai' | 'custom';

export interface AiConfig {
  provider: AiProviderFormat;
  apiBaseUrl: string;
  apiKey: string;
  modelName: string;
  autoExtractStages: boolean;
}

export interface AiExtractedStage {
  title: string;
  itemIds: string[];
}

export interface AiStagesExtractionResult {
  projectTitle?: string;
  stages: AiExtractedStage[];
}

export interface AiReportStageConclusion {
  stageTitle: string;
  summary: string;
  keyPoints: string[];
}

export interface AiReportHighlight {
  stageTitle: string;
  quote: string;
  insight: string;
}

export interface AiReportActionItem {
  priority: 'P0' | 'P1' | 'P2' | string;
  task: string;
  stageOrOwner: string;
  deliverable: string;
}

export interface AiReportResult {
  reportTitle: string;
  backgroundAndGoals: string[];
  stageConclusions: AiReportStageConclusion[];
  highlightedInsights: AiReportHighlight[];
  actionPlan: AiReportActionItem[];
}

export type BackgroundRequest =
  | {
      type: 'AI_EXTRACT_STAGES';
      payload: {
        messages: ChatMessage[];
        currentData: FishboneSessionData;
      };
    }
  | {
      type: 'AI_GENERATE_REPORT';
      payload: {
        messages: ChatMessage[];
        currentData: FishboneSessionData;
      };
    };

export type BackgroundResponse<T = unknown> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: string;
    };
