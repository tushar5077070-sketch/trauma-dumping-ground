import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  Bell,
  Compass,
  Feather,
  HeartHandshake,
  LogIn,
  ShieldCheck,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PrimaryDestination } from '../utils/expressCategories';
import { deriveUnsaidIdPreview } from '../utils/expressCategories';
import { soundscape } from '../utils/soundscape';

interface AppShellProps {
  activeDestination: PrimaryDestination;
  onSelectDestination: (destination: PrimaryDestination) => void;
  currentUser: User | null;
  isAdmin: boolean;
  unreadNotificationCount: number;
  onExpressYourself: () => void;
  onOpenNotifications: () => void;
  onOpenCrisisSupport: () => void;
  onOpenSignIn: () => void;
  onOpenAdminConsole: () => void;
  children: React.ReactNode;
}

const DESTINATIONS: {
  id: PrimaryDestination;
  label: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'express',
    label: 'Express',
    description: 'Anonymous sharing feed',
    icon: Feather,
  },
  {
    id: 'connect',
    label: 'Connect',
    description: 'Mutual-consent discovery',
    icon: Users,
  },
  {
    id: 'understand',
    label: 'Understand',
    description: 'AI Listener & journaling',
    icon: Compass,
  },
  {
    id: 'profile',
    label: 'Profile',
    description: 'Unsaid ID & privacy',
    icon: UserIcon,
  },
];

const UnsaidMark: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M5.5 11.5C5.5 7.91 8.41 5 12 5C15.59 5 18.5 7.91 18.5 11.5C18.5 15.09 15.59 18 12 18C10.55 18 9.21 17.52 8.13 16.72L5.5 18V11.5Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M9.2 11.6H14.8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.7"
    />
  </svg>
);

