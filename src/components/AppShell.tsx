import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Compass,
  Ear,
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
    subtitle: 'Living emotional flower garden',
    icon: Home,
  },
  {
    id: 'listen',
    label: 'Listen',
    subtitle: 'AI Listener & approved Human Listeners',
    icon: Ear,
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
    <div className="w-full h-[100dvh] flex flex-col overflow-hidden bg-[#FAF8F4] text-[#1E2421]">
      {/* Unified Top Navigation Bar (Desktop / Laptop / Landscape Tablet get full 7-tab top nav; Phones get compact header + bottom bar) */}
      <header className="h-14 sm:h-15 shrink-0 px-3 sm:px-5 lg:px-7 bg-[#FAF8F4] border-b border-[#E7E2D8] flex items-center justify-between gap-2 sm:gap-3 z-30 select-none">
        {/* Left: Brand Lockup */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="inline-flex items-center gap-2 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-lg bg-[#EAF0EC] border border-[#D4E2D8] flex items-center justify-center text-[#2F5241] shrink-0">
              <Flower2 className="w-4 h-4" />
            </span>
            <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#1E2421] leading-none">
              Unsaid
            </span>
          </button>

          {/* Compact Phone Section Breadcrumb (< 640px) */}
          <span
            className="sm:hidden text-[#C7C0B3] text-xs"
            aria-hidden="true"
          >
            /
          </span>
          <span className="sm:hidden text-xs font-semibold text-[#3B4740] truncate max-w-[96px]">
            {activeNav.label}
          </span>
        </div>

        {/* Center: Full Horizontal 7-Section Top Navigation for Laptops, PCs & Tablets (>= 640px) */}
        <nav
          aria-label="Primary navigation"
          className="hidden sm:flex items-center justify-center gap-0.5 lg:gap-1 min-w-0 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                title={item.subtitle}
                onClick={() => handleNavClick(item.id)}
                className={`inline-flex items-center gap-1.5 px-2 md:px-2.5 lg:px-3 py-1.5 rounded-lg text-[11px] md:text-xs lg:text-[13px] transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#EAF0EC] text-[#1F3A2D] font-semibold'
                    : 'text-[#4C5650] hover:bg-[#F1EEE7] hover:text-[#1E2421] font-medium'
                }`}
              >
                <Icon
                  className={`hidden xl:inline w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#2F5241]' : 'text-[#6D7771]'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Primary Plant CTA & Quiet Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
          <button
            type="button"
            onClick={onPlantSeed}
            title="Plant a feeling in the meadow"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sprout className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
            <span className="hidden lg:inline">Plant a Feeling</span>
            <span className="hidden md:inline lg:hidden">Plant</span>
          </button>

          <button
            type="button"
            onClick={onOpenCrisisSupport}
            title="Always-free crisis support & human helplines"
            aria-label="Open free crisis support"
            className="inline-flex items-center justify-center gap-1.5 h-8 px-2 xl:px-2.5 rounded-lg bg-[#FAF2F3] hover:bg-[#F5E4E7] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span className="hidden 2xl:inline whitespace-nowrap">Support</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={
              soundEnabled ? 'Mute meadow breeze' : 'Play gentle meadow sound'
            }
            title={
              soundEnabled
                ? 'Mute gentle meadow audio'
                : 'Play gentle meadow audio'
            }
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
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
              className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-[#E7E2D8] text-[#5C6660] hover:text-[#1E2421] transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B85D63] text-white text-[10px] font-semibold font-mono tabular-nums flex items-center justify-center">
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </span>
              )}
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              title="Open Admin Console"
              aria-label="Open Admin Console"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2 lg:px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="hidden xl:inline">Admin</span>
            </button>
          )}

          {currentUser ? (
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              title="Open Profile & Privacy Settings"
              className="inline-flex items-center gap-1.5 pl-1 pr-1.5 lg:pr-2.5 py-1 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#D4CEC2] text-xs font-medium text-[#1E2421] transition-colors cursor-pointer shrink-0"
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
              <span className="hidden lg:inline max-w-[78px] truncate">
                {firstName}
              </span>
              {hasPremiumAccess && (
                <span className="hidden 2xl:inline text-[10px] font-mono uppercase tracking-wider text-[#2F5241] bg-[#EAF0EC] px-1.5 py-0.5 rounded">
                  Secret Garden
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Active Section Viewport (Full Width on Desktop & Laptop for Maximum Meadow & Editorial Clarity) */}
      <main
        className={`flex-1 min-h-0 relative ${
          activeSection === 'home'
            ? 'overflow-hidden'
            : 'overflow-y-auto garden-scroll'
        }`}
      >
        {children}
      </main>

      {/* Compact Mobile-Only Bottom Navigation (strictly phones < 640px; never shown on laptops, PCs, or tablets) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden shrink-0 h-15 bg-[#FAF8F4] border-t border-[#E7E2D8] px-2 flex items-center justify-around z-30 select-none"
      >
        {(['home', 'listen', 'express', 'reflect'] as UnsaidSection[]).map(
          (id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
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
            ['connect', 'grow', 'discover', 'profile'].includes(activeSection)
              ? 'text-[#2F5241] font-semibold'
              : 'text-[#6B756F]'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span className="text-[10px]">More</span>
        </button>
      </nav>

      {/* Mobile Drawer for Connect, Grow, Discover, Profile, Plant & Support (< 640px only) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More sections"
          className="sm:hidden fixed inset-0 z-50 bg-stone-950/35 backdrop-blur-xs flex items-end"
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
                ['connect', 'grow', 'discover', 'profile'].includes(i.id)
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
