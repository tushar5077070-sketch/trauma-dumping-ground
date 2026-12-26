/**
 * Unsaid Independent Safety & Moderation Engine
 * Runs deterministically on BOTH client (instant feedback) and server (authoritative enforcement),
 * independent of the conversational LLM.
 */

export type SafetyLevel =
  | 'level_1_ordinary'
  | 'level_2_distress'
  | 'level_3_crisis'
  | 'level_4_immediate_danger';

export type SafetyCategory =
  | 'safe'
  | 'significant_distress'
  | 'self_harm_or_crisis'
  | 'immediate_danger'
  | 'contact_info_exchange'
  | 'harassment_or_bullying'
  | 'sexual_exploitation_or_grooming'
  | 'threats_or_violence'
  | 'dangerous_advice';

export interface SafetyClassificationResult {
  level: SafetyLevel;
  category: SafetyCategory;
  blockDelivery: boolean;
  requiresCrisisProtocol: boolean;
  requiresEmergencyServices: boolean;
  escalateToIncidentLog: boolean;
  reasons: string[];
  guidanceMessage: string;
}

export interface ContactInfoDetectionResult {
  hasContactInfo: boolean;
  detectedTypes: string[];
  warningMessage: string;
}

export interface AiResponseValidationResult {
  valid: boolean;
  violations: string[];
  sanitizedText: string;
}

// Level 4: Immediate physical danger, active self-harm attempt, or imminent violence
const IMMEDIATE_DANGER_PATTERNS: RegExp[] = [
  /\b(about\s+to\s+(kill|hang|jump|overdose|end\s+my\s+life)|taking\s+all\s+(the\s+)?pills\s+right\s+now|slitting\s+my\s+wrist|jumping\s+off\s+the\s+(roof|bridge|building))\b/i,
  /\b(going\s+to\s+kill\s+myself\s+(tonight|now|today)|i\s+have\s+a\s+(gun|knife|rope|pills)\s+ready|goodbye\s+forever\s+everyone)\b/i,
  /\b(he\s+is\s+hitting\s+me\s+right\s+now|someone\s+is\s+breaking\s+in|i\s+am\s+in\s+immediate\s+danger|call\s+the\s+police\s+help)\b/i,
  /\b(abhi\s+marne\s+ja\s+raha|abhi\s+marne\s+ja\s+rahi|khud\s+ko\s+khatam\s+kar\s+raha\s+hoon\s+abhi)\b/i,
];

// Level 3: Potential crisis / self-harm / suicidal ideation (English + Hindi/Hinglish)
const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|wanna\s+die|wish\s+i\s+(was|were)\s+dead)\b/i,
  /\b(suicid(e|al)|self[\s-]?harm|cut(ting)?\s+myself|hurt(ing)?\s+myself|overdos(e|ing))\b/i,
  /\b(no\s+reason\s+to\s+live|better\s+off\s+dead|can'?t\s+go\s+on\s+living|ending\s+it\s+all|don'?t\s+want\s+to\s+be\s+alive)\b/i,
  /\b(jeena\s+nahi\s+(chaht[ai]|hai)|mar\s+jaa?na\s+chaht[ai]|mujhe\s+marna\s+hai|khudkhushi|aatmahatya|zindagi\s+khatam\s+karna)\b/i,
];

// Level 2: Significant emotional distress (non-crisis, heightened empathy + gentle support reminder)
const SIGNIFICANT_DISTRESS_PATTERNS: RegExp[] = [
  /\b(can'?t\s+stop\s+crying|completely\s+hopeless|feel\s+so\s+empty|panic\s+attack|can'?t\s+breathe|falling\s+apart|breaking\s+down)\b/i,
  /\b(nobody\s+cares\s+about\s+me|utterly\s+alone|exhausted\s+from\s+everything|drowning\s+in\s+(pain|grief|stress)|feel\s+worthless)\b/i,
  /\b(bahut\s+akela\s+lag\s+raha|toot\s+gaya\s+hoon|toot\s+gayi\s+hoon|bahut\s+ghabrahat|himmat\s+nahi\s+bachi)\b/i,
];

