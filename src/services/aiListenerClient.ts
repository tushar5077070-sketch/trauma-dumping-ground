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

function extractReadableError(rawError: unknown, fallback: string): string {
  if (typeof rawError !== 'string' || !rawError.trim()) {
    return fallback;
  }
  const trimmed = rawError.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error.trim();
      }
      if (
        parsed.error &&
        typeof parsed.error === 'object' &&
        typeof parsed.error.message === 'string' &&
        parsed.error.message.trim()
      ) {
        return parsed.error.message.trim();
      }
      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim();
      }
    } catch {
      // Fall through to raw string
    }
  }
  return trimmed;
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

  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text().catch(() => '');

  let parsed: ({ error?: string } & Partial<T>) | null = null;
  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText) as { error?: string } & Partial<T>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errMsg = extractReadableError(
      parsed?.error,
      response.status === 503
        ? 'The Unsaid AI Listener is temporarily busy. Please try again in a moment.'
        : 'Unable to reach the Unsaid AI Listener right now.'
    );
    throw new Error(errMsg);
  }

  if (!parsed || typeof parsed !== 'object' || !contentType.includes('application/json')) {
    throw new Error(
      'The Unsaid AI Listener service returned an unexpected response. Please refresh the page and try again.'
    );
  }

  return parsed as T;
}

export async function requestAiListenerReply(params: {
  message: string;
  mode?: AiListeningMode;
  history: AiChatMessage[];
  memoryEnabled: boolean;
  memories: AiMemoryItem[];
}): Promise<AiListenerRespondPayload> {
  const modeToSend: AiListeningMode = params.mode || 'just_listen';
  const data = await postListenerJson<Partial<AiListenerRespondPayload>>(
    '/api/listener/ai/respond',
    {
      message: params.message,
      mode: modeToSend,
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

  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error(
      'The Unsaid AI Listener did not return a reply. Please try sending your message again.'
    );
  }

  const normalizedSafety: SafetyClassificationResult =
    data.safety && typeof data.safety === 'object' && typeof data.safety.level === 'string'
      ? data.safety
      : {
          level: 'level_1_ordinary',
          category: 'safe',
          blockDelivery: false,
          requiresCrisisProtocol: false,
          requiresEmergencyServices: false,
          escalateToIncidentLog: false,
          reasons: [],
          guidanceMessage: '',
        };

  return {
    reply: data.reply.trim(),
    mode: data.mode || modeToSend,
    safety: normalizedSafety,
    suggestedFollowUp:
      typeof data.suggestedFollowUp === 'string' && data.suggestedFollowUp.trim()
        ? data.suggestedFollowUp.trim()
        : undefined,
    validationAdjusted: Boolean(data.validationAdjusted),
    providerModel:
      typeof data.providerModel === 'string' ? data.providerModel : 'unsaid-ai',
  };
}

export async function requestAiConversationSummary(params: {
  messages: AiChatMessage[];
}): Promise<AiConversationSummaryPayload> {
  const data = await postListenerJson<Partial<AiConversationSummaryPayload>>(
    '/api/listener/ai/summarize',
    {
      history: params.messages.slice(-30).map((m) => ({
        role: m.role,
        content: m.content,
        mode: m.mode,
      })),
    }
  );

  if (typeof data.summary !== 'string' || !data.summary.trim()) {
    throw new Error('Unable to summarise this conversation right now.');
  }

  return {
    title: String(data.title || 'Quiet Conversation').trim(),
    summary: data.summary.trim(),
    suggestedMemoryTheme: String(
      data.suggestedMemoryTheme || 'Personal Reflection'
    ).trim(),
    suggestedMemorySummary: String(data.suggestedMemorySummary || '').trim(),
  };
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
