import React from 'react';
import type { DealerPose } from '../../game/types';

interface DealerCharacterProps {
  pose: DealerPose;
  compact?: boolean;
  className?: string;
}

export const DealerCharacter: React.FC<DealerCharacterProps> = ({ pose, compact = false, className = '' }) => {
  const isDealing = pose === 'dealing' || pose === 'drawing' || pose === 'revealing';
  const isShuffling = pose === 'shuffling' || pose === 'cutting';
  const isAwarding = pose === 'awarding' || pose === 'showdown';

  return (
    <div
      className={`relative flex items-end justify-center select-none pointer-events-none ${className}`}
      style={{ width: compact ? 190 : 250, height: compact ? 175 : 225 }}
      data-dealer-pose={pose}
    >
      <svg
        viewBox="0 0 260 230"
        className="w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)] animate-dealer-breathe"
      >
        <defs>
          <linearGradient id="dlr-shirt" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#DDD5C7" />
            <stop offset="50%" stopColor="#F8F3E9" />
            <stop offset="100%" stopColor="#D8CFBF" />
          </linearGradient>
          <linearGradient id="dlr-vest" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#262523" />
            <stop offset="55%" stopColor="#141312" />
            <stop offset="100%" stopColor="#0C0C0B" />
          </linearGradient>
          <linearGradient id="dlr-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EBC2A2" />
            <stop offset="100%" stopColor="#D09F7C" />
          </linearGradient>
          <radialGradient id="dlr-halo" cx="50%" cy="35%" r="55%">
            <stop offset="0%" stopColor="#E5C785" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E5C785" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle warm overhead club halo */}
        <ellipse cx="130" cy="86" rx="96" ry="74" fill="url(#dlr-halo)" />

        {/* Left Arm */}
        <g
          style={{
            transformOrigin: '78px 124px',
            transform: isShuffling
              ? 'rotate(-16deg) translate(10px, 6px)'
              : isDealing
              ? 'rotate(-10deg) translate(8px, 12px)'
              : isAwarding
              ? 'rotate(-24deg)'
              : 'rotate(0deg)',
            transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <path
            d="M78 118 C52 138 44 166 56 188 L82 184 C74 168 78 152 92 140 Z"
            fill="url(#dlr-shirt)"
            stroke="#9E9484"
            strokeWidth="1"
          />
          <ellipse cx="78" cy="192" rx="14" ry="9" fill="url(#dlr-skin)" />
        </g>

        {/* Right Arm */}
        <g
          style={{
            transformOrigin: '182px 124px',
            transform: isShuffling
              ? 'rotate(16deg) translate(-10px, 6px)'
              : isDealing
              ? 'rotate(22deg) translate(-18px, 16px)'
              : isAwarding
              ? 'rotate(24deg)'
              : 'rotate(0deg)',
            transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <path
            d="M182 118 C208 138 216 166 204 188 L178 184 C186 168 182 152 168 140 Z"
            fill="url(#dlr-shirt)"
            stroke="#9E9484"
            strokeWidth="1"
          />
          <ellipse cx="182" cy="192" rx="14" ry="9" fill="url(#dlr-skin)" />
          {/* Card deck or dealt card in hand */}
          {(isDealing || isShuffling) && (
            <g transform="translate(154, 180) rotate(-12)">
              <rect width="26" height="34" rx="3" fill="#0F3A2E" stroke="#C6A15B" strokeWidth="1.2" />
              <rect x="3" y="3" width="20" height="28" rx="1.5" fill="none" stroke="#E5C785" strokeWidth="0.7" />
            </g>
          )}
        </g>

        {/* Torso — White shirt shoulders */}
        <path
          d="M72 126 C72 108 98 98 130 98 C162 98 188 108 188 126 L192 208 L68 208 Z"
          fill="url(#dlr-shirt)"
          stroke="#B4AA9A"
          strokeWidth="1"
        />

        {/* Tailored Black Waistcoat */}
        <path
          d="M84 114 L104 102 L130 148 L156 102 L176 114 L182 208 L78 208 Z"
          fill="url(#dlr-vest)"
          stroke="#3B352D"
          strokeWidth="1"
        />
        {/* Waistcoat brass buttons & gold name tag */}
        <circle cx="130" cy="160" r="2.6" fill="#C6A15B" />
        <circle cx="130" cy="176" r="2.6" fill="#C6A15B" />
        <circle cx="130" cy="192" r="2.6" fill="#C6A15B" />
        <rect x="148" y="138" width="20" height="7" rx="1.2" fill="#C6A15B" />

        {/* Collar & classic black bow tie */}
        <path d="M112 96 L130 116 L148 96 L141 90 L119 90 Z" fill="#F8F3E9" stroke="#C9BFAE" strokeWidth="0.8" />
        <g transform="translate(130, 108)">
          <path d="M-16 -7 L-3 -2 L-3 2 L-16 7 C-18 3 -18 -3 -16 -7 Z" fill="#131211" stroke="#36322D" strokeWidth="0.8" />
          <path d="M16 -7 L3 -2 L3 2 L16 7 C18 3 18 -3 16 -7 Z" fill="#131211" stroke="#36322D" strokeWidth="0.8" />
          <rect x="-3.5" y="-3.5" width="7" height="7" rx="1.5" fill="#1D1C1A" />
        </g>

        {/* Neck */}
        <rect x="116" y="80" width="28" height="22" rx="8" fill="url(#dlr-skin)" />
        <ellipse cx="130" cy="86" rx="13" ry="5" fill="#000" opacity="0.16" />

        {/* Head */}
        <g
          style={{
            transformOrigin: '130px 62px',
            transform: isDealing || isShuffling ? 'translateY(3px) rotate(1deg)' : 'translateY(0px)',
            transition: 'transform 0.5s ease',
          }}
        >
          <ellipse cx="101" cy="58" rx="4.5" ry="7.5" fill="#D9AB8A" />
          <ellipse cx="159" cy="58" rx="4.5" ry="7.5" fill="#D9AB8A" />
          <ellipse cx="130" cy="56" rx="28" ry="33" fill="url(#dlr-skin)" />

          {/* Slicked dark Italian club hair */}
          <path
            d="M101 52 C98 28 110 18 130 18 C150 18 162 28 159 52 C156 38 148 31 130 32 C116 32 106 37 101 52 Z"
            fill="#1E1713"
          />
          <path d="M112 24 Q132 19 148 25" fill="none" stroke="#4D3E34" strokeWidth="2.2" opacity="0.65" />

          {/* Eyebrows & composed eyes */}
          <path d="M112 49 Q119 46.5 124.5 49" fill="none" stroke="#221914" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M135.5 49 Q141 46.5 148 49" fill="none" stroke="#221914" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="118.5" cy="54.5" rx="2.7" ry="2.2" fill="#1C140F" />
          <ellipse cx="141.5" cy="54.5" rx="2.7" ry="2.2" fill="#1C140F" />
          <circle cx="119.3" cy="53.7" r="0.8" fill="#FFF" />
          <circle cx="142.3" cy="53.7" r="0.8" fill="#FFF" />

          {/* Nose & warm confident smile */}
          <path d="M130 55 L127.5 65.5 L132.5 66" fill="none" stroke="#B68462" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d={isAwarding ? 'M120 73 Q130 79.5 140 73' : 'M121 73 Q130 76.5 139 73'}
            fill="none"
            stroke="#85533E"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};
