import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Eye, EyeOff, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { formatChips } from '../../game/cards';
import type { ClientSnapshot, ClientToServerMessage } from '../../game/types';
import { triggerHaptic } from '../../lib/audio';
import { AvatarPortrait } from '../avatars/AvatarPortrait';
import { PlayingCard } from '../cards/PlayingCard';
import { PokerChipStack } from '../table/PokerChipStack';

interface MobileControllerProps {
  snapshot: ClientSnapshot;
  send: (msg: ClientToServerMessage) => void;
  fourColor: boolean;
  onOpenGuide: () => void;
  onLeave: () => void;
}

function makeActionId(): string {
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const MobileController: React.FC<MobileControllerProps> = ({
  snapshot,
  send,
  fourColor,
  onOpenGuide,
  onLeave,
}) => {
  const [now, setNow] = useState(Date.now());
  const [privacyMode, setPrivacyMode] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [betAmount, setBetAmount] = useState(0);
  const [selectedDiscard, setSelectedDiscard] = useState<string[]>([]);

  const self = snapshot.players.find((p) => p.id === snapshot.selfPlayerId) ?? null;
  const legal = snapshot.legalActions;
  const isMyTurn = snapshot.activePlayerId === snapshot.selfPlayerId && legal !== null;
  const activePlayer = snapshot.players.find((p) => p.id === snapshot.activePlayerId) ?? null;
  const isDrawExchange = snapshot.phase === 'draw_exchange' && Boolean(legal?.canDraw);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Reset raise panel & draw selection when turn changes or new hand starts
  useEffect(() => {
    setRaiseOpen(false);
    setSelectedDiscard([]);
    if (legal && (legal.canBet || legal.canRaise)) {
      setBetAmount(legal.minBetOrRaiseTo);
    }
  }, [snapshot.handNumber, snapshot.phase, snapshot.activePlayerId, legal?.minBetOrRaiseTo]);

  // Subtle vibration when it becomes your turn
  useEffect(() => {
    if (isMyTurn) {
      triggerHaptic([28, 40, 28]);
    }
  }, [isMyTurn]);

  const remainingSec = snapshot.turnDeadline ? Math.max(0, Math.ceil((snapshot.turnDeadline - now) / 1000)) : 0;

  const cardsFaceDown = privacyMode && !peeking && snapshot.phase !== 'showdown';

  const sendAction = (type: 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'draw', extra?: { amount?: number; discardCardIds?: string[] }) => {
    if (!isMyTurn) return;
    triggerHaptic(type === 'allin' ? [50, 30, 50] : 18);
    send({
      type: 'player:action',
      roomCode: snapshot.code,
      action: {
        actionId: makeActionId(),
        type,
        amount: extra?.amount,
        discardCardIds: extra?.discardCardIds,
      },
    });
    setRaiseOpen(false);
    setSelectedDiscard([]);
  };

  const toggleDiscard = (cardId: string) => {
    if (!isDrawExchange) return;
    triggerHaptic(12);
    setSelectedDiscard((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const myCards = self?.visibleCards ?? [];
  const winnerEntry = useMemo(() => {
    if (snapshot.phase !== 'showdown' || !snapshot.showdown || !self) return null;
    return snapshot.showdown.winners.find((w) => w.playerId === self.id) ?? null;
  }, [snapshot.phase, snapshot.showdown, self]);

  if (!self) {
    return (
      <div className="min-h-screen club-wood-wall flex items-center justify-center p-6 text-center text-[#F3EBDD]">
        <div className="gold-banner rounded-2xl p-6 max-w-sm w-full">
          <p className="font-display text-lg text-[#E5C785]">Connessione al tavolo…</p>
        </div>
      </div>
    );
  }

  // Lobby waiting screen on phone
  if (snapshot.status === 'lobby') {
    return (
      <div className="min-h-screen w-full club-wood-wall flex items-center justify-center p-3">
        <div className="w-full max-w-md min-h-[92vh] walnut-rail rounded-3xl p-2 flex flex-col">
          <div className="flex-1 poker-felt-surface rounded-[22px] border border-[#C6A15B]/45 p-5 flex flex-col justify-between text-[#F3EBDD]">
            <div className="flex items-center justify-between text-xs text-[#C6A15B]">
              <span className="font-display tracking-[0.18em]">ROYAL TABLE · STANZA {snapshot.code}</span>
              <button
                type="button"
                onClick={onLeave}
                aria-label="Esci dalla stanza"
                className="p-1.5 text-[#F3EBDD]/70 hover:text-[#F3EBDD] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center my-8">
              <div className="flex justify-center mb-4">
                <AvatarPortrait avatarId={self.avatarId} size={104} className="ring-4 ring-[#C6A15B]" />
              </div>
              <h1 className="font-display text-3xl font-bold text-[#E8CF96]">{self.name}</h1>
              <p className="text-xs text-[#C6A15B] uppercase tracking-[0.2em] mt-1">
                {self.isHost ? 'Sei l’Host del Tavolo · ' : ''}
                {snapshot.config.variant === 'holdem' ? "Texas Hold'em" : 'Five Card Draw'}
              </p>

              <div className="mt-6 gold-banner rounded-xl p-4 text-sm space-y-1.5">
                <div className="text-[#F3EBDD]/80">Fiches iniziali assegnate</div>
                <div className="font-display text-3xl font-bold text-[#E5C785] tabular-nums">
                  {formatChips(self.stack)}
                </div>
                <div className="text-xs text-[#C6A15B]">
                  {snapshot.players.length} giocatori connessi sulla TV
                </div>
              </div>
            </div>

            <div className="space-y-3 pb-safe">
              <button
                type="button"
                onClick={() => send({ type: 'player:ready', roomCode: snapshot.code, ready: !self.ready })}
                className={`w-full py-3.5 rounded-xl font-display text-sm font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  self.ready
                    ? 'bg-[#103D30] border-2 border-[#E5C785] text-[#E5C785]'
                    : 'bg-gold-metallic'
                }`}
              >
                <Check className="w-5 h-5" />
                {self.ready ? 'Pronto — In attesa della TV' : 'Segna come Pronto'}
              </button>
              <p className="text-center text-[11px] text-[#F3EBDD]/65">
                L’host può avviare la partita dallo schermo televisivo.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Raise / Bet Modal Screen matching mobile RILANCIO reference
  if (raiseOpen && legal && (legal.canBet || legal.canRaise)) {
    const isBet = legal.canBet;
    const minVal = legal.minBetOrRaiseTo;
    const maxVal = legal.maxBetOrRaiseTo;
    const safeAmt = Math.min(maxVal, Math.max(minVal, betAmount));
    const remainingAfter = Math.max(0, self.stack - (safeAmt - self.currentBet));

    return (
      <div className="min-h-screen w-full club-wood-wall flex items-stretch justify-center p-2">
        <div className="w-full max-w-md walnut-rail rounded-3xl p-2 flex flex-col">
          <div className="flex-1 poker-felt-surface rounded-[22px] border border-[#C6A15B]/50 px-5 py-4 flex flex-col justify-between text-[#F3EBDD]">
            <div>
              <div className="text-center text-[11px] tracking-[0.2em] text-[#C6A15B] uppercase">
                Royal Table · Stanza {snapshot.code}
              </div>
              <h1 className="font-display text-3xl font-bold tracking-[0.12em] text-center text-[#E8CF96] mt-1">
                {isBet ? 'PUNTATA' : 'RILANCIO'}
              </h1>
              <div className="text-center text-xs text-[#F3EBDD]/80 mt-1 tabular-nums">
                Disponibili: <strong>{formatChips(self.stack)}</strong> · Piatto:{' '}
                <strong>{formatChips(snapshot.totalPot)}</strong>
              </div>

              {/* Mini preview of own cards */}
              <div className="flex justify-center -space-x-4 mt-4">
                {myCards.slice(0, 2).map((c, idx) => (
                  <PlayingCard
                    key={c.id}
                    card={c}
                    size="sm"
                    faceDown={privacyMode}
                    fourColor={fourColor}
                    style={{ transform: `rotate(${idx === 0 ? -8 : 8}deg)` }}
                  />
                ))}
              </div>
            </div>

            {/* Big Gold Bet Amount Plaque */}
            <div className="my-4 flex flex-col items-center">
              <div className="gold-banner px-8 py-3 rounded-xl text-center border-2 border-[#C6A15B]">
                <div className="font-display text-4xl font-bold text-[#F2D691] tabular-nums leading-none">
                  {formatChips(safeAmt)}
                </div>
                <div className="text-[11px] uppercase tracking-[0.25em] text-[#C6A15B] mt-1">
                  Fiches
                </div>
              </div>

              <div className="mt-4">
                <PokerChipStack amount={safeAmt} maxChips={9} size="lg" />
              </div>

              {/* Slider */}
              <div className="w-full mt-5 px-1">
                <div className="flex justify-between text-[11px] text-[#C6A15B] tabular-nums mb-1.5">
                  <span>{formatChips(minVal)}</span>
                  <span>{formatChips(maxVal)}</span>
                </div>
                <input
                  type="range"
                  min={minVal}
                  max={maxVal}
                  step={Math.max(5, snapshot.config.smallBlind)}
                  value={safeAmt}
                  onChange={(e) => setBetAmount(Number(e.target.value))}
                  aria-label="Importo rilancio"
                  className="w-full royal-slider"
                />
              </div>

              {/* Shortcut Buttons: Min / ½ Pot / Pot / All-In */}
              <div className="grid grid-cols-4 gap-2 w-full mt-5">
                {[
                  { label: 'Minimo', val: minVal, red: false },
                  { label: '½ Piatto', val: legal.halfPotTo, red: false },
                  { label: 'Piatto', val: legal.fullPotTo, red: false },
                  { label: 'All-In', val: legal.allInTo, red: true },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      triggerHaptic(12);
                      setBetAmount(opt.val);
                    }}
                    className={`rounded-xl py-2 px-1 text-center border transition-colors cursor-pointer ${
                      opt.red
                        ? 'bg-[#6E1B1B] border-[#E5C785]/70 text-[#FFE5D9]'
                        : 'bg-[#071D17] border-[#C6A15B]/55 text-[#F3EBDD] hover:border-[#E5C785]'
                    }`}
                  >
                    <div className="text-[10px] font-display uppercase tracking-wider text-[#E5C785]">
                      {opt.label}
                    </div>
                    <div className="text-xs font-bold tabular-nums mt-0.5">{formatChips(opt.val)}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Confirm / Cancel */}
            <div className="space-y-2 pb-safe">
              <button
                type="button"
                onClick={() => {
                  if (safeAmt >= legal.allInTo) {
                    sendAction('allin');
                  } else {
                    sendAction(isBet ? 'bet' : 'raise', { amount: safeAmt });
                  }
                }}
                className="w-full py-3.5 rounded-xl bg-gold-metallic font-display text-sm font-bold tracking-[0.12em] uppercase cursor-pointer"
              >
                Conferma {safeAmt >= legal.allInTo ? 'All-In' : isBet ? 'Puntata' : 'Rilancio'} · {formatChips(safeAmt)}
              </button>
              <button
                type="button"
                onClick={() => setRaiseOpen(false)}
                className="w-full py-2.5 text-xs text-[#C6A15B] hover:text-[#F3EBDD] flex items-center justify-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Annulla
              </button>
              <div className="text-center text-[11px] text-[#F3EBDD]/70 tabular-nums">
                Fiches rimanenti dopo il rilancio: <strong>{formatChips(remainingAfter)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main Active Smartphone Hand Controller
  return (
    <div className="min-h-screen w-full club-wood-wall flex items-stretch justify-center p-2">
      <div className="w-full max-w-md walnut-rail rounded-3xl p-2 flex flex-col">
        <div className="flex-1 poker-felt-surface rounded-[22px] border border-[#C6A15B]/45 flex flex-col justify-between overflow-hidden text-[#F3EBDD]">
          {/* Compact Top Header */}
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-[#C6A15B]/20 pt-safe">
            <div className="min-w-0">
              <div className="font-display text-xs font-bold tracking-[0.14em] text-[#E5C785]">
                ROYAL TABLE
              </div>
              <div className="text-[10px] text-[#F3EBDD]/65 tabular-nums">
                Stanza {snapshot.code} · {self.name}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-[9px] uppercase tracking-wider text-[#C6A15B]">Fiches</div>
                <div className="font-display text-sm font-bold text-[#F3EBDD] tabular-nums leading-none">
                  {formatChips(self.stack)}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenGuide}
                aria-label="Regole e combinazioni"
                className="p-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#E5C785] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Turn Status Ribbon */}
          <div className="px-4 pt-3">
            <div
              className={`rounded-xl px-4 py-2 flex items-center justify-between border ${
                isMyTurn
                  ? 'bg-gradient-to-r from-[#184E3B] via-[#1D5E47] to-[#184E3B] border-[#E5C785] shadow-[0_0_20px_rgba(229,199,133,0.3)]'
                  : 'bg-[#071D17]/80 border-[#C6A15B]/30'
              }`}
            >
              <div className="min-w-0">
                <div className={`font-display text-sm font-bold tracking-[0.1em] ${isMyTurn ? 'text-[#F2D691]' : 'text-[#F3EBDD]/75'}`}>
                  {isDrawExchange
                    ? 'CAMBIO CARTE'
                    : isMyTurn
                    ? 'È IL TUO TURNO'
                    : snapshot.phase === 'showdown'
                    ? winnerEntry
                      ? `HAI VINTO +${formatChips(winnerEntry.amountWon)}`
                      : 'MANO CONCLUSA'
                    : self.folded
                    ? 'HAI PASSATO'
                    : activePlayer
                    ? `TURNO DI ${activePlayer.name.toUpperCase()}`
                    : 'IN ATTESA…'}
                </div>
                <div className="text-[11px] text-[#C6A15B] tabular-nums">
                  Piatto: <strong>{formatChips(snapshot.totalPot)}</strong>
                  {isMyTurn && legal && legal.callAmount > 0 && (
                    <>
                      {' '}· Da chiamare: <strong>{formatChips(legal.callAmount)}</strong>
                    </>
                  )}
                </div>
              </div>

              {isMyTurn && (
                <div className="w-11 h-11 rounded-full border-2 border-[#E5C785] bg-[#071D17] flex items-center justify-center font-display text-sm font-bold text-[#F2D691] tabular-nums shrink-0">
                  {remainingSec}s
                </div>
              )}
            </div>
          </div>

          {/* Community Cards Strip (Texas Hold'em) */}
          {snapshot.config.variant === 'holdem' && (
            <div className="px-4 pt-3">
              <div className="text-center text-[10px] uppercase tracking-[0.2em] text-[#C6A15B]/85 mb-1.5">
                Carte Comuni
              </div>
              <div className="flex items-center justify-center gap-1.5">
                {[0, 1, 2, 3, 4].map((slot) => {
                  const c = snapshot.communityCards[slot];
                  return c ? (
                    <PlayingCard key={c.id} card={c} size="sm" fourColor={fourColor} />
                  ) : (
                    <div
                      key={slot}
                      className="w-12 h-[68px] rounded-[6px] border border-[#C6A15B]/25 bg-[#071D17]/40"
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Center Private Cards Stage */}
          <div className="flex-1 flex flex-col items-center justify-center px-3 py-4">
            {/* Beginner / Hand Strength Label */}
            {snapshot.selfEvaluation && !self.folded && !cardsFaceDown && (
              <div className="text-center mb-2">
                <span className="font-display text-xs tracking-[0.14em] uppercase text-[#E5C785]">
                  {snapshot.selfEvaluation.detailIt}
                </span>
              </div>
            )}

            {isDrawExchange && (
              <div className="text-xs text-[#F3EBDD]/85 mb-3 text-center">
                Tocca le carte da cambiare · <strong>{selectedDiscard.length}</strong> selezionat{selectedDiscard.length === 1 ? 'a' : 'e'}
              </div>
            )}

            {/* Hole Cards Fan with Hold-to-Peek privacy */}
            <div
              onPointerDown={() => privacyMode && setPeeking(true)}
              onPointerUp={() => setPeeking(false)}
              onPointerLeave={() => setPeeking(false)}
              onPointerCancel={() => setPeeking(false)}
              className="relative flex items-center justify-center select-none touch-none"
            >
              {myCards.length === 0 ? (
                <div className="text-xs text-[#F3EBDD]/60 py-10">
                  {self.eliminated ? 'Sei stato eliminato dal torneo.' : 'In attesa della distribuzione…'}
                </div>
              ) : snapshot.config.variant === 'holdem' ? (
                <div className="flex items-center justify-center -space-x-6">
                  {myCards.map((c, idx) => (
                    <PlayingCard
                      key={c.id}
                      card={c}
                      size="hero"
                      faceDown={cardsFaceDown}
                      fourColor={fourColor}
                      dimmed={self.folded}
                      style={{ transform: `rotate(${idx === 0 ? -7 : 7}deg)` }}
                      className="animate-card-deal"
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center -space-x-5">
                  {myCards.map((c, idx) => {
                    const isSel = selectedDiscard.includes(c.id);
                    const angle = (idx - 2) * 6;
                    return (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        size="md"
                        faceDown={cardsFaceDown}
                        fourColor={fourColor}
                        dimmed={self.folded}
                        selected={isSel}
                        onClick={isDrawExchange ? () => toggleDiscard(c.id) : undefined}
                        style={{
                          transform: isSel
                            ? `translateY(-18px) rotate(${angle * 0.5}deg)`
                            : `rotate(${angle}deg)`,
                        }}
                        className="animate-card-deal"
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Hold-to-peek privacy toggle */}
            {myCards.length > 0 && !isDrawExchange && (
              <button
                type="button"
                onClick={() => setPrivacyMode((p) => !p)}
                className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#071D17]/75 border border-[#C6A15B]/35 text-[11px] text-[#C6A15B] cursor-pointer"
              >
                {privacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {privacyMode ? 'Tieni premuto sulle carte per scoprire' : 'Copri carte (modalità privacy)'}
              </button>
            )}

            {/* Beginner contextual tip */}
            {snapshot.beginnerHint && !cardsFaceDown && (
              <p className="mt-2.5 text-[11px] text-center text-[#F3EBDD]/75 max-w-[290px] leading-snug">
                {snapshot.beginnerHint}
              </p>
            )}
          </div>

          {/* Bottom Tactile Action Bar */}
          <div className="px-4 pb-4 pb-safe pt-2 bg-[#071D17]/55 border-t border-[#C6A15B]/20">
            {/* Rebuy in cash game when busted */}
            {self.stack === 0 && snapshot.config.format === 'cash' && snapshot.phase === 'showdown' && (
              <button
                type="button"
                onClick={() => send({ type: 'player:rebuy', roomCode: snapshot.code })}
                className="w-full py-3.5 rounded-xl bg-gold-metallic font-display text-sm font-bold tracking-[0.12em] uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Ricarica {formatChips(snapshot.config.startingChips)} fiches virtuali
              </button>
            )}

            {/* Five Card Draw Exchange Actions */}
            {isDrawExchange && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => sendAction('draw', { discardCardIds: selectedDiscard })}
                  className="w-full py-3.5 rounded-xl bg-gold-metallic font-display text-sm font-bold tracking-[0.12em] uppercase cursor-pointer"
                >
                  {selectedDiscard.length === 0
                    ? 'Mantieni tutte (Servito)'
                    : `Cambia ${selectedDiscard.length} cart${selectedDiscard.length === 1 ? 'a' : 'e'}`}
                </button>
                {selectedDiscard.length > 0 && (
                  <button
                    type="button"
                    onClick={() => sendAction('draw', { discardCardIds: [] })}
                    className="w-full py-2.5 rounded-xl bg-[#101413] border border-[#C6A15B]/45 font-display text-xs font-semibold text-[#F3EBDD] uppercase cursor-pointer"
                  >
                    Mantieni tutte (Servito)
                  </button>
                )}
              </div>
            )}

            {/* Betting Action Buttons (Hold'em & Draw Bet Rounds) */}
            {!isDrawExchange && self.stack > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={!isMyTurn || !legal?.canFold}
                  onClick={() => sendAction('fold')}
                  className="min-h-[62px] rounded-xl bg-[#10181B] border border-[#C6A15B]/55 font-display text-xs font-bold tracking-[0.1em] uppercase text-[#F3EBDD] disabled:opacity-30 cursor-pointer active:scale-95 transition-transform"
                >
                  Passa
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn || (!legal?.canCheck && !legal?.canCall)}
                  onClick={() => sendAction(legal?.canCheck ? 'check' : 'call')}
                  className="min-h-[62px] rounded-xl bg-[#124938] border border-[#E5C785]/70 font-display text-xs font-bold tracking-[0.08em] uppercase text-[#F3EBDD] disabled:opacity-30 cursor-pointer active:scale-95 transition-transform flex flex-col items-center justify-center"
                >
                  <span>{legal?.canCheck ? 'Parola' : 'Chiama'}</span>
                  {legal?.canCall && (
                    <span className="text-[11px] font-bold text-[#F2D691] tabular-nums">
                      {formatChips(legal.callAmount)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn || (!legal?.canBet && !legal?.canRaise && !legal?.canAllIn)}
                  onClick={() => {
                    if (legal?.canBet || legal?.canRaise) {
                      setBetAmount(legal.minBetOrRaiseTo);
                      setRaiseOpen(true);
                    } else if (legal?.canAllIn) {
                      sendAction('allin');
                    }
                  }}
                  className="min-h-[62px] rounded-xl bg-gold-metallic font-display text-xs font-bold tracking-[0.1em] uppercase disabled:opacity-30 cursor-pointer active:scale-95 transition-transform flex flex-col items-center justify-center"
                >
                  <span>
                    {legal?.canBet ? 'Punta' : legal?.canRaise ? 'Rilancia' : 'All-In'}
                  </span>
                </button>
              </div>
            )}

            {/* Quiet fair-play note */}
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-[#C6A15B]/75">
              <ShieldCheck className="w-3 h-3" />
              <span>Carte private visibili solo sul tuo smartphone</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
