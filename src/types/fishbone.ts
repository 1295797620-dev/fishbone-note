export interface FishboneItem {
  id: string;
  text: string;
  createdAt: number;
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
}
