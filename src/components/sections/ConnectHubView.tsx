import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Ban,
  Check,
  Clock,
  Compass,
  Flag,
  Lock,
  MessageSquare,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CONNECT_INTERESTS,
  CONNECT_TOPICS,
  getInterestDotColor,
  getInterestLabel,
  getOtherMemberUnsaidId,
  getTopicLabel,
  isConversationUnread,
  type ConnectBlock,
  type ConnectFriendship,
  type ConnectInterestId,
  type ConnectProfile,
  type ConnectTopicId,
} from '../../types/connect';
import {
  acceptFriendRequest,
  blockConnectUser,
  cancelOrRemoveFriendship,
  fetchConnectProfileByUnsaidId,
  fetchDiscoverableConnectProfiles,
  fetchMyConnectProfile,
  rejectFriendRequest,
  reportConnectContent,
  saveConnectProfile,
  sendFriendRequest,
  subscribeToConnectBlocks,
  subscribeToConnectFriendships,
  unblockConnectUser,
} from '../../services/connectService';
import {
  deriveUnsaidIdPreview,
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
} from '../../utils/expressCategories';
import { ConnectProfileSetupModal } from '../connect/ConnectProfileSetupModal';
import { ConnectReportModal } from '../connect/ConnectReportModal';
import { ConnectMessagesPanel } from '../connect/ConnectMessagesPanel';

type ConnectTab = 'discover' | 'requests' | 'messages' | 'blocked';

interface ConnectHubViewProps {
  currentUser: User | null;
  defaultDisplayName: string;
  expressPostCount: number;
  notifyFriendRequests?: boolean;
  notifyMessages?: boolean;
  initialSearchQuery?: string;
  onConsumeInitialSearchQuery?: () => void;
  onOpenSignIn: () => void;
  onOpenExpress: () => void;
  onOpenCrisisSupport: () => void;
}

