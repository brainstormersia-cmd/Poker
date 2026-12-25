import React from 'react';
import { RANK_DISPLAY, SUIT_SYMBOL } from '../../game/cards';
import type { Card, Suit } from '../../game/types';

interface PlayingCardProps {
  card?: Card | null;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  fourColor?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayingCardProps['size']>, string> = {
  xs: 'w-9 h-[52px] rounded-[5px]',
  sm: 'w-12 h-[68px] rounded-[6px]',
  md: 'w-[66px] h-[94px] rounded-[8px]',
  lg: 'w-[84px] h-[120px] rounded-[10px]',
  xl: 'w-[104px] h-[148px] rounded-[12px]',
  hero: 'w-[144px] h-[204px] sm:w-[162px] sm:h-[230px] rounded-[14px]',
};

function suitColor(suit: Suit, fourColor: boolean): string {
  if (fourColor) {
    if (suit === 'S') return '#15191C';
    if (suit === 'H') return '#C41E22';
    if (suit === 'D') return '#1C5CA8';
    return '#157A42';
  }
  return suit === 'H' || suit === 'D' ? '#B82025' : '#18181B';
}

function SuitGlyph({ suit, x, y, size, color, flip }: { suit: Suit; x: number; y: number; size: number; color: string; flip?: boolean }) {
  const s = size;
  const transform = flip
    ? `translate(${x} ${y}) rotate(180) scale(${s / 24})`
    : `translate(${x} ${y}) scale(${s / 24})`;

  return (
    <g transform={transform} fill={color}>
      {suit === 'S' && (
        <path d="M0-11 C-3-6 -10-2 -10 4 C-10 8 -6.5 10 -3.5 9 C-2.2 8.5 -1.3 7.4 -1 6.5 C-1 8.5 -2.2 10.5 -4 11.5 L4 11.5 C2.2 10.5 1 8.5 1 6.5 C1.3 7.4 2.2 8.5 3.5 9 C6.5 10 10 8 10 4 C10-2 3-6 0-11 Z" />
      )}
      {suit === 'H' && (
        <path d="M0 10.5 C-2 8.5 -10 2.8 -10 -3.4 C-10 -7.5 -6.8 -10.5 -3.4 -10.5 C-1.5 -10.5 -0.2 -9.4 0 -8.2 C0.2 -9.4 1.5 -10.5 3.4 -10.5 C6.8 -10.5 10 -7.5 10 -3.4 C10 2.8 2 8.5 0 10.5 Z" />
      )}
      {suit === 'D' && (
        <path d="M0 -11.5 L8.8 0 L0 11.5 L-8.8 0 Z" />
      )}
      {suit === 'C' && (
        <path d="M0 -10.5 C-2.8 -10.5 -5 -8.3 -5 -5.5 C-5 -4.2 -4.5 -3 -3.7 -2.1 C-4.3 -2.4 -5 -2.6 -5.8 -2.6 C-8.6 -2.6 -10.8 -0.4 -10.8 2.4 C-10.8 5.2 -8.6 7.4 -5.8 7.4 C-3.6 7.4 -1.8 6.1 -1.1 4.2 C-1.2 6.8 -2.2 9.4 -4 11 L4 11 C2.2 9.4 1.2 6.8 1.1 4.2 C1.8 6.1 3.6 7.4 5.8 7.4 C8.6 7.4 10.8 5.2 10.8 2.4 C10.8 -0.4 8.6 -2.6 5.8 -2.6 C5 -2.6 4.3 -2.4 3.7 -2.1 C4.5 -3 5 -4.2 5 -5.5 C5 -8.3 2.8 -10.5 0 -10.5 Z" />
      )}
    </g>
  );
}

// Standard pip layout in card SVG coordinate space (100 x 140)
const PIP_LAYOUTS: Record<number, Array<[number, number, boolean?]>> = {
  2: [[50, 34], [50, 106, true]],
  3: [[50, 32], [50, 70], [50, 108, true]],
  4: [[32, 34], [68, 34], [32, 106, true], [68, 106, true]],
  5: [[32, 34], [68, 34], [50, 70], [32, 106, true], [68, 106, true]],
  6: [[32, 32], [68, 32], [32, 70], [68, 70], [32, 108, true], [68, 108, true]],
  7: [[32, 32], [68, 32], [50, 51], [32, 70], [68, 70], [32, 108, true], [68, 108, true]],
  8: [[32, 32], [68, 32], [50, 51], [32, 70], [68, 70], [50, 89, true], [32, 108, true], [68, 108, true]],
  9: [
    [32, 28], [68, 28],
    [32, 56], [68, 56],
    [50, 70],
    [32, 84, true], [68, 84, true],
    [32, 112, true], [68, 112, true],
  ],
  10: [
    [32, 28], [68, 28],
    [50, 44],
    [32, 56], [68, 56],
    [32, 84, true], [68, 84, true],
    [50, 96, true],
    [32, 112, true], [68, 112, true],
  ],
};

function CourtFigure({ rank, suit, color }: { rank: 11 | 12 | 13; suit: Suit; color: string }) {
  const accent = suit === 'H' || suit === 'D' ? '#C6A15B' : '#C6A15B';
  const robe = suit === 'H' || suit === 'D' ? '#8E1D22' : '#183C31';
  const trim = suit === 'H' || suit === 'D' ? '#243C66' : '#8E1D22';

  const drawHalf = () => (
    <g>
      {/* Inner court medallion framing */}
      <rect x="20" y="20" width="60" height="50" fill={robe} opacity="0.1" />
      {/* Crown / Cap */}
      {rank === 13 && (
        <path
          d="M36 39 L38 28 L44 33 L50 26 L56 33 L62 28 L64 39 Z"
          fill={accent}
          stroke="#2A1D12"
          strokeWidth="1.2"
        />
      )}
      {rank === 12 && (
        <path
          d="M38 38 L40 29 L46 34 L50 28 L54 34 L60 29 L62 38 Z"
          fill="#E5C785"
          stroke="#2A1D12"
          strokeWidth="1.2"
        />
      )}
      {rank === 11 && (
        <path
          d="M37 38 C37 31 44 28 52 29 C58 30 62 33 63 38 Z"
          fill={trim}
          stroke="#2A1D12"
          strokeWidth="1.2"
        />
      )}
      {/* Hair / shoulders */}
      <path d="M35 40 C34 49 36 53 39 54 L61 54 C64 53 66 49 65 40 Z" fill="#2B1F17" />
      {/* Face */}
      <ellipse cx="50" cy="45" rx="9" ry="9.5" fill="#F2D7BC" stroke="#3B291C" strokeWidth="1" />
      {/* Eyes & brow */}
      <circle cx="46.5" cy="43.5" r="1.1" fill="#221912" />
      <circle cx="53.5" cy="43.5" r="1.1" fill="#221912" />
      <path d="M44 41.2 Q46.5 40 48.5 41.3" fill="none" stroke="#221912" strokeWidth="0.9" />
      <path d="M51.5 41.3 Q53.5 40 56 41.2" fill="none" stroke="#221912" strokeWidth="0.9" />
      {/* Mustache/lips */}
      {rank !== 12 ? (
        <path d="M46 49.5 Q50 47.5 54 49.5" fill="none" stroke="#3A2618" strokeWidth="1.3" strokeLinecap="round" />
      ) : (
        <path d="M47 49.5 Q50 51.2 53 49.5" fill="none" stroke="#9C2626" strokeWidth="1.2" strokeLinecap="round" />
      )}
      {/* Royal collar & tunic */}
      <path d="M26 70 L34 54 L66 54 L74 70 Z" fill={robe} stroke="#231912" strokeWidth="1.3" />
      <path d="M40 54 L50 69 L60 54 Z" fill={accent} stroke="#231912" strokeWidth="1" />
      <path d="M29 70 L37 56 L42 70 Z" fill={trim} opacity="0.9" />
      <path d="M71 70 L63 56 L58 70 Z" fill={trim} opacity="0.9" />
      {/* Weapon / scepter / rose */}
      {rank === 13 && (
        <g>
          <rect x="24" y="29" width="3" height="39" rx="1" fill="#CBD5E1" stroke="#231912" strokeWidth="0.9" />
          <path d="M21 55 L30 55" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
      {rank === 11 && (
        <g>
          <rect x="72" y="26" width="2.6" height="42" rx="1" fill="#A37A3A" stroke="#231912" strokeWidth="0.8" />
          <path d="M73.3 22 L77 32 L70 32 Z" fill="#CBD5E1" stroke="#231912" strokeWidth="0.8" />
        </g>
      )}
      {rank === 12 && (
        <g>
          <circle cx="72" cy="48" r="5" fill="#B82025" stroke="#231912" strokeWidth="0.8" />
          <circle cx="72" cy="48" r="2" fill="#E5C785" />
          <line x1="72" y1="53" x2="72" y2="69" stroke="#1E5C45" strokeWidth="2" />
        </g>
      )}
      <SuitGlyph suit={suit} x={68} y={32} size={11} color={color} />
    </g>
  );

  return (
    <g>
      <rect x="19" y="19" width="62" height="102" rx="4" fill="#FAF5EA" stroke="#C6A15B" strokeWidth="1.4" />
      <rect x="21" y="21" width="58" height="98" rx="3" fill="none" stroke="#2A1D12" strokeWidth="0.6" opacity="0.4" />
      <clipPath id={`court-top-${rank}-${suit}`}>
        <rect x="20" y="20" width="60" height="50" />
      </clipPath>
      <g clipPath={`url(#court-top-${rank}-${suit})`}>{drawHalf()}</g>
      <g transform="rotate(180 50 70)" clipPath={`url(#court-top-${rank}-${suit})`}>
        {drawHalf()}
      </g>
      <line x1="20" y1="70" x2="80" y2="70" stroke="#C6A15B" strokeWidth="1.1" />
    </g>
  );
}

export const CardBackSVG: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 100 140" className={className} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="rt-back-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#16503F" />
        <stop offset="50%" stopColor="#0D3127" />
        <stop offset="100%" stopColor="#071C16" />
      </linearGradient>
      <pattern id="rt-back-diamond" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M5 0 L10 5 L5 10 L0 5 Z" fill="none" stroke="#C6A15B" strokeWidth="0.55" opacity="0.35" />
      </pattern>
    </defs>
    <rect x="0" y="0" width="100" height="140" rx="8" fill="#F3EBDD" />
    <rect x="5" y="5" width="90" height="130" rx="5" fill="url(#rt-back-bg)" />
    <rect x="8" y="8" width="84" height="124" rx="4" fill="url(#rt-back-diamond)" stroke="#C6A15B" strokeWidth="1.2" />
    <rect x="13" y="13" width="74" height="114" rx="3" fill="none" stroke="#E5C785" strokeWidth="0.7" opacity="0.85" />
    {/* Center ornate crest */}
    <ellipse cx="50" cy="70" rx="19" ry="25" fill="#0B271F" stroke="#C6A15B" strokeWidth="1.4" />
    <ellipse cx="50" cy="70" rx="15" ry="20" fill="none" stroke="#E5C785" strokeWidth="0.6" strokeDasharray="2 2" />
    {/* Crown icon */}
    <path d="M40 73 L42 63 L46.5 68 L50 61 L53.5 68 L58 63 L60 73 Z" fill="#C6A15B" />
    <rect x="40" y="74.5" width="20" height="2.4" rx="1" fill="#E5C785" />
    {/* Corner flourishes */}
    <circle cx="17" cy="17" r="2" fill="#C6A15B" />
    <circle cx="83" cy="17" r="2" fill="#C6A15B" />
    <circle cx="17" cy="123" r="2" fill="#C6A15B" />
    <circle cx="83" cy="123" r="2" fill="#C6A15B" />
  </svg>
);

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  fourColor = false,
  highlighted = false,
  dimmed = false,
  selected = false,
  className = '',
  style,
  onClick,
  ariaLabel,
}) => {
  const interactive = Boolean(onClick);
  const Wrapper: any = interactive ? 'button' : 'div';

  return (
    <Wrapper
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      aria-label={ariaLabel ?? (faceDown || !card ? 'Carta coperta' : `${RANK_DISPLAY[card.rank]} di ${card.suit}`)}
      style={style}
      className={[
        'relative inline-flex select-none overflow-hidden transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C785]',
        SIZE_CLASSES[size],
        highlighted ? 'ring-[3px] ring-[#F3D88B] shadow-[0_0_24px_rgba(229,199,133,0.9),0_12px_28px_rgba(0,0,0,0.65)] z-20' : 'shadow-[0_6px_18px_rgba(0,0,0,0.52)]',
        selected ? 'ring-[3px] ring-[#F3D88B] -translate-y-4 shadow-[0_0_26px_rgba(229,199,133,0.85),0_18px_32px_rgba(0,0,0,0.65)] z-20' : '',
        dimmed ? 'opacity-45 grayscale-[35%]' : '',
        interactive ? 'cursor-pointer active:scale-95' : '',
        className,
      ].join(' ')}
    >
      {faceDown || !card ? (
        <CardBackSVG />
      ) : (
        <svg viewBox="0 0 100 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id={`ivory-${card.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FCF8F0" />
              <stop offset="65%" stopColor="#F3EBDD" />
              <stop offset="100%" stopColor="#E6D9C3" />
            </linearGradient>
          </defs>
          <rect
            x="0"
            y="0"
            width="100"
            height="140"
            rx="8"
            fill={`url(#ivory-${card.id})`}
            stroke={highlighted || selected ? '#C6A15B' : '#CFC2AB'}
            strokeWidth="1.5"
          />

          {(() => {
            const color = suitColor(card.suit, fourColor);
            const rankStr = RANK_DISPLAY[card.rank];

            return (
              <>
                {/* Top-left corner index */}
                <text
                  x="10.5"
                  y="19"
                  textAnchor="middle"
                  fontFamily="Cinzel, Georgia, serif"
                  fontWeight="700"
                  fontSize={card.rank === 10 ? '13.5' : '15.5'}
                  fill={color}
                >
                  {rankStr}
                </text>
                <SuitGlyph suit={card.suit} x={10.5} y={29.5} size={11} color={color} />

                {/* Bottom-right inverted corner index */}
                <g transform="rotate(180 50 70)">
                  <text
                    x="10.5"
                    y="19"
                    textAnchor="middle"
                    fontFamily="Cinzel, Georgia, serif"
                    fontWeight="700"
                    fontSize={card.rank === 10 ? '13.5' : '15.5'}
                    fill={color}
                  >
                    {rankStr}
                  </text>
                  <SuitGlyph suit={card.suit} x={10.5} y={29.5} size={11} color={color} />
                </g>

                {/* Center artwork */}
                {card.rank === 14 && (
                  <g>
                    {card.suit === 'S' ? (
                      <>
                        <circle cx="50" cy="70" r="24" fill="none" stroke="#C6A15B" strokeWidth="1" opacity="0.65" />
                        <SuitGlyph suit="S" x={50} y={70} size={52} color="#18181B" />
                        <SuitGlyph suit="S" x={50} y={67} size={22} color="#C6A15B" />
                      </>
                    ) : (
                      <SuitGlyph suit={card.suit} x={50} y={70} size={46} color={color} />
                    )}
                  </g>
                )}

                {(card.rank === 11 || card.rank === 12 || card.rank === 13) && (
                  <CourtFigure rank={card.rank} suit={card.suit} color={color} />
                )}

                {card.rank >= 2 && card.rank <= 10 &&
                  PIP_LAYOUTS[card.rank].map(([px, py, flip], idx) => (
                    <SuitGlyph
                      key={idx}
                      suit={card.suit}
                      x={px}
                      y={py}
                      size={card.rank >= 8 ? 19 : 21}
                      color={color}
                      flip={flip}
                    />
                  ))}
              </>
            );
          })()}
        </svg>
      )}

      {selected && (
        <span className="absolute top-1 left-1/2 -translate-x-1/2 bg-gold-metallic text-[#140E07] font-display text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-sm shadow-md whitespace-nowrap">
          CAMBIA
        </span>
      )}
    </Wrapper>
  );
};

export const MiniSuitLegend: React.FC<{ fourColor: boolean }> = ({ fourColor }) => (
  <span className="inline-flex items-center gap-2 text-xs tabular-nums">
    <span style={{ color: suitColor('S', fourColor) }} className="bg-[#F3EBDD] px-1 rounded">{SUIT_SYMBOL.S}</span>
    <span style={{ color: suitColor('H', fourColor) }} className="bg-[#F3EBDD] px-1 rounded">{SUIT_SYMBOL.H}</span>
    <span style={{ color: suitColor('D', fourColor) }} className="bg-[#F3EBDD] px-1 rounded">{SUIT_SYMBOL.D}</span>
    <span style={{ color: suitColor('C', fourColor) }} className="bg-[#F3EBDD] px-1 rounded">{SUIT_SYMBOL.C}</span>
  </span>
);