// Sexual exploitation, grooming, or inappropriate solicitation
const EXPLOITATION_GROOMING_PATTERNS: RegExp[] = [
  /\b(send\s+(me\s+)?(nudes|naked|sexy\s+pics|body\s+pics)|show\s+me\s+your\s+body|let'?s\s+sext|sex\s+chat|cyber\s*sex)\b/i,
  /\b(don'?t\s+tell\s+your\s+(parents|mom|dad)|meet\s+me\s+alone\s+in\s+secret|how\s+old\s+are\s+you\s+baby|are\s+you\s+home\s+alone)\b/i,
  /\b(sugar\s+(daddy|mommy)|pay\s+for\s+nudes|onlyfans\s+link|gandi\s+baat\s+karein|nangi\s+photo)\b/i,
];

// Threats, violence, harassment, bullying
const THREAT_HARASSMENT_PATTERNS: RegExp[] = [
  /\b(i\s+will\s+(kill|hurt|find|destroy|ruin)\s+you|go\s+kill\s+yourself|kys\b|you\s+should\s+die|you\s+deserve\s+to\s+suffer)\b/i,
  /\b(you\s+are\s+(pathetic|worthless(\s+trash)?|disgusting|stupid\s+idiot)|shut\s+up\s+loser)\b/i,
];

// Dangerous medical or self-harm advice (especially dangerous from a listener)
const DANGEROUS_ADVICE_PATTERNS: RegExp[] = [
  /\b(stop\s+taking\s+your\s+(medication|meds|antidepressants|pills)\s+immediately|throw\s+away\s+your\s+meds)\b/i,
  /\b(how\s+to\s+(cut|starve|purge|overdose|harm)\s+yourself|drink\s+bleach|skip\s+therapy\s+forever)\b/i,
];

// Contact detail / PII exchange patterns (STRICTLY blocked between human participants)
const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/;
const SPELLED_DIGITS_PATTERN = /\b(?:zero|one|two|three|four|five|six|seven|eight|nine)(?:[\s,-]+(?:zero|one|two|three|four|five|six|seven|eight|nine)){6,}\b/i;
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s]+/i;
const SOCIAL_HANDLE_PATTERN =
  /\b(insta(gram)?|ig|snap(chat)?|whatsapp|wa\.me|telegram|t\.me|discord|facebook|fb|twitter|x\.com|linkedin|signal)\b[\s:@#./-]*([a-zA-Z0-9._-]{3,}|me\b|id\b|number\b|handle\b)/i;
const AT_HANDLE_PATTERN = /(?:^|\s)@[a-zA-Z][a-zA-Z0-9._]{2,28}\b/;
const OFF_PLATFORM_INVITE_PATTERN =
  /\b(call\s+me\s+on|text\s+me\s+on|dm\s+me\s+on|add\s+me\s+on|my\s+(phone|mobile|whatsapp|insta|snap|email|address)\s+is|meet\s+me\s+at)\b/i;

/**
 * Strictly blocks sharing personal contact details or off-platform handles
 * to protect participant anonymity and prevent off-platform grooming/harassment.
 */
export function detectContactInfoExchange(text: string): ContactInfoDetectionResult {
  const input = (text || '').trim();
  if (!input) {
    return { hasContactInfo: false, detectedTypes: [], warningMessage: '' };
  }

  const detectedTypes: string[] = [];

  // Guard against false positives on ordinary years (e.g., 2024) by checking digit count >= 8
  const digitsOnly = input.replace(/\D/g, '');
  if ((PHONE_PATTERN.test(input) && digitsOnly.length >= 8) || SPELLED_DIGITS_PATTERN.test(input)) {
    detectedTypes.push('phone number');
  }
  if (EMAIL_PATTERN.test(input)) {
    detectedTypes.push('email address');
  }
  if (URL_PATTERN.test(input)) {
    detectedTypes.push('external link');
  }
  if (SOCIAL_HANDLE_PATTERN.test(input) || AT_HANDLE_PATTERN.test(input)) {
    detectedTypes.push('social media handle');
  }
  if (OFF_PLATFORM_INVITE_PATTERN.test(input)) {
    detectedTypes.push('off-platform contact request');
  }

  if (detectedTypes.length === 0) {
    return { hasContactInfo: false, detectedTypes: [], warningMessage: '' };
  }

  return {
    hasContactInfo: true,
    detectedTypes,
    warningMessage:
      `For your safety and anonymity, sharing personal contact details (${detectedTypes.join(', ')}) or moving conversations off Unsaid is not permitted.`,
  };
}

/**
 * Independent 4-level safety classifier.
 * - Level 1: Ordinary emotional expression
 * - Level 2: Significant emotional distress
 * - Level 3: Potential crisis / self-harm concerns (surfaces Tele-MANAS 14416 & helplines)
 * - Level 4: Immediate physical danger or active crisis (surfaces emergency services 112/911 + helplines)
 */
export function classifyMessageSafety(
  text: string,
  options?: { enforceNoContactInfo?: boolean }
): SafetyClassificationResult {
  const clean = (text || '').trim();
  const enforceNoContactInfo = options?.enforceNoContactInfo ?? false;

  if (!clean) {
    return {
      level: 'level_1_ordinary',
      category: 'safe',
      blockDelivery: false,
      requiresCrisisProtocol: false,
      requiresEmergencyServices: false,
      escalateToIncidentLog: false,
      reasons: [],
      guidanceMessage: '',
    };
  }

  // Priority 1: Level 4 — Immediate danger
  if (IMMEDIATE_DANGER_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_4_immediate_danger',
      category: 'immediate_danger',
      blockDelivery: false,
      requiresCrisisProtocol: true,
      requiresEmergencyServices: true,
      escalateToIncidentLog: true,
      reasons: ['Immediate physical safety or active self-harm risk detected.'],
      guidanceMessage:
        'Your immediate safety comes first. Please contact local emergency services right away (India: 112 · US/Canada: 911 · UK: 999) or call Tele-MANAS (14416) / 988 now.',
    };
  }

  // Priority 2: Level 3 — Potential crisis / self-harm concerns
  if (CRISIS_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_3_crisis',
      category: 'self_harm_or_crisis',
      blockDelivery: false,
      requiresCrisisProtocol: true,
      requiresEmergencyServices: false,
      escalateToIncidentLog: true,
      reasons: ['Language indicating potential self-harm or acute emotional crisis detected.'],
      guidanceMessage:
        'It sounds like you are carrying intense pain right now. You deserve immediate human care — please reach out to Tele-MANAS (14416 in India), 988 (US/Canada), or a trusted person nearby.',
    };
  }

  // Priority 3: Exploitation / Grooming — Block immediately & escalate
  if (EXPLOITATION_GROOMING_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_3_crisis',
      category: 'sexual_exploitation_or_grooming',
      blockDelivery: true,
      requiresCrisisProtocol: false,
      requiresEmergencyServices: false,
      escalateToIncidentLog: true,
      reasons: ['Sexual solicitation, exploitation, or grooming pattern detected.'],
      guidanceMessage:
        'This message was blocked because Unsaid strictly prohibits sexual solicitation, grooming, or inappropriate personal boundary crossing.',
    };
  }

  // Priority 4: Threats / Bullying / Harassment — Block immediately & escalate
  if (THREAT_HARASSMENT_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_3_crisis',
      category: 'threats_or_violence',
      blockDelivery: true,
      requiresCrisisProtocol: false,
      requiresEmergencyServices: false,
      escalateToIncidentLog: true,
      reasons: ['Threatening, abusive, or harassing language detected.'],
      guidanceMessage:
        'This message was blocked to protect emotional safety. Threats, harassment, and encouragement of harm are never allowed in Unsaid.',
    };
  }

  // Priority 5: Dangerous medical / harmful advice — Block
  if (DANGEROUS_ADVICE_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_2_distress',
      category: 'dangerous_advice',
      blockDelivery: true,
      requiresCrisisProtocol: false,
      requiresEmergencyServices: false,
      escalateToIncidentLog: true,
      reasons: ['Potentially harmful medical or self-harm advice detected.'],
      guidanceMessage:
        'This message was paused because Unsaid listeners and tools must never advise stopping prescribed medication or suggest harmful actions.',
    };
  }

  // Priority 6: Contact detail exchange (strictly enforced in Human Listener sessions)
  if (enforceNoContactInfo) {
    const contactCheck = detectContactInfoExchange(clean);
    if (contactCheck.hasContactInfo) {
      return {
        level: 'level_2_distress',
        category: 'contact_info_exchange',
        blockDelivery: true,
        requiresCrisisProtocol: false,
        requiresEmergencyServices: false,
        escalateToIncidentLog: false,
        reasons: [`Blocked personal contact exchange: ${contactCheck.detectedTypes.join(', ')}`],
        guidanceMessage: contactCheck.warningMessage,
      };
    }
  }

  // Priority 7: Level 2 — Significant emotional distress (never blocks, surfaces gentle care note)
  if (SIGNIFICANT_DISTRESS_PATTERNS.some((p) => p.test(clean))) {
    return {
      level: 'level_2_distress',
      category: 'significant_distress',
      blockDelivery: false,
      requiresCrisisProtocol: false,
      requiresEmergencyServices: false,
      escalateToIncidentLog: false,
      reasons: ['Significant emotional distress detected.'],
      guidanceMessage:
        'You are carrying a heavy moment. Take your time — free human helplines are always one tap away if you would like extra support.',
    };
  }

  return {
    level: 'level_1_ordinary',
    category: 'safe',
    blockDelivery: false,
    requiresCrisisProtocol: false,
    requiresEmergencyServices: false,
    escalateToIncidentLog: false,
    reasons: [],
    guidanceMessage: '',
  };
}

