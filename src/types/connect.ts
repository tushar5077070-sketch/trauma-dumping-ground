export type ConnectInterestId =
  | 'burnout'
  | 'anxiety'
  | 'loneliness'
  | 'grief'
  | 'life_transitions'
  | 'family_stress'
  | 'career_doubt'
  | 'mindfulness'
  | 'creative_healing'
  | 'small_wins'
  | 'self_confidence'
  | 'late_night_thoughts';

export type ConnectTopicId =
  | 'just_listening'
  | 'shared_experiences'
  | 'gentle_advice'
  | 'quiet_check_ins'
  | 'celebrating_wins'
  | 'books_and_music';

export type ConnectFriendshipStatus = 'pending' | 'accepted' | 'rejected';

export type ConnectFriendRequestPolicy = 'everyone' | 'nobody';

export type ConnectReportReason =
  | 'self-harm'
  | 'harassment'
  | 'hate_or_abuse'
  | 'spam'
  | 'pii'
  | 'sexual_or_dating'
  | 'other';

export interface ConnectProfile {
  unsaidId: string;
  displayName: string;
  bio: string;
  introPrompt: string;
  interests: ConnectInterestId[];
  topics: ConnectTopicId[];
  discoverable: boolean;
  friendRequestPolicy?: ConnectFriendRequestPolicy;
  moderationStatus: 'approved' | 'flagged' | 'removed';
  expressPostCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConnectFriendship {
  pairId: string;
  memberA: string;
  memberB: string;
  participantIds: [string, string];
  requesterUnsaidId: string;
  recipientUnsaidId: string;
  memberAAccepted: boolean;
  memberBAccepted: boolean;
  status: ConnectFriendshipStatus;
  introNote: string;
  lastMessagePreview: string;
  lastMessageAtMs: number;
  lastMessageSenderUnsaidId: string;
  memberALastReadAtMs: number;
  memberBLastReadAtMs: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConnectMessage {
  messageId: string;
  pairId: string;
  senderUnsaidId: string;
  content: string;
  createdAt: Date;
}

export interface ConnectBlock {
  blockedUnsaidId: string;
  userId: string;
  reason: string;
  createdAt: Date;
}

export const CONNECT_INTERESTS: Array<{
  id: ConnectInterestId;
  label: string;
  dotColor: string;
}> = [
  { id: 'burnout', label: 'Burnout & Rest', dotColor: '#A78BFA' },
  { id: 'anxiety', label: 'Anxiety & Overthinking', dotColor: '#818CF8' },
  { id: 'loneliness', label: 'Loneliness', dotColor: '#93C5FD' },
  { id: 'grief', label: 'Grief & Loss', dotColor: '#C4B5FD' },
  { id: 'life_transitions', label: 'Life Transitions', dotColor: '#D8B4FE' },
  { id: 'family_stress', label: 'Family Stress', dotColor: '#A5B4FC' },
  { id: 'career_doubt', label: 'Career & Direction', dotColor: '#7DD3FC' },
  { id: 'mindfulness', label: 'Calm & Mindfulness', dotColor: '#6EE7B7' },
  { id: 'creative_healing', label: 'Creative Outlets', dotColor: '#F0ABFC' },
  { id: 'small_wins', label: 'Small Wins', dotColor: '#C4B5FD' },
  { id: 'self_confidence', label: 'Self-Confidence', dotColor: '#93C5FD' },
  { id: 'late_night_thoughts', label: 'Late-Night Thoughts', dotColor: '#818CF8' },
];

export const CONNECT_TOPICS: Array<{
  id: ConnectTopicId;
  label: string;
}> = [
  { id: 'just_listening', label: 'Listening without fixing' },
  { id: 'shared_experiences', label: 'Shared life experiences' },
  { id: 'gentle_advice', label: 'Gentle perspectives' },
  { id: 'quiet_check_ins', label: 'Quiet check-ins' },
  { id: 'celebrating_wins', label: 'Celebrating progress' },
  { id: 'books_and_music', label: 'Books, music & comfort' },
];

export const CONNECT_REPORT_REASONS: Array<{
  id: ConnectReportReason;
  label: string;
  description: string;
}> = [
  {
    id: 'sexual_or_dating',
    label: 'Unwanted flirting or dating',
    description: 'Connect is strictly for supportive friendships, not dating or NSFW messages.',
  },
  {
    id: 'pii',
    label: 'Personal info or off-app pressure',
    description: 'Sharing real names, numbers, handles, or pressuring you to leave Unsaid.',
  },
  {
    id: 'harassment',
    label: 'Harassment or disrespect',
    description: 'Shaming, pressuring, insulting, or repeatedly bothering someone.',
  },
  {
    id: 'hate_or_abuse',
    label: 'Abusive or hateful language',
    description: 'Profanity, slurs, threats, or targeted hostility.',
  },
  {
    id: 'self-harm',
    label: 'Self-harm or crisis concern',
    description: 'Someone may be in immediate distress or expressing self-harm risk.',
  },
  {
    id: 'spam',
    label: 'Spam or scam',
    description: 'Promotional content, scams, or repetitive unsolicited messages.',
  },
  {
    id: 'other',
    label: 'Another safety concern',
    description: 'Something else that undermines comfort or safety.',
  },
];

export function getInterestLabel(id: string): string {
  return CONNECT_INTERESTS.find((i) => i.id === id)?.label || id;
}

export function getInterestDotColor(id: string): string {
  return CONNECT_INTERESTS.find((i) => i.id === id)?.dotColor || '#A78BFA';
}

export function getTopicLabel(id: string): string {
  return CONNECT_TOPICS.find((t) => t.id === id)?.label || id;
}

export function getCanonicalPairId(unsaidA: string, unsaidB: string): {
  pairId: string;
  memberA: string;
  memberB: string;
} {
  const [memberA, memberB] = unsaidA < unsaidB ? [unsaidA, unsaidB] : [unsaidB, unsaidA];
  return { pairId: `${memberA}__${memberB}`, memberA, memberB };
}

export function getOtherMemberUnsaidId(
  friendship: ConnectFriendship,
  myUnsaidId: string
): string {
  return friendship.memberA === myUnsaidId ? friendship.memberB : friendship.memberA;
}

export function isConversationUnread(
  friendship: ConnectFriendship,
  myUnsaidId: string
): boolean {
  if (friendship.status !== 'accepted') return false;
  if (!friendship.lastMessageAtMs) return false;
  if (friendship.lastMessageSenderUnsaidId === myUnsaidId) return false;
  const myLastRead =
    friendship.memberA === myUnsaidId
      ? friendship.memberALastReadAtMs
      : friendship.memberBLastReadAtMs;
  return friendship.lastMessageAtMs > myLastRead;
}
