import { z } from 'zod';
import type { NextFunction, Request, Response } from 'express';

const ALLOWED_AUDIO_MIMES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/mp3',
  'audio/aac',
  'audio/m4a',
  'audio/x-m4a',
] as const;

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-:]{0,64}$/;
const BASE64_REGEX = /^[A-Za-z0-9+/=\s]+$/;

export const transcribeBodySchema = z
  .object({
    aiConsent: z.literal(true, {
      message:
        'Explicit user consent is required before sending audio for transcription.',
    }),
    audioBase64: z
      .string()
      .min(32, 'Recorded audio is empty or too short to transcribe.')
      .max(1_800_000, 'Audio clip is too large. Please keep recordings brief.')
      .refine((val) => {
        const clean = val.includes(',') ? val.split(',')[1] || '' : val;
        return clean.trim().length >= 32 && BASE64_REGEX.test(clean);
      }, 'Audio data must be valid base64.'),
    mimeType: z
      .string()
      .max(80)
      .optional()
      .transform((val) => {
        if (!val) return 'audio/webm';
        const base = val.split(';')[0].trim().toLowerCase();
        return (ALLOWED_AUDIO_MIMES as readonly string[]).includes(base)
          ? base
          : 'audio/webm';
      }),
  })
  .strict();

export const classifyEmotionBodySchema = z
  .object({
    aiConsent: z.literal(true, {
      message: 'Explicit user consent is required before AI analysis.',
    }),
    text: z
      .string()
      .trim()
      .min(5, 'Please provide at least a few words to interpret emotional tone.')
      .max(8000, 'Text exceeds maximum allowed length (8000 characters).'),
  })
  .strict();

export const summarizeJournalBodySchema = z
  .object({
    aiConsent: z.literal(true, {
      message: 'Explicit user consent is required before AI analysis.',
    }),
    text: z
      .string()
      .trim()
      .min(8, 'Journal text is too short to summarise meaningfully.')
      .max(8000, 'Journal text exceeds maximum allowed length (8000 characters).'),
    title: z.string().trim().max(140).optional(),
    entryDate: z.string().trim().max(40).optional(),
  })
  .strict();

const journalEntryItemSchema = z
  .object({
    id: z.string().trim().regex(SAFE_ID_REGEX).optional(),
    date: z.string().trim().max(40).optional(),
    title: z.string().trim().max(140).optional(),
    text: z.string().trim().min(5).max(1500),
  })
  .strict();

export const extractThemesBodySchema = z
  .object({
    aiConsent: z.literal(true, {
      message: 'Explicit user consent is required before AI analysis.',
    }),
    entries: z
      .array(journalEntryItemSchema)
      .min(1, 'At least one opted-in journal entry is required.')
      .max(60, 'Maximum of 60 entries can be analyzed at once.'),
  })
  .strict();

export const generateReflectionBodySchema = z
  .object({
    aiConsent: z.literal(true, {
      message: 'Explicit user consent is required before AI analysis.',
    }),
    mode: z.enum(['entry', 'weekly', 'monthly']).default('entry'),
    periodLabel: z.string().trim().max(80).optional(),
    singleText: z.string().trim().max(8000).optional(),
    entries: z.array(journalEntryItemSchema).max(50).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.mode === 'entry') {
      if (!data.singleText || data.singleText.trim().length < 5) {
        ctx.addIssue({
          code: 'custom',
          path: ['singleText'],
          message: 'Please enter or transcribe more text before generating a reflection.',
        });
      }
    } else if (!data.entries || data.entries.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['entries'],
        message: 'At least one opted-in journal entry is needed for this period.',
      });
    }
  });

export const moderateContentBodySchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, 'Please write a message before sending.')
      .max(2000, 'Text exceeds maximum allowed length (2000 characters).'),
    contentType: z
      .enum(['story', 'supportive_message', 'connect_profile', 'connect_message'])
      .default('story'),
    storyContext: z.string().trim().max(300).optional(),
    contentWarning: z.string().trim().max(120).optional(),
    displayName: z.string().trim().max(32).optional(),
  })
  .strict();

export const safetyClassifyBodySchema = z
  .object({
    text: z.string().trim().max(3000),
    enforceNoContactInfo: z.boolean().optional(),
  })
  .strict();

const listenerModeSchema = z.enum([
  'just_listen',
  'understand_me',
  'help_me_decide',
  'encourage_me',
  'help_me_grow',
]);

const listenerHistoryTurnSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(3000),
    mode: listenerModeSchema.optional(),
  })
  .strict();

const listenerMemorySchema = z
  .object({
    theme: z.string().trim().max(80),
    summary: z.string().trim().max(400),
  })
  .strict();

export const listenerRespondBodySchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Please write a message before sending.')
      .max(3000, 'Message exceeds maximum allowed length (3000 characters).'),
    mode: listenerModeSchema.optional().default('just_listen'),
    history: z.array(listenerHistoryTurnSchema).max(20).optional().default([]),
    memories: z.array(listenerMemorySchema).max(12).optional().default([]),
    memoryEnabled: z.boolean().optional().default(false),
  })
  .strict();

export const listenerSummarizeBodySchema = z
  .object({
    history: z
      .array(listenerHistoryTurnSchema)
      .min(2, 'Share at least a couple of messages before generating a summary.')
      .max(40, 'Conversation history exceeds maximum allowed turns (40).'),
  })
  .strict();

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstMessage =
        result.error.issues[0]?.message || 'Invalid request input.';
      const issues = result.error.issues.slice(0, 5).map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return res.status(400).json({
        code: 'INVALID_INPUT',
        error: firstMessage,
        issues,
      });
    }
    // Replace req.body with strictly validated and stripped output.
    req.body = result.data;
    return next();
  };
}
