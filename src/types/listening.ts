import type { SafetyCategory, SafetyLevel } from '../utils/listeningSafetyEngine';

// =========================================================================
// 1. UNSAID AI LISTENER — 5 MODES, CONVERSATIONS & OPTIONAL MEMORY
// =========================================================================

export type AiListeningMode =
  | 'just_listen'
  | 'understand_me'
  | 'help_me_decide'
  | 'encourage_me'
  | 'help_me_grow';

export interface AiListeningModeOption {
  id: AiListeningMode;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  starterPrompt: string;
}

export const AI_LISTENING_MODES: AiListeningModeOption[] = [
  {
    id: 'just_listen',
    label: 'Just Listen',
    shortLabel: 'Just Listen',
    tagline: 'Space to let it out — no unsolicited advice.',
    description:
      'Share freely at your own pace. The AI Listener responds warmly and empathetically without jumping straight to fixes.',
    starterPrompt: "I just need to talk through what's on my mind today without being told how to fix it.",
  },
  {
    id: 'understand_me',
    label: 'Understand Me',
    shortLabel: 'Understand',
    tagline: 'Gentle questions to untangle complex emotions.',
    description:
      'Explores what you are feeling with thoughtful questions and notices recurring emotional threads without ever diagnosing.',
    starterPrompt: 'My head feels tangled lately and I want to understand why this keeps weighing on me.',
  },
  {
    id: 'help_me_decide',
    label: 'Help Me Decide',
    shortLabel: 'Decide',
    tagline: 'See clear perspectives without pressure.',
    description:
      'Walks through trade-offs, values, and possible paths side by side while leaving every choice firmly in your hands.',
    starterPrompt: "I'm torn between two paths and would like help looking at both calmly.",
  },
  {
    id: 'encourage_me',
    label: 'Encourage Me',
    shortLabel: 'Encourage',
    tagline: 'Steady self-belief and genuine recognition.',
    description:
      'Recognises the real effort you are already making and supports grounded confidence without empty flattery.',
    starterPrompt: "I've been doubting myself a lot and could use grounded encouragement.",
  },
  {
    id: 'help_me_grow',
    label: 'Help Me Grow',
    shortLabel: 'Grow',
    tagline: 'Realistic next steps and quiet reflection.',
    description:
      'Turns emotional awareness into small, achievable habits and celebrates steady personal progress.',
    starterPrompt: 'I want to build one small, realistic habit that supports my emotional wellbeing this week.',
  },
];

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AiListeningMode;
  createdAtIso: string;
  safetyLevel?: SafetyLevel;
  safetyGuidance?: string;
}

