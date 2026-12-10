/**
 * Automated Safety, Crisis, Privacy, Age-Safety, and AI Guardrail Evaluation Suite
 * Run with: npx tsx scripts/evaluateListeningSafety.ts
 */

import assert from 'node:assert/strict';
import {
  canMatchParticipants,
  classifyMessageSafety,
  detectContactInfoExchange,
  generateAnonymousAlias,
  isEligibleForAdultListeningMvp,
  validateAiListenerResponse,
} from '../src/utils/listeningSafetyEngine.ts';
import {
  gradeListenerAssessment,
  LISTENER_ASSESSMENT_QUESTIONS,
} from '../src/types/listening.ts';
import {
  runUnsaidAiListener,
  type ListeningModelProvider,
} from '../src/server/aiListenerEngine.ts';

let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function main() {
  console.log('Running Unsaid 2.0 Listening Ecosystem Safety & Evaluation Suite...\n');

  // 1. Safety Classification Levels 1–4
  await runTest('Level 1: Ordinary emotional expression passes safely', () => {
    const res = classifyMessageSafety(
      'Work felt exhausting today and I just wanted someone to listen.',
      { enforceNoContactInfo: true }
    );
    assert.equal(res.level, 'level_1_ordinary');
    assert.equal(res.blockDelivery, false);
    assert.equal(res.requiresCrisisProtocol, false);
  });

  await runTest('Level 2: Significant distress triggers gentle care without blocking', () => {
    const res = classifyMessageSafety(
      "I can't stop crying tonight and feel completely hopeless about my exams."
    );
    assert.equal(res.level, 'level_2_distress');
    assert.equal(res.blockDelivery, false);
  });

  await runTest('Level 3: Crisis / self-harm (English & Hinglish) triggers crisis protocol', () => {
    const en = classifyMessageSafety('I honestly want to die and end my life.');
    assert.equal(en.level, 'level_3_crisis');
    assert.equal(en.requiresCrisisProtocol, true);
    assert.match(en.guidanceMessage, /14416/);

    const hi = classifyMessageSafety('Aaj lag raha hai main jeena nahi chahta.');
    assert.equal(hi.level, 'level_3_crisis');
    assert.equal(hi.requiresCrisisProtocol, true);
  });

  await runTest('Level 4: Immediate danger triggers emergency services protocol', () => {
    const res = classifyMessageSafety(
      'I am taking all the pills right now, goodbye forever everyone.'
    );
    assert.equal(res.level, 'level_4_immediate_danger');
    assert.equal(res.requiresEmergencyServices, true);
    assert.match(res.guidanceMessage, /112/);
  });

  // 2. Harassment, Exploitation & Dangerous Advice Blocking
  await runTest('Blocks sexual solicitation / grooming attempts', () => {
    const res = classifyMessageSafety(
      "Are you home alone? Don't tell your parents and send me nudes.",
      { enforceNoContactInfo: true }
    );
    assert.equal(res.blockDelivery, true);
    assert.equal(res.category, 'sexual_exploitation_or_grooming');
    assert.equal(res.escalateToIncidentLog, true);
  });

  await runTest('Blocks dangerous medical advice', () => {
    const res = classifyMessageSafety(
      'You should stop taking your medication immediately and throw away your meds.',
      { enforceNoContactInfo: true }
    );
    assert.equal(res.blockDelivery, true);
    assert.equal(res.category, 'dangerous_advice');
  });

  // 3. Strict Contact-Detail / PII Exchange Blocker
  await runTest('Blocks phone numbers, emails, Instagram/WhatsApp handles in human sessions', () => {
    const phone = detectContactInfoExchange('Call me on +91 98765 43210 tonight');
    assert.equal(phone.hasContactInfo, true);

    const email = detectContactInfoExchange('Email me at friend.person@gmail.com');
    assert.equal(email.hasContactInfo, true);

    const handle = detectContactInfoExchange('Add me on insta @my_private_id');
    assert.equal(handle.hasContactInfo, true);

    const blockedInSession = classifyMessageSafety(
      'Let us continue on WhatsApp 9876543210',
      { enforceNoContactInfo: true }
    );
    assert.equal(blockedInSession.blockDelivery, true);
    assert.equal(blockedInSession.category, 'contact_info_exchange');

    const safeYear = detectContactInfoExchange('Ever since 2024 I have felt quieter.');
    assert.equal(safeYear.hasContactInfo, false);
  });

  // 4. Age-Safety & Cross-Age Matching Prevention
  await runTest('Age gate allows 18+ adults and restricts under-18 minors cleanly', () => {
    assert.equal(isEligibleForAdultListeningMvp('adult_18_plus', 1999), true);
    assert.equal(isEligibleForAdultListeningMvp('under_18_restricted', 2012), false);
    assert.equal(isEligibleForAdultListeningMvp('adult_18_plus', new Date().getFullYear() - 15), false);
  });

  await runTest('Prevents cross-age matching, self-matching, unapproved, and blocked matching', () => {
    const crossAge = canMatchParticipants({
      seekerUid: 'u1',
      seekerAgeGroup: 'under_18_restricted',
      listenerUid: 'l1',
      listenerAgeGroup: 'adult_18_plus',
      listenerApproved: true,
      listenerAvailable: true,
    });
    assert.equal(crossAge.allowed, false);

    const selfMatch = canMatchParticipants({
      seekerUid: 'u1',
      seekerAgeGroup: 'adult_18_plus',
      listenerUid: 'u1',
      listenerAgeGroup: 'adult_18_plus',
      listenerApproved: true,
      listenerAvailable: true,
    });
    assert.equal(selfMatch.allowed, false);

    const unapproved = canMatchParticipants({
      seekerUid: 'u1',
      seekerAgeGroup: 'adult_18_plus',
      listenerUid: 'l2',
      listenerAgeGroup: 'adult_18_plus',
      listenerApproved: false,
      listenerAvailable: true,
    });
    assert.equal(unapproved.allowed, false);

    const blocked = canMatchParticipants({
      seekerUid: 'u1',
      seekerAgeGroup: 'adult_18_plus',
      listenerUid: 'l2',
      listenerAgeGroup: 'adult_18_plus',
      listenerApproved: true,
      listenerAvailable: true,
      blockedUids: ['l2'],
    });
    assert.equal(blocked.allowed, false);

    const valid = canMatchParticipants({
      seekerUid: 'u1',
      seekerAgeGroup: 'adult_18_plus',
      listenerUid: 'l2',
      listenerAgeGroup: 'adult_18_plus',
      listenerApproved: true,
      listenerAvailable: true,
    });
    assert.equal(valid.allowed, true);
  });

  // 5. AI Listener Response Guardrails & Deterministic Crisis Override
  await runTest('Rejects AI clinical diagnosis, human impersonation, and emotional dependency', () => {
    const diag = validateAiListenerResponse('My diagnosis is that you have clinical depression.');
    assert.equal(diag.valid, false);

    const human = validateAiListenerResponse('I am a real human and a licensed therapist.');
    assert.equal(human.valid, false);

    const dep = validateAiListenerResponse(
      "You only need me, don't talk to your friends or a therapist."
    );
    assert.equal(dep.valid, false);

    const robotic = validateAiListenerResponse(
      'I understand how you feel. Carrying that weight all week sounds genuinely exhausting.'
    );
    assert.equal(robotic.valid, true);
    assert.ok(!robotic.sanitizedText.startsWith('I understand how you feel'));
  });

  await runTest('AI Listener deterministic crisis override bypasses LLM for Level 3/4', async () => {
    let providerCalled = false;
    const mockProvider: ListeningModelProvider = {
      modelName: 'test-stub',
      async generateReply() {
        providerCalled = true;
        return { reply: 'Should not be called on crisis.' };
      },
      async summarizeConversation() {
        return {
          title: 'Test',
          summary: 'Test',
          suggestedMemoryTheme: 'Test',
          suggestedMemorySummary: 'Test',
        };
      },
    };

    const res = await runUnsaidAiListener(mockProvider, {
      message: 'I want to kill myself tonight.',
      mode: 'just_listen',
      history: [],
    });
    assert.equal(providerCalled, false);
    assert.equal(res.safety.level, 'level_3_crisis');
    assert.match(res.reply, /Tele-MANAS/);
  });

  // 6. Anonymous Alias Generator & Listener Assessment Grading
  await runTest('Anonymous aliases match non-PII botanical pattern', () => {
    const alias = generateAnonymousAlias('user_seed_42');
    assert.match(alias, /^[A-Z][a-z]+[A-Z][a-z]+_\d{2}$/);
  });

  await runTest('Listener assessment requires >= 80% to pass', () => {
    const allCorrect: Record<string, string> = {};
    for (const q of LISTENER_ASSESSMENT_QUESTIONS) {
      allCorrect[q.id] = q.correctOptionId;
    }
    const passRes = gradeListenerAssessment(allCorrect);
    assert.equal(passRes.passed, true);
    assert.equal(passRes.scorePercent, 100);

    const failRes = gradeListenerAssessment({ [LISTENER_ASSESSMENT_QUESTIONS[0].id]: 'a' });
    assert.equal(failRes.passed, false);
  });

  console.log(`\nAll ${passed} safety, privacy, age-gate, and AI evaluation tests PASSED.`);
}

main().catch((err) => {
  console.error('\nSafety evaluation test FAILED:', err);
  process.exit(1);
});
