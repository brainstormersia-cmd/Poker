import React, { useEffect, useState } from 'react';
import { Award, BookOpen, FastForward, Home, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatChips } from '../../game/cards';
import type { ClientSnapshot, ClientToServerMessage, HandPhase, PublicPlayerView } from '../../game/types';
import { AvatarPortrait } from '../avatars/AvatarPortrait';
import { PlayingCard } from '../cards/PlayingCard';
import { DealerCharacter } from '../table/DealerCharacter';
import { PokerChipStack } from '../table/PokerChipStack';

interface TvTableProps {
  snapshot: ClientSnapshot;
  send: (msg: ClientToServerMessage) => void;
  fourColor: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenGuide: () => void;
}

const PHASE_LABEL_IT: Record<HandPhase, string> = {
  idle: 'In attesa',
  shuffling: 'Mescolamento',
  preflop: "Texas Hold'em · Pre-Flop",
  flop: "Texas Hold'em · Flop",
  turn: "Texas Hold'em · Turn",
  river: "Texas Hold'em · River",
  draw_bet1: 'Poker Classico · 1° Giro Puntate',
  draw_exchange: 'Poker Classico · Cambio Carte',
  draw_bet2: 'Poker Classico · 2° Giro Puntate',
  showdown: 'Showdown — Mano Conclusa',
};

// Carefully spaced oval perimeter seat positions (percentage left/top) around the table
// Avoiding top center (where the dealer stands) so zero overlap occurs for 2..10 players!
function getSeatCoords(count: number): Array<{ left: string; top: string; betX: number; betY: number }> {
  const presets: Record<number, Array<[number, number, number, number]>> = {
    2: [[22, 54, 96, -6], [78, 54, -96, -6]],
    3: [[17, 50, 96, 8], [50, 88, 0, -68], [83, 50, -96, 8]],
    4: [[18, 36, 94, 24], [18, 72, 94, -22], [82, 72, -94, -22], [82, 36, -94, 24]],
    5: [[22, 27, 88, 42], [11, 61, 102, 0], [50, 89, 0, -72], [89, 61, -102, 0], [78, 27, -88, 42]],
    6: [[22, 26, 82, 42], [10, 56, 102, 0], [28, 86, 48, -60], [72, 86, -48, -60], [90, 56, -102, 0], [78, 26, -82, 42]],
    7: [[24, 24, 72, 48], [10, 48, 102, 12], [18, 78, 76, -44], [50, 90, 0, -74], [82, 78, -76, -44], [90, 48, -102, 12], [76, 24, -72, 48]],
    8: [[24, 22, 68, 48], [10, 44, 98, 16], [12, 72, 88, -28], [34, 89, 32, -66], [66, 89, -32, -66], [88, 72, -88, -28], [90, 44, -98, 16], [76, 22, -68, 48]],
    9: [[24, 21, 66, 48], [10, 40, 96, 18], [10, 66, 94, -18], [26, 87, 48, -60], [50, 91, 0, -74], [74, 87, -48, -60], [90, 66, -94, -18], [90, 40, -96, 18], [76, 21, -66, 48]],
    10: [[25, 20, 64, 48], [10, 36, 96, 22], [8, 59, 98, -4], [19, 82, 66, -48], [38, 90, 20, -68], [62, 90, -20, -68], [81, 82, -66, -48], [92, 59, -98, -4], [90, 36, -96, 22], [75, 20, -64, 48]],
  };
  const chosen = presets[Math.min(10, Math.max(2, count))] ?? presets[6];
  return chosen.map(([l, t, bx, by]) => ({ left: `${l}%`, top: `${t}%`, betX: bx, betY: by }));
}

function CircularTimer({ remaining, total }: { remaining: number; total: number }) {
  const pct = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const radius = 17;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - pct);
  const urgent = remaining <= 6;

  return (
    <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r={radius} fill="#071D17" stroke="rgba(198,161,91,0.22)" strokeWidth="3" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke={urgent ? '#D94343' : '#E5C785'}
          strokeWidth="3"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className={`absolute text-[11px] font-bold tabular-nums ${urgent ? 'text-[#FF8585]' : 'text-[#F3EBDD]'}`}>
        {Math.ceil(remaining)}
      </span>
    </div>
  );
}

