import React, { useMemo } from 'react';
import { getAnonymousAvatarSpec } from '../../services/profileService';

interface AbstractUnsaidAvatarProps {
  unsaidId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AbstractUnsaidAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-12 h-12 rounded-2xl',
  lg: 'w-16 h-16 rounded-2xl',
  xl: 'w-20 h-20 rounded-3xl',
};

/**
 * Deterministic abstract geometric SVG avatar derived purely from the user's
 * permanent Unsaid ID. Never loads photos, external URLs, or real-name initials.
 */
export const AbstractUnsaidAvatar: React.FC<AbstractUnsaidAvatarProps> = ({
  unsaidId,
  size = 'lg',
  className = '',
}) => {
  const spec = useMemo(() => getAnonymousAvatarSpec(unsaidId), [unsaidId]);
  const gradId = useMemo(
    () => `unsaid-av-${unsaidId.replace(/[^a-zA-Z0-9]/g, '')}`,
    [unsaidId]
  );

  const nodes = useMemo(() => {
    const arr: Array<{ x: number; y: number; r: number }> = [];
    for (let i = 0; i < spec.nodeCount; i += 1) {
      const angle = ((spec.rotationDeg + i * (360 / spec.nodeCount)) * Math.PI) / 180;
      const dist = 20;
      arr.push({
        x: 50 + Math.cos(angle) * dist,
        y: 50 + Math.sin(angle) * dist,
        r: i % 2 === 0 ? 4.2 : 2.8,
      });
    }
    return arr;
  }, [spec]);

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden border border-[rgba(196,181,253,0.24)] shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={spec.bgFrom} />
            <stop offset="100%" stopColor={spec.bgTo} />
          </linearGradient>
        </defs>

        <rect width="100" height="100" fill={`url(#${gradId})`} />

        {/* Subtle geometric ambient ring */}
        <circle
          cx="50"
          cy="50"
          r="34"
          fill="none"
          stroke={spec.accent}
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />
        {spec.ringCount > 2 && (
          <circle
            cx="50"
            cy="50"
            r="22"
            fill="none"
            stroke={spec.secondary}
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {spec.pattern === 'orbital' && (
          <>
            <ellipse
              cx="50"
              cy="50"
              rx="28"
              ry="14"
              transform={`rotate(${spec.rotationDeg} 50 50)`}
              fill="none"
              stroke={spec.accent}
              strokeOpacity="0.45"
              strokeWidth="1.6"
            />
            <circle cx="50" cy="50" r="8" fill={spec.accent} fillOpacity="0.88" />
          </>
        )}

        {spec.pattern === 'prism' && (
          <>
            <polygon
              points="50,20 76,65 24,65"
              transform={`rotate(${spec.rotationDeg % 60} 50 50)`}
              fill={spec.secondary}
              fillOpacity="0.25"
              stroke={spec.accent}
              strokeOpacity="0.65"
              strokeWidth="1.6"
            />
            <circle cx="50" cy="50" r="6.5" fill={spec.accent} fillOpacity="0.92" />
          </>
        )}

        {spec.pattern === 'horizon' && (
          <>
            <path
              d="M14 58 Q50 32 86 58"
              fill="none"
              stroke={spec.accent}
              strokeOpacity="0.58"
              strokeWidth="2"
            />
            <path
              d="M18 68 Q50 48 82 68"
              fill="none"
              stroke={spec.secondary}
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
            <circle cx="50" cy="36" r="7.5" fill={spec.accent} fillOpacity="0.9" />
          </>
        )}

        {spec.pattern === 'bloom' && (
          <g transform={`rotate(${spec.rotationDeg} 50 50)`}>
            <ellipse cx="50" cy="34" rx="8" ry="15" fill={spec.secondary} fillOpacity="0.34" />
            <ellipse cx="50" cy="66" rx="8" ry="15" fill={spec.secondary} fillOpacity="0.34" />
            <ellipse cx="34" cy="50" rx="15" ry="8" fill={spec.accent} fillOpacity="0.28" />
            <ellipse cx="66" cy="50" rx="15" ry="8" fill={spec.accent} fillOpacity="0.28" />
            <circle cx="50" cy="50" r="7" fill={spec.accent} fillOpacity="0.94" />
          </g>
        )}

        {nodes.map((n, i) => (
          <circle
            key={i}
            cx={n.x}
            cy={n.y}
            r={n.r}
            fill={i % 2 === 0 ? spec.accent : spec.secondary}
            fillOpacity="0.72"
          />
        ))}
      </svg>
    </div>
  );
};