export const AppShell: React.FC<AppShellProps> = ({
  activeDestination,
  onSelectDestination,
  currentUser,
  isAdmin,
  unreadNotificationCount,
  onExpressYourself,
  onOpenNotifications,
  onOpenCrisisSupport,
  onOpenSignIn,
  onOpenAdminConsole,
  children,
}) => {
  const [soundEnabled, setSoundEnabled] = useState(false);

  const anonymousIdLabel = currentUser
    ? deriveUnsaidIdPreview(currentUser.uid)
    : null;

  const handleToggleSound = () => {
    const next = soundscape.toggle();
    setSoundEnabled(next);
  };

  return (
    <div className="w-full h-[100dvh] flex overflow-hidden unsaid-ambient-canvas text-[#F3F0FA]">
      {/* Desktop Sidebar Navigation (>= lg) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-[#0B0912]/90 backdrop-blur-xl border-r border-[rgba(196,181,253,0.10)] px-4 py-6 z-30 select-none"
      >
        <div className="space-y-7">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectDestination('express')}
            className="flex items-center gap-2.5 px-2.5 rounded-xl py-1 text-left cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.22)] flex items-center justify-center text-[#C4B5FD] transition-transform duration-200 group-hover:scale-105">
              <UnsaidMark className="w-5 h-5" />
            </span>
            <span className="font-editorial text-[26px] font-semibold tracking-tight text-[#F3F0FA] leading-none whitespace-nowrap">
              Unsaid
            </span>
          </button>

          {/* Primary Action */}
          <button
            type="button"
            onClick={onExpressYourself}
            className="w-full h-11 px-4 rounded-xl unsaid-btn-primary text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Feather className="w-4 h-4 shrink-0" />
            <span>Express Yourself</span>
          </button>

          {/* Four Main Destinations */}
          <nav className="space-y-1.5" aria-label="Main sections">
            {DESTINATIONS.map((item) => {
              const Icon = item.icon;
              const isActive = activeDestination === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectDestination(item.id)}
                  className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'text-[#F3F0FA]'
                      : 'text-[#A69DBF] hover:text-[#F3F0FA] hover:bg-white/[0.03]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="unsaid-desktop-nav-active"
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.18)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-[18px] h-[18px] shrink-0 transition-colors ${
                      isActive ? 'text-[#C4B5FD]' : 'text-[#7F7698]'
                    }`}
                  />
                  <span className="relative z-10 min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-tight whitespace-nowrap">
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-[#7D7596] leading-tight mt-0.5 truncate">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Quiet Utilities */}
        <div className="space-y-3 pt-5 border-t border-[rgba(196,181,253,0.09)]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="flex-1 h-10 px-3 rounded-lg bg-[rgba(244,63,94,0.08)] hover:bg-[rgba(244,63,94,0.14)] border border-[rgba(244,63,94,0.20)] text-[#FDA4AF] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
              <span>Support</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute ambient sound' : 'Play ambient sound'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Mute ambient sound' : 'Play gentle ambient sound'}
              className={`w-10 h-10 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                soundEnabled
                  ? 'bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.26)] text-[#C4B5FD]'
                  : 'bg-white/[0.03] border-[rgba(196,181,253,0.10)] text-[#8D84A5] hover:text-[#F3F0FA]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={
                  unreadNotificationCount > 0
                    ? `Notifications (${unreadNotificationCount} unread)`
                    : 'Notifications'
                }
                title="Supportive replies on your posts"
                className="relative w-10 h-10 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-[rgba(196,181,253,0.10)] text-[#8D84A5] hover:text-[#F3F0FA] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#8B5CF6] text-white text-[10px] font-semibold font-mono tabular-nums flex items-center justify-center">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="w-full h-9 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/15 border border-amber-400/20 text-amber-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin Console</span>
            </button>
          )}

          {currentUser && anonymousIdLabel ? (
            <button
              type="button"
              onClick={() => onSelectDestination('profile')}
              className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-[rgba(196,181,253,0.10)] text-left transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-[11px] text-[#847B9C] leading-tight">
                  Anonymous ID
                </p>
                <p className="font-mono text-xs font-medium text-[#DDD6FE] tracking-tight truncate mt-0.5 tabular-nums">
                  {anonymousIdLabel}
                </p>
              </div>
              <UserIcon className="w-4 h-4 text-[#7F7698] shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="w-full h-10 px-3 rounded-xl unsaid-btn-secondary text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#C4B5FD]" />
              <span>Sign In Privately</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Compact Mobile / Tablet Top Header (< lg) */}
        <header className="lg:hidden h-14 shrink-0 px-3.5 sm:px-5 bg-[#0B0912]/90 backdrop-blur-xl border-b border-[rgba(196,181,253,0.10)] flex items-center justify-between gap-2 z-30 select-none">
          <button
            type="button"
            onClick={() => onSelectDestination('express')}
            className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <span className="w-8 h-8 rounded-lg bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.20)] flex items-center justify-center text-[#C4B5FD]">
              <UnsaidMark className="w-4 h-4" />
            </span>
            <span className="font-editorial text-[23px] font-semibold tracking-tight text-[#F3F0FA] leading-none">
              Unsaid
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              aria-label="Open free crisis support"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[rgba(244,63,94,0.08)] hover:bg-[rgba(244,63,94,0.14)] border border-[rgba(244,63,94,0.20)] text-[#FDA4AF] cursor-pointer transition-colors"
            >
              <HeartHandshake className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute ambient sound' : 'Play ambient sound'}
              aria-pressed={soundEnabled}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-lg border cursor-pointer transition-colors ${
                soundEnabled
                  ? 'bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.26)] text-[#C4B5FD]'
                  : 'bg-white/[0.03] border-[rgba(196,181,253,0.10)] text-[#9B92B3]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={
                  unreadNotificationCount > 0
                    ? `Notifications (${unreadNotificationCount} unread)`
                    : 'Notifications'
                }
                className="relative inline-flex items-center justify-center w-11 h-11 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-[rgba(196,181,253,0.10)] text-[#9B92B3] cursor-pointer transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8B5CF6] text-white text-[9px] font-semibold font-mono tabular-nums flex items-center justify-center">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="h-10 px-3.5 rounded-lg unsaid-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 min-h-0 overflow-y-auto unsaid-scroll">
          {children}
        </main>

        {/* Mobile / Tablet 4-Destination Bottom Navigation (< lg) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden shrink-0 bg-[#0B0912]/94 backdrop-blur-xl border-t border-[rgba(196,181,253,0.10)] px-2 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-4 items-center z-30 select-none"
        >
          {DESTINATIONS.map((item) => {
            const Icon = item.icon;
            const isActive = activeDestination === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectDestination(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[50px] rounded-xl transition-colors duration-150 cursor-pointer ${
                  isActive ? 'text-[#EDE9FE]' : 'text-[#847B9C] hover:text-[#C4B5FD]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="unsaid-mobile-nav-active"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-1.5 inset-y-1 rounded-xl bg-[rgba(139,92,246,0.16)] border border-[rgba(196,181,253,0.18)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 w-[19px] h-[19px] ${
                    isActive ? 'text-[#C4B5FD]' : 'text-[#847B9C]'
                  }`}
                />
                <span className="relative z-10 text-[11px] font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
