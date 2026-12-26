export interface CrisisHelpline {
  region: string;
  name: string;
  contact: string;
  hours: string;
  url?: string;
}

export const CRISIS_HELPLINES: CrisisHelpline[] = [
  {
    region: 'India · Emergency',
    name: 'National Emergency Response (Police / Ambulance)',
    contact: 'Call 112',
    hours: '24/7 · Immediate physical emergency',
  },
  {
    region: 'India',
    name: 'Tele-MANAS (National Mental Health Helpline)',
    contact: 'Call 14416 or 1-800-891-4416',
    hours: '24/7 · Free & Confidential · Multilingual',
  },
  {
    region: 'India',
    name: 'iCall Psychosocial Helpline (TISS)',
    contact: 'Call 9152987821',
    hours: 'Mon–Sat · 8 AM – 10 PM IST',
  },
  {
    region: 'United States & Canada',
    name: '988 Suicide & Crisis Lifeline',
    contact: 'Call or Text 988',
    hours: '24/7 · Free & Confidential',
    url: 'https://988lifeline.org',
  },
  {
    region: 'United Kingdom',
    name: 'Samaritans / NHS Mental Health',
    contact: 'Call 116 123 (Samaritans) or 111 (NHS)',
    hours: '24/7 · Free from any phone',
    url: 'https://www.samaritans.org',
  },
  {
    region: 'Australia',
    name: 'Lifeline Australia',
    contact: 'Call 13 11 14 or Text 0477 13 11 14',
    hours: '24/7 · Free & Confidential',
    url: 'https://www.lifeline.org.au',
  },
  {
    region: 'International',
    name: 'Find A Helpline (Global Directory)',
    contact: 'findahelpline.com',
    hours: 'Free, confidential local support in 130+ countries',
    url: 'https://findahelpline.com',
  },
];

const CRISIS_SIGNAL_PATTERNS: RegExp[] = [
  /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|wanna\s+die|wish\s+i\s+was\s+dead|wish\s+i\s+were\s+dead)\b/i,
  /\b(suicid(e|al)|self[\s-]?harm|cut(ting)?\s+myself|hurt(ing)?\s+myself|overdos(e|ing))\b/i,
  /\b(no\s+reason\s+to\s+live|better\s+off\s+dead|can'?t\s+go\s+on\s+living|ending\s+it\s+all)\b/i,
  /\b(jeena\s+nahi\s+(chahta|chahti|hai)|mar\s+jaa?na\s+(chahta|chahti)|mujhe\s+marna\s+hai|khudkhushi)\b/i,
];

/**
 * Gently detects language indicating acute self-harm or crisis distress
 * so Unsaid can immediately surface free human support resources without judgment.
 */
export function detectCrisisSignals(text: string): boolean {
  const normalized = (text || '').trim();
  if (normalized.length < 4) return false;
  return CRISIS_SIGNAL_PATTERNS.some((pattern) => pattern.test(normalized));
}
