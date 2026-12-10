import type {
  AiChatMessage,
  AiListeningMode,
  AiMemoryItem,
} from '../types/listening';
import type { SafetyClassificationResult } from '../utils/listeningSafetyEngine';

export interface AiListenerRespondPayload {
  reply: string;
  mode: AiListeningMode;
  safety: SafetyClassificationResult;
  suggestedFollowUp?: string;
  validationAdjusted: boolean;
  providerModel: string;
}

export interface AiConversationSummaryPayload {
  title: string;
  summary: string;
  suggestedMemoryTheme: string;
  suggestedMemorySummary: string;
}

async function postListenerJson<T>(
  url: string,
  body: Record<string, unknown>
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(
      data.error || 'Unable to reach the Unsaid AI Listener right now.'
    );
  }
  return data;
}

export async function requestAiListenerReply(params: {
  message: string;
  mode: AiListeningMode;
  history: AiChatMessage[];
  memoryEnabled: boolean;
  memories: AiMemoryItem[];
}): Promise<AiListenerRespondPayload> {
  return postListenerJson<AiListenerRespondPayload>(
    '/api/listener/ai/respond',
    {
      message: params.message,
      mode: params.mode,
      history: params.history.slice(-14).map((m) => ({
        role: m.role,
        content: m.content,
        mode: m.mode,
      })),
      memoryEnabled: params.memoryEnabled,
      memories: params.memoryEnabled
        ? params.memories.slice(0, 8).map((m) => ({
            theme: m.theme,
            summary: m.summary,
          }))
        : [],
    }
  );
}

export async function requestAiConversationSummary(params: {
  messages: AiChatMessage[];
}): Promise<AiConversationSummaryPayload> {
  return postListenerJson<AiConversationSummaryPayload>(
    '/api/listener/ai/summarize',
    {
      history: params.messages.slice(-30).map((m) => ({
        role: m.role,
        content: m.content,
        mode: m.mode,
      })),
    }
  );
}

export async function classifySafetyServerSide(params: {
  text: string;
  enforceNoContactInfo?: boolean;
}): Promise<SafetyClassificationResult> {
  return postListenerJson<SafetyClassificationResult>(
    '/api/listener/safety/classify',
    {
      text: params.text,
      enforceNoContactInfo: Boolean(params.enforceNoContactInfo),
    }
  );
}
