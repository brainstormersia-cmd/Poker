import React from 'react';
import { BookOpen, Monitor, Smartphone, Sparkles } from 'lucide-react';
import { DealerCharacter } from './table/DealerCharacter';

interface LandingScreenProps {
  onCreateTv: () => void;
  onQuickPlayTv: () => void;
  onOpenJoin: () => void;
  onOpenGuide: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  onCreateTv,
  onQuickPlayTv,
  onOpenJoin,
  onOpenGuide,
}) => {
  return (
    <div className="relative min-h-screen w-full club-wood-wall overflow-hidden flex flex-col justify-between text-[#F3EBDD]">
      {/* Atmospheric warm overhead light */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[85vw] h-[55vh] opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(ellipse, #E5C785 0%, #C6A15B 22%, transparent 68%)' }}
        />
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[90vw] h-[45vh] opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(ellipse, #165442 0%, transparent 70%)' }}
        />
      </div>

      {/* Top minimal utility */}
      <div className="relative z-20 flex items-center justify-between px-6 lg:px-10 pt-5">
        <div className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B]/85">
          Serata Poker Privata · Fiches Virtuali
        </div>
        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg seat-plate text-xs text-[#F3EBDD] hover:border-[#E5C785] cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#C6A15B]" />
          Regole & Audio
        </button>
      </div>

      {/* Hero Centerpiece */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-6 text-center max-w-4xl mx-auto w-full">
        {/* Custom Royal Table Crest SVG Emblem */}
        <svg viewBox="0 0 360 112" className="w-full max-w-[440px] h-auto mb-2 drop-shadow-[0_10px_30px_rgba(0,0,0,0.85)]">
          <defs>
            <linearGradient id="rt-emblem-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5E1AD" />
              <stop offset="50%" stopColor="#C6A15B" />
              <stop offset="100%" stopColor="#8F6E31" />
            </linearGradient>
          </defs>
          {/* Crown */}
          <path d="M158 28 L164 10 L173 22 L180 6 L187 22 L196 10 L202 28 Z" fill="url(#rt-emblem-gold)" />
          <rect x="158" y="30" width="44" height="3.5" rx="1.5" fill="url(#rt-emblem-gold)" />
          {/* Wordmark */}
          <text
            x="180"
            y="76"
            textAnchor="middle"
            fontFamily="Cinzel, Georgia, serif"
            fontWeight="700"
            fontSize="40"
            letterSpacing="6"
            fill="url(#rt-emblem-gold)"
          >
            ROYAL TABLE
          </text>
          <line x1="62" y1="90" x2="145" y2="90" stroke="#C6A15B" strokeWidth="1" opacity="0.65" />
          <line x1="215" y1="90" x2="298" y2="90" stroke="#C6A15B" strokeWidth="1" opacity="0.65" />
          <text
            x="180"
            y="95"
            textAnchor="middle"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontStyle="italic"
            fontSize="16"
            letterSpacing="3"
            fill="#F3EBDD"
          >
            Poker Night
          </text>
        </svg>

        <p className="text-sm lg:text-base text-[#F3EBDD]/80 max-w-xl leading-relaxed mb-5">
          Il televisore diventa il tavolo da gioco cinematografico. Gli smartphone diventano le tue carte private e i controller di puntata.
        </p>

        {/* Animated Croupier & Felt Preview */}
        <div className="relative flex flex-col items-center mb-6">
          <DealerCharacter pose="dealing" compact />
          <div className="w-[300px] sm:w-[390px] h-10 -mt-5 rounded-full walnut-rail border border-[#C6A15B]/55 flex items-center justify-center shadow-2xl">
            <div className="w-[240px] sm:w-[330px] h-3 rounded-full poker-felt-surface border border-[#C6A15B]/35" />
          </div>
        </div>

        {/* Primary Action CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-xl">
          <button
            type="button"
            data-start="true"
            onClick={onCreateTv}
            className="w-full sm:w-auto flex-1 bg-gold-metallic px-7 py-3.5 rounded-xl font-display text-sm font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
          >
            <Monitor className="w-4 h-4" />
            Apri Tavolo TV
          </button>

          <button
            type="button"
            onClick={onOpenJoin}
            className="w-full sm:w-auto flex-1 seat-plate hover:border-[#E5C785] px-7 py-3.5 rounded-xl font-display text-sm font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Smartphone className="w-4 h-4 text-[#E5C785]" />
            Entra col Telefono
          </button>
        </div>

        <button
          type="button"
          onClick={onQuickPlayTv}
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#E5C785] hover:text-[#FFF0C8] underline underline-offset-4 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Avvia subito partita dimostrativa con 4 giocatori AI
        </button>
      </main>

      {/* Quiet bottom line */}
      <footer className="relative z-10 text-center pb-5 px-4 text-[11px] text-[#C6A15B]/75">
        Texas Hold&apos;em No Limit (2–10) · Five Card Draw (2–6) · Solo fiches virtuali
      </footer>
    </div>
  );
};
