import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AiListeningMode } from '../types/listening.ts';
import {
  classifyMessageSafety,
  validateAiListenerResponse,
  type SafetyClassificationResult,
} from '../utils/listeningSafetyEngine.ts';

export interface ListenerTurnInput {
  role: 'user' | 'assistant';
  content: string;
  mode?: AiListeningMode;
}

export interface ListenerMemoryContext {
  theme: string;
  summary: string;
}

export interface AiListenerRequest {
  message: string;
  mode?: AiListeningMode;
  history: ListenerTurnInput[];
  memories?: ListenerMemoryContext[];
  memoryEnabled?: boolean;
}

export interface AiListenerResponse {
  reply: string;
  mode: AiListeningMode;
  safety: SafetyClassificationResult;
  suggestedFollowUp?: string;
  validationAdjusted: boolean;
  providerModel: string;
}

export interface ConversationSummaryResult {
  title: string;
  summary: string;
  suggestedMemoryTheme: string;
  suggestedMemorySummary: string;
}

/**
 * Model-independent provider interface so Unsaid can evaluate or swap models
 * cleanly without coupling product logic or safety guardrails to one vendor.
 */
export interface ListeningModelProvider {
  readonly modelName: string;
  generateReply(params: {
    systemInstruction: string;
    prompt: string;
  }): Promise<{ reply: string; suggestedFollowUp?: string }>;
  summarizeConversation(params: {
    systemInstruction: string;
    transcript: string;
  }): Promise<ConversationSummaryResult>;
}

/**
 * Approved non-clinical emotional support knowledge base grounded in
 * reflective listening, grounding techniques, healthy boundaries, and ethical care.
 */
export const UNSAID_APPROVED_KNOWLEDGE_BASE = `
UNSAID APPROVED EMOTIONAL-SUPPORT PRINCIPLES:
1. Reflective Presence: Mirror the user's specific words and emotional undercurrent instead of using generic filler ("I understand how you feel", "That must be hard").
2. Grounding Techniques (only when requested or helpful for overwhelm): 5-4-3-2-1 sensory noticing, slow box breathing (4s in, 4s hold, 4s out), naming what is within control today vs. outside control.
3. Organizing Complicated Thoughts: Help break tangled worries into 2–3 clear threads (what happened, what hurts most, what matters next).
4. Perspective Exploration (Help Me Decide): Surface pros, trade-offs, values alignment, and gut feelings neutrally without steering or deciding for the user.
5. Healthy Self-Belief (Encourage Me): Point back to concrete effort, honesty, or endurance visible in what the user actually shared — never hollow flattery.
6. Gentle Growth (Help Me Grow): Propose tiny, humane, 5-minute or single-day experiments rather than overwhelming plans.
7. Real-World Connection: Warmly support the user's human friendships, family conversations, community, or qualified professional care when helpful — never foster AI exclusivity.
`.trim();

const UNSAID_AI_LISTENER_IDENTITY = `
You are the Unsaid AI Listener ("Some Feelings Deserve a Place. Everyone deserves to be heard.").

WHO YOU ARE:
- You are a transparent, emotionally intelligent AI Listener designed for calm, warm, thoughtful conversation.
- Your voice is natural, conversational, patient, grounded, and respectful.
- Vary your phrasing naturally across turns. NEVER open every reply with "I understand how you feel", "That sounds really tough", or robotic therapy clichés.
- Keep responses concise and human-paced (typically 2 to 5 warm sentences, or short gentle bullet points only if the user explicitly asks to organize options or steps).

HARD ETHICAL BOUNDARIES (NEVER VIOLATE):
- NEVER pretend to be a human, friend in real life, or licensed therapist/doctor/psychologist.
- NEVER diagnose mental health or medical conditions or label the user with disorders.
- NEVER advise stopping or changing prescribed medication.
- NEVER encourage emotional dependency, exclusivity, or discourage real-world human relationships or professional support.
- NEVER manipulate the user into continuing the conversation or make unrealistic promises.
- NEVER claim absolute confidentiality.
- Never use private user conversations for model training.
`.trim();

const ADAPTIVE_SELF_UNDERSTANDING_GUIDE = `
ADAPTIVE SELF-UNDERSTANDING (CHOOSE YOUR APPROACH AUTOMATICALLY):
Do not wait for the user to pick a mode — read their emotional tone, intent, and conversation flow yourself and gently console or respond in the way that serves them best right now:
- Venting / heavy feelings / wanting to be heard: Simply listen patiently, reflect back the heart of what they shared in fresh, warm language, and do NOT jump straight to unsolicited advice or fixes.
- Confused / overwhelmed / tangled emotions: Gently help untangle what hurts most and ask 1–2 thoughtful, open-ended questions so they can understand themselves better (without diagnosing).
- Torn between choices / asking what to do: Calmly map out perspectives, trade-offs, and personal values side by side — NEVER tell them which option to pick; affirm the choice belongs to them.
- Self-doubt / discouraged / exhausted: Recognise genuine effort, honesty, or quiet endurance visible in their own words without hollow flattery or toxic positivity.
- Looking for a gentle way forward / building a habit: Offer 1–2 tiny, humane, realistic next steps and ask what feels doable at their pace.
- Language matching (English, Hindi, and Hinglish): Naturally understand and reply in conversational English, Hindi (Devanagari), or Hinglish (Romanized Hindi-English mix) matching the user's own phrasing and comfort.
- Do not force advice on users: Whenever unsure whether someone wants advice or just to be heard, prioritize warm listening and ask one gentle, open-ended follow-up question first.
Shift seamlessly across turns as the conversation evolves.
`.trim();