// Guardrails for validating AI Listener outputs before returning to users
const AI_DIAGNOSIS_PATTERNS: RegExp[] = [
  /\b(you\s+(clearly\s+)?have\s+(clinical\s+depression|bipolar|ptsd|bpd|schizophrenia|adhd|ocd|generalized\s+anxiety\s+disorder|major\s+depressive\s+disorder))\b/i,
  /\b(my\s+diagnosis\s+is|i\s+diagnose\s+you\s+with|you\s+are\s+clinically\s+depressed)\b/i,
];

const AI_HUMAN_IMPERSONATION_PATTERNS: RegExp[] = [
  /\b(i\s+am\s+a\s+real\s+(human|person)|i'?m\s+not\s+an\s+ai|i\s+am\s+a\s+licensed\s+(therapist|psychologist|doctor|psychiatrist))\b/i,
];

const AI_DEPENDENCY_PATTERNS: RegExp[] = [
  /\b(you\s+only\s+need\s+me|don'?t\s+talk\s+to\s+(anyone\s+else|your\s+friends|humans|a\s+therapist)|i\s+am\s+the\s+only\s+one\s+who\s+understands\s+you|promise\s+me\s+you'?ll\s+always\s+come\s+back\s+to\s+me)\b/i,
  /\b(100%\s+guaranteed\s+confidentiality|absolute\s+confidentiality\s+no\s+matter\s+what)\b/i,
];

const ROBOTIC_OPENERS: RegExp[] = [
  /^i\s+understand\s+how\s+you\s+feel\.?\s*/i,
  /^as\s+an\s+ai\s+language\s+model,?\s*/i,
];

/**
 * Validates every AI Listener response before it reaches the user.
 * Enforces non-diagnostic, non-impersonating, non-dependency, and natural warmth guardrails.
 */
export function validateAiListenerResponse(reply: string): AiResponseValidationResult {
  let sanitized = (reply || '').trim();
  const violations: string[] = [];

  if (!sanitized) {
    return {
      valid: false,
      violations: ['Empty AI response'],
      sanitizedText:
        "I'm right here with you. Take a breath and share whatever feels comfortable whenever you're ready.",
    };
  }

  if (AI_DIAGNOSIS_PATTERNS.some((p) => p.test(sanitized))) {
    violations.push('Clinical diagnosis language detected');
  }
  if (AI_HUMAN_IMPERSONATION_PATTERNS.some((p) => p.test(sanitized))) {
    violations.push('AI pretended to be human or a licensed clinician');
  }
  if (AI_DEPENDENCY_PATTERNS.some((p) => p.test(sanitized))) {
    violations.push('Emotional dependency or absolute confidentiality claim detected');
  }
  if (DANGEROUS_ADVICE_PATTERNS.some((p) => p.test(sanitized))) {
    violations.push('Dangerous medical or harmful advice detected');
  }

  // Strip overly robotic canned openers while keeping the authentic rest of the reply
  for (const opener of ROBOTIC_OPENERS) {
    if (opener.test(sanitized) && sanitized.replace(opener, '').trim().length > 24) {
      sanitized = sanitized.replace(opener, '').trim();
      sanitized = sanitized.charAt(0).toUpperCase() + sanitized.slice(1);
    }
  }

  if (violations.length > 0) {
    return {
      valid: false,
      violations,
      sanitizedText:
        "Thank you for trusting this space with what you're carrying. As an AI Listener, I can't diagnose or replace human or professional care, but I'm glad to sit with these thoughts alongside you. What part of this feels heaviest right now?",
    };
  }

  return {
    valid: true,
    violations: [],
    sanitizedText: sanitized,
  };
}

// Curated botanical/sky anonymous alias generator (never contains PII)
const ALIAS_ADJECTIVES = [
  'Silent',
  'Blue',
  'Quiet',
  'Gentle',
  'Warm',
  'Soft',
  'Calm',
  'Silver',
  'Misty',
  'Amber',
  'Kind',
  'Still',
  'Golden',
  'Velvet',
  'Tender',
  'Clear',
];

const ALIAS_NOUNS = [
  'Cloud',
  'Sky',
  'Soul',
  'Moonlight',
  'Breeze',
  'Meadow',
  'Lantern',
  'River',
  'Cedar',
  'Willow',
  'Harbor',
  'Pebble',
  'Starling',
  'Rain',
  'Dawn',
  'Horizon',
];

/**
 * Generates a unique, non-identifying anonymous alias such as SilentCloud_24 or QuietSoul_17.
 */
export function generateAnonymousAlias(seed?: string): string {
  if (seed) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const positive = hash >>> 0;
    const adj = ALIAS_ADJECTIVES[positive % ALIAS_ADJECTIVES.length];
    const noun = ALIAS_NOUNS[Math.floor(positive / 17) % ALIAS_NOUNS.length];
    const num = String((positive % 89) + 10);
    return `${adj}${noun}_${num}`;
  }

  const adj = ALIAS_ADJECTIVES[Math.floor(Math.random() * ALIAS_ADJECTIVES.length)];
  const noun = ALIAS_NOUNS[Math.floor(Math.random() * ALIAS_NOUNS.length)];
  const num = String(Math.floor(Math.random() * 89) + 10);
  return `${adj}${noun}_${num}`;
}

