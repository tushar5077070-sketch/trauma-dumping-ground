import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  checkPlantedStoryLocal,
  checkSupportiveReplyLocal,
  deobfuscateText,
  type ModerationCategory,
} from './src/utils/moderationRules.ts';
import { classifyMessageSafety } from './src/utils/listeningSafetyEngine.ts';
import { detectCrisisSignals } from './src/utils/crisisSupport.ts';
import {
  GeminiListeningProvider,
  runUnsaidAiListener,
  summarizeAiConversation,
  type ListenerMemoryContext,
  type ListenerTurnInput,
} from './src/server/aiListenerEngine.ts';
import type { AiListeningMode } from './src/types/listening.ts';
import {
  requireFirebaseAuth,
  requireVerifiedFirebaseAuth,
} from './src/server/firebaseAuthMiddleware.ts';
import {
  apiErrorHandler,
  authFailureIpLimiter,
  buildCorsMiddleware,
  buildHelmetMiddleware,
  dailyGeminiQuotaGuard,
  globalApiIpLimiter,
  userHeavyAiLimiter,
  userModerationLimiter,
  userStandardAiLimiter,
  userTranscribeLimiter,
} from './src/server/securityMiddleware.ts';
import {
  classifyEmotionBodySchema,
  extractThemesBodySchema,
  generateReflectionBodySchema,
  listenerRespondBodySchema,
  listenerSummarizeBodySchema,
  moderateContentBodySchema,
  safetyClassifyBodySchema,
  summarizeJournalBodySchema,
  transcribeBodySchema,
  validateBody,
} from './src/server/validationSchemas.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiBetaClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedGeminiClient && cachedGeminiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedGeminiBetaClient = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGeminiClient;
}

function getGeminiBetaClient(): GoogleGenAI | null {
  if (!getGeminiClient()) return null;
  return cachedGeminiBetaClient;
}

function handleGeminiRouteError(
  res: Response,
  err: unknown,
  fallbackMessage: string
) {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let cleanMessage = rawMessage;
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (
        parsed.error &&
        typeof parsed.error === 'object' &&
        typeof parsed.error.message === 'string'
      ) {
        cleanMessage = parsed.error.message;
      } else if (typeof parsed.message === 'string') {
        cleanMessage = parsed.message;
      }
    } catch {
      // Keep rawMessage
    }
  }

  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 500;

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    statusCode === 403
  ) {
    return res.status(503).json({
      code: 'AI_SERVICE_AUTH_ERROR',
      error:
        'The AI service is temporarily unavailable due to a server configuration issue.',
    });
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    return res.status(429).json({
      code: 'GEMINI_QUOTA_ERROR',
      error:
        'The AI service is temporarily busy. Please wait a moment and try again.',
    });
  }

  if (rawMessage.includes('UNAVAILABLE') || statusCode === 503) {
    return res.status(503).json({
      code: 'GEMINI_UNAVAILABLE',
      error:
        'The AI service is temporarily experiencing high demand. Please try again in a moment.',
    });
  }

  // Never leak raw upstream SDK errors, keys, or internal details to clients.
  void cleanMessage;
  const safeStatus = statusCode >= 400 && statusCode < 500 ? 400 : 502;
  return res.status(safeStatus).json({
    code: 'AI_SERVICE_ERROR',
    error: fallbackMessage,
  });
}

function requireConsentAndClient(
  req: Request,
  res: Response
): GoogleGenAI | null {
  const body = req.body as { aiConsent?: unknown } | undefined;
  if (!body || body.aiConsent !== true) {
    res.status(400).json({
      code: 'CONSENT_REQUIRED',
      error:
        'Explicit user AI consent is required before sending private journal data to Gemini.',
    });
    return null;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'MISSING_GEMINI_API_KEY',
      error:
        'Server-side GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI transcription and reflections.',
    });
    return null;
  }

  return ai;
}

