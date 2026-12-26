import type { SeedType, Story } from '../types/garden';

export type PrimaryDestination =
  | 'express'
  | 'connect'
  | 'understand'
  | 'profile';

export type ExpressCategoryId =
  | 'all'
  | 'just_sharing'
  | 'need_listener'
  | 'need_advice'
  | 'something_good';

export interface ExpressCategoryMeta {
  id: ExpressCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  textAccent: string;
  dotColor: string;
  activeBg: string;
  activeBorder: string;
  seedType?: SeedType;
}

export const EXPRESS_CATEGORIES: ExpressCategoryMeta[] = [
  {
    id: 'all',
    label: 'All Feelings',
    shortLabel: 'All',
    description: 'Every quiet thought shared anonymously.',
    textAccent: 'text-[#C4B5FD]',
    dotColor: '#A78BFA',
    activeBg: 'bg-[rgba(139,92,246,0.18)]',
    activeBorder: 'border-[rgba(196,181,253,0.34)]',
  },
  {
    id: 'just_sharing',
    label: 'Just Sharing',
    shortLabel: 'Just Sharing',
    description: 'Putting feelings into words without needing fixes.',
    textAccent: 'text-[#C4B5FD]',
    dotColor: '#A78BFA',
    activeBg: 'bg-[rgba(139,92,246,0.16)]',
    activeBorder: 'border-[rgba(167,139,250,0.38)]',
    seedType: 'daisy',
  },
  {
    id: 'need_listener',
    label: 'Need Someone to Listen',
    shortLabel: 'Need a Listener',
    description: 'Looking for warmth, presence, and gentle ears.',
    textAccent: 'text-[#A5B4FC]',
    dotColor: '#818CF8',
    activeBg: 'bg-[rgba(99,102,241,0.16)]',
    activeBorder: 'border-[rgba(129,140,248,0.40)]',
    seedType: 'lavender',
  },
  {
    id: 'need_advice',
    label: 'Need Advice',
    shortLabel: 'Need Advice',
    description: 'Open to kind perspectives and thoughtful ideas.',
    textAccent: 'text-[#DDD6FE]',
    dotColor: '#93C5FD',
    activeBg: 'bg-[rgba(96,165,250,0.13)]',
    activeBorder: 'border-[rgba(147,197,253,0.36)]',
  },
  {
    id: 'something_good',
    label: 'Something Good Happened',
    shortLabel: 'Something Good',
    description: 'Small wins, relief, gratitude, and quiet joy.',
    textAccent: 'text-[#E9D5FF]',
    dotColor: '#D8B4FE',
    activeBg: 'bg-[rgba(192,132,252,0.15)]',
    activeBorder: 'border-[rgba(216,180,254,0.38)]',
    seedType: 'sunflower',
  },
];

const ADVICE_HINT_PATTERN =
  /\b(should i|what should|any advice|need advice|help me decide|what do i do|how do i handle|how can i|stuck on what)\b/i;

/**
 * Derives an honest display category from existing Firestore Story records
 * without modifying or migrating production data. Dedicated category fields
 * will be stored natively in the upcoming v3 posts schema.
 */
export function getStoryDisplayCategory(
  story: Story
): Exclude<ExpressCategoryId, 'all'> {
  if (ADVICE_HINT_PATTERN.test(story.content)) {
    return 'need_advice';
  }
  if (story.seedType === 'lavender') {
    return 'need_listener';
  }
  if (story.seedType === 'sunflower') {
    return 'something_good';
  }
  return 'just_sharing';
}

export function getCategoryMeta(id: ExpressCategoryId): ExpressCategoryMeta {
  return EXPRESS_CATEGORIES.find((c) => c.id === id) || EXPRESS_CATEGORIES[0];
}

export function getCategoryForSeed(seed: SeedType): ExpressCategoryMeta {
  if (seed === 'lavender') return getCategoryMeta('need_listener');
  if (seed === 'sunflower') return getCategoryMeta('something_good');
  return getCategoryMeta('just_sharing');
}

/**
 * Formats a deterministic, non-identifying local preview of a permanent
 * Unsaid ID from a user's Firebase UID for Phase 1 display only.
 * Authoritative global uniqueness claiming lands with the v3 database schema.
 */
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function deriveUnsaidIdPreview(seed: string): string {
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < seed.length; i += 1) {
    const code = seed.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 ^= code + i * 31;
    h2 = Math.imul(h2, 1099511627) >>> 0;
  }

  let partA = '';
  let partB = '';
  let a = h1;
  let b = h2;
  for (let i = 0; i < 4; i += 1) {
    partA += ID_ALPHABET[a % ID_ALPHABET.length];
    a = Math.floor(a / 7) ^ (h2 >>> (i * 3));
    a = a >>> 0;

    partB += ID_ALPHABET[b % ID_ALPHABET.length];
    b = Math.floor(b / 5) ^ (h1 >>> (i * 4));
    b = b >>> 0;
  }
  return `UNS-${partA}-${partB}`;
}

/**
 * Produces a calm, deterministic 2-character geometric monogram hue
 * without ever loading or storing user profile photos.
 */
export function getAnonymousAvatarGradient(seed: string): string {
  const palettes = [
    'from-[#4C1D95] to-[#6D28D9]',
    'from-[#312E81] to-[#6D28D9]',
    'from-[#3B0764] to-[#7C3AED]',
    'from-[#1E1B4B] to-[#5B21B6]',
    'from-[#2E1065] to-[#4F46E5]',
  ];
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) {
    sum = (sum + seed.charCodeAt(i)) % palettes.length;
  }
  return palettes[sum];
}

export function formatRelativeTimeCompact(date: Date): string {
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
