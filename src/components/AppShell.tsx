import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Compass,
  Feather,
  Flower2,
  HeartHandshake,
  Home,
  LogIn,
  Menu,
  ShieldCheck,
  Sprout,
  UserCircle,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { UnsaidSection } from '../types/garden';
import { soundscape } from '../utils/soundscape';

interface AppShellProps {
  activeSection: UnsaidSection;
  onSelectSection: (section: UnsaidSection) => void;
  currentUser: User | null;
  isAdmin: boolean;
  hasPremiumAccess: boolean;
  unreadNotificationCount: number;
  onPlantSeed: () => void;
  onOpenNotifications: () => void;
  onOpenCrisisSupport: () => void;
  onOpenSignIn: () => void;
  onOpenAdminConsole: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: UnsaidSection;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'home',
    label: 'Home',
    subtitle: 'Living garden & daily check-in',
    icon: Home,
  },
  {
    id: 'express',
    label: 'Express',
    subtitle: 'Anonymous community meadow',
    icon: Feather,
  },
  {
    id: 'connect',
    label: 'Connect',
    subtitle: 'Emotion circles & kind peer care',
    icon: Users,
  },
  {
    id: 'reflect',
    label: 'Reflect',
    subtitle: 'Private journal, voice & summaries',
    icon: BookOpen,
  },
  {
    id: 'grow',
    label: 'Grow',
    subtitle: 'Gentle goals & emotional habits',
    icon: Sprout,
  },
  {
    id: 'discover',
    label: 'Discover',
    subtitle: 'Patterns, values & self-awareness',
    icon: Compass,
  },
  {
    id: 'profile',
    label: 'Profile',
    subtitle: 'Privacy, plan & sanctuary settings',
    icon: UserCircle,
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  currentUser,
  isAdmin,
  hasPremiumAccess,
  unreadNotificationCount,
  onPlantSeed,
  onOpenNotifications,
  onOpenCrisisSupport,
  onOpenSignIn,
  onOpenAdminConsole,
  children,
}) => {
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav =
    NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];

  const firstName =
    currentUser?.displayName?.trim().split(/\s+/)[0] ||
    currentUser?.email?.split('@')[0] ||
    'Member';

  const handleToggleSound = () => {
    const next = soundscape.toggle();
    setSoundEnabled(next);
  };

  const handleNavClick = (section: UnsaidSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="w-full h-[100dvh] flex overflow-hidden bg-[#FAF8F4] text-[#1E2421]">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex w-[248px] shrink-0 flex-col bg-[#FAF8F4] border-r border-[#E7E2D8] select-none">
        {/* Brand Lockup */}
        <div className="px-5 pt-6 pb-5 border-b border-[#EFEBE2]">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-lg bg-[#EAF0EC] border border-[#D4E2D8] flex items-center justify-center text-[#2F5241] shrink-0">
              <Flower2 className="w-4 h-4" />
            </span>
            <div>
              <span className="font-editorial text-2xl font-semibold tracking-tight text-[#1E2421] leading-none block">
                Unsaid
              </span>
              <span className="text-[11px] text-[#5C6660] block mt-0.5">
                Some feelings deserve a place.
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onPlantSeed}
            className="mt-4 w-full py-2.5 px-3.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Sprout className="w-3.5 h-3.5 text-emerald-200" />
            <span>Plant a Feeling</span>
          </button>
        </div>

        {/* 7 Primary Ecosystem Sections */}
        <nav
          aria-label="Unsaid ecosystem sections"
          className="flex-1 overflow-y-auto garden-scroll px-3 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EAF0EC] text-[#1F3A2D] font-semibold'
                    : 'text-[#4C5650] hover:bg-[#F2EFE8] hover:text-[#1E2421] font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#2F5241]' : 'text-[#6D7771]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <span className="text-sm block leading-tight">
                    {item.label}
                  </span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Safety & Admin Footer */}
        <div className="px-3 py-3.5 border-t border-[#EFEBE2] space-y-1.5">
          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#8B484E] hover:bg-[#FAF2F3] transition-colors cursor-pointer text-left"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span>Free Crisis Support</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 transition-colors cursor-pointer text-left"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700" />
              <span>Admin Console</span>
            </button>
          )}
        </div>
      </aside>

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Minimal Contextual Top Bar */}
        <header className="h-14 shrink-0 px-3.5 sm:px-6 bg-[#FAF8F4] border-b border-[#E7E2D8] flex items-center justify-between gap-3 z-30 select-none">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="lg:hidden inline-flex items-center gap-1.5 font-editorial text-xl font-semibold text-[#1E2421] shrink-0 cursor-pointer"
            >
              <Flower2 className="w-4 h-4 text-[#2F5241]" />
              <span>Unsaid</span>
            </button>
            <span className="lg:hidden text-[#C7C0B3]" aria-hidden="true">
              /
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-sans text-sm font-semibold text-[#1E2421] truncate">
                  {activeNav.label}
                </h1>
                <span className="hidden md:inline text-xs text-[#6B756F] truncate">
                  — {activeNav.subtitle}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={
                soundEnabled ? 'Mute meadow breeze' : 'Play gentle meadow sound'
              }
              title={
                soundEnabled ? 'Mute gentle meadow audio' : 'Play gentle meadow audio'
              }
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#2F5241]'
                  : 'bg-white border-[#E7E2D8] text-[#5C6660] hover:text-[#1E2421]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCrisisSupport}
              title="Always-free crisis support & human helplines"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] cursor-pointer"
              aria-label="Open free crisis support"
            >
              <HeartHandshake className="w-4 h-4" />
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
                title="Kind messages on your flowers"
                className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-[#E7E2D8] text-[#5C6660] hover:text-[#1E2421] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B85D63] text-white text-[10px] font-semibold font-mono tabular-nums flex items-center justify-center">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>
            )}

            {currentUser ? (
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                className="inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#D4CEC2] text-xs font-medium text-[#1E2421] transition-colors cursor-pointer"
              >
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={firstName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#2F5241] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                    {firstName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[90px] truncate">
                  {firstName}
                </span>
                {hasPremiumAccess && (
                  <span className="hidden md:inline text-[10px] font-mono uppercase tracking-wider text-[#2F5241] bg-[#EAF0EC] px-1.5 py-0.5 rounded">
                    Secret Garden
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Section Viewport */}
        <main
          className={`flex-1 min-h-0 relative ${
            activeSection === 'home'
              ? 'overflow-hidden'
              : 'overflow-y-auto garden-scroll'
          }`}
        >
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden shrink-0 h-15 bg-[#FAF8F4] border-t border-[#E7E2D8] px-2 flex items-center justify-around z-30 select-none"
        >
          {(['home', 'express', 'reflect', 'grow'] as UnsaidSection[]).map(
            (id) => {
              const item = NAV_ITEMS.find((n) => n.id === id)!;
              const Icon = item.icon;
              const isActive = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavClick(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg min-w-[56px] cursor-pointer ${
                    isActive ? 'text-[#2F5241] font-semibold' : 'text-[#6B756F]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px]">{item.label}</span>
                </button>
              );
            }
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg min-w-[56px] cursor-pointer ${
              ['connect', 'discover', 'profile'].includes(activeSection)
                ? 'text-[#2F5241] font-semibold'
                : 'text-[#6B756F]'
            }`}
          >
            <Menu className="w-4 h-4" />
            <span className="text-[10px]">More</span>
          </button>
        </nav>
      </div>

      {/* Mobile Drawer for Connect, Discover, Profile, Plant & Support */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More sections"
          className="lg:hidden fixed inset-0 z-50 bg-stone-950/35 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-[#FAF8F4] border-t border-[#E7E2D8] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-editorial text-xl font-semibold text-[#1E2421]">
                Explore Unsaid
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-full text-[#5C6660] hover:bg-stone-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {NAV_ITEMS.filter((i) =>
                ['connect', 'discover', 'profile'].includes(i.id)
              ).map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer ${
                      isActive
                        ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#1F3A2D]'
                        : 'bg-white border-[#E7E2D8] text-[#1E2421]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#2F5241] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">{item.label}</p>
                      <p className="text-xs text-[#5C6660]">{item.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onPlantSeed();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#2F5241] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sprout className="w-3.5 h-3.5" />
                <span>Plant a Feeling</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenCrisisSupport();
                }}
                className="py-2.5 px-4 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Crisis Support</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAdminConsole();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
