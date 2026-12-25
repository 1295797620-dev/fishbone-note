import type {
  AiReportResult,
  AiStagesExtractionResult,
  BackgroundRequest,
  BackgroundResponse,
  ChatMessage,
  FishboneSessionData,
} from '../types/fishbone';

function sendToBackground<T>(request: BackgroundRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      reject(new Error('当前非 Chrome 扩展环境，无法调用后台 AI 服务'));
      return;
    }

    try {
      chrome.runtime.sendMessage(
        request,
        (response: BackgroundResponse<T> | undefined) => {
          const runtimeErr = chrome.runtime.lastError;
          if (runtimeErr) {
            const msg = runtimeErr.message || '';
            if (/context invalidated/i.test(msg)) {
              reject(new Error('扩展刚重新加载，请刷新当前聊天页面后再试'));
            } else {
              reject(new Error(`后台通信失败：${msg || '未知错误'}`));
            }
            return;
          }

          if (!response) {
            reject(new Error('后台服务未返回响应，请在扩展管理页重新加载插件后重试'));
            return;
          }

          if (!response.ok) {
            reject(new Error(response.error || 'AI 服务处理失败'));
            return;
          }

          resolve(response.data);
        },
      );
    } catch (err) {
      reject(
        new Error(
          err instanceof Error
            ? `发送后台请求失败：${err.message}`
            : '发送后台请求失败',
        ),
      );
    }
  });
}

export function requestAiExtractStages(
  messages: ChatMessage[],
  currentData: FishboneSessionData,
): Promise<AiStagesExtractionResult> {
  return sendToBackground<AiStagesExtractionResult>({
    type: 'AI_EXTRACT_STAGES',
    payload: { messages, currentData },
  });
}

export function requestAiGenerateReport(
  messages: ChatMessage[],
  currentData: FishboneSessionData,
): Promise<AiReportResult> {
  return sendToBackground<AiReportResult>({
    type: 'AI_GENERATE_REPORT',
    payload: { messages, currentData },
  });
}
