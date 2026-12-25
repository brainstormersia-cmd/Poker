import React from 'react';

interface PokerChipStackProps {
  amount: number;
  maxChips?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

interface ChipDenom {
  value: number;
  base: string;
  edge: string;
  ring: string;
}

const DENOMS: ChipDenom[] = [
  { value: 1000, base: '#C6A15B', edge: '#7F6027', ring: '#F6E6BD' },
  { value: 500, base: '#1E3A5F', edge: '#102138', ring: '#E5C785' },
  { value: 100, base: '#1E2221', edge: '#0B0D0C', ring: '#E5C785' },
  { value: 50, base: '#8B2626', edge: '#521414', ring: '#F3EBDD' },
  { value: 25, base: '#165E46', edge: '#0A3527', ring: '#E5C785' },
  { value: 10, base: '#EDE2CE', edge: '#ABA08A', ring: '#8B2626' },
];

export const PokerChipStack: React.FC<PokerChipStackProps> = ({
  amount,
  maxChips = 7,
  size = 'md',
  className = '',
}) => {
  if (amount <= 0) return null;

  const chips: ChipDenom[] = [];
  let rem = amount;
  for (const d of DENOMS) {
    while (rem >= d.value && chips.length < maxChips) {
      chips.push(d);
      rem -= d.value;
    }
  }
  if (chips.length === 0) chips.push(DENOMS[DENOMS.length - 1]);

  const width = size === 'sm' ? 24 : size === 'lg' ? 48 : 34;
  const chipH = size === 'sm' ? 4 : size === 'lg' ? 7 : 5;
  const ellipseH = size === 'sm' ? 8 : size === 'lg' ? 16 : 11;
  const totalH = chips.length * chipH + ellipseH + 4;

  return (
    <svg
      width={width}
      height={totalH}
      viewBox={`0 0 ${width} ${totalH}`}
      className={`inline-block shrink-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)] animate-chip-in ${className}`}
      aria-hidden="true"
    >
      {chips
        .slice()
        .reverse()
        .map((chip, idx) => {
          const y = totalH - ellipseH / 2 - 2 - idx * chipH;
          const rx = width / 2 - 1;
          const ry = ellipseH / 2;
          return (
            <g key={idx}>
              {/* Side thickness */}
              <path
                d={`M 1 ${y} L 1 ${y - chipH} A ${rx} ${ry} 0 0 0 ${width - 1} ${y - chipH} L ${width - 1} ${y} A ${rx} ${ry} 0 0 1 1 ${y} Z`}
                fill={chip.edge}
              />
              {/* Top face */}
              <ellipse cx={width / 2} cy={y - chipH} rx={rx} ry={ry} fill={chip.base} stroke={chip.ring} strokeWidth="0.9" />
              <ellipse
                cx={width / 2}
                cy={y - chipH}
                rx={rx * 0.65}
                ry={ry * 0.62}
                fill="none"
                stroke={chip.ring}
                strokeWidth="0.8"
                strokeDasharray="2.5 2.5"
              />
            </g>
          );
        })}
    </svg>
  );
};