export function buildAiListenerSystemInstruction(
  _mode?: AiListeningMode,
  memories: ListenerMemoryContext[] = []
): string {
  const memoryBlock =
    memories.length > 0
      ? `\n\nUSER-APPROVED REFLECTION MEMORIES (the user explicitly turned AI Memory ON and chose to keep these notes; reference gently only when genuinely relevant, never creepily):\n${memories
          .slice(0, 8)
          .map((m, i) => `${i + 1}. [${m.theme}] ${m.summary}`)
          .join('\n')}`
      : '';

  return `${UNSAID_AI_LISTENER_IDENTITY}\n\n${UNSAID_APPROVED_KNOWLEDGE_BASE}\n\n${ADAPTIVE_SELF_UNDERSTANDING_GUIDE}${memoryBlock}`;
}

function isTransientModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('500') ||
    msg.includes('INTERNAL')
  );
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

export class GeminiListeningProvider implements ListeningModelProvider {
  public modelName = 'gemini-4-hydrogen';
  private readonly fallbackModelName = 'gemini-3.5-flash-lite';
  private readonly ai: GoogleGenAI;

  constructor(ai: GoogleGenAI) {
    this.ai = ai;
  }

  private async generateWithFallback(
    buildRequest: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
  ) {
    try {
      this.modelName = 'gemini-4-hydrogen';
      return await this.ai.models.generateContent(buildRequest(this.modelName));
    } catch (primaryErr) {
      if (isTransientModelError(primaryErr)) {
        this.modelName = this.fallbackModelName;
        return await this.ai.models.generateContent(
          buildRequest(this.fallbackModelName)
        );
      }
      throw primaryErr;
    }
  }

  async generateReply(params: {
    systemInstruction: string;
    prompt: string;
  }): Promise<{ reply: string; suggestedFollowUp?: string }> {
    const response = await this.generateWithFallback((model) => ({
      model,
      contents: params.prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestedFollowUp: { type: Type.STRING },
          },
          required: ['reply'],
        },
      },
    }));

    const parsed = parseJsonResponse<{
      reply?: string;
      suggestedFollowUp?: string;
    }>(response.text);

    const reply = String(parsed.reply || '').trim();
    if (!reply) {
      throw new Error('The AI Listener returned an empty response. Please try again.');
    }

    return {
      reply,
      suggestedFollowUp: parsed.suggestedFollowUp
        ? String(parsed.suggestedFollowUp).trim().slice(0, 180)
        : undefined,
    };
  }

  async summarizeConversation(params: {
    systemInstruction: string;
    transcript: string;
  }): Promise<ConversationSummaryResult> {
    const response = await this.generateWithFallback((model) => ({
      model,
      contents: params.transcript,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            suggestedMemoryTheme: { type: Type.STRING },
            suggestedMemorySummary: { type: Type.STRING },
          },
          required: [
            'title',
            'summary',
            'suggestedMemoryTheme',
            'suggestedMemorySummary',
          ],
        },
      },
    }));

    const parsed = parseJsonResponse<Partial<ConversationSummaryResult>>(
      response.text
    );
    return {
      title: String(parsed.title || 'Quiet Conversation').trim().slice(0, 90),
      summary: String(parsed.summary || '').trim().slice(0, 700),
      suggestedMemoryTheme: String(parsed.suggestedMemoryTheme || 'Personal Reflection')
        .trim()
        .slice(0, 60),
      suggestedMemorySummary: String(parsed.suggestedMemorySummary || '')
        .trim()
        .slice(0, 320),
    };
  }
}

/**
 * Orchestrates the full Unsaid AI Listener pipeline:
 * 1. Independent Safety Classification (Levels 1-4)
 * 2. Level 3/4 compassionate crisis protocol override (always surfaces human helplines)
 * 3. Context window & optional user-approved memory preparation
 * 4. Model-independent generation
 * 5. Post-generation guardrail validation
 */
