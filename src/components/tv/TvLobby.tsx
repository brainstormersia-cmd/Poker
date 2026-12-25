import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Bot, BookOpen, Check, Copy, Play, Settings2, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { formatChips } from '../../game/cards';
import type { ClientSnapshot, ClientToServerMessage, RoomConfig } from '../../game/types';
import { AvatarPortrait } from '../avatars/AvatarPortrait';
import { DealerCharacter } from '../table/DealerCharacter';

interface TvLobbyProps {
  snapshot: ClientSnapshot;
  send: (msg: ClientToServerMessage) => void;
  onOpenGuide: () => void;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TvLobby: React.FC<TvLobbyProps> = ({
  snapshot,
  send,
  onOpenGuide,
  onExit,
  muted,
  onToggleMute,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?join=${snapshot.code}`
      : `/?join=${snapshot.code}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 260,
      margin: 1,
      color: {
        dark: '#101413',
        light: '#F7F0E3',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(joinUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  const updateCfg = (patch: Partial<RoomConfig>) => {
    send({
      type: 'tv:update_config',
      roomCode: snapshot.code,
      config: patch,
    });
  };

  const maxSeats = snapshot.config.variant === 'draw' ? 6 : 10;
  const canStart = snapshot.players.length >= 2;
  const variantLabel =
    snapshot.config.variant === 'holdem' ? "Texas Hold'em No Limit" : 'Poker Classico (Five Card Draw)';
  const formatLabel =
    snapshot.config.format === 'cash'
      ? 'Partita Libera'
      : snapshot.config.format === 'turbo'
      ? 'Torneo Rapido'
      : 'Torneo';

  return (
    <div className="relative w-full min-h-screen club-wood-wall overflow-hidden flex flex-col justify-between text-[#F3EBDD]">
      {/* Warm brass wall sconces */}
      <div className="pointer-events-none fixed inset-0">
        <div
          className="absolute top-12 left-[14%] w-64 h-64 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #E5C785 0%, transparent 70%)' }}
        />
        <div
          className="absolute top-12 right-[14%] w-64 h-64 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #E5C785 0%, transparent 70%)' }}
        />
      </div>

      {/* Top compact TV header */}
      <div className="relative z-20 flex items-center justify-between px-6 lg:px-10 pt-4 pb-2">
        <button
          type="button"
          onClick={onExit}
          className="text-xs tracking-[0.2em] uppercase text-[#C6A15B]/85 hover:text-[#F3EBDD] transition-colors cursor-pointer"
        >
          ← Menu Principale
        </button>

        {/* Center Royal Emblem */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 220 34" className="h-7 w-auto">
            <path d="M98 11 L102 3 L106 8 L110 1 L114 8 L118 3 L122 11 Z" fill="#C6A15B" />
            <text
              x="110"
              y="30"
              textAnchor="middle"
              fontFamily="Cinzel, Georgia, serif"
              fontWeight="700"
              fontSize="20"
              letterSpacing="5"
              fill="#E5C785"
            >
              ROYAL TABLE
            </text>
          </svg>
          <span className="font-serif-luxury italic text-xs text-[#C6A15B] tracking-widest">
            Poker Night
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
            className="p-2.5 rounded-lg seat-plate text-[#E5C785] hover:border-[#E5C785] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg seat-plate text-xs text-[#F3EBDD] hover:border-[#E5C785] transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#C6A15B]" />
            Regole & Audio
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg seat-plate text-xs text-[#F3EBDD] hover:border-[#E5C785] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#C6A15B]" />
            Configura
          </button>
        </div>
      </div>

      {/* Center Hero Lobby Stage */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6 lg:px-12 py-2">
        <div className="text-center mb-4">
          <h1 className="font-display text-3xl lg:text-5xl font-bold tracking-[0.14em] text-[#E8CF96] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
            UNISCITI AL TAVOLO
          </h1>
          <div className="mt-1 text-xs uppercase tracking-[0.26em] text-[#C6A15B]">
            Stanza Privata · Fiches Virtuali · {snapshot.config.roomName}
          </div>
        </div>

        {/* 3-Column Stage: QR Plaque | Dealer | Match Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr_290px] items-center gap-6 max-w-[1380px] mx-auto w-full">
          {/* QR & Room Code Plaque */}
          <div className="bg-[#F5ECE0] text-[#1D1610] rounded-xl p-5 border-2 border-[#C6A15B] shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
            <div className="flex items-center gap-4">
              <div className="shrink-0 bg-white p-2 rounded-lg border border-[#C6A15B]/60 shadow-inner">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code per entrare nella stanza ${snapshot.code}`}
                    className="w-32 h-32 block"
                  />
                ) : (
                  <div className="w-32 h-32 flex items-center justify-center text-xs text-stone-500">
                    Caricamento...
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#6B5028] font-semibold">
                  Codice Stanza
                </div>
                <div
                  className="font-display text-5xl font-bold tracking-[0.08em] text-[#221810] tabular-nums leading-none my-1.5"
                  data-testid="room-code"
                >
                  {snapshot.code}
                </div>
                <p className="text-xs text-[#4A3B2C] leading-snug">
                  Scansiona con lo smartphone oppure apri il link di accesso.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#103D30] text-[#F3EBDD] text-[11px] font-medium hover:bg-[#175542] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3 h-3 text-[#E5C785]" /> : <Copy className="w-3 h-3 text-[#E5C785]" />}
                    {copied ? 'Copiato' : 'Copia link'}
                  </button>
                  <a
                    href={`/?join=${snapshot.code}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] underline text-[#6B5028] hover:text-[#221810] whitespace-nowrap"
                  >
                    Apri qui
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Center Croupier standing behind rail */}
          <div className="hidden lg:flex flex-col items-center justify-end relative">
            <DealerCharacter pose="idle" />
            <div className="w-[340px] h-8 -mt-5 rounded-full walnut-rail border border-[#C6A15B]/50 flex items-center justify-center shadow-2xl">
              <div className="w-[260px] h-2 rounded-full bg-[#103D30]/90 border border-[#C6A15B]/40" />
            </div>
          </div>

          {/* Right Summary Card */}
          <div className="gold-banner rounded-xl p-5 space-y-3">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#C6A15B] font-semibold">
              Impostazioni Tavolo
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-2 border-b border-[#C6A15B]/15 pb-1.5">
                <span className="text-[#F3EBDD]/70">Variante</span>
                <span className="font-semibold text-[#F3EBDD] text-right">
                  {snapshot.config.variant === 'holdem' ? "Texas Hold'em" : 'Five Card Draw'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#C6A15B]/15 pb-1.5">
                <span className="text-[#F3EBDD]/70">Formato</span>
                <span className="font-semibold text-[#F3EBDD]">{formatLabel}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#C6A15B]/15 pb-1.5">
                <span className="text-[#F3EBDD]/70">Giocatori</span>
                <span className="font-semibold text-[#E5C785] tabular-nums">
                  {snapshot.players.length} / {maxSeats}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#C6A15B]/15 pb-1.5">
                <span className="text-[#F3EBDD]/70">Fiches iniziali</span>
                <span className="font-semibold text-[#F3EBDD] tabular-nums">
                  {formatChips(snapshot.config.startingChips)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#F3EBDD]/70">
                  {snapshot.config.variant === 'holdem' ? 'Bui' : 'Ante'}
                </span>
                <span className="font-semibold text-[#F3EBDD] tabular-nums">
                  {snapshot.config.variant === 'holdem'
                    ? `${formatChips(snapshot.config.smallBlind)} / ${formatChips(snapshot.config.bigBlind)}`
                    : formatChips(snapshot.config.ante || snapshot.config.smallBlind)}
                </span>
              </div>
            </div>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => send({ type: 'tv:add_bot', roomCode: snapshot.code })}
                disabled={snapshot.players.length >= maxSeats}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#103D30] border border-[#C6A15B]/55 text-xs font-semibold text-[#F3EBDD] hover:bg-[#175542] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-3.5 h-3.5 text-[#E5C785]" />
                + Aggiungi Bot
              </button>
              <button
                type="button"
                onClick={() =>
                  updateCfg({
                    variant: snapshot.config.variant === 'holdem' ? 'draw' : 'holdem',
                  })
                }
                disabled={snapshot.config.variant === 'holdem' && snapshot.players.length > 6}
                title="Cambia variante di poker"
                className="px-3 py-2 rounded-lg bg-[#101413]/70 border border-[#C6A15B]/45 text-[11px] font-medium text-[#E5C785] hover:border-[#E5C785] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                {snapshot.config.variant === 'holdem' ? 'Passa a Draw' : "Passa a Hold'em"}
              </button>
            </div>
          </div>
        </div>

        {/* Connected Players Medallion Strip */}
        <div className="mt-6 max-w-[1380px] mx-auto w-full">
          <div className="walnut-rail rounded-2xl p-4 border border-[#C6A15B]/45">
            <div className="poker-felt-surface rounded-xl px-5 py-4 border border-[#C6A15B]/25">
              {snapshot.players.length === 0 ? (
                <div className="py-5 text-center">
                  <p className="font-serif-luxury text-xl text-[#F3EBDD]/90">
                    In attesa dei giocatori al tavolo…
                  </p>
                  <p className="text-xs text-[#C6A15B]/85 mt-1">
                    Scansiona il QR code con il telefono oppure aggiungi giocatori AI per iniziare subito.
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-5 lg:gap-7">
                  {snapshot.players.map((p) => (
                    <div key={p.id} className="group relative flex flex-col items-center w-[108px]">
                      <div className="relative">
                        <AvatarPortrait
                          avatarId={p.avatarId}
                          size={74}
                          className="ring-2 ring-[#C6A15B] shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
                        />
                        {p.isBot && (
                          <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded bg-[#101413] border border-[#C6A15B] text-[9px] font-semibold text-[#E5C785] uppercase tracking-wider">
                            AI
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            send({ type: 'tv:remove_player', roomCode: snapshot.code, playerId: p.id })
                          }
                          aria-label={`Rimuovi ${p.name}`}
                          className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 focus:opacity-100 w-6 h-6 rounded-full bg-[#8B2626] border border-[#F3EBDD]/70 flex items-center justify-center text-[#F3EBDD] transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="mt-2 font-display text-sm font-semibold text-[#F3EBDD] truncate max-w-full">
                        {p.name}
                      </span>
                      <span className="text-[11px] text-[#C6A15B]">
                        {p.isHost ? 'Host · ' : ''}
                        {p.connected ? (p.ready ? 'Pronto' : 'Connesso') : 'Disconnesso'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-6 lg:px-12 pb-5 pt-2">
        <div className="text-xs text-[#F3EBDD]/75">
          {snapshot.players.length} {snapshot.players.length === 1 ? 'giocatore' : 'giocatori'} al tavolo ·{' '}
          <span className="text-[#C6A15B]">{variantLabel}</span>
          {!canStart && ' · Aggiungi almeno 2 giocatori per iniziare'}
        </div>

        <button
          type="button"
          data-start="true"
          disabled={!canStart}
          onClick={() => send({ type: 'tv:start_game', roomCode: snapshot.code })}
          className="bg-gold-metallic px-9 py-3.5 rounded-xl font-display text-base font-bold tracking-[0.14em] uppercase flex items-center gap-2.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          <Play className="w-5 h-5 fill-current" />
          Inizia Partita
        </button>
      </div>

      {/* Host Settings Slide-Over Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-end p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto gold-banner rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#C6A15B]/25 pb-3">
              <h2 className="font-display text-xl font-bold text-[#E5C785] tracking-wider">
                Configura Partita
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Chiudi impostazioni"
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#F3EBDD] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <label className="block">
                <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Nome Partita</span>
                <input
                  type="text"
                  value={snapshot.config.roomName}
                  onChange={(e) => updateCfg({ roomName: e.target.value.slice(0, 36) })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD]"
                />
              </label>

              <div>
                <span className="text-xs text-[#C6A15B] uppercase tracking-wider block mb-1.5">Variante di Poker</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'holdem', label: "Texas Hold'em (2–10)" },
                    { id: 'draw', label: 'Five Card Draw (2–6)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateCfg({ variant: opt.id as RoomConfig['variant'] })}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        snapshot.config.variant === opt.id
                          ? 'bg-gold-metallic border-[#E5C785]'
                          : 'bg-[#071D17] border-[#C6A15B]/35 text-[#F3EBDD]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs text-[#C6A15B] uppercase tracking-wider block mb-1.5">Formato</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'cash', label: 'Libera' },
                    { id: 'tournament', label: 'Torneo' },
                    { id: 'turbo', label: 'Rapido' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateCfg({ format: opt.id as RoomConfig['format'] })}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        snapshot.config.format === opt.id
                          ? 'bg-gold-metallic border-[#E5C785]'
                          : 'bg-[#071D17] border-[#C6A15B]/35 text-[#F3EBDD]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Fiches iniziali</span>
                  <select
                    value={snapshot.config.startingChips}
                    onChange={(e) => updateCfg({ startingChips: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD]"
                  >
                    <option value={1000}>1.000</option>
                    <option value={2500}>2.500</option>
                    <option value={5000}>5.000</option>
                    <option value={10000}>10.000</option>
                    <option value={25000}>25.000</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Timer turno</span>
                  <select
                    value={snapshot.config.turnSeconds}
                    onChange={(e) => updateCfg({ turnSeconds: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD]"
                  >
                    <option value={15}>15 secondi</option>
                    <option value={20}>20 secondi</option>
                    <option value={30}>30 secondi</option>
                    <option value={45}>45 secondi</option>
                    <option value={60}>60 secondi</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Small Blind</span>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={snapshot.config.smallBlind}
                    onChange={(e) => {
                      const sb = Math.max(5, Number(e.target.value) || 25);
                      updateCfg({ smallBlind: sb, bigBlind: sb * 2 });
                    }}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD] tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Big Blind</span>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={snapshot.config.bigBlind}
                    onChange={(e) => updateCfg({ bigBlind: Math.max(10, Number(e.target.value) || 50) })}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD] tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Ante</span>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={snapshot.config.ante}
                    onChange={(e) => updateCfg({ ante: Math.max(0, Number(e.target.value) || 0) })}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD] tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Aumento Bui</span>
                  <select
                    value={snapshot.config.blindSpeed}
                    onChange={(e) => updateCfg({ blindSpeed: e.target.value as RoomConfig['blindSpeed'] })}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD]"
                  >
                    <option value="slow">Lento (10 mani)</option>
                    <option value="normal">Normale (6 mani)</option>
                    <option value="fast">Veloce (4 mani)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-[#C6A15B] uppercase tracking-wider">Velocità Animazioni</span>
                  <select
                    value={snapshot.config.animationSpeed}
                    onChange={(e) => updateCfg({ animationSpeed: e.target.value as RoomConfig['animationSpeed'] })}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#071D17] border border-[#C6A15B]/45 text-[#F3EBDD]"
                  >
                    <option value="normal">Cinematografica</option>
                    <option value="fast">Veloce</option>
                    <option value="instant">Istantanea</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center justify-between py-2 border-t border-[#C6A15B]/20 cursor-pointer">
                <div>
                  <div className="font-semibold text-[#F3EBDD]">Modalità Principianti</div>
                  <div className="text-xs text-[#F3EBDD]/65">Mostra suggerimenti contestuali sugli smartphone</div>
                </div>
                <input
                  type="checkbox"
                  checked={snapshot.config.beginnerMode}
                  onChange={(e) => updateCfg({ beginnerMode: e.target.checked })}
                  className="w-5 h-5 accent-[#C6A15B]"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="w-full py-2.5 rounded-xl bg-gold-metallic font-display font-bold text-sm tracking-wider uppercase cursor-pointer"
            >
              Conferma
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
