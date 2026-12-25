import React from 'react';
import { AVATARS } from '../../game/types';

interface AvatarPortraitProps {
  avatarId: string;
  size?: number;
  className?: string;
}

export const AvatarPortrait: React.FC<AvatarPortraitProps> = ({ avatarId, size = 48, className = '' }) => {
  const def = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const isLady = def.style === 'lady' || def.style === 'pearl' || def.style === 'velvet';
  const hasGlasses = def.id === 'matteo';
  const hasBeard = def.id === 'marco' || def.id === 'luca' || def.id === 'lorenzo';
  const hasPearls = def.style === 'pearl';

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 border border-[#C6A15B]/80 shadow-inner ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 80 80" className="w-full h-full">
        <defs>
          <radialGradient id={`bg-${def.id}`} cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#265445" />
            <stop offset="65%" stopColor="#102C23" />
            <stop offset="100%" stopColor="#071612" />
          </radialGradient>
        </defs>
        <rect width="80" height="80" fill={`url(#bg-${def.id})`} />
        {/* Warm rim halo */}
        <circle cx="40" cy="36" r="26" fill={def.accent} opacity="0.14" />

        {/* Shoulders / attire */}
        <path d="M12 80 C14 60 26 53 40 53 C54 53 66 60 68 80 Z" fill={def.attire} />
        {/* Shirt lapel */}
        <path d="M31 54 L40 72 L49 54 Z" fill="#F3EBDD" opacity="0.95" />
        {!isLady && <path d="M38 56 L42 56 L41 72 L39 72 Z" fill={def.accent} />}
        {hasPearls && (
          <g fill="#F3EBDD">
            <circle cx="32" cy="56" r="1.8" />
            <circle cx="36" cy="58.5" r="1.8" />
            <circle cx="40" cy="59.5" r="1.8" />
            <circle cx="44" cy="58.5" r="1.8" />
            <circle cx="48" cy="56" r="1.8" />
          </g>
        )}

        {/* Back hair for ladies */}
        {isLady && (
          <path d="M22 33 C20 50 24 62 28 64 L52 64 C56 62 60 50 58 33 Z" fill={def.hair} />
        )}

        {/* Neck */}
        <rect x="34" y="45" width="12" height="11" rx="4" fill={def.skin} />
        <ellipse cx="40" cy="48" rx="6" ry="3" fill="#000" opacity="0.12" />

        {/* Head */}
        <ellipse cx="40" cy="34" rx="14" ry="16" fill={def.skin} />

        {/* Beard */}
        {hasBeard && (
          <path
            d="M27 36 C27 46 33 50 40 50 C47 50 53 46 53 36 C51 43 46 46 40 46 C34 46 29 43 27 36 Z"
            fill={def.hair}
            opacity="0.82"
          />
        )}

        {/* Front Hair */}
        {isLady ? (
          <path
            d="M25 32 C24 19 32 14 41 14 C50 14 56 20 55 32 C53 24 47 22 41 24 C34 21 28 24 25 32 Z"
            fill={def.hair}
          />
        ) : (
          <path
            d="M26 30 C25 18 32 14 40 14 C49 14 55 19 54 30 C52 24 47 21 40 21 C33 21 28 24 26 30 Z"
            fill={def.hair}
          />
        )}

        {/* Ears */}
        <ellipse cx="26" cy="34" rx="2.4" ry="3.8" fill={def.skin} />
        <ellipse cx="54" cy="34" rx="2.4" ry="3.8" fill={def.skin} />

        {/* Eyes */}
        <circle cx="34.5" cy="33" r="1.7" fill="#1B130E" />
        <circle cx="45.5" cy="33" r="1.7" fill="#1B130E" />
        <circle cx="35.1" cy="32.4" r="0.5" fill="#FFFFFF" />
        <circle cx="46.1" cy="32.4" r="0.5" fill="#FFFFFF" />
        <path d="M31 29.5 Q34.5 28 37.5 29.5" fill="none" stroke={def.hair} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M42.5 29.5 Q45.5 28 49 29.5" fill="none" stroke={def.hair} strokeWidth="1.3" strokeLinecap="round" />

        {hasGlasses && (
          <g fill="none" stroke="#C6A15B" strokeWidth="1.2">
            <rect x="29.5" y="29.5" width="10" height="7" rx="2" />
            <rect x="40.5" y="29.5" width="10" height="7" rx="2" />
            <line x1="39.5" y1="33" x2="40.5" y2="33" />
          </g>
        )}

        {/* Nose & smile */}
        <path d="M40 33.5 L39 39 L41.5 39" fill="none" stroke="#B68464" strokeWidth="1.1" strokeLinecap="round" />
        <path
          d="M35.5 42.5 Q40 45.2 44.5 42.5"
          fill="none"
          stroke={isLady ? '#9C3B3E' : '#8A5842'}
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Inner gold vignette ring */}
        <circle cx="40" cy="40" r="39" fill="none" stroke={def.accent} strokeWidth="1.6" opacity="0.55" />
      </svg>
    </div>
  );
};