export const TvTable: React.FC<TvTableProps> = ({
  snapshot,
  send,
  fourColor,
  muted,
  onToggleMute,
  onOpenGuide,
}) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  const coords = getSeatCoords(snapshot.players.length);
  const isShowdown = snapshot.phase === 'showdown' && snapshot.showdown !== null;
  const isTournamentOver = snapshot.status === 'tournament_over';
  const winningIds = new Set(snapshot.showdown?.winningCardIds ?? []);
  const winnerPlayerIds = new Set(snapshot.showdown?.winners.map((w) => w.playerId) ?? []);
  const hasAllIn = snapshot.allInRunout || snapshot.players.some((p) => p.allIn && !p.folded);

  const turnRemaining = snapshot.turnDeadline ? Math.max(0, (snapshot.turnDeadline - now) / 1000) : 0;
  const turnTotal = Math.max(1, snapshot.turnDurationMs / 1000);
  const nextHandRemaining = snapshot.nextHandAt ? Math.max(0, Math.ceil((snapshot.nextHandAt - now) / 1000)) : 0;
  const champion = snapshot.tournamentWinnerId
    ? snapshot.players.find((p) => p.id === snapshot.tournamentWinnerId)
    : null;

  return (
    <div
      className="relative w-full h-screen club-wood-wall overflow-hidden flex flex-col justify-between select-none text-[#F3EBDD]"
      data-testid="tv-table"
    >
      {/* Dynamic club lighting & brass sconces */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[90vw] h-[55vh] opacity-35 blur-3xl transition-opacity duration-700"
          style={{
            background: hasAllIn
              ? 'radial-gradient(ellipse, #B84232 0%, #C6A15B 25%, transparent 68%)'
              : 'radial-gradient(ellipse, #F2D69A 0%, #C6A15B 25%, transparent 68%)',
          }}
        />
        <div
          className="absolute top-14 left-12 w-40 h-40 rounded-full opacity-25 blur-2xl"
          style={{ background: 'radial-gradient(circle, #E5C785 0%, transparent 70%)' }}
        />
        <div
          className="absolute top-14 right-12 w-40 h-40 rounded-full opacity-25 blur-2xl"
          style={{ background: 'radial-gradient(circle, #E5C785 0%, transparent 70%)' }}
        />
        {hasAllIn && (
          <div className="absolute inset-0 shadow-[inset_0_0_160px_rgba(139,38,38,0.48)] transition-opacity duration-500" />
        )}
      </div>

      {/* Top TV Status Ribbon */}
      <div className="relative z-30 flex items-center justify-between px-6 pt-3 pb-1">
        <div className="flex items-center gap-3">
          <div className="gold-banner px-4 py-1.5 rounded-lg flex items-center gap-2.5">
            <span className="font-display text-sm font-bold tracking-[0.16em] text-[#E5C785]">
              ROYAL TABLE
            </span>
            <span className="text-[#C6A15B]/50">·</span>
            <span className="text-xs text-[#F3EBDD]/85 tabular-nums">
              Stanza <strong className="text-[#E5C785]">{snapshot.code}</strong>
            </span>
          </div>
        </div>

        {/* Center Match Info */}
        <div className="gold-banner px-6 py-1.5 rounded-b-xl -mt-3 border-t-0 flex items-center gap-4 text-xs tracking-wider uppercase">
          <span className="text-[#E5C785] font-semibold">
            {snapshot.config.variant === 'holdem'
              ? `Bui ${formatChips(snapshot.config.smallBlind)} / ${formatChips(snapshot.config.bigBlind)}`
              : `Ante ${formatChips(snapshot.config.ante || snapshot.config.smallBlind)}`}
          </span>
          <span className="text-[#C6A15B]/40">|</span>
          <span className="text-[#F3EBDD] tabular-nums">Mano #{snapshot.handNumber}</span>
          {snapshot.config.format !== 'cash' && (
            <>
              <span className="text-[#C6A15B]/40">|</span>
              <span className="text-[#E5C785]">Liv. {snapshot.blindLevel + 1}</span>
            </>
          )}
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
            className="p-2 rounded-lg seat-plate text-[#E5C785] hover:border-[#E5C785] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Apri guida e audio"
            className="p-2 rounded-lg seat-plate text-[#E5C785] hover:border-[#E5C785] cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'tv:restart_lobby', roomCode: snapshot.code })}
            aria-label="Torna alla lobby"
            title="Torna alla lobby"
            className="p-2 rounded-lg seat-plate text-[#E5C785] hover:border-[#E5C785] cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main 16:9 Table Arena */}
      <div className="relative flex-1 w-full max-w-[1600px] mx-auto overflow-hidden">
        {/* Centered Dealer Character positioned right behind the oval top rail */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[-2px] z-10 flex flex-col items-center">
          <DealerCharacter pose={snapshot.dealerPose} compact />
        </div>

        {/* Oval Walnut & Emerald Felt Poker Table */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[53%] -translate-y-1/2 w-[78%] h-[66%] rounded-[999px] walnut-rail p-[14px] lg:p-[20px]">
          {/* Brass cup holders embedded in outer rail */}
          {[
            'top-[12%] left-[20%]',
            'top-[12%] right-[20%]',
            'bottom-[12%] left-[20%]',
            'bottom-[12%] right-[20%]',
            'bottom-[4%] left-1/2 -translate-x-1/2',
          ].map((pos, i) => (
            <div
              key={i}
              className={`absolute ${pos} w-6 h-6 lg:w-8 lg:h-8 rounded-full border-2 border-[#C6A15B]/80 bg-[radial-gradient(circle,#21170E_0%,#5F4726_70%,#2A1E13_100%)] shadow-inner z-20 pointer-events-none`}
            />
          ))}

          {/* Padded leather inner bumper */}
          <div className="w-full h-full rounded-[999px] leather-bumper p-[10px] lg:p-[13px]">
            {/* Rich Emerald Baize Felt */}
            <div className="relative w-full h-full rounded-[999px] poker-felt-surface overflow-hidden flex flex-col items-center justify-center">
              {/* Gold inner racetrack pinstripe */}
              <div className="pointer-events-none absolute inset-[22px] lg:inset-[32px] rounded-[999px] border border-[#C6A15B]/40" />
              <div className="pointer-events-none absolute inset-[27px] lg:inset-[38px] rounded-[999px] border border-[#C6A15B]/15" />

              {/* Current Phase Label */}
              <div className="relative z-10 text-[11px] lg:text-xs font-display tracking-[0.22em] text-[#E5C785]/90 uppercase mb-3">
                {PHASE_LABEL_IT[snapshot.phase]}
              </div>

              {/* Community Cards (Texas Hold'em) */}
              {snapshot.config.variant === 'holdem' && (
                <div className="relative z-10 flex items-center justify-center gap-2 lg:gap-3.5 min-h-[124px]">
                  {[0, 1, 2, 3, 4].map((slot) => {
                    const card = snapshot.communityCards[slot];
                    if (card) {
                      const isWinning = isShowdown && winningIds.has(card.id);
                      const isDimmed = isShowdown && !snapshot.showdown?.wonByFold && !isWinning;
                      return (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          size="lg"
                          fourColor={fourColor}
                          highlighted={isWinning}
                          dimmed={isDimmed}
                          className="animate-card-flip"
                        />
                      );
                    }
                    return (
                      <div
                        key={slot}
                        className="w-[84px] h-[120px] rounded-[10px] border border-[#C6A15B]/25 bg-[#071D17]/35 flex items-center justify-center"
                      >
                        <div className="w-6 h-6 rounded-full border border-[#C6A15B]/20" />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Five Card Draw decorative felt medallion center */}
              {snapshot.config.variant === 'draw' && (
                <div className="relative z-10 flex flex-col items-center justify-center py-2">
                  <div className="font-display text-lg lg:text-xl tracking-[0.26em] text-[#E5C785]/80">
                    {snapshot.phase === 'draw_exchange' ? 'CAMBIO CARTE' : 'FIVE CARD DRAW'}
                  </div>
                  {snapshot.phase === 'draw_exchange' && snapshot.activePlayerId && (
                    <div className="mt-1 text-xs text-[#F3EBDD]/90">
                      Tocca a{' '}
                      <strong className="text-[#E5C785]">
                        {snapshot.players.find((p) => p.id === snapshot.activePlayerId)?.name}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {/* Main Pot & True Side Pots (shown only when an all-in player splits the pot) */}
              <div
                className={`relative z-10 mt-4 flex flex-wrap items-center justify-center gap-3 ${
                  hasAllIn ? 'animate-allin-pulse rounded-full' : ''
                }`}
              >
                <div className="gold-banner px-5 py-1.5 rounded-full flex items-center gap-3">
                  <PokerChipStack amount={snapshot.totalPot || snapshot.config.bigBlind} size="sm" />
                  <span className="font-display text-base lg:text-xl font-bold tracking-wider text-[#E8CF96] tabular-nums">
                    PIATTO: {formatChips(snapshot.totalPot)}
                  </span>
                </div>
                {snapshot.pots.length > 1 &&
                  hasAllIn &&
                  snapshot.pots.slice(1).map((sp, i) => (
                    <div
                      key={i}
                      className="px-3 py-1 rounded-full bg-[#071D17]/90 border border-[#C6A15B]/50 text-xs text-[#F3EBDD] tabular-nums"
                    >
                      {sp.label}: <strong className="text-[#E5C785]">{formatChips(sp.amount)}</strong>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Seat Stations Around the Oval Perimeter */}
        {snapshot.players.map((p: PublicPlayerView, idx: number) => {
          const pos = coords[idx];
          const isActive = snapshot.activePlayerId === p.id && !isShowdown;
          const isWinner = isShowdown && winnerPlayerIds.has(p.id);
          const isDealer = p.seatIndex === snapshot.dealerSeatIndex;
          const isSB = p.id === snapshot.sbPlayerId;
          const isBB = p.id === snapshot.bbPlayerId;
          const showRevealed = isShowdown && p.visibleCards && p.visibleCards.length > 0;

          return (
            <div
              key={p.id}
              style={{ left: pos.left, top: pos.top }}
              className={[
                'absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-300',
                p.folded && !isWinner ? 'opacity-50 scale-[0.94]' : '',
                p.eliminated ? 'opacity-35 grayscale' : '',
                isActive ? 'scale-[1.06] z-30' : '',
                isWinner ? 'scale-[1.08] z-30' : '',
              ].join(' ')}
            >
              {/* Bet chip stack positioned inward toward felt */}
              {p.currentBet > 0 && !isShowdown && (
                <div
                  style={{ transform: `translate(${pos.betX}px, ${pos.betY}px)` }}
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20"
                >
                  <PokerChipStack amount={p.currentBet} size="sm" />
                  <span className="mt-0.5 px-2 py-0.5 rounded bg-[#071D17]/90 border border-[#C6A15B]/55 text-[11px] font-bold text-[#E5C785] tabular-nums whitespace-nowrap">
                    {formatChips(p.currentBet)}
                  </span>
                </div>
              )}

              {/* Hole cards displayed beside/above seat (Face-down before showdown!) */}
              {p.cardCount > 0 && !p.folded && (
                <div
                  className={`flex items-center justify-center mb-1.5 ${
                    showRevealed ? 'gap-1' : '-space-x-4'
                  }`}
                >
                  {showRevealed
                    ? p.visibleCards!.map((c) => (
                        <PlayingCard
                          key={c.id}
                          card={c}
                          size={snapshot.config.variant === 'draw' ? 'xs' : 'sm'}
                          fourColor={fourColor}
                          highlighted={winningIds.has(c.id)}
                          dimmed={!winningIds.has(c.id)}
                          className="animate-card-flip"
                        />
                      ))
                    : Array.from({ length: p.cardCount }).map((_, ci) => (
                        <PlayingCard
                          key={ci}
                          faceDown
                          size={snapshot.config.variant === 'draw' ? 'xs' : 'sm'}
                          style={{
                            transform: `rotate(${(ci - (p.cardCount - 1) / 2) * 8}deg)`,
                          }}
                          className="animate-card-deal"
                        />
                      ))}
                </div>
              )}

              {/* Seat Nameplate Plaque */}
              <div
                className={[
                  'relative flex items-center gap-2.5 px-3 py-2 rounded-2xl min-w-[168px] lg:min-w-[186px]',
                  isActive || isWinner ? 'seat-plate-active' : 'seat-plate',
                ].join(' ')}
              >
                <div className="relative">
                  <AvatarPortrait avatarId={p.avatarId} size={46} />
                  {isDealer && (
                    <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#F3EBDD] border-2 border-[#C6A15B] text-[#101413] text-[10px] font-bold flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                  {!isDealer && (isSB || isBB) && (
                    <span className="absolute -bottom-1 -right-1 px-1 h-4 rounded-full bg-[#103D30] border border-[#C6A15B] text-[#E5C785] text-[8px] font-bold flex items-center justify-center shadow">
                      {isSB ? 'SB' : 'BB'}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-[#F3EBDD] truncate max-w-[100px]">
                      {p.name}
                    </span>
                    {!p.connected && !p.isBot && (
                      <span className="text-[9px] text-amber-300 uppercase">Off</span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#E5C785] tabular-nums leading-tight">
                    {formatChips(p.stack)} <span className="text-[10px] font-normal text-[#F3EBDD]/70">fiches</span>
                  </div>
                  <div className="text-[11px] text-[#F3EBDD]/80 truncate max-w-[115px] mt-0.5">
                    {isActive
                      ? snapshot.phase === 'draw_exchange'
                        ? 'STA CAMBIANDO…'
                        : 'STA PUNTANDO…'
                      : isShowdown && p.evaluation
                      ? p.evaluation.nameIt
                      : p.allIn
                      ? 'ALL-IN!'
                      : p.lastActionLabel || (p.isBot ? 'AI' : 'In attesa')}
                  </div>
                </div>

                {isActive && <CircularTimer remaining={turnRemaining} total={turnTotal} />}
              </div>
            </div>
          );
        })}

        {/* Dramatic All-In Banner */}
        {snapshot.allInRunout && !isShowdown && (
          <div className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 z-40">
            <div className="bg-gradient-to-r from-[#5E1616] via-[#8B2626] to-[#5E1616] border-2 border-[#E5C785] px-8 py-2 rounded-full shadow-[0_0_40px_rgba(229,199,133,0.45)]">
              <span className="font-display text-xl font-bold tracking-[0.26em] text-[#F8E7B9]">
                ALL-IN · SHOWDOWN
              </span>
            </div>
          </div>
        )}

        {/* Cinematic Showdown Overlay */}
        {isShowdown && snapshot.showdown && !isTournamentOver && (
          <div className="absolute inset-x-0 top-[47%] -translate-y-1/2 flex flex-col items-center justify-center z-40 pointer-events-none px-4">
            <div className="pointer-events-auto gold-banner px-8 py-5 rounded-2xl text-center max-w-2xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] border-2 border-[#E5C785]">
              {snapshot.showdown.isRareHand && (
                <div className="text-[11px] uppercase tracking-[0.3em] text-[#F5DE9E] mb-1">
                  Combinazione Straordinaria
                </div>
              )}
              <h2 className="font-display text-3xl lg:text-5xl font-bold tracking-[0.14em] text-[#F2D691] drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
                {snapshot.showdown.headlineIt}
              </h2>
              <p className="font-serif-luxury text-xl lg:text-2xl text-[#F3EBDD] mt-1">
                {snapshot.showdown.subtitleIt}
              </p>
              {snapshot.showdown.winners[0]?.hand.explanationIt && (
                <p className="text-xs text-[#C6A15B]/90 mt-1.5 max-w-lg mx-auto">
                  {snapshot.showdown.winners[0].hand.explanationIt}
                </p>
              )}

              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => send({ type: 'tv:next_hand', roomCode: snapshot.code })}
                  className="bg-gold-metallic px-6 py-2 rounded-lg font-display text-xs font-bold tracking-[0.14em] uppercase flex items-center gap-2 cursor-pointer"
                >
                  <FastForward className="w-4 h-4" />
                  Prossima Mano {nextHandRemaining > 0 ? `(${nextHandRemaining}s)` : ''}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tournament Champion Podium */}
        {isTournamentOver && champion && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
            <div className="gold-banner max-w-lg w-full rounded-2xl p-8 text-center border-2 border-[#E5C785] shadow-[0_0_80px_rgba(198,161,91,0.45)]">
              <Award className="w-12 h-12 text-[#E5C785] mx-auto mb-2" />
              <div className="text-xs uppercase tracking-[0.28em] text-[#C6A15B]">
                Campione del Royal Table
              </div>
              <div className="flex justify-center my-4">
                <AvatarPortrait avatarId={champion.avatarId} size={104} className="ring-4 ring-[#E5C785]" />
              </div>
              <h2 className="font-display text-4xl font-bold text-[#F3EBDD]">{champion.name}</h2>
              <p className="text-sm text-[#E5C785] mt-1 tabular-nums">
                {formatChips(champion.stack)} fiches · {champion.handsWon} mani vinte
              </p>
              <button
                type="button"
                onClick={() => send({ type: 'tv:restart_lobby', roomCode: snapshot.code })}
                className="mt-6 bg-gold-metallic px-8 py-3 rounded-xl font-display text-sm font-bold tracking-[0.14em] uppercase inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Nuova Partita
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Bottom Action Caption Bar */}
      <div className="relative z-30 flex items-center justify-center pb-3 px-4">
        <div className="px-6 py-1.5 rounded-full bg-[#071D17]/88 border border-[#C6A15B]/40 text-xs lg:text-sm text-[#F3EBDD]/90">
          {snapshot.lastEvent?.message ?? 'Guarda il tuo smartphone per giocare la tua mano'}
        </div>
      </div>
    </div>
  );
};
