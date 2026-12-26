import {
  checkPlantedStoryLocal,
  checkSupportiveReplyLocal,
  type ModerationCategory,
  type ModerationCheckResult,
} from './moderationRules';
import { authenticatedPost } from '../services/apiAuth';

export {
  checkPlantedStoryLocal,
  checkSupportiveReplyLocal,
  type ModerationCategory,
  type ModerationCheckResult,
};

/**
 * Full moderation check that runs deterministic local filtering FIRST
 * (English/Hindi/Hinglish/Devanagari profanity, obfuscations, direct PII),
 * then runs server-side Gemini AI moderation (/api/ai/moderate-content)
 * for deep personal-name detection (normal & obfuscated) and contextual abuse.
 * Fails closed if the safety check cannot complete so harmful content or names never slip through.
 */
export async function moderatePublicContent(params: {
  text: string;
  contentType:
    | 'supportive_message'
    | 'story'
    | 'connect_profile'
    | 'connect_message';
  storyContext?: string;
  contentWarning?: string;
  displayName?: string;
}): Promise<ModerationCheckResult> {
  // Step 1: Fast local deterministic check on main text
  const localResult =
    params.contentType === 'supportive_message' ||
    params.contentType === 'connect_message'
      ? checkSupportiveReplyLocal(params.text)
      : checkPlantedStoryLocal(params.text);

  if (!localResult.allowed) {
    return localResult;
  }

  // Also run local check on optional content warning if provided
  if (params.contentWarning && params.contentWarning.trim().length > 0) {
    const warningCheck = checkPlantedStoryLocal(params.contentWarning);
    if (!warningCheck.allowed) {
      return warningCheck;
    }
  }

  // Also run local check on optional anonymous display name if provided
  if (params.displayName && params.displayName.trim().length > 0) {
    const aliasCheck = checkPlantedStoryLocal(params.displayName);
    if (!aliasCheck.allowed) {
      return {
        ...aliasCheck,
        reason:
          'Your optional display name could not be used in public Express posts because it may contain a real name, PII, or restricted wording. You can clear or update your display name in Profile.',
      };
    }
  }

  // Step 2: Server-side Gemini AI moderation (name detection, obfuscation, multilingual abuse)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await authenticatedPost(
      '/api/ai/moderate-content',
      {
        text: params.text,
        contentType: params.contentType,
        storyContext: (params.storyContext || '').slice(0, 300),
        contentWarning: (params.contentWarning || '').slice(0, 120),
        displayName: (params.displayName || '').trim().slice(0, 32),
      },
      { signal: controller.signal }
    );

    const data = (await res.json().catch(() => ({}))) as {
      allowed?: boolean;
      category?: ModerationCategory;
      reason?: string;
      error?: string;
      crisisDetected?: boolean;
    };

    if (!res.ok) {
      return {
        allowed: false,
        category: data.category || 'moderation_unavailable',
        crisisDetected: data.crisisDetected === true,
        reason:
          data.reason ||
          data.error ||
          'Our safety guardian could not verify this post right now. Please wait a moment and try again.',
      };
    }

    if (data.allowed !== true) {
      return {
        allowed: false,
        category: data.category || 'unkind_tone',
        crisisDetected: data.crisisDetected === true,
        reason:
          data.reason ||
          'Our safety check paused this post because it may contain a personal name, identifying info, or hurtful/abusive language. Please edit and try again.',
      };
    }

    return {
      allowed: true,
      category: 'clean',
      crisisDetected: data.crisisDetected === true,
    };
  } catch (err) {
    const isSignInRequired =
      err instanceof Error && err.message === 'Please sign in to continue.';
    return {
      allowed: false,
      category: 'moderation_unavailable',
      reason: isSignInRequired
        ? 'Please sign in to verify and share content in Unsaid.'
        : 'Our safety check timed out before finishing. Please try again in a moment.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