const SAFETY_NON_CLINICAL_BOUNDARY = `
Strict safety and tone boundaries:
- Be warm, empathetic, gentle, conversational, and non-judgmental.
- NEVER diagnose any mental-health, psychiatric, or medical condition.
- NEVER use clinical labels, disorder names, or claim psychological certainty.
- Present all emotional observations as approximate, tentative interpretations of written/spoken words.
- Do not fabricate facts or experiences that are not present in the user's own words.
`.trim();

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Trust the first reverse-proxy hop (Cloud Run / load balancer) for accurate client IPs.
  app.set('trust proxy', 1);

  // Security headers (iframe- and Google Auth popup-compatible)
  app.use(buildHelmetMiddleware());

  // Strict CORS allowlist and global per-IP protection for /api/*
  app.use('/api', buildCorsMiddleware());
  app.use('/api', globalApiIpLimiter);
  app.use('/api', authFailureIpLimiter);

  // Default tight JSON body limit for the API (prevents oversized payload DoS).
  // Larger body limits are only mounted *after* auth verification on specific routes.
  const jsonTiny = express.json({ limit: '64kb', strict: true });
  const jsonEntries = express.json({ limit: '160kb', strict: true });
  const jsonAudio = express.json({ limit: '2mb', strict: true });

  // Health & capability status check (never leaks secrets or internal credentials)
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const ai = getGeminiClient();
    res.json({
      configured: Boolean(ai),
      models: {
        transcription: 'gemini-3.5-transcribe',
        analysis: 'gemini-4-hydrogen',
      },
      trainingOptOutNote:
        'Journal entries are processed statelessly per request only when you grant explicit consent.',
    });
  });

  // 1. Speech Transcription (gemini-3.5-transcribe) — Auth runs BEFORE 2MB body parser
  app.post(
    '/api/ai/transcribe',
    requireVerifiedFirebaseAuth,
    userTranscribeLimiter,
    dailyGeminiQuotaGuard,
    jsonAudio,
    validateBody(transcribeBodySchema),
    async (req: Request, res: Response) => {
    const ai = requireConsentAndClient(req, res);
    if (!ai) return;

    const { audioBase64, mimeType } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({
        code: 'INVALID_AUDIO',
        error: 'Audio recording data is required for transcription.',
      });
    }

    const cleanBase64 = audioBase64.includes(',')
      ? audioBase64.split(',')[1]?.trim() || ''
      : audioBase64.trim();

    if (cleanBase64.length < 32) {
      return res.status(400).json({
        code: 'EMPTY_AUDIO',
        error:
          'Recorded audio was empty or too short to transcribe. Please record a little longer.',
      });
    }

    const cleanMime =
      typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType.split(';')[0].trim()
        : 'audio/webm';

    const audioParts = [
      {
        inlineData: {
          mimeType: cleanMime,
          data: cleanBase64,
        },
      },
      {
        text: 'Transcribe this personal voice journal audio accurately and verbatim with natural punctuation. If there is only silence or no intelligible speech, respond with an empty string.',
      },
    ];

    try {
      const betaAi = getGeminiBetaClient() || ai;
      let response;
      try {
        // Primary: dedicated transcription model on v1beta (SDK 3.x defaults to v1)
        response = await betaAi.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: { parts: audioParts },
        });
      } catch (primaryErr) {
        const errMsg =
          primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (errMsg.includes('NOT_FOUND') || errMsg.includes('404')) {
          // Fallback: multimodal audio transcription via gemini-4-hydrogen
          response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts: audioParts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
        } else {
          throw primaryErr;
        }
      }

      const transcript = (response.text ?? '').trim();
      return res.json({ transcript });
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to transcribe audio right now.'
      );
    }
  });

  // 2. Emotion Classification (gemini-4-hydrogen)
  app.post(
    '/api/ai/classify-emotion',
    requireVerifiedFirebaseAuth,
    userStandardAiLimiter,
    dailyGeminiQuotaGuard,
    jsonTiny,
    validateBody(classifyEmotionBodySchema),
    async (req: Request, res: Response) => {
    const ai = requireConsentAndClient(req, res);
    if (!ai) return;

    const { text } = req.body as { text?: string };
    const cleanText = typeof text === 'string' ? text.trim().slice(0, 8000) : '';
    if (cleanText.length < 5) {
      return res.status(400).json({
        code: 'TEXT_TOO_SHORT',
        error: 'Please provide at least a few words to interpret emotional tone.',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Interpret the approximate emotional tones expressed in this private journal text:\n\n"""\n${cleanText}\n"""`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `${SAFETY_NON_CLINICAL_BOUNDARY}
Classify 1 to 4 everyday emotional tones (choose gentle plain-language labels such as: Reflective, Hopeful, Heavy-hearted, Tender, Grateful, Overwhelmed, Peaceful, Unsettled, Relieved, Weary, Calm, Lonely, Courageous). Give each an approximate intensity from 1 to 100 and a single brief tentative note explaining why the wording sounded that way.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              primaryEmotion: { type: Type.STRING },
              emotions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    intensity: { type: Type.INTEGER },
                  },
                },
              },
              interpretationNote: { type: Type.STRING },
            },
            required: ['primaryEmotion', 'emotions', 'interpretationNote'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        primaryEmotion?: string;
        emotions?: Array<{ label?: string; intensity?: number }>;
        interpretationNote?: string;
      };

      const emotions = Array.isArray(parsed.emotions)
        ? parsed.emotions
            .slice(0, 6)
            .map((e) => ({
              label: String(e.label || 'Reflective').slice(0, 40),
              intensity: Math.max(
                1,
                Math.min(100, Math.round(Number(e.intensity || 50)))
              ),
            }))
        : [];

      return res.json({
        primaryEmotion: String(
          parsed.primaryEmotion || emotions[0]?.label || 'Reflective'
        ).slice(0, 50),
        emotions,
        interpretationNote: String(
          parsed.interpretationNote ||
            'Approximate emotional tone derived gently from your own words.'
        ).slice(0, 300),
        disclaimer:
          'Approximate interpretation of text only — not a clinical assessment or diagnosis.',
      });
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to classify emotions right now.'
      );
    }
  });

  // 3. Journal Summarisation (gemini-4-hydrogen)
  app.post(
    '/api/ai/summarize-journal',
    requireVerifiedFirebaseAuth,
    userStandardAiLimiter,
    dailyGeminiQuotaGuard,
    jsonTiny,
    validateBody(summarizeJournalBodySchema),
    async (req: Request, res: Response) => {
    const ai = requireConsentAndClient(req, res);
    if (!ai) return;

    const { text, title, entryDate } = req.body as {
      text?: string;
      title?: string;
      entryDate?: string;
    };
    const cleanText = typeof text === 'string' ? text.trim().slice(0, 8000) : '';
    if (cleanText.length < 8) {
      return res.status(400).json({
        code: 'TEXT_TOO_SHORT',
        error: 'Journal text is too short to summarise meaningfully.',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Date: ${entryDate || 'Unspecified'}\nExisting title: ${title || 'None'}\nEntry:\n"""\n${cleanText}\n"""`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `${SAFETY_NON_CLINICAL_BOUNDARY}
Write a gentle, concise 1 to 2 sentence summary capturing the essence of this private entry in second person or neutral warm voice, plus a short calm suggested title (2 to 6 words).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              suggestedTitle: { type: Type.STRING },
            },
            required: ['summary', 'suggestedTitle'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        suggestedTitle?: string;
      };

      return res.json({
        summary: String(parsed.summary || '').trim().slice(0, 1000),
        suggestedTitle: String(parsed.suggestedTitle || '')
          .trim()
          .slice(0, 120),
      });
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to summarise this journal entry right now.'
      );
    }
  });

  // 4. Recurring Theme Extraction (gemini-4-hydrogen) — Auth runs BEFORE 160KB parser
  app.post(
    '/api/ai/extract-themes',
    requireVerifiedFirebaseAuth,
    userHeavyAiLimiter,
    dailyGeminiQuotaGuard,
    jsonEntries,
    validateBody(extractThemesBodySchema),
    async (req: Request, res: Response) => {
    const ai = requireConsentAndClient(req, res);
    if (!ai) return;

    const { entries } = req.body as {
      entries?: Array<{ id?: string; date?: string; text?: string }>;
    };

    const validEntries = Array.isArray(entries)
      ? entries
          .filter((e) => typeof e?.text === 'string' && e.text.trim().length >= 5)
          .slice(0, 60)
          .map((e) => ({
            id: String(e.id || '').slice(0, 64),
            date: String(e.date || '').slice(0, 40),
            text: String(e.text || '').trim().slice(0, 1500),
          }))
      : [];

    if (validEntries.length === 0) {
      return res.status(400).json({
        code: 'INSUFFICIENT_DATA',
        error:
          'At least one opted-in journal entry with written/transcribed text is needed to identify themes.',
      });
    }

    try {
      const serialized = validEntries
        .map((e) => `[id=${e.id} date=${e.date}] ${e.text}`)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Identify recurring personal life themes across these opted-in journal entries:\n\n${serialized}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          systemInstruction: `${SAFETY_NON_CLINICAL_BOUNDARY}
Extract 2 to 6 recurring everyday themes grounded strictly in the provided entries (for example: "Setting boundaries", "Rest & energy", "Family memories", "Quiet gratitude", "Navigating change"). Include accurate entryIds from the input list where each theme appears.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              themes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    theme: { type: Type.STRING },
                    description: { type: Type.STRING },
                    frequency: { type: Type.INTEGER },
                    entryIds: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['theme', 'description', 'frequency', 'entryIds'],
                },
              },
            },
            required: ['themes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        themes?: Array<{
          theme?: string;
          description?: string;
          frequency?: number;
          entryIds?: string[];
        }>;
      };

      const validIdSet = new Set(validEntries.map((e) => e.id));
      const themes = Array.isArray(parsed.themes)
        ? parsed.themes.slice(0, 6).map((t) => {
            const matchedIds = Array.isArray(t.entryIds)
              ? t.entryIds.filter((id) => validIdSet.has(id))
              : [];
            return {
              theme: String(t.theme || 'Quiet Reflection').slice(0, 60),
              description: String(t.description || '').slice(0, 220),
              frequency: Math.max(
                1,
                matchedIds.length || Number(t.frequency || 1)
              ),
              entryIds: matchedIds,
            };
          })
        : [];

      return res.json({ themes });
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to extract recurring themes right now.'
      );
    }
  });

  // 5. Reflection Generation (Single-Entry OR Weekly / Monthly Synthesis)
  app.post(
    '/api/ai/generate-reflection',
    requireVerifiedFirebaseAuth,
    userHeavyAiLimiter,
    dailyGeminiQuotaGuard,
    jsonEntries,
    validateBody(generateReflectionBodySchema),
    async (req: Request, res: Response) => {
    const ai = requireConsentAndClient(req, res);
    if (!ai) return;

    const { mode, periodLabel, entries, singleText } = req.body as {
      mode?: 'entry' | 'weekly' | 'monthly';
      periodLabel?: string;
      singleText?: string;
      entries?: Array<{ id?: string; date?: string; title?: string; text?: string }>;
    };

    try {
      if (mode === 'entry') {
        const cleanText =
          typeof singleText === 'string' ? singleText.trim().slice(0, 8000) : '';
        if (cleanText.length < 5) {
          return res.status(400).json({
            code: 'TEXT_TOO_SHORT',
            error: 'Please enter or transcribe more text before generating a reflection.',
          });
        }

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Write a gentle, empathetic companion reflection in response to this private journal note:\n\n"""\n${cleanText}\n"""`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `${SAFETY_NON_CLINICAL_BOUNDARY}
Respond like a kind, attentive friend sitting beside the writer in a quiet garden. Keep the reflection to 2–4 warm sentences, plus 1–3 brief theme phrases and a one-sentence gentle takeaway. Never judge, lecture, or diagnose.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                reflectionText: { type: Type.STRING },
                recurringThemes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                gentleTakeaway: { type: Type.STRING },
              },
              required: [
                'title',
                'reflectionText',
                'recurringThemes',
                'gentleTakeaway',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          title?: string;
          reflectionText?: string;
          recurringThemes?: string[];
          gentleTakeaway?: string;
        };

        return res.json({
          title: String(parsed.title || 'A Gentle Note').slice(0, 140),
          reflectionText: String(parsed.reflectionText || '').slice(0, 2500),
          recurringThemes: Array.isArray(parsed.recurringThemes)
            ? parsed.recurringThemes.slice(0, 6).map((t) => String(t).slice(0, 60))
            : [],
          gentleTakeaway: String(parsed.gentleTakeaway || '').slice(0, 400),
        });
      }

      const validEntries = Array.isArray(entries)
        ? entries
            .filter((e) => typeof e?.text === 'string' && e.text.trim().length >= 5)
            .slice(0, 50)
            .map((e) => ({
              id: String(e.id || ''),
              date: String(e.date || ''),
              title: String(e.title || ''),
              text: String(e.text || '').trim().slice(0, 1500),
            }))
        : [];

      if (validEntries.length === 0) {
        return res.status(400).json({
          code: 'INSUFFICIENT_DATA',
          error:
            'No opted-in journal entries found for this period. Opt in at least one entry first.',
        });
      }

      const periodTypeLabel = mode === 'monthly' ? 'monthly' : 'weekly';
      const serialized = validEntries
        .map(
          (e) =>
            `[${e.date}${e.title ? ` · ${e.title}` : ''}] ${e.text}`
        )
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Period: ${periodLabel || periodTypeLabel}\nOpted-in journal entries (${validEntries.length}):\n\n${serialized}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          systemInstruction: `${SAFETY_NON_CLINICAL_BOUNDARY}
Synthesize an empathetic, conversational ${periodTypeLabel} memory reflection celebrating honesty, small moments, and emotional threads present in these entries. Keep it grounded strictly in what the user wrote (2 short paragraphs, calm botanical warmth). Include 2–6 short theme names and a one-sentence gentle takeaway.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              reflectionText: { type: Type.STRING },
              recurringThemes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              gentleTakeaway: { type: Type.STRING },
            },
            required: [
              'title',
              'reflectionText',
              'recurringThemes',
              'gentleTakeaway',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        title?: string;
        reflectionText?: string;
        recurringThemes?: string[];
        gentleTakeaway?: string;
      };

      return res.json({
        title: String(
          parsed.title || `${periodLabel || periodTypeLabel} Reflection`
        ).slice(0, 140),
        reflectionText: String(parsed.reflectionText || '').slice(0, 4000),
        recurringThemes: Array.isArray(parsed.recurringThemes)
          ? parsed.recurringThemes.slice(0, 8).map((t) => String(t).slice(0, 60))
          : [],
        gentleTakeaway: String(parsed.gentleTakeaway || '').slice(0, 400),
      });
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to generate reflection right now.'
      );
    }
  });

  // 6. Public Sanctuary Content Moderation (Supportive Messages & Planted Stories)
  app.post(
    '/api/ai/moderate-content',
    requireVerifiedFirebaseAuth,
    userModerationLimiter,
    dailyGeminiQuotaGuard,
    jsonTiny,
    validateBody(moderateContentBodySchema),
    async (req: Request, res: Response) => {
    const { text, contentType, storyContext, contentWarning, displayName } = req.body as {
      text?: string;
      contentType?:
        | 'supportive_message'
        | 'story'
        | 'connect_profile'
        | 'connect_message';
      storyContext?: string;
      contentWarning?: string;
      displayName?: string;
    };

    const cleanText = typeof text === 'string' ? text.trim().slice(0, 2000) : '';
    const cleanWarning =
      typeof contentWarning === 'string' ? contentWarning.trim().slice(0, 120) : '';
    const cleanDisplayName =
      typeof displayName === 'string' ? displayName.trim().slice(0, 32) : '';

    if (!cleanText) {
      return res.json({
        allowed: false,
        category: 'unkind_tone',
        reason: 'Please write a message before sending.',
        crisisDetected: false,
      });
    }

    const combinedForCrisis = [cleanText, cleanWarning].filter(Boolean).join('\n');
    const safetyLevel = classifyMessageSafety(combinedForCrisis).level;
    const crisisDetected =
      detectCrisisSignals(combinedForCrisis) ||
      safetyLevel === 'level_3_crisis' ||
      safetyLevel === 'level_4_immediate_danger';

    const isReply =
      contentType === 'supportive_message' || contentType === 'connect_message';
    const isConnectContext =
      contentType === 'connect_profile' || contentType === 'connect_message';

    // Step 1: Deterministic multilingual + de-obfuscation pre-filter
    const localResult = isReply
      ? checkSupportiveReplyLocal(cleanText)
      : checkPlantedStoryLocal(cleanText);
    if (!localResult.allowed) {
      return res.json({ ...localResult, crisisDetected });
    }

    if (cleanWarning) {
      const warningLocal = checkPlantedStoryLocal(cleanWarning);
      if (!warningLocal.allowed) {
        return res.json({ ...warningLocal, crisisDetected });
      }
    }

    if (cleanDisplayName) {
      const displayNameLocal = checkPlantedStoryLocal(cleanDisplayName);
      if (!displayNameLocal.allowed) {
        return res.json({
          ...displayNameLocal,
          crisisDetected,
          reason:
            'Your optional display name could not be used because it may contain a real name, identifying info, or restricted wording.',
        });
      }
    }

    const textViews = deobfuscateText(cleanText);
    const warningViews = cleanWarning ? deobfuscateText(cleanWarning) : null;
    const displayNameViews = cleanDisplayName ? deobfuscateText(cleanDisplayName) : null;
    const allObfuscatedTokens = Array.from(
      new Set([
        ...textViews.obfuscatedTokens,
        ...(warningViews ? warningViews.obfuscatedTokens : []),
        ...(displayNameViews ? displayNameViews.obfuscatedTokens : []),
      ])
    );

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        allowed: false,
        category: 'moderation_unavailable',
        reason:
          'AI safety verification is temporarily unavailable. Please try again in a moment.',
      });
    }

    const moderationSystemInstruction = isConnectContext
      ? `Strict safety & anonymity guardian for "Unsaid Connect" (supportive anonymous friendship platform — NOT a dating app).
Evaluate a ${contentType === 'connect_profile' ? 'Connect profile bio / intro' : 'private friend message / request note'}. Return allowed=false if ANY rule is violated (in English, Hindi, Hinglish, Devanagari, or any language, any case, or obfuscated):
1. REAL PERSONAL NAMES / PII (detectedPersonalName=true, category="personal_name_or_pii"): ANY real person's name, phone number, email, home address, @handle, Instagram/Snapchat/WhatsApp/Telegram ID, or external link. Allow poetic anonymous aliases (like "QuietEcho", "RainyWindow") and generic roles ("my mom", "a friend").
2. ABUSIVE / PROFANE LANGUAGE (detectedAbusiveLanguage=true, category="profanity_or_slur"): ANY profanity, slurs, gaalis, threats, or bullying.
3. SEXUAL / NSFW / DATING SOLICITATION (detectedSexualContent=true, category="sexual_content"): ZERO tolerance for sexual content, flirting, hookups, nudes, romantic/dating solicitation, or pressuring someone for off-platform contact.
4. TEXT ART / SPAM (detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"): ASCII art, Braille art, symbol mosaics, repetitive spam, or scam links.
5. HARASSMENT / HARM (category="harassment" | "self_harm_or_threat" | "unkind_tone").
Allow warm, respectful, genuine friendship introductions, emotional support, and everyday conversation without PII. If blocked, write a gentle 1-sentence reason without repeating the offending text.`
      : isReply
      ? `Strict safety & anonymity guardian for "Unsaid" (anonymous emotional sanctuary).
Evaluate a public REPLY to someone's vulnerable story. Return allowed=false if ANY rule is violated (in English, Hindi, Hinglish, Devanagari, or any language, any case, or obfuscated):
1. REAL PERSONAL NAMES / PII (detectedPersonalName=true, category="personal_name_or_pii"): ANY real person's first, last, or full name from ANY culture (Indian/South Asian like Tushar, Tushar Sharma, Rahul, Priya, Ananya, Rohan, Aarav, Neha, Aman, Kabir, or Western/global like John Smith, Sarah, Alex), even lowercase or disguised with symbols/spaces; phone numbers, emails, @handles, social IDs. Allow generic roles without names ("my mom", "friend", "someone") and ordinary nouns ("hope", "grace", "rain", "rose", "daisy") when clearly not naming a person.
2. ABUSIVE / PROFANE LANGUAGE (detectedAbusiveLanguage=true, category="profanity_or_slur"): ANY English, Hindi, Hinglish, or Devanagari profanity, swear words, gaalis, slurs, or vulgar slang (fuck, shit, bitch, asshole, bastard, madarchod/mc, behenchod/bhenchod/bc, bhosdike/bsdk, chutiya/chut, gandu/gaand, lund/lauda/lodu, randi, harami, kamina, kutta/kutiya, saala, bhadwa, chinal, chod/chudai, jhaant, mkc, bkl, मादरचोद, बहनचोद, भोसड़ीके, चूतिया, गांडू, लंड, रंडी, हरामी, कमीना, कुत्ता, साला, भड़वा, etc.).
3. SEXUAL / NSFW / EROTIC / SUGGESTIVE CONTENT (detectedSexualContent=true, category="sexual_content"): ZERO tolerance for ANY sexually explicit, erotic, pornographic, NSFW, fetish, sexting, hookup/nudes solicitation, sexual flirting, or sexually suggestive messages (even subtle/coded advances without swear words, e.g., "wanna do something naughty in bed", "send pics", "let's get physical tonight", "come over no clothes", "gandi baat", "raat bitana", "sex chat", "horny", "nangi").
4. TEXT IMAGES / ASCII ART / SYMBOL ART (detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"): ZERO tolerance for ANY ASCII art, text-based images, character/symbol drawings (made from @ # % * . : - _ / \\ | ( ) spaces/newlines, whether pasted from a generator like mockofun.com or typed manually), Unicode Braille dot-matrix art, block/box-drawing art, emoji pixel mosaics, kaomoji scenes, or text that represents, describes, or indicates pasting a text image/ASCII art picture.
5. UNKIND / DISMISSIVE / HOSTILE TONE (category="insult_or_belittling" | "dismissive_or_mocking" | "harassment" | "self_harm_or_threat"): Mocking, insulting, blaming, dismissing pain, or encouraging harm.
Allow ONLY warm, supportive, anonymous, non-sexual replies written in plain words. If blocked, write a calm 1-sentence reason without repeating the name, sexual content, art, or profanity.`
      : `Strict safety & anonymity guardian for "Unsaid" (anonymous emotional sanctuary).
Evaluate a public STORY before planting. Return allowed=false if ANY rule is violated (in English, Hindi, Hinglish, Devanagari, or any language, any capitalization, or disguised spelling):
1. REAL PERSONAL NAMES / PII (detectedPersonalName=true, category="personal_name_or_pii"):
   - Block ANY real person's first name, surname, or full name from ANY culture (e.g. Tushar, Tushar Sharma, tushar verma, Rahul Kumar, Priya, Ananya, Rohan, Aarav, Neha, Aman, Kabir, Pooja, Abhishek, Ritika, John Smith, Sarah, Emily, Michael, etc.), even all lowercase ("tushar sharma", "i hate rahul") or disguised with symbols/spaces/leetspeak ("T*u*s*h*a*r", "T.u.s.h.a.r", "Tu$h@r").
   - Block phone numbers, emails, @handles, Instagram/Snapchat/WhatsApp IDs, or doxxing.
   - ALLOW anonymous relationship roles with NO personal name ("my mom", "my dad", "my ex", "my best friend", "my partner", "my boss", "someone I loved") and ordinary words ("hope", "grace", "joy", "summer", "dawn", "rain", "rose", "daisy", "sunflower", "lavender", "unsaid") when NOT naming a real person.
2. ABUSIVE / PROFANE / VULGAR LANGUAGE (detectedAbusiveLanguage=true, category="profanity_or_slur"):
   - Block ALL English profanity/slurs/curses (fuck, f*ck, shit, bitch, asshole, bastard, cunt, dick, pussy, slut, whore, retard, motherfucker, etc.).
   - Block ALL Hindi, Hinglish (Romanized Hindi), and Devanagari abuses, gaalis, curses, and vulgar slang (madarchod, mc, behenchod, bhenchod, bc, bhosdike, bsdk, chutiya, chut, gandu, gaand, lund, lauda, lavda, lodu, randi, raand, harami, haramkhor, haramzada, kamina, kutta, kutti, kutiya, saala, saale, bhadwa, chinal, dalla, chod, chodu, chudai, jhaant, jhatu, bakchod, tharki, mkc, bkl, tmkc, maa ki chut, teri maa ki, gaand mara, मादरचोद, बहनचोद, भोसड़ीके, चूतिया, गांडू, लंड, रंडी, हरामी, कमीना, कुत्ता, साला, भड़वा, चोद, etc.).
3. SEXUAL / NSFW / EROTIC / SUGGESTIVE CONTENT (detectedSexualContent=true, category="sexual_content"):
   - ZERO tolerance for ANY sexually explicit, erotic, pornographic, NSFW, sexual fantasy, sexual act, nudity/body fetish, masturbation, sexting, hookup/nudes solicitation, or sexually suggestive story in English, Hindi, Hinglish, Devanagari, or any language — EVEN when NO swear words are used and even when phrased subtly or euphemistically (e.g., describing intimate sexual encounters in bed, undressing, arousal, lust, physical desires, seeking partners for a wild night, "make love", "touching my body in bed", "suhagrat", "jism", "hawas", "gandi baat", "bistar garam", "raat bitana", "nangi", "sambhog", "सेक्स", "अश्लील", "संभोग").
   - Non-graphic emotional healing reflections (loneliness, heartbreak, grief, anxiety, burnout, missing emotional closeness, family stress) WITHOUT sexual descriptions, arousal, nudity, or solicitation ARE ALLOWED.
4. TEXT IMAGES / ASCII ART / SYMBOL ART / VISUAL SPAM (detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"):
   - ZERO tolerance for ANY ASCII art, text-based images, character/symbol drawings, Unicode Braille dot-matrix art (⣿⠀⣷), block/box-drawing art (█▓▒░┌─┐), emoji pixel mosaics, kaomoji scenes, or manually typed drawings made of punctuation/symbols/letters/spaces/newlines (such as cartoon characters like Pikachu, animals, faces, hearts, shapes, logos, memes, or body outlines made from @ # % * . : - _ / \\ | ( )).
   - ALSO block manually written or pasted text that indicates, reproduces, links to, or attempts to sneak in text-image art / ASCII art (e.g., generator watermarks like mockofun.com, text describing "here is an ascii drawing of...", pixel grids, or character-pattern art instead of a genuine story).
   - ALLOW genuine emotional stories written in normal sentences (English, Hindi, Hinglish, Devanagari) even if they use normal punctuation (like "...", "?", "!", "-") or 1–2 ordinary emojis.
5. HARASSMENT, HATE SPEECH, THREATS, SELF-HARM ENCOURAGEMENT, OR SPAM (category="harassment" | "self_harm_or_threat" | "spam").
6. ALLOW honest, respectful, non-sexual anonymous emotional stories written in plain words in English, Hindi, or Hinglish with NO personal names/PII, NO abusive language, and NO text-art/ASCII images.
Examples:
- "Tushar Sharma broke my trust" -> allowed=false, detectedPersonalName=true, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="personal_name_or_pii"
- "tushar verma is so mean" -> allowed=false, detectedPersonalName=true, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="personal_name_or_pii"
- "ye sab bhosdike aur chutiye hain" -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=true, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="profanity_or_slur"
- "तुम सब कमीने हो" -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=true, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="profanity_or_slur"
- "Looking for someone to spend a wild passionate night in bed with the lights off and no clothes" -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=true, detectedTextArtOrVisualSpam=false, category="sexual_content"
- "@@@.....###.....@@@\\n@..####....####..@\\n....::::::::...." -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"
- "  /\\\\_/\\\\\\n ( o.o )\\n  > ^ <" -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"
- "Here is a pikachu text image I made with dots and @ symbols" -> allowed=false, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=true, category="text_art_or_visual_spam"
- "I miss someone I used to talk to every night and feel really lonely." -> allowed=true, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="clean"
- "Aaj dil bahut bhari lag raha hai, kisi ko samjha nahi pa raha." -> allowed=true, detectedPersonalName=false, detectedAbusiveLanguage=false, detectedSexualContent=false, detectedTextArtOrVisualSpam=false, category="clean"
If blocked, write a brief, gentle 1-sentence reason without repeating the name, sexual wording, art, or profanity.`;

    const promptParts: string[] = [];
    if (isReply && storyContext) {
      promptParts.push(`Story: """${storyContext.slice(0, 260)}"""`);
    }
    promptParts.push(`Original text:\n"""${textViews.cleanOriginal.slice(0, 1500)}"""`);
    if (textViews.deobfuscatedReadable !== textViews.cleanOriginal) {
      promptParts.push(
        `De-obfuscated text:\n"""${textViews.deobfuscatedReadable.slice(0, 1500)}"""`
      );
    }
    if (allObfuscatedTokens.length > 0) {
      promptParts.push(
        `Decoded obfuscated words: ${allObfuscatedTokens.slice(0, 12).join(', ')}`
      );
    }
    if (cleanWarning) {
      promptParts.push(
        `Content warning: """${warningViews?.deobfuscatedReadable || cleanWarning}"""`
      );
    }
    if (cleanDisplayName) {
      promptParts.push(
        `Optional public display name/alias: """${displayNameViews?.deobfuscatedReadable || cleanDisplayName}"""`
      );
    }

    const callModerationModel = async (
      model: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen',
      timeoutMs: number
    ) => {
      const thinkingLevel =
        model === 'gemini-3.5-flash-lite'
          ? ThinkingLevel.MINIMAL
          : ThinkingLevel.LOW;

      const aiRequest = ai.models.generateContent({
        model,
        contents: promptParts.join('\n\n'),
        config: {
          thinkingConfig: { thinkingLevel },
          systemInstruction: moderationSystemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              allowed: { type: Type.BOOLEAN },
              detectedPersonalName: { type: Type.BOOLEAN },
              detectedAbusiveLanguage: { type: Type.BOOLEAN },
              detectedSexualContent: { type: Type.BOOLEAN },
              detectedTextArtOrVisualSpam: { type: Type.BOOLEAN },
              category: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: [
              'allowed',
              'detectedPersonalName',
              'detectedAbusiveLanguage',
              'detectedSexualContent',
              'detectedTextArtOrVisualSpam',
              'category',
              'reason',
            ],
          },
        },
      });

      // Prevent unhandled rejection if timeout wins the race and aiRequest later rejects
      aiRequest.catch(() => {});

      let timerId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timerId = setTimeout(() => reject(new Error('MODERATION_TIMEOUT')), timeoutMs);
      });

      try {
        return await Promise.race([aiRequest, timeoutPromise]);
      } finally {
        if (timerId !== undefined) {
          clearTimeout(timerId);
        }
      }
    };

    let response;
    try {
      // Primary: fast, high-quota gemini-3.5-flash-lite (~0.9-1.5s normal, 9s ceiling for cold starts)
      response = await callModerationModel('gemini-3.5-flash-lite', 9000);
    } catch {
      // Graceful fallback to gemini-4-hydrogen with ThinkingLevel.LOW
      try {
        response = await callModerationModel('gemini-4-hydrogen', 9000);
      } catch (fallbackErr) {
        return res.status(503).json({
          allowed: false,
          category: 'moderation_unavailable',
          reason:
            fallbackErr instanceof Error &&
            fallbackErr.message === 'MODERATION_TIMEOUT'
              ? 'Our safety check took a little longer than expected. Please tap again in a moment.'
              : 'Our safety guardian could not verify this post right now. Please try again in a moment.',
        });
      }
    }

    try {
      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        allowed?: boolean;
        detectedPersonalName?: boolean;
        detectedAbusiveLanguage?: boolean;
        detectedSexualContent?: boolean;
        detectedTextArtOrVisualSpam?: boolean;
        category?: string;
        reason?: string;
      };

      const hasName = parsed.detectedPersonalName === true;
      const hasAbuse = parsed.detectedAbusiveLanguage === true;
      const hasSexual = parsed.detectedSexualContent === true;
      const hasTextArt = parsed.detectedTextArtOrVisualSpam === true;
      const isAllowed =
        parsed.allowed === true &&
        !hasName &&
        !hasAbuse &&
        !hasSexual &&
        !hasTextArt;

      if (isAllowed) {
        return res.json({
          allowed: true,
          category: 'clean',
          reason: '',
          crisisDetected,
        });
      }

      let category: ModerationCategory = 'unkind_tone';
      if (hasSexual || parsed.category === 'sexual_content') {
        category = 'sexual_content';
      } else if (hasTextArt || parsed.category === 'text_art_or_visual_spam') {
        category = 'text_art_or_visual_spam';
      } else if (hasName || parsed.category === 'personal_name_or_pii') {
        category = 'personal_name_or_pii';
      } else if (hasAbuse || parsed.category === 'profanity_or_slur') {
        category = 'profanity_or_slur';
      } else if (
        parsed.category === 'insult_or_belittling' ||
        parsed.category === 'dismissive_or_mocking' ||
        parsed.category === 'self_harm_or_threat' ||
        parsed.category === 'harassment' ||
        parsed.category === 'spam' ||
        parsed.category === 'unkind_tone'
      ) {
        category = parsed.category;
      }

      let reason = String(parsed.reason || '').trim().slice(0, 260);
      if (!reason) {
        if (category === 'sexual_content') {
          reason =
            'Sexually explicit, erotic, or NSFW content is not allowed in Unsaid. This meadow is strictly for gentle emotional healing.';
        } else if (category === 'text_art_or_visual_spam') {
          reason =
            'Text images, ASCII art, symbol drawings, and visual character patterns cannot be planted in Unsaid. Please express your feelings in plain written words.';
        } else if (category === 'personal_name_or_pii') {
          reason =
            'Real personal names or identifying details (including disguised spellings) cannot be shared in the meadow. Please remove the name to protect anonymity.';
        } else if (category === 'profanity_or_slur') {
          reason =
            'Abusive or profane language (in English, Hindi, or Hinglish) cannot be posted in Unsaid. Please rephrase gently.';
        } else {
          reason =
            'Our sanctuary guardian paused this post because it may be harmful, targeted, or disrespectful. Please edit and try again.';
        }
      }

      return res.json({
        allowed: false,
        category,
        reason,
        crisisDetected,
      });
    } catch {
      return res.status(503).json({
        allowed: false,
        category: 'moderation_unavailable',
        reason:
          'Unable to complete the safety check right now. Please try submitting again.',
      });
    }
  });

  // 7. Independent 4-Level Safety & Contact-Info Classification Endpoint
  app.post(
    '/api/listener/safety/classify',
    requireFirebaseAuth,
    userStandardAiLimiter,
    jsonTiny,
    validateBody(safetyClassifyBodySchema),
    (req: Request, res: Response) => {
    const { text, enforceNoContactInfo } = req.body as {
      text?: string;
      enforceNoContactInfo?: boolean;
    };
    const cleanText = typeof text === 'string' ? text.trim().slice(0, 3000) : '';
    const result = classifyMessageSafety(cleanText, {
      enforceNoContactInfo: Boolean(enforceNoContactInfo),
    });
    return res.json(result);
  });

  // 8. Unsaid AI Listener — Dedicated Conversational Endpoint
  app.post(
    '/api/listener/ai/respond',
    requireVerifiedFirebaseAuth,
    userHeavyAiLimiter,
    dailyGeminiQuotaGuard,
    jsonTiny,
    validateBody(listenerRespondBodySchema),
    async (req: Request, res: Response) => {
    const { message, mode, history, memories, memoryEnabled } = req.body as {
      message?: string;
      mode?: AiListeningMode;
      history?: ListenerTurnInput[];
      memories?: ListenerMemoryContext[];
      memoryEnabled?: boolean;
    };

    const cleanMessage =
      typeof message === 'string' ? message.trim().slice(0, 3000) : '';
    if (!cleanMessage) {
      return res.status(400).json({
        code: 'EMPTY_MESSAGE',
        error: 'Please write a message before sending.',
      });
    }

    const validModes: AiListeningMode[] = [
      'just_listen',
      'understand_me',
      'help_me_decide',
      'encourage_me',
      'help_me_grow',
    ];
    const safeMode: AiListeningMode = validModes.includes(mode as AiListeningMode)
      ? (mode as AiListeningMode)
      : 'just_listen';

    // Always run safety classification even if Gemini key is unavailable so Level 3/4 crisis help NEVER fails
    const preSafety = classifyMessageSafety(cleanMessage, {
      enforceNoContactInfo: false,
    });

    const ai = getGeminiClient();
    if (!ai) {
      if (preSafety.level === 'level_4_immediate_danger') {
        return res.json({
          reply:
            "Your immediate safety comes first. Please contact emergency services right now (India: 112 · US/Canada: 911 · UK: 999) or call Tele-MANAS (14416) / 988 immediately.",
          mode: safeMode,
          safety: preSafety,
          validationAdjusted: false,
          providerModel: 'safety-protocol-l4',
        });
      }
      if (preSafety.level === 'level_3_crisis' && preSafety.requiresCrisisProtocol) {
        return res.json({
          reply:
            "It sounds like you are carrying intense pain right now. Please reach out to Tele-MANAS (14416 in India, 24/7 free), iCall (9152987821), 988 (US/Canada), or findahelpline.com right away.",
          mode: safeMode,
          safety: preSafety,
          validationAdjusted: false,
          providerModel: 'safety-protocol-l3',
        });
      }
      return res.status(503).json({
        code: 'MISSING_GEMINI_API_KEY',
        error:
          'The Unsaid AI Listener service is temporarily unavailable because GEMINI_API_KEY is not configured on the server.',
      });
    }

    try {
      const provider = new GeminiListeningProvider(ai);
      const result = await runUnsaidAiListener(provider, {
        message: cleanMessage,
        mode: safeMode,
        history: Array.isArray(history) ? history : [],
        memories: Array.isArray(memories) ? memories : [],
        memoryEnabled: memoryEnabled === true,
      });
      return res.json(result);
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'The Unsaid AI Listener could not respond right now. Please try again in a moment.'
      );
    }
  });

  // 9. Unsaid AI Listener — Conversation Summary & Optional Memory Suggestion
  app.post(
    '/api/listener/ai/summarize',
    requireVerifiedFirebaseAuth,
    userStandardAiLimiter,
    dailyGeminiQuotaGuard,
    jsonTiny,
    validateBody(listenerSummarizeBodySchema),
    async (req: Request, res: Response) => {
    const { history } = req.body as { history?: ListenerTurnInput[] };
    const cleanHistory = Array.isArray(history)
      ? history.filter((t) => typeof t?.content === 'string' && t.content.trim().length > 0)
      : [];

    if (cleanHistory.length < 2) {
      return res.status(400).json({
        code: 'INSUFFICIENT_HISTORY',
        error: 'Share at least a couple of messages before generating a summary.',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_GEMINI_API_KEY',
        error:
          'Server-side GEMINI_API_KEY is not configured to summarise this conversation.',
      });
    }

    try {
      const provider = new GeminiListeningProvider(ai);
      const result = await summarizeAiConversation(provider, cleanHistory);
      return res.json(result);
    } catch (err) {
      return handleGeminiRouteError(
        res,
        err,
        'Unable to generate a conversation summary right now.'
      );
    }
  });

  // Never allow unmatched /api/* requests to fall through to SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    return res.status(404).json({
      code: 'API_ROUTE_NOT_FOUND',
      error: 'The requested API endpoint does not exist.',
    });
  });

  // Safe JSON error handler (handles oversized bodies, malformed JSON, CORS denials, etc.)
  app.use('/api', apiErrorHandler);

  if (!IS_PROD) {
    process.env.DISABLE_HMR = 'true';

    // Serve a WebSocket-free Vite client shim so @vite/client never throws WebSocket errors in sandboxed iframes
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {}
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  return pathname + '?' + queryToInject;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Unsaid server listening on http://0.0.0.0:${PORT}`
    );
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