export const ConnectHubView: React.FC<ConnectHubViewProps> = ({
  currentUser,
  defaultDisplayName,
  expressPostCount,
  notifyFriendRequests = true,
  notifyMessages = true,
  initialSearchQuery = '',
  onConsumeInitialSearchQuery,
  onOpenSignIn,
  onOpenExpress,
  onOpenCrisisSupport,
}) => {
  const isVerified = Boolean(currentUser && currentUser.emailVerified);
  const myUnsaidId = useMemo(
    () => (currentUser ? deriveUnsaidIdPreview(currentUser.uid) : ''),
    [currentUser]
  );

  const [activeTab, setActiveTab] = useState<ConnectTab>('discover');
  const [myProfile, setMyProfile] = useState<ConnectProfile | null>(null);
  const [myProfileLoaded, setMyProfileLoaded] = useState(false);
  const [discoverProfiles, setDiscoverProfiles] = useState<ConnectProfile[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, ConnectProfile>>({});
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [friendships, setFriendships] = useState<ConnectFriendship[]>([]);
  const [blocks, setBlocks] = useState<ConnectBlock[]>([]);
  const [activePairId, setActivePairId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [interestFilter, setInterestFilter] = useState<'all' | ConnectInterestId>('all');
  const [topicFilter, setTopicFilter] = useState<'all' | ConnectTopicId>('all');

  useEffect(() => {
    const clean = initialSearchQuery.trim();
    if (!clean) return;
    setActiveTab('discover');
    setSearchQuery(clean);
    onConsumeInitialSearchQuery?.();
  }, [initialSearchQuery, onConsumeInitialSearchQuery]);

  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [requestModalTarget, setRequestModalTarget] = useState<ConnectProfile | null>(
    null
  );
  const [requestIntroNote, setRequestIntroNote] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyPairId, setBusyPairId] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    type: 'profile' | 'request' | 'message';
    targetId: string;
    pairId?: string;
    targetUnsaidId: string;
    label: string;
  } | null>(null);

  const loadProfiles = useCallback(async () => {
    if (!currentUser || !currentUser.emailVerified || !myUnsaidId) return;
    setDiscoverLoading(true);
    setDiscoverError(null);
    try {
      const [mine, all] = await Promise.all([
        fetchMyConnectProfile(),
        fetchDiscoverableConnectProfiles(myUnsaidId),
      ]);
      setMyProfile(mine);
      setMyProfileLoaded(true);
      setDiscoverProfiles(all);
      setPeerProfiles((prev) => {
        const next = { ...prev };
        for (const p of all) next[p.unsaidId] = p;
        return next;
      });
    } catch (err) {
      setDiscoverError(
        err instanceof Error
          ? err.message
          : 'Could not load Connect profiles right now.'
      );
      setMyProfileLoaded(true);
    } finally {
      setDiscoverLoading(false);
    }
  }, [currentUser, myUnsaidId]);

  useEffect(() => {
    if (!isVerified || !currentUser || !myUnsaidId) {
      setMyProfile(null);
      setMyProfileLoaded(false);
      setDiscoverProfiles([]);
      setFriendships([]);
      setBlocks([]);
      setActivePairId(null);
      return;
    }

    loadProfiles();

    const unsubFriendships = subscribeToConnectFriendships(
      myUnsaidId,
      setFriendships,
      () => {}
    );
    const unsubBlocks = subscribeToConnectBlocks(
      currentUser.uid,
      setBlocks,
      () => {}
    );

    return () => {
      unsubFriendships();
      unsubBlocks();
    };
  }, [isVerified, currentUser, myUnsaidId, loadProfiles]);

  // Fetch profile metadata for peers in friendships who may not be in Discover
  useEffect(() => {
    if (!isVerified || !myUnsaidId || friendships.length === 0) return;
    const missing = friendships
      .map((f) => getOtherMemberUnsaidId(f, myUnsaidId))
      .filter((id) => id && !peerProfiles[id]);
    if (missing.length === 0) return;
    const uniqueMissing = Array.from(new Set(missing)).slice(0, 12);
    Promise.all(
      uniqueMissing.map((id) => fetchConnectProfileByUnsaidId(id))
    ).then((results) => {
      const updates: Record<string, ConnectProfile> = {};
      results.forEach((p) => {
        if (p) updates[p.unsaidId] = p;
      });
      if (Object.keys(updates).length > 0) {
        setPeerProfiles((prev) => ({ ...prev, ...updates }));
      }
    });
  }, [isVerified, myUnsaidId, friendships, peerProfiles]);

  const blockedSet = useMemo(
    () => new Set(blocks.map((b) => b.blockedUnsaidId)),
    [blocks]
  );

  const friendshipByPeerId = useMemo(() => {
    const map: Record<string, ConnectFriendship> = {};
    for (const f of friendships) {
      const peer = getOtherMemberUnsaidId(f, myUnsaidId);
      map[peer] = f;
    }
    return map;
  }, [friendships, myUnsaidId]);

  const incomingRequests = useMemo(
    () =>
      friendships.filter(
        (f) =>
          f.status === 'pending' &&
          f.recipientUnsaidId === myUnsaidId &&
          !blockedSet.has(f.requesterUnsaidId)
      ),
    [friendships, myUnsaidId, blockedSet]
  );

  const outgoingRequests = useMemo(
    () =>
      friendships.filter(
        (f) =>
          f.status === 'pending' &&
          f.requesterUnsaidId === myUnsaidId &&
          !blockedSet.has(f.recipientUnsaidId)
      ),
    [friendships, myUnsaidId, blockedSet]
  );

  const acceptedFriendships = useMemo(
    () =>
      friendships.filter(
        (f) =>
          f.status === 'accepted' &&
          !blockedSet.has(getOtherMemberUnsaidId(f, myUnsaidId))
      ),
    [friendships, myUnsaidId, blockedSet]
  );

  const rejectedFriendships = useMemo(
    () =>
      friendships.filter(
        (f) =>
          f.status === 'rejected' &&
          !blockedSet.has(getOtherMemberUnsaidId(f, myUnsaidId))
      ),
    [friendships, myUnsaidId, blockedSet]
  );

  const unreadConversationsCount = useMemo(
    () =>
      acceptedFriendships.filter((f) => isConversationUnread(f, myUnsaidId))
        .length,
    [acceptedFriendships, myUnsaidId]
  );

  const filteredDiscoverProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return discoverProfiles
      .filter((p) => !blockedSet.has(p.unsaidId))
      .filter((p) => {
        if (interestFilter !== 'all' && !p.interests.includes(interestFilter)) {
          return false;
        }
        if (topicFilter !== 'all' && !p.topics.includes(topicFilter)) {
          return false;
        }
        if (q) {
          const hay = `${p.displayName} ${p.unsaidId} ${p.bio} ${p.introPrompt}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [discoverProfiles, blockedSet, interestFilter, topicFilter, searchQuery]);

  const showNotice = (msg: string) => {
    setActionError(null);
    setActionNotice(msg);
  };

  const showError = (err: unknown, fallback: string) => {
    setActionNotice(null);
    setActionError(err instanceof Error ? err.message : fallback);
  };

  const handleSaveProfile = async (payload: {
    displayName: string;
    bio: string;
    introPrompt: string;
    interests: ConnectInterestId[];
    topics: ConnectTopicId[];
    discoverable: boolean;
    expressPostCount: number;
  }) => {
    const saved = await saveConnectProfile(payload);
    setMyProfile(saved);
    showNotice('Your Connect card has been saved.');
    loadProfiles();
  };

  const handleSendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModalTarget) return;
    if (!myProfile) {
      setRequestModalTarget(null);
      setIsSetupOpen(true);
      showNotice('Create your anonymous Connect card first so people know who is reaching out.');
      return;
    }
    setRequestBusy(true);
    setActionError(null);
    try {
      await sendFriendRequest({
        recipientUnsaidId: requestModalTarget.unsaidId,
        introNote: requestIntroNote.trim(),
      });
      showNotice(`Friend request sent to ${requestModalTarget.displayName}.`);
      setRequestModalTarget(null);
      setRequestIntroNote('');
    } catch (err) {
      showError(err, 'Could not send friend request.');
    } finally {
      setRequestBusy(false);
    }
  };

  const handleAccept = async (f: ConnectFriendship) => {
    setBusyPairId(f.pairId);
    try {
      await acceptFriendRequest(f.pairId);
      showNotice('Mutual friendship accepted. Private messaging is now unlocked.');
    } catch (err) {
      showError(err, 'Could not accept this request.');
    } finally {
      setBusyPairId(null);
    }
  };

  const handleReject = async (f: ConnectFriendship) => {
    setBusyPairId(f.pairId);
    try {
      await rejectFriendRequest(f.pairId);
      showNotice('Request declined privately.');
    } catch (err) {
      showError(err, 'Could not decline this request.');
    } finally {
      setBusyPairId(null);
    }
  };

  const handleCancelOrRemove = async (f: ConnectFriendship, message: string) => {
    setBusyPairId(f.pairId);
    try {
      await cancelOrRemoveFriendship(f.pairId);
      if (activePairId === f.pairId) setActivePairId(null);
      showNotice(message);
    } catch (err) {
      showError(err, 'Could not update friendship.');
    } finally {
      setBusyPairId(null);
    }
  };

  const handleBlock = async (unsaidId: string) => {
    try {
      await blockConnectUser(unsaidId, 'Blocked from Connect');
      if (activePairId && activePairId.includes(unsaidId)) {
        setActivePairId(null);
      }
      showNotice(`Blocked ${unsaidId}. Future requests and messages are stopped.`);
    } catch (err) {
      showError(err, 'Could not block this user.');
    }
  };

  const handleUnblock = async (unsaidId: string) => {
    try {
      await unblockConnectUser(unsaidId);
      showNotice(`Unblocked ${unsaidId}.`);
    } catch (err) {
      showError(err, 'Could not unblock this user.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-8 sm:py-10 lg:px-10">
      {/* Header */}
      <header className="space-y-4 border-b border-[rgba(196,181,253,0.10)] pb-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <h1 className="font-editorial text-4xl font-semibold leading-tight text-[#F3F0FA] sm:text-5xl">
              Connect
            </h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-[#B1A8C5]">
              Build meaningful, supportive friendships through shared experiences
              and interests — never profile photos, dating swipes, or stranger
              DMs.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenExpress}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 self-start whitespace-nowrap text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] sm:self-auto"
          >
            <span>Read voices in Express</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Own Identity Strip (when signed in & verified) */}
        {isVerified && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(196,181,253,0.14)] bg-[#110E19] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${getAnonymousAvatarGradient(myUnsaidId)} text-xs font-semibold text-white ring-1 ring-white/10`}
              >
                {(myProfile?.displayName || myUnsaidId.slice(4, 6))
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F5F3FA]">
                  {myProfile
                    ? myProfile.displayName
                    : 'Your Connect card is not live yet'}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#9F98AF]">
                  <span className="font-mono text-[#C4B5FD]">{myUnsaidId}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {myProfile
                      ? myProfile.discoverable
                        ? 'Visible in Discover'
                        : 'Paused from Discover'
                      : 'Opt in when ready'}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSetupOpen(true)}
              className="unsaid-btn-secondary inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#EDE9FE]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#C4B5FD]" />
              <span>{myProfile ? 'Edit my card' : 'Create my card'}</span>
            </button>
          </div>
        )}
      </header>

      {/* Sign-in / Verification Gate */}
      {!isVerified ? (
        <div className="unsaid-card space-y-5 rounded-3xl px-6 py-12 text-center sm:px-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(196,181,253,0.2)] bg-[rgba(139,92,246,0.14)] text-[#C4B5FD]">
            <Lock className="h-5 w-5" />
          </span>
          <div className="mx-auto max-w-lg space-y-2">
            <h2 className="text-xl font-semibold text-[#F3F0FA]">
              {currentUser
                ? 'Verify your email to enter Connect'
                : 'Sign in to discover supportive friends'}
            </h2>
            <p className="text-sm leading-relaxed text-[#9F98AF]">
              Connect requires a verified account so friend requests, mutual
              acceptance, private messaging, and symmetric blocking are strictly
              enforced by database rules. Your Google name, email, photo, and
              Firebase UID are never shown to other members.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="unsaid-btn-primary h-11 cursor-pointer rounded-xl px-6 text-sm font-semibold"
            >
              {currentUser ? 'Open Account' : 'Sign in to Continue'}
            </button>
            <button
              type="button"
              onClick={onOpenExpress}
              className="unsaid-btn-secondary h-11 cursor-pointer rounded-xl px-5 text-sm font-medium"
            >
              Browse Express Instead
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Alerts */}
          {actionNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(167,139,250,0.3)] bg-[rgba(139,92,246,0.1)] px-4 py-3 text-xs text-[#DDD6FE]"
            >
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                {actionNotice}
              </span>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                aria-label="Dismiss notice"
                className="cursor-pointer text-[#B8B1C7] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] px-4 py-3 text-xs text-[#FCA5A5]"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="cursor-pointer hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Primary Connect Tabs */}
          <div
            role="tablist"
            aria-label="Connect sections"
            className="unsaid-scroll flex items-center gap-2 overflow-x-auto pb-1"
          >
            {(
              [
                {
                  id: 'discover' as ConnectTab,
                  label: 'Discover',
                  icon: Compass,
                  count: filteredDiscoverProfiles.length,
                },
                {
                  id: 'requests' as ConnectTab,
                  label: 'Requests & Friends',
                  icon: UserPlus,
                  count:
                    (notifyFriendRequests ? incomingRequests.length : 0) +
                    outgoingRequests.length,
                },
                {
                  id: 'messages' as ConnectTab,
                  label: 'Messages',
                  icon: MessageSquare,
                  count: notifyMessages ? unreadConversationsCount : 0,
                },
                {
                  id: 'blocked' as ConnectTab,
                  label: 'Blocked',
                  icon: Ban,
                  count: blocks.length,
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-xs font-medium transition ${
                    active
                      ? 'border-[rgba(196,181,253,0.34)] bg-[rgba(139,92,246,0.18)] text-[#F5F3FA]'
                      : 'border-[rgba(255,255,255,0.08)] bg-[#100D18] text-[#9F98AF] hover:text-[#EDE9FE]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                        tab.id === 'messages' && unreadConversationsCount > 0
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-white/[0.06] text-[#C4B5FD]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 1. DISCOVER TAB */}
          {activeTab === 'discover' && (
            <section className="space-y-5">
              {myProfileLoaded && !myProfile && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(139,92,246,0.28)] bg-[rgba(139,92,246,0.08)] p-4">
                  <p className="text-xs leading-relaxed text-[#DDD6FE]">
                    Create your optional anonymous card with interests and a
                    short intro so you can send friend requests and be
                    discovered gently.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSetupOpen(true)}
                    className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white hover:bg-[#8B5CF6]"
                  >
                    Create my card
                  </button>
                </div>
              )}

              {/* Search & Filters */}
              <div className="space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7C7492]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by display name, Unsaid ID, bio, or intro..."
                      className="unsaid-input h-10 w-full rounded-xl pl-9 pr-9 text-xs"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-[#8E869E] hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={loadProfiles}
                    disabled={discoverLoading}
                    className="unsaid-btn-secondary inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#DDD6FE]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        discoverLoading ? 'animate-spin' : ''
                      }`}
                    />
                    Refresh
                  </button>
                </div>

                {/* Interest Filter Chips */}
                <div className="unsaid-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setInterestFilter('all')}
                    className={`h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-[11px] font-medium transition ${
                      interestFilter === 'all'
                        ? 'border-[rgba(196,181,253,0.34)] bg-[rgba(139,92,246,0.18)] text-[#F5F3FA]'
                        : 'border-[rgba(255,255,255,0.08)] bg-white/[0.02] text-[#9F98AF] hover:text-white'
                    }`}
                  >
                    All interests
                  </button>
                  {CONNECT_INTERESTS.map((interest) => (
                    <button
                      key={interest.id}
                      type="button"
                      onClick={() => setInterestFilter(interest.id)}
                      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[11px] font-medium transition ${
                        interestFilter === interest.id
                          ? 'border-[rgba(196,181,253,0.34)] bg-[rgba(139,92,246,0.18)] text-[#F5F3FA]'
                          : 'border-[rgba(255,255,255,0.08)] bg-white/[0.02] text-[#9F98AF] hover:text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: interest.dotColor }}
                      />
                      {interest.label}
                    </button>
                  ))}
                </div>

                {/* Conversation Style Filter */}
                <div className="unsaid-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setTopicFilter('all')}
                    className={`h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-[11px] transition ${
                      topicFilter === 'all'
                        ? 'border-[rgba(196,181,253,0.28)] bg-[#201A2E] text-[#EDE9FE]'
                        : 'border-[rgba(255,255,255,0.06)] bg-transparent text-[#8E869E] hover:text-[#EDE9FE]'
                    }`}
                  >
                    Any topic
                  </button>
                  {CONNECT_TOPICS.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setTopicFilter(topic.id)}
                      className={`h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-[11px] transition ${
                        topicFilter === topic.id
                          ? 'border-[rgba(196,181,253,0.28)] bg-[#201A2E] text-[#EDE9FE]'
                          : 'border-[rgba(255,255,255,0.06)] bg-transparent text-[#8E869E] hover:text-[#EDE9FE]'
                      }`}
                    >
                      {topic.label}
                    </button>
                  ))}
                </div>
              </div>

              {discoverError && (
                <div className="rounded-2xl border border-[rgba(248,113,113,0.28)] bg-[rgba(239,68,68,0.08)] p-4 text-xs text-[#FCA5A5]">
                  {discoverError}
                </div>
              )}

              {discoverLoading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="unsaid-card space-y-4 rounded-2xl p-6"
                    >
                      <div className="flex items-center gap-3">
                        <div className="unsaid-skeleton h-11 w-11 rounded-xl" />
                        <div className="space-y-2">
                          <div className="unsaid-skeleton h-3 w-28 rounded" />
                          <div className="unsaid-skeleton h-2.5 w-32 rounded" />
                        </div>
                      </div>
                      <div className="unsaid-skeleton h-10 w-full rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredDiscoverProfiles.length === 0 ? (
                <div className="unsaid-card space-y-3 rounded-2xl px-6 py-14 text-center">
                  <Users className="mx-auto h-6 w-6 text-[#A78BFA]" />
                  <h3 className="text-lg font-semibold text-[#F3F0FA]">
                    {discoverProfiles.length === 0
                      ? 'No other discoverable members yet'
                      : 'No members match these filters'}
                  </h3>
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-[#958CB0]">
                    {discoverProfiles.length === 0
                      ? 'Unsaid only shows real opted-in profiles—no simulated people. Create your Connect card and invite someone you trust, or check back as the community grows.'
                      : 'Try clearing your search or switching back to all interests.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {discoverProfiles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setInterestFilter('all');
                          setTopicFilter('all');
                        }}
                        className="unsaid-btn-secondary h-10 cursor-pointer rounded-xl px-4 text-xs"
                      >
                        Clear filters
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsSetupOpen(true)}
                      className="unsaid-btn-primary h-10 cursor-pointer rounded-xl px-5 text-xs font-semibold"
                    >
                      {myProfile ? 'Edit my card' : 'Create my card'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredDiscoverProfiles.map((profile, idx) => {
                    const relation = friendshipByPeerId[profile.unsaidId];
                    const avatar = getAnonymousAvatarGradient(profile.unsaidId);
                    const monogram = profile.displayName.slice(0, 2).toUpperCase();

                    return (
                      <motion.article
                        key={profile.unsaidId}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.2,
                          delay: Math.min(idx * 0.03, 0.2),
                        }}
                        className="unsaid-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:p-6"
                      >
                        <div className="space-y-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avatar} text-xs font-semibold text-white ring-1 ring-white/10`}
                              >
                                {monogram}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#F5F3FA]">
                                  {profile.displayName}
                                </p>
                                <p className="font-mono text-[11px] text-[#A78BFA]">
                                  {profile.unsaidId}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                aria-label="Report profile"
                                onClick={() =>
                                  setReportTarget({
                                    type: 'profile',
                                    targetId: profile.unsaidId,
                                    targetUnsaidId: profile.unsaidId,
                                    label: 'profile',
                                  })
                                }
                                className="cursor-pointer rounded-lg p-1.5 text-[#8E869E] hover:bg-white/[0.06] hover:text-white"
                              >
                                <Flag className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Block user"
                                onClick={() => handleBlock(profile.unsaidId)}
                                className="cursor-pointer rounded-lg p-1.5 text-[#8E869E] hover:bg-[rgba(239,68,68,0.1)] hover:text-[#FCA5A5]"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {profile.bio && (
                            <p className="text-sm leading-relaxed text-[#DCD6EA]">
                              {profile.bio}
                            </p>
                          )}

                          {profile.introPrompt && (
                            <p className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#14111E] px-3.5 py-2.5 text-xs leading-relaxed text-[#C4BBD6]">
                              {profile.introPrompt}
                            </p>
                          )}

                          {profile.interests.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {profile.interests.map((id) => (
                                <span
                                  key={id}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#161320] px-2.5 py-1 text-[11px] text-[#D8D0E8]"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                      backgroundColor: getInterestDotColor(id),
                                    }}
                                  />
                                  {getInterestLabel(id)}
                                </span>
                              ))}
                            </div>
                          )}

                          {profile.topics.length > 0 && (
                            <p className="text-[11px] text-[#958CB0]">
                              Open to:{' '}
                              {profile.topics.map(getTopicLabel).join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(196,181,253,0.08)] pt-3.5">
                          <span className="text-[11px] text-[#8E869E]">
                            {profile.expressPostCount > 0
                              ? `Shared ${profile.expressPostCount} in Express`
                              : 'Community member'}
                          </span>

                          {!relation ? (
                            <button
                              type="button"
                              onClick={() => {
                                setRequestModalTarget(profile);
                                setRequestIntroNote('');
                              }}
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3.5 text-xs font-medium text-white transition hover:bg-[#8B5CF6]"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Send Request
                            </button>
                          ) : relation.status === 'accepted' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActivePairId(relation.pairId);
                                setActiveTab('messages');
                              }}
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(110,231,183,0.3)] bg-[rgba(16,185,129,0.12)] px-3.5 text-xs font-medium text-emerald-200 hover:bg-[rgba(16,185,129,0.2)]"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              Friends · Message
                            </button>
                          ) : relation.status === 'pending' &&
                            relation.requesterUnsaidId === myUnsaidId ? (
                            <button
                              type="button"
                              disabled={busyPairId === relation.pairId}
                              onClick={() =>
                                handleCancelOrRemove(
                                  relation,
                                  'Friend request canceled.'
                                )
                              }
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(251,191,36,0.28)] bg-[rgba(251,191,36,0.08)] px-3.5 text-xs font-medium text-amber-200 hover:bg-[rgba(251,191,36,0.15)]"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              Pending · Cancel
                            </button>
                          ) : relation.status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('requests')}
                              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(167,139,250,0.4)] bg-[rgba(139,92,246,0.16)] px-3.5 text-xs font-medium text-[#EDE9FE]"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Respond to Request
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#8E869E]">
                              Request declined
                            </span>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 2. REQUESTS & FRIENDS TAB */}
          {activeTab === 'requests' && (
            <section className="space-y-6">
              {/* Incoming Pending */}
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F3FA]">
                  Incoming requests ({incomingRequests.length})
                </h2>
                {incomingRequests.length === 0 ? (
                  <p className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#100D18] px-4 py-6 text-center text-xs text-[#8E869E]">
                    No incoming friend requests right now.
                  </p>
                ) : (
                  incomingRequests.map((f) => {
                    const peerId = f.requesterUnsaidId;
                    const peer = peerProfiles[peerId];
                    return (
                      <div
                        key={f.pairId}
                        className="unsaid-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2.5">
                            <p className="truncate text-sm font-medium text-[#F5F3FA]">
                              {peer?.displayName || peerId}
                            </p>
                            <span className="font-mono text-[11px] text-[#A78BFA]">
                              {peerId}
                            </span>
                          </div>
                          {f.introNote && (
                            <p className="text-xs leading-relaxed text-[#DCD6EA]">
                              “{f.introNote}”
                            </p>
                          )}
                          <p className="text-[11px] text-[#8E869E]">
                            Sent {formatRelativeTimeCompact(f.createdAt)} · Chat
                            stays locked until you accept
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyPairId === f.pairId}
                            onClick={() => handleAccept(f)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3.5 text-xs font-medium text-white hover:bg-[#8B5CF6] disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            disabled={busyPairId === f.pairId}
                            onClick={() => handleReject(f)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.1)] px-3.5 text-xs text-[#DCD6EA] hover:text-white disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                          <button
                            type="button"
                            aria-label="Report request"
                            onClick={() =>
                              setReportTarget({
                                type: 'request',
                                targetId: f.pairId,
                                pairId: f.pairId,
                                targetUnsaidId: peerId,
                                label: 'request',
                              })
                            }
                            className="cursor-pointer rounded-lg p-2 text-[#8E869E] hover:text-white"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Block requester"
                            onClick={() => handleBlock(peerId)}
                            className="cursor-pointer rounded-lg p-2 text-[#8E869E] hover:text-[#FCA5A5]"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Outgoing Pending */}
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F3FA]">
                  Sent requests ({outgoingRequests.length})
                </h2>
                {outgoingRequests.length === 0 ? (
                  <p className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#100D18] px-4 py-6 text-center text-xs text-[#8E869E]">
                    You have no pending outgoing requests.
                  </p>
                ) : (
                  outgoingRequests.map((f) => {
                    const peerId = f.recipientUnsaidId;
                    const peer = peerProfiles[peerId];
                    return (
                      <div
                        key={f.pairId}
                        className="unsaid-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#F5F3FA]">
                            {peer?.displayName || peerId}
                          </p>
                          <p className="font-mono text-[11px] text-[#8E869E]">
                            {peerId} · Waiting for mutual acceptance
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyPairId === f.pairId}
                          onClick={() =>
                            handleCancelOrRemove(f, 'Friend request canceled.')
                          }
                          className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.1)] px-3.5 py-2 text-xs text-[#DCD6EA] hover:text-white"
                        >
                          Cancel request
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Accepted Mutual Friends */}
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F3FA]">
                  Mutual friends ({acceptedFriendships.length})
                </h2>
                {acceptedFriendships.length === 0 ? (
                  <p className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#100D18] px-4 py-6 text-center text-xs text-[#8E869E]">
                    Accepted friends will appear here.
                  </p>
                ) : (
                  acceptedFriendships.map((f) => {
                    const peerId = getOtherMemberUnsaidId(f, myUnsaidId);
                    const peer = peerProfiles[peerId];
                    return (
                      <div
                        key={f.pairId}
                        className="unsaid-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#F5F3FA]">
                            {peer?.displayName || peerId}
                          </p>
                          <p className="font-mono text-[11px] text-emerald-200/80">
                            {peerId} · Mutually connected
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePairId(f.pairId);
                              setActiveTab('messages');
                            }}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3.5 text-xs font-medium text-white hover:bg-[#8B5CF6]"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            Message
                          </button>
                          <button
                            type="button"
                            disabled={busyPairId === f.pairId}
                            onClick={() =>
                              handleCancelOrRemove(f, 'Friend removed.')
                            }
                            aria-label="Remove friend"
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[rgba(255,255,255,0.1)] px-3 text-xs text-[#B8B1C7] hover:text-[#FCA5A5]"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {rejectedFriendships.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-medium text-[#8E869E]">
                    Declined history ({rejectedFriendships.length})
                  </h2>
                  {rejectedFriendships.map((f) => {
                    const peerId = getOtherMemberUnsaidId(f, myUnsaidId);
                    return (
                      <div
                        key={f.pairId}
                        className="flex items-center justify-between rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#100D18] px-4 py-2.5 text-xs text-[#8E869E]"
                      >
                        <span className="font-mono">{peerId} · Declined</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCancelOrRemove(f, 'Declined entry cleared.')
                          }
                          className="cursor-pointer text-[#B8B1C7] hover:text-white"
                        >
                          Clear
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. MESSAGES TAB */}
          {activeTab === 'messages' && (
            <ConnectMessagesPanel
              myUnsaidId={myUnsaidId}
              acceptedFriendships={acceptedFriendships}
              profilesById={peerProfiles}
              activePairId={activePairId}
              onSelectPairId={setActivePairId}
              onOpenCrisisSupport={onOpenCrisisSupport}
              onRequestReport={(target) => setReportTarget(target)}
              onBlockUser={handleBlock}
              onRemoveFriend={(pairId) => {
                const f = friendships.find((item) => item.pairId === pairId);
                return f
                  ? handleCancelOrRemove(f, 'Friend removed and chat locked.')
                  : Promise.resolve();
              }}
            />
          )}

          {/* 4. BLOCKED TAB */}
          {activeTab === 'blocked' && (
            <section className="space-y-3">
              <div className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#100D18] p-4 text-xs leading-relaxed text-[#9F98AF]">
                Blocking is enforced at the database level in both directions:
                neither side can send friend requests or new private messages
                while a block is active.
              </div>

              {blocks.length === 0 ? (
                <p className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#100D18] px-4 py-10 text-center text-sm text-[#8E869E]">
                  You have not blocked any Unsaid IDs in Connect.
                </p>
              ) : (
                blocks.map((b) => (
                  <div
                    key={b.blockedUnsaidId}
                    className="unsaid-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
                  >
                    <div>
                      <p className="font-mono text-xs font-medium text-[#EDE9FE]">
                        {b.blockedUnsaidId}
                      </p>
                      <p className="text-[11px] text-[#8E869E]">
                        Blocked {formatRelativeTimeCompact(b.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(b.blockedUnsaidId)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[#1A1624] px-3.5 py-2 text-xs font-medium text-[#DDD6FE] hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </section>
          )}
        </>
      )}

      {/* Honest Safety Footer */}
      <footer className="flex items-start gap-2.5 pt-2 text-xs text-[#847B9C]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
        <p className="max-w-2xl leading-relaxed">
          Connect profiles, requests, and messages never expose Firebase UIDs,
          emails, or Google profile photos. Friend requests are deduplicated and
          private messaging is enforced for mutually accepted, unblocked friends
          in Firestore rules.
        </p>
      </footer>

      {/* Send Request Modal */}
      {requestModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06050A]/80 p-4 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget && !requestBusy) {
              setRequestModalTarget(null);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-request-title"
        >
          <form
            onSubmit={handleSendFriendRequest}
            className="w-full max-w-md space-y-4 rounded-[24px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="send-request-title"
                  className="text-sm font-semibold text-[#F5F3FA]"
                >
                  Connect with {requestModalTarget.displayName}
                </h2>
                <p className="font-mono text-[11px] text-[#A78BFA]">
                  {requestModalTarget.unsaidId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalTarget(null)}
                aria-label="Close request modal"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] text-[#9F98AF] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={requestIntroNote}
              onChange={(e) => setRequestIntroNote(e.target.value.slice(0, 240))}
              placeholder="Optional polite intro note (e.g., 'I also relate to burnout & quiet check-ins.'). No personal contact info."
              className="w-full resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 py-2.5 text-xs text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
            />

            <p className="text-[11px] text-[#8E869E]">
              Private chat unlocks only if {requestModalTarget.displayName}{' '}
              accepts your request.
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRequestModalTarget(null)}
                disabled={requestBusy}
                className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.1)] px-4 py-2 text-xs text-[#B8B1C7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={requestBusy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white hover:bg-[#8B5CF6] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {requestBusy ? 'Sending...' : 'Send Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Own Profile Modal */}
      {isVerified && (
        <ConnectProfileSetupModal
          isOpen={isSetupOpen}
          onClose={() => setIsSetupOpen(false)}
          unsaidId={myUnsaidId}
          defaultDisplayName={defaultDisplayName}
          expressPostCount={expressPostCount}
          existingProfile={myProfile}
          onSave={handleSaveProfile}
        />
      )}

      {/* Report Modal */}
      <ConnectReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmit={async (payload) => {
          await reportConnectContent(payload);
          showNotice('Report submitted privately for safety review.');
        }}
      />
    </div>
  );
};