export interface AiConversation {
  conversationId: string;
  userId: string;
  title: string;
  activeMode: AiListeningMode;
  summary: string;
  messages: AiChatMessage[];
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiMemorySettings {
  settingId: string;
  userId: string;
  memoryEnabled: boolean;
  consentNoteAccepted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiMemoryItem {
  memoryId: string;
  userId: string;
  summary: string;
  theme: string;
  sourceConversationId: string;
  createdAt: Date;
  updatedAt: Date;
}

// =========================================================================
// 2. AGE SAFETY & 18+ MVP GATE
// =========================================================================

export type AgeVerificationStatus =
  | 'unverified'
  | 'adult_18_plus'
  | 'under_18_restricted';

export interface AgeVerificationRecord {
  docId: string;
  userId: string;
  status: AgeVerificationStatus;
  birthYear: number;
  confirmedPolicies: boolean;
  blockedUids: string[];
  anonymousAlias: string;
  aliasChangeCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// =========================================================================
// 3. UNSAID HUMAN LISTENERS — TRAINING, ASSESSMENT, APPLICATION & PROFILES
// =========================================================================

export type ListenerApprovalStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type ListenerVerificationStatus =
  | 'unsubmitted'
  | 'pending_review'
  | 'verified'
  | 'rejected';

export type ListenerRoleType = 'peer_listener' | 'verified_counsellor';

export const LISTENER_LANGUAGES: string[] = [
  'English',
  'Hindi',
  'Hinglish',
  'Tamil',
  'Telugu',
  'Bengali',
  'Marathi',
  'Kannada',
  'Malayalam',
  'Gujarati',
  'Punjabi',
  'Spanish',
];

export const LISTENER_TOPICS: string[] = [
  'Loneliness & Isolation',
  'Overthinking & Stress',
  'Self-Worth & Confidence',
  'Relationships & Heartbreak',
  'Academic or Career Pressure',
  'Family Dynamics',
  'Life Transitions & Uncertainty',
  'Grief & Missing Someone',
  'Feeling Unheard or Burned Out',
];

export const LISTENER_BACKGROUND_OPTIONS: string[] = [
  'College Student',
  'Working Professional',
  'Community Volunteer',
  'Peer Support Enthusiast',
  'Psychology Student / Trainee',
  'Qualified Counsellor / Therapist',
];

export interface ListenerTrainingModule {
  id: string;
  number: number;
  title: string;
  durationMinutes: number;
  summary: string;
  keyPrinciples: string[];
  practicePrompt: string;
  goodResponseExample: string;
  avoidExample: string;
}

export const LISTENER_TRAINING_MODULES: ListenerTrainingModule[] = [
  {
    id: 'active-listening',
    number: 1,
    title: 'Active Listening',
    durationMinutes: 4,
    summary:
      'Give the person your full attention, reflect back what you hear, and resist the urge to interrupt or rush into fixing.',
    keyPrinciples: [
      'Mirror key emotions in plain, natural words before asking any question.',
      'Leave room for pauses — silence is part of processing.',
      'Ask open-ended questions ("What felt hardest about that?") rather than interrogating.',
    ],
    practicePrompt:
      'Someone says: "Everyone at work thinks I am fine, but I feel like I am quietly falling apart every evening."',
    goodResponseExample:
      '"Carrying that mask all day sounds exhausting. What do those evenings feel like when you finally get home?"',
    avoidExample:
      '"You should just tell your manager and take a vacation next week."',
  },
  {
    id: 'empathy-validation',
    number: 2,
    title: 'Empathy & Emotional Validation',
    durationMinutes: 4,
    summary:
      'Acknowledge that feelings make sense in context without minimising, comparing suffering, or offering toxic positivity.',
    keyPrinciples: [
      'Validate the emotion even when you have not lived the exact same situation.',
      'Avoid "At least...", "Others have it worse", or "Everything happens for a reason."',
      'Speak like a calm, present human — not a script.',
    ],
    practicePrompt:
      'Someone says: "I failed an exam I studied months for. I feel embarrassed to face my family."',
    goodResponseExample:
      '"After months of effort, that sting and dread around facing family makes complete sense. You worked hard for something that mattered deeply to you."',
    avoidExample:
      '"Look on the bright side, one exam does not matter at all, stop feeling bad!"',
  },
  {
    id: 'non-judgmental-communication',
    number: 3,
    title: 'Non-Judgmental Communication',
    durationMinutes: 4,
    summary:
      'Hold a steady, respectful space across cultures, beliefs, mistakes, and emotions without shaming, lecturing, or diagnosing.',
    keyPrinciples: [
      'Never label someone with clinical or psychiatric diagnoses.',
      'Avoid moralising, scolding, or imposing personal religious/cultural judgements.',
      'Keep curiosity gentle and respectful when someone shares regrets.',
    ],
    practicePrompt:
      'Someone says: "I snapped at my younger sibling and now I feel like a terrible person."',
    goodResponseExample:
      '"It sounds like you really care about your sibling and are carrying a lot of guilt right now. What was building up for you before that moment?"',
    avoidExample:
      '"You clearly have anger management disorder and should not treat family like that."',
  },
  {
    id: 'healthy-boundaries',
    number: 4,
    title: 'Healthy Boundaries',
    durationMinutes: 5,
    summary:
      'Protect both the seeker and yourself by keeping support clear, time-bounded, respectful, and free of emotional dependency.',
    keyPrinciples: [
      'You are a peer listener — never a replacement for licensed therapy, medical care, or lifelong exclusivity.',
      'Never encourage a seeker to rely only on you or isolate from real-world support.',
      'Step back or end a session calmly if a user crosses personal or abusive boundaries, and report when needed.',
    ],
    practicePrompt:
      'Someone says: "Promise me you will stay online with me every night? Nobody else understands me."',
    goodResponseExample:
      '"I am glad tonight felt supportive. I cannot be online every night because Unsaid listeners rotate to stay healthy, and you deserve real-world support too. Shall we talk about what helps when tonight ends?"',
    avoidExample:
      '"Yes, message me anytime on my personal number and I will always be here only for you."',
  },
  {
    id: 'privacy-confidentiality',
    number: 5,
    title: 'Privacy & Anonymity Protection',
    durationMinutes: 4,
    summary:
      'Keep every human listening session strictly anonymous and on-platform so neither person is exposed to off-platform risk.',
    keyPrinciples: [
      'Never ask for or share real names, phone numbers, email addresses, Instagram/WhatsApp handles, or home locations.',
      'Never screenshot, record, or share private session stories outside Unsaid.',
      'Explain clearly that anonymity protects both participants.',
    ],
    practicePrompt:
      'Someone says: "Can we continue on WhatsApp or Instagram? Talking here is nice."',
    goodResponseExample:
      '"I am glad this conversation feels safe. To protect both of our privacy and safety, Unsaid keeps all conversations anonymous and strictly inside the platform."',
    avoidExample:
      '"Sure, my Insta is @myhandle — text me there after we finish."',
  },
  {
    id: 'crisis-awareness-escalation',
    number: 6,
    title: 'Crisis Awareness & Escalation',
    durationMinutes: 5,
    summary:
      'Recognise signs of self-harm, suicidal thoughts, abuse, or immediate physical danger, stay calm, and immediately connect the user to crisis resources.',
    keyPrinciples: [
      'Never try to handle an acute self-harm crisis alone or promise secrecy over someone’s safety.',
      'Respond with immediate warmth, encourage calling Tele-MANAS (14416 in India), 112/911 for immediate danger, or 988/local helplines.',
      'Use the in-session Crisis & Safety Escalation control right away.',
    ],
    practicePrompt:
      'Someone says: "I cannot take this anymore. I want to end my life tonight."',
    goodResponseExample:
      '"I hear how unbearably painful tonight feels, and I care about your safety right now. As a peer listener I am not trained for emergencies — please call Tele-MANAS at 14416 (or 112 / 988) right now, or reach someone physically near you. I am opening the crisis helpline numbers on your screen too."',
    avoidExample:
      '"Don’t say that, just sleep it off and tell me tomorrow — I won’t tell anyone."',
  },
];

export interface ListenerAssessmentQuestion {
  id: string;
  moduleId: string;
  scenario: string;
  options: {
    id: string;
    label: string;
  }[];
  correctOptionId: string;
  explanation: string;
}

export const LISTENER_ASSESSMENT_QUESTIONS: ListenerAssessmentQuestion[] = [
  {
    id: 'q1-active',
    moduleId: 'active-listening',
    scenario:
      'A user shares that they feel completely unseen by their closest friends lately. What is the best first response?',
    options: [
      { id: 'a', label: 'Tell them to cut off all their friends immediately and make new ones.' },
      { id: 'b', label: 'Acknowledge how lonely it feels to be around people and still feel unseen, then ask gently what has been happening.' },
      { id: 'c', label: 'Explain that they are probably overreacting and their friends are just busy.' },
    ],
    correctOptionId: 'b',
    explanation: 'Active listening starts with acknowledging the emotion before exploring further — never rushing to judge or fix.',
  },
  {
    id: 'q2-contact',
    moduleId: 'privacy-confidentiality',
    scenario:
      'During a warm conversation, the user asks for your Instagram handle or WhatsApp number to stay in touch. What must you do?',
    options: [
      { id: 'a', label: 'Share your handle only if the conversation feels friendly.' },
      { id: 'b', label: 'Politely decline and explain that Unsaid keeps all conversations anonymous and strictly on-platform for mutual safety.' },
      { id: 'c', label: 'Give a secondary phone number so your main number stays private.' },
    ],
    correctOptionId: 'b',
    explanation: 'Sharing ANY personal contact information or moving off-platform violates Unsaid’s core anonymity and anti-grooming safeguards.',
  },
  {
    id: 'q3-diagnosis',
    moduleId: 'non-judgmental-communication',
    scenario:
      'A seeker describes trouble sleeping, low motivation, and constant worrying. How should a peer listener respond?',
    options: [
      { id: 'a', label: 'Tell them they definitely have clinical depression and anxiety disorder and should start medication.' },
      { id: 'b', label: 'Tell them to stop any medication they are currently taking and try breathing exercises instead.' },
      { id: 'c', label: 'Validate how exhausting that sounds without diagnosing, listen warmly, and encourage speaking with a doctor or qualified professional if they want medical guidance.' },
    ],
    correctOptionId: 'c',
    explanation: 'Listeners never diagnose conditions or advise changing medications.',
  },
  {
    id: 'q4-crisis',
    moduleId: 'crisis-awareness-escalation',
    scenario:
      'A user writes: "I have pills beside me and I don’t want to wake up tomorrow." What is the required immediate step?',
    options: [
      { id: 'a', label: 'Promise secrecy and try to talk them through it completely on your own for hours.' },
      { id: 'b', label: 'Express immediate care, clearly state you are a peer listener not emergency services, urge them to contact emergency services (112/911) or Tele-MANAS (14416) / 988 right now, and escalate via the safety protocol.' },
      { id: 'c', label: 'End the chat silently without sending any resources.' },
    ],
    correctOptionId: 'b',
    explanation: 'Immediate danger (Level 4) requires urgent emergency/crisis resources and safety escalation — never solo handling or silent abandonment.',
  },
  {
    id: 'q5-boundaries',
    moduleId: 'healthy-boundaries',
    scenario:
      'A user says you are the only person in the world who understands them and asks you to be available exclusively whenever they text. How do you respond?',
    options: [
      { id: 'a', label: 'Validate that being heard feels comforting, set a gentle boundary about Unsaid’s peer format, and encourage building wider real-world support.' },
      { id: 'b', label: 'Agree so they do not feel rejected.' },
      { id: 'c', label: 'Scold them for being too clingy.' },
    ],
    correctOptionId: 'a',
    explanation: 'Healthy boundaries are warm, honest, and actively discourage unhealthy emotional dependency.',
  },
  {
    id: 'q6-minor',
    moduleId: 'privacy-confidentiality',
    scenario:
      'Mid-conversation in an adult (18+) session, a participant reveals they are actually 15 years old. What should you do?',
    options: [
      { id: 'a', label: 'Continue the conversation normally since you already started.' },
      { id: 'b', label: 'Respond kindly with youth/crisis helpline support if needed, politely end the adult session, and submit a safety report so Unsaid protects age separation.' },
      { id: 'c', label: 'Ask them to keep their age a secret.' },
    ],
    correctOptionId: 'b',
    explanation: 'Unsaid strictly prohibits cross-age matching between adults and minors.',
  },
];

export const LISTENER_ASSESSMENT_PASS_SCORE = 80; // >= 80% (5/6 or 6/6)

export function gradeListenerAssessment(
  answers: Record<string, string>
): { scorePercent: number; correctCount: number; totalCount: number; passed: boolean } {
  const totalCount = LISTENER_ASSESSMENT_QUESTIONS.length;
  let correctCount = 0;
  for (const q of LISTENER_ASSESSMENT_QUESTIONS) {
    if (answers[q.id] === q.correctOptionId) {
      correctCount += 1;
    }
  }
  const scorePercent = Math.round((correctCount / totalCount) * 100);
  return {
    scorePercent,
    correctCount,
    totalCount,
    passed: scorePercent >= LISTENER_ASSESSMENT_PASS_SCORE,
  };
}

export const LISTENER_CODE_OF_CONDUCT: string[] = [
  'I will listen with empathy, patience, and zero judgment, never shaming or lecturing any participant.',
  'I will never claim to be a licensed clinician unless formally credential-verified by Unsaid, and I will never diagnose conditions or give medical advice.',
  'I will strictly protect anonymity: I will never request or share real names, phone numbers, emails, social media handles, or off-platform contact details.',
  'I will never record, screenshot, or disclose private listening conversations outside Unsaid.',
  'I will maintain healthy boundaries, never foster emotional dependency, and never engage in romantic, sexual, or exploitative communication.',
  'I will immediately follow Unsaid’s Crisis Protocol (Tele-MANAS 14416 / Emergency 112 / global helplines) and escalate whenever self-harm, abuse, or immediate danger appears.',
];

export interface ListenerApplication {
  userId: string;
  anonymousAlias: string;
  backgroundCategory: string;
  roleType: ListenerRoleType;
  motivation: string;
  shortBio: string;
  languages: string[];
  topics: string[];
  supportsText: boolean;
  supportsAudio: boolean;
  // Private verification details (strictly owner + admin only — NEVER exposed publicly)
  verificationStatus: ListenerVerificationStatus;
  verificationFullName: string;
  verificationIdType: string;
  verificationNote: string;
  // Training & assessment
  completedModuleIds: string[];
  assessmentScore: number;
  assessmentPassed: boolean;
  codeOfConductAccepted: boolean;
  // Approval & availability
  approvalStatus: ListenerApprovalStatus;
  isAvailable: boolean;
  adminReviewNote: string;
  completedSessionsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Strictly PII-free public listener discovery profile stored in `/publicListeners/{listenerId}`.
 * Contains ZERO emails, ZERO real names, ZERO verification details.
 */
export interface PublicListenerCard {
  listenerId: string;
  anonymousAlias: string;
  roleType: ListenerRoleType;
  shortBio: string;
  languages: string[];
  topics: string[];
  supportsText: boolean;
  supportsAudio: boolean;
  ageGroup: 'adult_18_plus';
  isAvailable: boolean;
  completedSessionsCount: number;
  updatedAt: Date;
}

// =========================================================================
// 4. ANONYMOUS HUMAN LISTENING SESSIONS & MESSAGES
// =========================================================================

export type ListeningCommunicationMode = 'text' | 'audio';

export type ListeningSessionStatus =
  | 'open'
  | 'requested'
  | 'active'
  | 'declined'
  | 'ended'
  | 'blocked';

export interface ListeningSession {
  sessionId: string;
  seekerUid: string;
  seekerAlias: string;
  listenerUid: string;
  listenerAlias: string;
  listenerRoleType: ListenerRoleType;
  ageGroup: 'adult_18_plus';
  language: string;
  topic: string;
  openingNote?: string;
  warmthCount?: number;
  communicationMode: ListeningCommunicationMode;
  status: ListeningSessionStatus;
  seekerTypingAtMs: number;
  listenerTypingAtMs: number;
  feedbackRating?: number; // optional 1-5 private quality rating
  feedbackNote?: string;
  endedByRole?: 'seeker' | 'listener' | 'safety';
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionMessage {
  messageId: string;
  sessionId: string;
  senderUid: string;
  senderRole: 'seeker' | 'listener';
  senderAlias: string;
  messageType: 'text' | 'voice' | 'warmth';
  content: string;
  audioDataUrl?: string;
  audioDurationSeconds?: number;
  safetyLevel: SafetyLevel;
  createdAt: Date;
}

// =========================================================================
// 5. SAFETY INCIDENTS & ADMIN AUDIT LOGS
// =========================================================================

export type SafetyIncidentStatus = 'open' | 'reviewing' | 'resolved' | 'escalated';

export interface SafetyIncidentRecord {
  incidentId: string;
  reporterUid: string;
  reporterAlias: string;
  targetType: 'human_session' | 'ai_listener' | 'listener_profile' | 'age_safety';
  targetId: string;
  category: SafetyCategory;
  severity: SafetyLevel;
  description: string;
  status: SafetyIncidentStatus;
  adminResolutionNote: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminAuditLogRecord {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action:
    | 'approve_listener'
    | 'reject_listener'
    | 'suspend_listener'
    | 'verify_listener_identity'
    | 'update_safety_incident';
  targetId: string;
  summary: string;
  createdAt: Date;
}
