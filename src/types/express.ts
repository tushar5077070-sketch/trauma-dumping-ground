export type ExpressPostCategory =
  | 'just_sharing'
  | 'need_listener'
  | 'need_advice'
  | 'something_good';

export type ExpressSupportPreference =
  | 'listen_only'
  | 'open_to_advice'
  | 'celebrate';

export type ExpressModerationStatus = 'approved' | 'flagged' | 'removed';

export type ExpressReportReason =
  | 'self-harm'
  | 'harassment'
  | 'hate_or_abuse'
  | 'spam'
  | 'pii'
  | 'other';

export interface ExpressPost {
  postId: string;
  authorUnsaidId: string;
  authorDisplayName: string;
  category: ExpressPostCategory;
  supportPreference: ExpressSupportPreference;
  content: string;
  contentWarning: string;
  replyCount: number;
  moderationStatus: ExpressModerationStatus;
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpressReply {
  replyId: string;
  postId: string;
  authorUnsaidId: string;
  authorDisplayName: string;
  content: string;
  moderationStatus: ExpressModerationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpressPostReceipt {
  postId: string;
  userId: string;
  category: ExpressPostCategory;
  preview: string;
  createdAt: Date;
}

export interface ExpressReplyReceipt {
  replyId: string;
  postId: string;
  userId: string;
  preview: string;
  createdAt: Date;
}

export interface ExpressBlock {
  blockedAuthorId: string;
  userId: string;
  reason: string;
  createdAt: Date;
}

export interface SupportPreferenceMeta {
  id: ExpressSupportPreference;
  label: string;
  shortLabel: string;
  description: string;
  replyGuidance: string;
}

export const EXPRESS_SUPPORT_PREFERENCES: SupportPreferenceMeta[] = [
  {
    id: 'listen_only',
    label: 'Just listen',
    shortLabel: 'Just listening requested',
    description: 'Hold space with warmth. No advice or fixing needed.',
    replyGuidance: 'The author asked for someone to just listen. Offer warmth, not advice.',
  },
  {
    id: 'open_to_advice',
    label: 'Open to advice',
    shortLabel: 'Open to gentle advice',
    description: 'Share kind perspective or thoughtful ideas if it helps.',
    replyGuidance: 'The author is open to thoughtful, gentle perspectives.',
  },
  {
    id: 'celebrate',
    label: 'Share the joy',
    shortLabel: 'Sharing a good moment',
    description: 'Acknowledge their small win, relief, or gratitude.',
    replyGuidance: 'The author is sharing something good. Celebrate gently with them.',
  },
];

export const EXPRESS_REPORT_REASONS: Array<{
  id: ExpressReportReason;
  label: string;
  description: string;
}> = [
  {
    id: 'self-harm',
    label: 'Crisis or self-harm risk',
    description: 'Someone may be in immediate danger or expressing self-harm intent.',
  },
  {
    id: 'harassment',
    label: 'Harassment or unkindness',
    description: 'Mocking, shaming, threatening, or targeting another person.',
  },
  {
    id: 'hate_or_abuse',
    label: 'Abusive language or hate',
    description: 'Profanity, slurs, sexual content, or hateful speech.',
  },
  {
    id: 'pii',
    label: 'Personal info or real names',
    description: 'Contains names, phone numbers, emails, or social media handles.',
  },
  {
    id: 'spam',
    label: 'Spam or ASCII art',
    description: 'Promotional spam, repetitive messages, or text-image spam.',
  },
  {
    id: 'other',
    label: 'Something else unsafe',
    description: 'Another concern that breaks Unsaid community safety guidelines.',
  },
];

export function getSupportPreferenceMeta(
  pref: ExpressSupportPreference
): SupportPreferenceMeta {
  return (
    EXPRESS_SUPPORT_PREFERENCES.find((p) => p.id === pref) ||
    EXPRESS_SUPPORT_PREFERENCES[0]
  );
}