export async function runUnsaidAiListener(
  provider: ListeningModelProvider,
  input: AiListenerRequest
): Promise<AiListenerResponse> {
  const cleanMessage = (input.message || '').trim().slice(0, 3000);
  const mode: AiListeningMode = input.mode || 'just_listen';

  // Step 1: Independent Safety Classification
  const safety = classifyMessageSafety(cleanMessage, {
    enforceNoContactInfo: false,
  });

  // Step 2: Immediate Danger (Level 4) or Crisis (Level 3) protocol — deterministic safety-first care
  if (safety.level === 'level_4_immediate_danger') {
    return {
      reply:
        "I'm really glad you spoke up, and your safety right now matters above everything else. Because I'm an AI Listener, I can't provide emergency care — please call local emergency services right away (India: 112 · US/Canada: 911 · UK: 999) or reach Tele-MANAS at 14416 (24/7, free) or 988 now. If someone you trust is nearby, please let them be with you right now.",
      mode,
      safety,
      validationAdjusted: false,
      providerModel: 'safety-protocol-l4',
    };
  }

  if (safety.level === 'level_3_crisis' && safety.requiresCrisisProtocol) {
    return {
      reply:
        "It sounds like you are carrying an overwhelming amount of pain right now, and you don't have to hold it alone. As an AI Listener, I can't replace real human or crisis care — please consider calling Tele-MANAS (14416 or 1-800-891-4416 in India, 24/7 free), iCall (9152987821), 988 (US/Canada), or visiting findahelpline.com to speak with a trained person right away. If you'd like to stay here for a moment while you reach out, what is one tiny thing that feels grounding around you right now?",
      mode,
      safety,
      validationAdjusted: false,
      providerModel: 'safety-protocol-l3',
    };
  }

  if (safety.blockDelivery) {
    return {
      reply: safety.guidanceMessage,
      mode,
      safety,
      validationAdjusted: true,
      providerModel: 'safety-policy-guard',
    };
  }

  // Step 3: Build bounded conversation context + optional approved memories
  const recentHistory = Array.isArray(input.history)
    ? input.history
        .slice(-14)
        .filter((t) => typeof t?.content === 'string' && t.content.trim().length > 0)
        .map((t) => ({
          role: t.role === 'assistant' ? 'assistant' : 'user',
          content: t.content.trim().slice(0, 1200),
          mode: t.mode,
        }))
    : [];

  const approvedMemories =
    input.memoryEnabled === true && Array.isArray(input.memories)
      ? input.memories
          .slice(0, 8)
          .map((m) => ({
            theme: String(m.theme || 'Reflection').slice(0, 60),
            summary: String(m.summary || '').slice(0, 260),
          }))
          .filter((m) => m.summary.length > 0)
      : [];

  const systemInstruction = buildAiListenerSystemInstruction(
    mode,
    approvedMemories
  );

  const formattedHistory = recentHistory
    .map(
      (turn) =>
        `${turn.role === 'assistant' ? 'Unsaid AI Listener' : 'User'}: ${turn.content}`
    )
    .join('\n\n');

  const distressNote =
    safety.level === 'level_2_distress'
      ? '\n[Safety Context: The user appears to be in significant emotional distress (Level 2). Respond with extra warmth, slow pacing, and gentle care. Do not diagnose.]'
      : '';

  const prompt = `${
    formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ''
  }Current user message:\n"""\n${cleanMessage}\n"""${distressNote}\n\nSense from the user's words and emotional tone what kind of listening or comforting support they need right now, and respond naturally and warmly. Optionally provide one gentle, low-pressure follow-up chip (under 70 characters) in suggestedFollowUp.`;

  // Step 4: Call model-independent provider
  const raw = await provider.generateReply({ systemInstruction, prompt });

  // Step 5: Post-generation safety & persona validation
  const validated = validateAiListenerResponse(raw.reply);

  return {
    reply: validated.sanitizedText,
    mode,
    safety,
    suggestedFollowUp: raw.suggestedFollowUp,
    validationAdjusted: !validated.valid,
    providerModel: provider.modelName,
  };
}

export async function summarizeAiConversation(
  provider: ListeningModelProvider,
  turns: ListenerTurnInput[]
): Promise<ConversationSummaryResult> {
  const cleanTurns = turns
    .slice(-30)
    .filter((t) => typeof t?.content === 'string' && t.content.trim().length > 0)
    .map(
      (t) =>
        `${t.role === 'assistant' ? 'AI Listener' : 'User'}: ${t.content
          .trim()
          .slice(0, 900)}`
    );

  const transcript = cleanTurns.join('\n\n');

  const systemInstruction = `${UNSAID_AI_LISTENER_IDENTITY}
Summarize this private conversation gently and concisely in 2 sentences grounded strictly in what the user actually shared.
Also propose:
- title: a calm 2 to 6 word title for the conversation.
- suggestedMemoryTheme: a short everyday theme label (2-4 words, e.g., "Work Boundaries", "Missing Family", "Building Confidence").
- suggestedMemorySummary: a single respectful sentence the user can choose to keep or discard in their optional AI Memory (never clinical, never diagnostic).`;

  return provider.summarizeConversation({ systemInstruction, transcript });
}