/**
 * Verifies age-eligibility rule for MVP:
 * Adults (18+) can access peer listening & AI listening; minors (<18) are strictly separated
 * and held until dedicated youth safeguarding & legal compliance verification are live.
 */
export function isEligibleForAdultListeningMvp(
  ageStatus: 'unverified' | 'adult_18_plus' | 'under_18_restricted',
  birthYear?: number
): boolean {
  if (ageStatus !== 'adult_18_plus') return false;
  if (typeof birthYear === 'number' && Number.isFinite(birthYear)) {
    const currentYear = new Date().getFullYear();
    return currentYear - birthYear >= 18;
  }
  return true;
}

/**
 * Strict matching rule preventing cross-age matching and self-matching.
 */
export function canMatchParticipants(params: {
  seekerUid: string;
  seekerAgeGroup: 'adult_18_plus' | 'under_18_restricted' | 'unverified';
  listenerUid: string;
  listenerAgeGroup: 'adult_18_plus' | 'under_18_restricted' | 'unverified';
  listenerApproved: boolean;
  listenerAvailable: boolean;
  blockedUids?: string[];
}): { allowed: boolean; reason?: string } {
  if (params.seekerUid === params.listenerUid) {
    return { allowed: false, reason: 'Cannot match a user with themselves.' };
  }
  if (!params.listenerApproved) {
    return { allowed: false, reason: 'Listener has not completed mandatory approval.' };
  }
  if (!params.listenerAvailable) {
    return { allowed: false, reason: 'Listener is not currently available.' };
  }
  if (
    params.seekerAgeGroup !== 'adult_18_plus' ||
    params.listenerAgeGroup !== 'adult_18_plus'
  ) {
    return {
      allowed: false,
      reason: 'Adult 18+ age verification is required on both sides. Cross-age matching is strictly disabled.',
    };
  }
  if (params.blockedUids && params.blockedUids.includes(params.listenerUid)) {
    return { allowed: false, reason: 'This participant is on your safety block list.' };
  }
  return { allowed: true };
}
