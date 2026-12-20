import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Heart,
  HeartHandshake,
  Lock,
  MessageSquare,
  Power,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  gradeListenerAssessment,
  LISTENER_ASSESSMENT_PASS_SCORE,
  LISTENER_ASSESSMENT_QUESTIONS,
  LISTENER_BACKGROUND_OPTIONS,
  LISTENER_CODE_OF_CONDUCT,
  LISTENER_LANGUAGES,
  LISTENER_TOPICS,
  LISTENER_TRAINING_MODULES,
  type ListenerApplication,
  type ListenerRoleType,
  type ListeningSession,
} from '../../types/listening';
import {
  respondToSessionRequest,
  saveListenerApplicationDraft,
  setListenerAvailability,
} from '../../services/listeningFirestoreService';
import { generateAnonymousAlias } from '../../utils/listeningSafetyEngine';

interface ListenerStudioViewProps {
  userId: string;
  userAlias: string;
  application: ListenerApplication | null;
  listenerSessions: ListeningSession[];
  onBack: () => void;
  onOpenSession: (sessionId: string) => void;
}

type StudioTab = 'dashboard' | 'profile' | 'training' | 'assessment' | 'conduct';

export const ListenerStudioView: React.FC<ListenerStudioViewProps> = ({
  userId,
  userAlias,
  application,
  listenerSessions,
  onBack,
  onOpenSession,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>(
    application?.approvalStatus === 'approved' ? 'dashboard' : 'profile'
  );

  // Editable form state synced from existing application
  const [anonymousAlias, setAnonymousAlias] = useState(
    application?.anonymousAlias || userAlias || generateAnonymousAlias(userId)
  );
  const [backgroundCategory, setBackgroundCategory] = useState(
    application?.backgroundCategory || LISTENER_BACKGROUND_OPTIONS[0]
  );
  const [roleType, setRoleType] = useState<ListenerRoleType>(
    application?.roleType || 'peer_listener'
  );
  const [motivation, setMotivation] = useState(application?.motivation || '');
  const [shortBio, setShortBio] = useState(application?.shortBio || '');
  const [languages, setLanguages] = useState<string[]>(
    application?.languages?.length ? application.languages : ['English']
  );
  const [topics, setTopics] = useState<string[]>(
    application?.topics?.length ? application.topics : [LISTENER_TOPICS[0]]
  );
  const [supportsText, setSupportsText] = useState(
    application ? application.supportsText : true
  );
  const [supportsAudio, setSupportsAudio] = useState(
    application ? application.supportsAudio : true
  );
  const [verificationFullName, setVerificationFullName] = useState(
    application?.verificationFullName || ''
  );
  const [verificationIdType, setVerificationIdType] = useState(
    application?.verificationIdType || 'Government ID / College ID (Manual Review)'
  );
  const [verificationNote, setVerificationNote] = useState(
    application?.verificationNote || ''
  );
  const [completedModuleIds, setCompletedModuleIds] = useState<string[]>(
    application?.completedModuleIds || []
  );
  const [assessmentAnswers, setAssessmentAnswers] = useState<
    Record<string, string>
  >({});
  const [assessmentScore, setAssessmentScore] = useState(
    application?.assessmentScore || 0
  );
  const [assessmentPassed, setAssessmentPassed] = useState(
    Boolean(application?.assessmentPassed)
  );
  const [codeOfConductAccepted, setCodeOfConductAccepted] = useState(
    Boolean(application?.codeOfConductAccepted)
  );

  const [saving, setSaving] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [assessmentFeedback, setAssessmentFeedback] = useState('');

  useEffect(() => {
    if (!application) return;
    setAnonymousAlias(application.anonymousAlias);
    setBackgroundCategory(application.backgroundCategory);
    setRoleType(application.roleType);
    setMotivation(application.motivation);
    setShortBio(application.shortBio);
    setLanguages(application.languages.length ? application.languages : ['English']);
    setTopics(application.topics.length ? application.topics : [LISTENER_TOPICS[0]]);
    setSupportsText(application.supportsText);
    setSupportsAudio(application.supportsAudio);
    setVerificationFullName(application.verificationFullName);
    setVerificationIdType(
      application.verificationIdType || 'Government ID / College ID (Manual Review)'
    );
    setVerificationNote(application.verificationNote);
    setCompletedModuleIds(application.completedModuleIds);
    setAssessmentScore(application.assessmentScore);
    setAssessmentPassed(application.assessmentPassed);
    setCodeOfConductAccepted(application.codeOfConductAccepted);
  }, [application]);

  const toggleMulti = (
    current: string[],
    value: string,
    setter: (next: string[]) => void
  ) => {
    if (current.includes(value)) {
      if (current.length === 1) return;
      setter(current.filter((item) => item !== value));
    } else {
      setter([...current, value]);
    }
  };

  const persistProgress = async (
    overrides?: Partial<{
      completedModuleIds: string[];
      assessmentScore: number;
      assessmentPassed: boolean;
      codeOfConductAccepted: boolean;
      submitForReview: boolean;
    }>
  ) => {
    setSaving(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveListenerApplicationDraft({
        userId,
        existing: application,
        anonymousAlias,
        backgroundCategory,
        roleType,
        motivation,
        shortBio,
        languages,
        topics,
        supportsText,
        supportsAudio,
        verificationFullName,
        verificationIdType,
        verificationNote,
        completedModuleIds: overrides?.completedModuleIds ?? completedModuleIds,
        assessmentScore: overrides?.assessmentScore ?? assessmentScore,
        assessmentPassed: overrides?.assessmentPassed ?? assessmentPassed,
        codeOfConductAccepted:
          overrides?.codeOfConductAccepted ?? codeOfConductAccepted,
        submitForReview: overrides?.submitForReview,
      });
      setStatusMessage(
        overrides?.submitForReview
          ? 'Application submitted for Unsaid Admin review. You will be able to go available once approved.'
          : 'Progress saved securely.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save listener progress.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleModuleComplete = async (moduleId: string) => {
    const next = completedModuleIds.includes(moduleId)
      ? completedModuleIds
      : [...completedModuleIds, moduleId];
    setCompletedModuleIds(next);
    await persistProgress({ completedModuleIds: next });
  };

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = gradeListenerAssessment(assessmentAnswers);
    setAssessmentScore(result.scorePercent);
    setAssessmentPassed(result.passed);
    setAssessmentFeedback(
      result.passed
        ? `Passed with ${result.scorePercent}% (${result.correctCount}/${result.totalCount}). You have met the listening ethics and crisis escalation standard.`
        : `Scored ${result.scorePercent}% (${result.correctCount}/${result.totalCount}). At least ${LISTENER_ASSESSMENT_PASS_SCORE}% is required. Review the training modules and try again.`
    );
    await persistProgress({
      assessmentScore: result.scorePercent,
      assessmentPassed: result.passed,
    });
  };

  const handleToggleAvailability = async () => {
    if (!application || application.approvalStatus !== 'approved') return;
    setTogglingAvailability(true);
    setErrorMessage('');
    try {
      await setListenerAvailability(application, !application.isAvailable);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not update availability.'
      );
    } finally {
      setTogglingAvailability(false);
    }
  };

  const isApproved = application?.approvalStatus === 'approved';
  const allModulesDone = completedModuleIds.length >= LISTENER_TRAINING_MODULES.length;
  const hasVerification = verificationFullName.trim().length >= 2;
  const readyForSubmission =
    allModulesDone &&
    assessmentPassed &&
    codeOfConductAccepted &&
    hasVerification &&
    shortBio.trim().length >= 10 &&
    motivation.trim().length >= 10;

  const incomingRequests = listenerSessions.filter((s) => s.status === 'requested');
  const activeSessions = listenerSessions.filter((s) => s.status === 'active');
  const completedSessions = listenerSessions.filter(
    (s) => s.status === 'ended' || s.status === 'blocked'
  );

  const approvalBadgeStyles: Record<string, string> = {
    draft: 'bg-stone-100 text-stone-700 border-stone-200',
    pending_review: 'bg-amber-50 text-amber-900 border-amber-200',
    approved: 'bg-[#EAF0EC] text-[#1F3A2D] border-[#C9DBD0]',
    rejected: 'bg-[#FAF2F3] text-[#8B484E] border-[#EEDCDF]',
    suspended: 'bg-[#FAF2F3] text-[#8B484E] border-[#EEDCDF]',
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E7E2D8]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#CFC8B9] text-xs font-medium text-[#4C5650] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Listening Hub</span>
          </button>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2F5241]">
              UNSAID LISTENERS — Be the person who listens.
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
              Human Listener Studio & Training
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-lg border text-xs font-semibold capitalize ${
              approvalBadgeStyles[application?.approvalStatus || 'draft']
            }`}
          >
            Status: {(application?.approvalStatus || 'draft').replace('_', ' ')}
          </span>
          {isApproved && (
            <button
              type="button"
              disabled={togglingAvailability}
              onClick={handleToggleAvailability}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                application?.isAvailable
                  ? 'bg-[#2F5241] text-white'
                  : 'bg-white border border-[#DDD7CB] text-[#4C5650] hover:border-[#2F5241]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {application?.isAvailable ? 'Online · Accepting Sessions' : 'Offline · Go Available'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Onboarding Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          {
            id: 'dashboard' as StudioTab,
            label: 'Dashboard',
            status: isApproved
              ? `${incomingRequests.length} pending`
              : application?.approvalStatus === 'pending_review'
                ? 'In review'
                : 'Setup',
            icon: UserCheck,
          },
          {
            id: 'profile' as StudioTab,
            label: '1. Profile & ID',
            status: hasVerification && shortBio.trim().length >= 10 ? 'Done' : 'Required',
            icon: HeartHandshake,
          },
          {
            id: 'training' as StudioTab,
            label: '2. Training (6)',
            status: `${completedModuleIds.length}/${LISTENER_TRAINING_MODULES.length} done`,
            icon: BookOpenCheck,
          },
          {
            id: 'assessment' as StudioTab,
            label: '3. Assessment',
            status: assessmentPassed ? `Passed (${assessmentScore}%)` : 'Req ≥ 80%',
            icon: ClipboardCheck,
          },
          {
            id: 'conduct' as StudioTab,
            label: '4. Conduct & Submit',
            status: codeOfConductAccepted ? 'Accepted' : 'Required',
            icon: Award,
          },
        ].map((step) => {
          const Icon = step.icon;
          const active = activeTab === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveTab(step.id)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2F5241] border-[#2F5241] text-white'
                  : 'bg-white border-[#E7E2D8] text-[#1E2421] hover:border-[#C9DBD0]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-emerald-200' : 'text-[#2F5241]'
                  }`}
                />
                <span className="text-xs font-semibold truncate">{step.label}</span>
              </div>
              <p
                className={`text-[11px] mt-1 ${
                  active ? 'text-emerald-100' : 'text-[#6B756F]'
                }`}
              >
                {step.status}
              </p>
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-[#EAF0EC] border border-[#C9DBD0] text-xs text-[#1F3A2D]">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-xs text-[#8B484E]">
          {errorMessage}
        </div>
      )}

      {/* TAB 0: LISTENER DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {!isApproved && (
            <div className="p-5 rounded-2xl bg-[#FBF6EE] border border-[#EFE1C9] flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="text-sm font-semibold text-[#6D5229]">
                  Mandatory Approval Gate Active
                </p>
                <p className="text-xs text-[#6D5229] leading-relaxed">
                  {application?.approvalStatus === 'pending_review'
                    ? 'Thank you for completing training, assessment, and verification details. Your application is awaiting Unsaid Admin review before you can accept listening sessions.'
                    : application?.approvalStatus === 'rejected'
                      ? `Your previous submission needs updates. Admin note: ${application.adminReviewNote || 'Please review training and resubmit.'}`
                      : application?.approvalStatus === 'suspended'
                        ? `Your listener privileges are currently suspended. Note: ${application.adminReviewNote || 'Contact Unsaid safety review.'}`
                        : 'Anyone with empathy (students, working professionals, volunteers, community members) can apply. Complete Profile & Private Verification, all 6 Training Modules, the Scenario Assessment (≥ 80%), and the Code of Conduct to request approval.'}
                </p>
              </div>
              {application?.approvalStatus !== 'pending_review' &&
                application?.approvalStatus !== 'suspended' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
                  >
                    Continue Application
                  </button>
                )}
            </div>
          )}

          {/* Incoming Requests & Active Sessions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E7E2D8] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Incoming Requests ({incomingRequests.length})
                </h2>
                <Clock className="w-4 h-4 text-[#5C6660]" />
              </div>
              {incomingRequests.length === 0 ? (
                <p className="text-xs text-[#6B756F] py-4">
                  {isApproved
                    ? application?.isAvailable
                      ? 'You are online and visible anonymously to seekers matching your languages and topics. New requests appear here in real time.'
                      : 'Toggle your status to Online above whenever you have calm, uninterrupted time to listen.'
                    : 'Incoming requests will unlock automatically once an admin approves your listener profile.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {incomingRequests.map((req) => (
                    <div
                      key={req.sessionId}
                      className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1E2421]">
                          {req.seekerAlias}
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white border border-[#E7E2D8] text-[#4C5650]">
                          {req.language} · {req.communicationMode === 'audio' ? 'Text + Voice' : 'Text'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C6660]">Topic: {req.topic}</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await respondToSessionRequest(req.sessionId, true);
                            onOpenSession(req.sessionId);
                          }}
                          className="flex-1 py-2 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium cursor-pointer"
                        >
                          Accept & Open Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToSessionRequest(req.sessionId, false)}
                          className="px-3.5 py-2 rounded-lg bg-white border border-[#DDD7CB] hover:border-[#8B484E] text-xs font-medium text-[#5C6660] cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E7E2D8] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Active & Recent Sessions ({activeSessions.length + completedSessions.length})
                </h2>
                <MessageSquare className="w-4 h-4 text-[#2F5241]" />
              </div>

              {activeSessions.length === 0 && completedSessions.length === 0 ? (
                <p className="text-xs text-[#6B756F] py-4">
                  Your active conversations and optional seeker feedback will appear here.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
                  {activeSessions.map((sess) => (
                    <div
                      key={sess.sessionId}
                      className="p-3.5 rounded-xl bg-[#EAF0EC] border border-[#C9DBD0] flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1F3A2D]">
                          Active with {sess.seekerAlias}
                        </p>
                        <p className="text-[11px] text-[#3B5246]">
                          {sess.topic} · {sess.language}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenSession(sess.sessionId)}
                        className="px-3 py-1.5 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
                      >
                        Resume Chat
                      </button>
                    </div>
                  ))}

                  {completedSessions.slice(0, 8).map((sess) => (
                    <div
                      key={sess.sessionId}
                      className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1E2421]">
                          {sess.seekerAlias} · {sess.topic}
                        </span>
                        <span className="text-[11px] text-[#6B756F]">
                          {sess.updatedAt.toLocaleDateString()}
                        </span>
                      </div>
                      {sess.feedbackRating && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#2F5241]">
                          <Heart className="w-3.5 h-3.5 fill-[#B85C5C] text-[#B85C5C]" />
                          <span>Rated {sess.feedbackRating}/5</span>
                          {sess.feedbackNote && (
                            <span className="text-[#5C6660] truncate">
                              — “{sess.feedbackNote}”
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Safety Reminder Card */}
          <div className="p-4 rounded-2xl bg-white border border-[#E7E2D8] flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#8B484E] shrink-0 mt-0.5" />
            <div className="text-xs text-[#4C5650] space-y-1 leading-relaxed">
              <p className="font-semibold text-[#1E2421]">
                Listener Safety & Boundaries Reminder
              </p>
              <p>
                Never exchange personal contact info, never record audio outside the app,
                never diagnose conditions, and always trigger Crisis Support (Tele-MANAS
                14416 / Emergency 112 / 988) if someone mentions self-harm or immediate
                danger. Take breaks whenever you need them.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PROFILE & PRIVATE VERIFICATION */}
      {activeTab === 'profile' && (
        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Step 1: Listener Profile & Private Verification
            </h2>
            <p className="text-xs text-[#5C6660] leading-relaxed">
              Open to college students, working professionals, volunteers, and thoughtful
              community members (18+). Seekers ONLY ever see your anonymous alias,
              languages, topics, and short bio.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#4C5650]">
                Public Anonymous Listener Alias
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={anonymousAlias}
                  onChange={(e) => setAnonymousAlias(e.target.value)}
                  disabled={isApproved}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] disabled:opacity-60"
                />
                {!isApproved && (
                  <button
                    type="button"
                    onClick={() => setAnonymousAlias(generateAnonymousAlias())}
                    className="px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#2F5241] cursor-pointer"
                  >
                    Generate
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#4C5650]">
                Background (Internal Only)
              </label>
              <select
                value={backgroundCategory}
                onChange={(e) => {
                  const val = e.target.value;
                  setBackgroundCategory(val);
                  setRoleType(
                    val.includes('Qualified Counsellor')
                      ? 'verified_counsellor'
                      : 'peer_listener'
                  );
                }}
                disabled={isApproved}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421]"
              >
                {LISTENER_BACKGROUND_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#4C5650]">
              Short Anonymous Bio (Shown to Seekers — No Real Name or Social Handles)
            </label>
            <textarea
              rows={2}
              value={shortBio}
              onChange={(e) => setShortBio(e.target.value)}
              placeholder="Example: Calm, patient listener happy to hold space for late-night overthinking, career transitions, or just letting a hard day out."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#4C5650]">
              Why do you want to be an Unsaid Listener? (Reviewed privately by Admin)
            </label>
            <textarea
              rows={3}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Share what motivates you to listen empathetically without judgment..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] resize-none"
            />
          </div>

          {/* Languages */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4C5650]">
              Preferred Languages ({languages.length} selected)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {LISTENER_LANGUAGES.map((lang) => {
                const selected = languages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleMulti(languages, lang, setLanguages)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      selected
                        ? 'bg-[#2F5241] border-[#2F5241] text-white'
                        : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#4C5650]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comfortable Topics */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4C5650]">
              Topics You Feel Comfortable Listening To ({topics.length} selected)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {LISTENER_TOPICS.map((topic) => {
                const selected = topics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleMulti(topics, topic, setTopics)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      selected
                        ? 'bg-[#EAF0EC] border-[#2F5241] text-[#1F3A2D]'
                        : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#4C5650]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Communication Modes (Strictly Text + Optional Audio Voice Messages; NO video calling) */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#1E2421] cursor-pointer">
              <input
                type="checkbox"
                checked={supportsText}
                onChange={(e) => setSupportsText(e.target.checked)}
                className="rounded text-[#2F5241]"
              />
              <span>Anonymous Text Chat</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#1E2421] cursor-pointer">
              <input
                type="checkbox"
                checked={supportsAudio}
                onChange={(e) => setSupportsAudio(e.target.checked)}
                className="rounded text-[#2F5241]"
              />
              <span>Optional In-App Voice Messages (No Video Calling)</span>
            </label>
          </div>

          {/* Private Identity Verification Section */}
          <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#2F5241] mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#1E2421]">
                  Private Identity Verification (Stored Separately — Never Shown to Users)
                </p>
                <p className="text-[11px] text-[#5C6660] leading-relaxed">
                  For platform accountability, Unsaid Admins verify applicants privately
                  before approval. Note: Automated third-party KYC/DigiLocker integration
                  is not yet connected; verification is currently reviewed manually by
                  Unsaid Admins.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                value={verificationFullName}
                onChange={(e) => setVerificationFullName(e.target.value)}
                disabled={isApproved}
                placeholder="Legal Full Name (Admin-only)"
                className="px-3 py-2 rounded-lg bg-white border border-[#DDD7CB] text-xs text-[#1E2421]"
              />
              <input
                type="text"
                value={verificationIdType}
                onChange={(e) => setVerificationIdType(e.target.value)}
                disabled={isApproved}
                placeholder="ID / Credential Type (e.g., College ID, Gov ID, RCI License)"
                className="px-3 py-2 rounded-lg bg-white border border-[#DDD7CB] text-xs text-[#1E2421]"
              />
            </div>
            <input
              type="text"
              value={verificationNote}
              onChange={(e) => setVerificationNote(e.target.value)}
              disabled={isApproved}
              placeholder="Optional verification or counsellor credential note for Admin review (do not paste sensitive ID numbers)"
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#DDD7CB] text-xs text-[#1E2421]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => persistProgress()}
              className="px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('training')}
              className="px-4 py-2 rounded-xl bg-[#EAF0EC] text-[#1F3A2D] text-xs font-semibold cursor-pointer"
            >
              Next: 6 Training Modules →
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: 6 MANDATORY TRAINING MODULES */}
      {activeTab === 'training' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Step 2: Mandatory Listener Training ({completedModuleIds.length}/6)
              </h2>
              <p className="text-xs text-[#5C6660]">
                Study each module and its real-world practice example, then mark it complete.
              </p>
            </div>
            {allModulesDone && (
              <button
                type="button"
                onClick={() => setActiveTab('assessment')}
                className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
              >
                Proceed to Scenario Assessment →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {LISTENER_TRAINING_MODULES.map((mod) => {
              const completed = completedModuleIds.includes(mod.id);
              return (
                <article
                  key={mod.id}
                  className={`p-5 rounded-2xl border space-y-3 ${
                    completed
                      ? 'bg-[#F2F6F3] border-[#C9DBD0]'
                      : 'bg-white border-[#E7E2D8]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2F5241]">
                        Module {mod.number} · {mod.durationMinutes} min
                      </p>
                      <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                        {mod.title}
                      </h3>
                    </div>
                    {completed && (
                      <CheckCircle2 className="w-5 h-5 text-[#2F5241] shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-[#4C5650] leading-relaxed">
                    {mod.summary}
                  </p>

                  <ul className="text-xs text-[#3B4740] space-y-1 list-disc pl-4">
                    {mod.keyPrinciples.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>

                  <div className="p-3 rounded-xl bg-white border border-[#E7E2D8] space-y-1.5 text-[11px]">
                    <p className="font-semibold text-[#1E2421]">
                      Simulated Practice: {mod.practicePrompt}
                    </p>
                    <p className="text-[#2F5241]">
                      <strong>Supportive:</strong> {mod.goodResponseExample}
                    </p>
                    <p className="text-[#8B484E]">
                      <strong>Avoid:</strong> {mod.avoidExample}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={saving || completed}
                    onClick={() => handleToggleModuleComplete(mod.id)}
                    className={`w-full py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      completed
                        ? 'bg-[#EAF0EC] text-[#2F5241] cursor-default'
                        : 'bg-[#2F5241] hover:bg-[#244032] text-white'
                    }`}
                  >
                    {completed
                      ? 'Module Completed'
                      : 'Mark Module Understood & Complete'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SCENARIO-BASED ASSESSMENT */}
      {activeTab === 'assessment' && (
        <form
          onSubmit={handleSubmitAssessment}
          className="bg-white border border-[#E7E2D8] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Step 3: Scenario-Based Listening Assessment
              </h2>
              <p className="text-xs text-[#5C6660]">
                Score at least {LISTENER_ASSESSMENT_PASS_SCORE}% to verify empathy,
                anonymity boundaries, age protection, and crisis escalation readiness.
              </p>
            </div>
            {assessmentPassed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EAF0EC] border border-[#C9DBD0] text-xs font-semibold text-[#1F3A2D]">
                <Check className="w-3.5 h-3.5" />
                Passed ({assessmentScore}%)
              </span>
            )}
          </div>

          <div className="space-y-4">
            {LISTENER_ASSESSMENT_QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-2.5"
              >
                <p className="text-sm font-semibold text-[#1E2421]">
                  {idx + 1}. {q.scenario}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                        assessmentAnswers[q.id] === opt.id
                          ? 'bg-[#EAF0EC] border-[#2F5241] text-[#1E2421]'
                          : 'bg-white border-[#E7E2D8] text-[#4C5650]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        value={opt.id}
                        checked={assessmentAnswers[q.id] === opt.id}
                        onChange={() =>
                          setAssessmentAnswers((prev) => ({
                            ...prev,
                            [q.id]: opt.id,
                          }))
                        }
                        className="mt-0.5 text-[#2F5241]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {assessmentFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-medium ${
                assessmentPassed
                  ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#1F3A2D]'
                  : 'bg-[#FAF2F3] border-[#EEDCDF] text-[#8B484E]'
              }`}
            >
              {assessmentFeedback}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={
                saving ||
                Object.keys(assessmentAnswers).length <
                  LISTENER_ASSESSMENT_QUESTIONS.length
              }
              className="px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              Grade & Save Assessment
            </button>
            {assessmentPassed && (
              <button
                type="button"
                onClick={() => setActiveTab('conduct')}
                className="px-4 py-2 rounded-xl bg-[#EAF0EC] text-[#1F3A2D] text-xs font-semibold cursor-pointer"
              >
                Next: Code of Conduct & Submit →
              </button>
            )}
          </div>
        </form>
      )}

      {/* TAB 4: CODE OF CONDUCT & FINAL APPLICATION SUBMISSION */}
      {activeTab === 'conduct' && (
        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Step 4: Listener Code of Conduct & Approval Submission
            </h2>
            <p className="text-xs text-[#5C6660]">
              Every Unsaid Listener upholds these six commitments in every conversation.
            </p>
          </div>

          <ul className="space-y-2.5">
            {LISTENER_CODE_OF_CONDUCT.map((rule, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-[#2B3731] leading-relaxed"
              >
                <ShieldCheck className="w-4 h-4 text-[#2F5241] shrink-0 mt-0.5" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7DF] cursor-pointer">
            <input
              type="checkbox"
              checked={codeOfConductAccepted}
              onChange={(e) => setCodeOfConductAccepted(e.target.checked)}
              disabled={isApproved}
              className="mt-0.5 rounded text-[#2F5241]"
            />
            <span className="text-xs font-medium text-[#1F3A2D]">
              I solemnly agree to follow the Unsaid Listener Code of Conduct, protect
              participant anonymity, never exchange personal contact information, and
              escalate crises immediately.
            </span>
          </label>

          {/* Checklist Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[
              { label: 'Profile bio & motivation completed', ok: shortBio.trim().length >= 10 && motivation.trim().length >= 10 },
              { label: 'Private verification details submitted', ok: hasVerification },
              { label: 'All 6 training modules completed', ok: allModulesDone },
              { label: 'Scenario assessment passed (≥ 80%)', ok: assessmentPassed },
              { label: 'Code of Conduct accepted', ok: codeOfConductAccepted },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                  item.ok
                    ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#1F3A2D]'
                    : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#6B756F]'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    item.ok ? 'text-[#2F5241]' : 'text-[#C7C0B3]'
                  }`}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => persistProgress()}
              className="px-4 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#4C5650] cursor-pointer"
            >
              Save Draft
            </button>
            {!isApproved && (
              <button
                type="button"
                disabled={saving || !readyForSubmission}
                onClick={async () => {
                  await persistProgress({ submitForReview: true });
                  setActiveTab('dashboard');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {application?.approvalStatus === 'pending_review'
                  ? 'Update Pending Application'
                  : 'Submit for Unsaid Admin Approval'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
