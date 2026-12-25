import { createDeck, formatChips, shuffleDeck } from './cards';
import { compareEvaluations, describeHandHint, evaluateBestHand } from './evaluator';
import { buildPots, getTotalPot } from './pots';
import {
  AVATARS,
  BLIND_LEVELS,
  BOT_NAMES,
  DEFAULT_CONFIG,
  type ClientActionPayload,
  type ClientSnapshot,
  type DealerPose,
  type LegalActions,
  type PlayerState,
  type PublicPlayerView,
  type RoomConfig,
  type RoomState,
  type ShowdownSummary,
  type ShowdownWinner,
  type TableEvent,
  type VoiceCue,
} from './types';

function makeToken(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function makeId(prefix = 'p'): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function createRoomState(code: string, configOverrides?: Partial<RoomConfig>): RoomState {
  const config: RoomConfig = {
    ...DEFAULT_CONFIG,
    ...configOverrides,
  };
  if (config.variant === 'draw' && config.maxPlayers > 6) {
    config.maxPlayers = 6;
  }
  return {
    code: code.toUpperCase(),
    status: 'lobby',
    config,
    players: [],
    dealerSeatIndex: 0,
    sbPlayerId: null,
    bbPlayerId: null,
    phase: 'idle',
    dealerPose: 'idle',
    handNumber: 0,
    blindLevel: 0,
    handsAtCurrentLevel: 0,
    deck: [],
    discardPile: [],
    communityCards: [],
    pots: [],
    totalPot: 0,
    currentBet: 0,
    lastRaiseSize: config.bigBlind,
    activePlayerId: null,
    turnDeadline: null,
    turnDurationMs: config.turnSeconds * 1000,
    allInRunout: false,
    showdown: null,
    nextHandAt: null,
    tournamentWinnerId: null,
    eventSeq: 0,
    lastEvent: null,
    recentEvents: [],
    voiceCue: null,
    handActionSeq: 0,
    minFullRaiseTo: config.bigBlind,
    actedSinceLastFullRaise: [],
    deckReshuffledCount: 0,
    totalChipsInPlay: 0,
  };
}

function pushEvent(
  state: RoomState,
  type: TableEvent['type'],
  message: string,
  extra?: { playerId?: string; amount?: number },
  now = Date.now()
): void {
  state.eventSeq += 1;
  const ev: TableEvent = {
    id: state.eventSeq,
    type,
    message,
    playerId: extra?.playerId,
    amount: extra?.amount,
    timestamp: now,
  };
  state.lastEvent = ev;
  state.recentEvents = [...state.recentEvents.slice(-14), ev];
}

function setVoiceCue(state: RoomState, text: string, tone: VoiceCue['tone'] = 'neutral'): void {
  state.voiceCue = {
    id: state.eventSeq + Math.floor(Math.random() * 1000) + 1,
    text,
    tone,
  };
}

function sortedPlayersBySeat(players: PlayerState[]): PlayerState[] {
  return players.slice().sort((a, b) => a.seatIndex - b.seatIndex);
}

function findNextFreeSeat(state: RoomState): number {
  const max = state.config.variant === 'draw' ? Math.min(state.config.maxPlayers, 6) : Math.min(state.config.maxPlayers, 10);
  const taken = new Set(state.players.map((p) => p.seatIndex));
  for (let i = 0; i < max; i++) {
    if (!taken.has(i)) return i;
  }
  return -1;
}

export function addPlayer(
  state: RoomState,
  opts: { name: string; avatarId: string; isBot?: boolean; sessionToken?: string }
): { player?: PlayerState; error?: string; reconnected?: boolean } {
  const cleanName = opts.name.trim().slice(0, 18);
  if (!cleanName) return { error: 'Inserisci un nome valido.' };

  // Reconnect by sessionToken
  if (opts.sessionToken) {
    const existing = state.players.find((p) => p.sessionToken === opts.sessionToken);
    if (existing) {
      existing.connected = true;
      if (state.status === 'lobby') {
        existing.name = cleanName;
        if (AVATARS.some((a) => a.id === opts.avatarId)) existing.avatarId = opts.avatarId;
      }
      return { player: existing, reconnected: true };
    }
  }

  if (state.status !== 'lobby') {
    return { error: 'La partita è già iniziata. Attendi la prossima stanza.' };
  }

  const seat = findNextFreeSeat(state);
  if (seat === -1) {
    const cap = state.config.variant === 'draw' ? 6 : 10;
    return { error: `Tavolo al completo (massimo ${cap} giocatori per questa variante).` };
  }

  const validAvatar = AVATARS.some((a) => a.id === opts.avatarId)
    ? opts.avatarId
    : AVATARS[state.players.length % AVATARS.length].id;

  const isFirstHuman = !opts.isBot && !state.players.some((p) => !p.isBot);
  const player: PlayerState = {
    id: makeId(opts.isBot ? 'bot' : 'usr'),
    sessionToken: makeToken(),
    name: cleanName,
    avatarId: validAvatar,
    seatIndex: seat,
    isHost: isFirstHuman,
    isBot: Boolean(opts.isBot),
    connected: true,
    ready: Boolean(opts.isBot) || isFirstHuman,
    stack: state.config.startingChips,
    holeCards: [],
    currentBet: 0,
    totalCommitted: 0,
    folded: false,
    allIn: false,
    eliminated: false,
    hasActedThisStreet: false,
    lastActionLabel: opts.isBot ? 'Pronto (AI)' : 'Connesso',
    lastActionType: null,
    discardedCount: 0,
    hasDrawn: false,
    stoodPat: false,
    handsWon: 0,
    biggestPotWon: 0,
    rebuyCount: 0,
  };

  state.players.push(player);
  state.totalChipsInPlay = state.players.reduce((s, p) => s + p.stack + p.totalCommitted, 0);
  return { player };
}

export function addBot(state: RoomState): { player?: PlayerState; error?: string } {
  const usedNames = new Set(state.players.map((p) => p.name.toLowerCase()));
  const usedAvatars = new Set(state.players.map((p) => p.avatarId));
  const name = BOT_NAMES.find((n) => !usedNames.has(n.toLowerCase())) ?? `Bot ${state.players.length + 1}`;
  const avatar = AVATARS.find((a) => !usedAvatars.has(a.id)) ?? AVATARS[state.players.length % AVATARS.length];
  return addPlayer(state, { name, avatarId: avatar.id, isBot: true });
}

export function removePlayer(state: RoomState, playerId: string): boolean {
  if (state.status !== 'lobby') return false;
  const idx = state.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return false;
  const [removed] = state.players.splice(idx, 1);
  if (removed.isHost) {
    const nextHuman = state.players.find((p) => !p.isBot);
    if (nextHuman) nextHuman.isHost = true;
  }
  state.totalChipsInPlay = state.players.reduce((s, p) => s + p.stack + p.totalCommitted, 0);
  return true;
}

export function updateConfig(state: RoomState, overrides: Partial<RoomConfig>): { error?: string } {
  if (state.status !== 'lobby') {
    return { error: 'La configurazione si modifica solo in lobby.' };
  }
  const next: RoomConfig = {
    ...state.config,
    ...overrides,
  };
  next.startingChips = Math.max(500, Math.min(100000, Math.round(next.startingChips)));
  next.smallBlind = Math.max(5, Math.min(Math.floor(next.startingChips / 4), Math.round(next.smallBlind)));
  next.bigBlind = Math.max(next.smallBlind * 2, Math.min(Math.floor(next.startingChips / 2), Math.round(next.bigBlind)));
  next.ante = Math.max(0, Math.min(next.bigBlind, Math.round(next.ante)));
  next.turnSeconds = Math.max(10, Math.min(90, Math.round(next.turnSeconds)));
  next.maxPlayers = next.variant === 'draw' ? 6 : 10;

  if (next.variant === 'draw' && state.players.length > 6) {
    return { error: 'Five Card Draw supporta massimo 6 giocatori.' };
  }

  state.config = next;
  // Reassign clean seat indices if needed & sync starting stack
  sortedPlayersBySeat(state.players).forEach((p, idx) => {
    p.seatIndex = idx;
    p.stack = next.startingChips;
  });
  state.lastRaiseSize = next.bigBlind;
  state.totalChipsInPlay = state.players.reduce((s, p) => s + p.stack, 0);
  return {};
}

export function setPlayerReady(state: RoomState, playerId: string, ready: boolean): void {
  const p = state.players.find((pl) => pl.id === playerId);
  if (p) {
    p.ready = ready;
    p.lastActionLabel = ready ? 'Pronto' : 'In attesa';
  }
}

export function rebuyPlayer(state: RoomState, playerId: string): { error?: string } {
  if (state.config.format !== 'cash') {
    return { error: 'La ricarica fiches è disponibile solo in Partita Libera.' };
  }
  const p = state.players.find((pl) => pl.id === playerId);
  if (!p) return { error: 'Giocatore non trovato.' };
  if (p.stack > 0) return { error: 'Puoi ricaricare solo quando resti senza fiches.' };

  p.stack = state.config.startingChips;
  p.eliminated = false;
  p.rebuyCount += 1;
  p.lastActionLabel = 'Ricarica effettuata';
  state.totalChipsInPlay += state.config.startingChips;
  pushEvent(state, 'rebuy', `${p.name} ricarica ${formatChips(state.config.startingChips)} fiches`, {
    playerId: p.id,
    amount: state.config.startingChips,
  });
  return {};
}

function getEligiblePlayers(state: RoomState): PlayerState[] {
  return sortedPlayersBySeat(state.players).filter((p) => !p.eliminated && p.stack > 0);
}

function getNextSeatPlayer(
  state: RoomState,
  fromSeatIndex: number,
  predicate: (p: PlayerState) => boolean
): PlayerState | null {
  const ordered = sortedPlayersBySeat(state.players);
  if (ordered.length === 0) return null;

  // Find players strictly after fromSeatIndex, then wrap
  const after = ordered.filter((p) => p.seatIndex > fromSeatIndex);
  const before = ordered.filter((p) => p.seatIndex <= fromSeatIndex);
  const rotated = [...after, ...before];
  return rotated.find(predicate) ?? null;
}

function postChips(player: PlayerState, desired: number): number {
  const actual = Math.max(0, Math.min(player.stack, desired));
  player.stack -= actual;
  player.currentBet += actual;
  player.totalCommitted += actual;
  if (player.stack === 0) {
    player.allIn = true;
  }
  return actual;
}

function syncPots(state: RoomState): void {
  state.pots = buildPots(state.players);
  state.totalPot = getTotalPot(state.players);
}

function drawOneFromDeck(state: RoomState): ReturnType<typeof createDeck>[number] {
  if (state.deck.length === 0) {
    if (state.discardPile.length === 0) {
      throw new Error('Deck exhausted with no discard pile available.');
    }
    state.deck = shuffleDeck(state.discardPile);
    state.discardPile = [];
    state.deckReshuffledCount += 1;
  }
  return state.deck.pop()!;
}

function maybeEscalateBlinds(state: RoomState): void {
  if (state.config.format === 'cash') return;
  const handsPerLevel = state.config.format === 'turbo' ? 3 : state.config.blindSpeed === 'fast' ? 4 : state.config.blindSpeed === 'slow' ? 10 : 6;
  state.handsAtCurrentLevel += 1;
  if (state.handsAtCurrentLevel >= handsPerLevel) {
    state.handsAtCurrentLevel = 0;
    const nextLevel = Math.min(BLIND_LEVELS.length - 1, state.blindLevel + 1);
    if (nextLevel > state.blindLevel) {
      state.blindLevel = nextLevel;
      const lvl = BLIND_LEVELS[nextLevel];
      // Scale relative to starting ratio if user chose big starting stack
      const scale = Math.max(1, Math.round(state.config.bigBlind / 50));
      state.config.smallBlind = lvl.sb * scale;
      state.config.bigBlind = lvl.bb * scale;
      state.config.ante = lvl.ante * scale;
      pushEvent(
        state,
        'blind_up',
        `Bui aumentati a ${formatChips(state.config.smallBlind)} / ${formatChips(state.config.bigBlind)}`
      );
      setVoiceCue(state, `I bui salgono a ${state.config.smallBlind} e ${state.config.bigBlind}.`, 'dramatic');
    }
  }
}

export function startHand(state: RoomState, now = Date.now()): { error?: string } {
  const contenders = getEligiblePlayers(state);
  if (contenders.length < 2) {
    if (contenders.length === 1 && state.handNumber > 0 && state.config.format !== 'cash') {
      state.status = 'tournament_over';
      state.tournamentWinnerId = contenders[0].id;
      state.activePlayerId = null;
      state.turnDeadline = null;
      state.dealerPose = 'awarding';
      pushEvent(state, 'tournament_over', `${contenders[0].name} vince il torneo!`, { playerId: contenders[0].id });
      setVoiceCue(state, `Complimenti a ${contenders[0].name}, vincitore del Royal Table!`, 'victory');
      return {};
    }
    return { error: 'Servono almeno 2 giocatori con fiches per iniziare la mano.' };
  }

  state.status = 'playing';
  state.showdown = null;
  state.nextHandAt = null;
  state.allInRunout = false;
  state.communityCards = [];
  state.discardPile = [];
  state.handNumber += 1;
  state.handActionSeq = 0;
  state.actedSinceLastFullRaise = [];
  state.sbPlayerId = null;
  state.bbPlayerId = null;

  if (state.handNumber > 1) {
    maybeEscalateBlinds(state);
  }

  // Rotate dealer button to next eligible player
  if (state.handNumber === 1) {
    state.dealerSeatIndex = contenders[0].seatIndex;
  } else {
    const nextDealer = getNextSeatPlayer(state, state.dealerSeatIndex, (p) => !p.eliminated && p.stack > 0);
    state.dealerSeatIndex = nextDealer ? nextDealer.seatIndex : contenders[0].seatIndex;
  }

  // Reset per-hand player fields
  for (const p of state.players) {
    p.holeCards = [];
    p.currentBet = 0;
    p.totalCommitted = 0;
    p.folded = p.eliminated || p.stack <= 0;
    p.allIn = false;
    p.hasActedThisStreet = false;
    p.lastActionLabel = p.eliminated ? 'Eliminato' : p.stack <= 0 ? 'Senza fiches' : '';
    p.lastActionType = null;
    p.discardedCount = 0;
    p.hasDrawn = false;
    p.stoodPat = false;
  }

  // Fresh CSPRNG Fisher-Yates deck
  state.deck = shuffleDeck(createDeck());
  state.currentBet = 0;
  state.lastRaiseSize = state.config.bigBlind;
  state.minFullRaiseTo = state.config.bigBlind;
  state.dealerPose = 'dealing';

  if (state.config.variant === 'holdem') {
    const dealer = state.players.find((p) => p.seatIndex === state.dealerSeatIndex)!;
    // Heads-up rule: Dealer is Small Blind and acts FIRST preflop
    const isHeadsUp = contenders.length === 2;
    const sbPlayer = isHeadsUp
      ? dealer
      : getNextSeatPlayer(state, dealer.seatIndex, (p) => !p.folded)!;
    const bbPlayer = getNextSeatPlayer(state, sbPlayer.seatIndex, (p) => !p.folded)!;

    state.sbPlayerId = sbPlayer.id;
    state.bbPlayerId = bbPlayer.id;

    // Post optional ante (tournament escalation)
    if (state.config.ante > 0 && state.config.format !== 'cash') {
      for (const p of contenders) {
        const paid = postChips(p, state.config.ante);
        p.currentBet = 0; // antes don't count toward street bet call requirement
        if (paid > 0) p.lastActionLabel = `Ante ${formatChips(paid)}`;
      }
    }

    const sbPaid = postChips(sbPlayer, state.config.smallBlind);
    sbPlayer.lastActionLabel = `SB ${formatChips(sbPaid)}`;
    const bbPaid = postChips(bbPlayer, state.config.bigBlind);
    bbPlayer.lastActionLabel = `BB ${formatChips(bbPaid)}`;

    state.currentBet = Math.max(sbPlayer.currentBet, bbPlayer.currentBet);
    state.lastRaiseSize = state.config.bigBlind;
    state.minFullRaiseTo = state.currentBet + state.lastRaiseSize;

    // Deal 2 cards clockwise starting after dealer (one card at a time)
    for (let r = 0; r < 2; r++) {
      let cur = getNextSeatPlayer(state, dealer.seatIndex, (p) => !p.folded);
      for (let i = 0; i < contenders.length && cur; i++) {
        cur.holeCards.push(drawOneFromDeck(state));
        cur = getNextSeatPlayer(state, cur.seatIndex, (p) => !p.folded);
      }
    }

    state.phase = 'preflop';
    syncPots(state);

    // First to act preflop: SB in heads-up, UTG (left of BB) in 3+ players
    const firstToAct = isHeadsUp
      ? sbPlayer
      : getNextSeatPlayer(state, bbPlayer.seatIndex, (p) => !p.folded && !p.allIn);

    setActivePlayer(state, firstToAct && !firstToAct.allIn ? firstToAct.id : null, now);
    pushEvent(state, 'deal', `Mano #${state.handNumber} — Texas Hold'em`);
    setVoiceCue(
      state,
      state.handNumber === 1
        ? `Benvenuti al Royal Table. Le carte sono servite.`
        : `Mano ${state.handNumber}. Le carte sono servite.`
    );

    if (!state.activePlayerId) {
      advanceStreetOrRunout(state, now);
    }
  } else {
    // Five Card Draw: ante only before first betting round
    const anteAmt = Math.max(5, state.config.ante || state.config.smallBlind);
    for (const p of contenders) {
      const paid = postChips(p, anteAmt);
      p.currentBet = 0; // ante goes straight into pot
      p.lastActionLabel = `Ante ${formatChips(paid)}`;
    }
    state.currentBet = 0;
    state.lastRaiseSize = Math.max(state.config.bigBlind, anteAmt * 2);
    state.minFullRaiseTo = state.lastRaiseSize;

    const dealer = state.players.find((p) => p.seatIndex === state.dealerSeatIndex)!;
    // Deal 5 private cards each
    for (let r = 0; r < 5; r++) {
      let cur = getNextSeatPlayer(state, dealer.seatIndex, (p) => !p.folded);
      for (let i = 0; i < contenders.length && cur; i++) {
        cur.holeCards.push(drawOneFromDeck(state));
        cur = getNextSeatPlayer(state, cur.seatIndex, (p) => !p.folded);
      }
    }

    state.phase = 'draw_bet1';
    syncPots(state);
    const firstToAct = getNextSeatPlayer(state, dealer.seatIndex, (p) => !p.folded && !p.allIn);
    setActivePlayer(state, firstToAct?.id ?? null, now);
    pushEvent(state, 'deal', `Mano #${state.handNumber} — Poker Classico (Five Card Draw)`);
    setVoiceCue(state, `Mano ${state.handNumber}. Five Card Draw: le carte sono servite.`);

    if (!state.activePlayerId) {
      advanceStreetOrRunout(state, now);
    }
  }

  return {};
}

function setActivePlayer(state: RoomState, playerId: string | null, now = Date.now()): void {
  state.activePlayerId = playerId;
  state.turnDurationMs = state.config.turnSeconds * 1000;
  state.turnDeadline = playerId ? now + state.turnDurationMs : null;
}

export function getLegalActions(state: RoomState, playerId: string): LegalActions | null {
  if (state.status !== 'playing' || state.activePlayerId !== playerId) return null;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.folded || player.allIn || player.eliminated) return null;

  if (state.phase === 'draw_exchange') {
    return {
      canFold: false,
      canCheck: false,
      canCall: false,
      callAmount: 0,
      canBet: false,
      canRaise: false,
      minBetOrRaiseTo: 0,
      maxBetOrRaiseTo: 0,
      halfPotTo: 0,
      fullPotTo: 0,
      canAllIn: false,
      allInTo: 0,
      canDraw: true,
      maxDiscard: 5,
    };
  }

  const callAmount = Math.max(0, state.currentBet - player.currentBet);
  const canCheck = callAmount === 0;
  const canCall = callAmount > 0 && player.stack > 0;
  const maxTotal = player.currentBet + player.stack;
  const canReopen = !state.actedSinceLastFullRaise.includes(player.id) || state.currentBet === 0 || !player.hasActedThisStreet;

  const isBet = state.currentBet === 0;
  const minTarget = isBet
    ? Math.max(state.config.bigBlind, state.lastRaiseSize)
    : state.currentBet + state.lastRaiseSize;

  const canBetOrRaise =
    player.stack > callAmount &&
    canReopen &&
    (maxTotal >= minTarget || maxTotal > state.currentBet);

  const effectiveMin = Math.min(maxTotal, minTarget);
  const potAfterCall = state.totalPot + Math.min(callAmount, player.stack);
  const halfPotTo = Math.min(maxTotal, Math.max(effectiveMin, state.currentBet + Math.round(potAfterCall * 0.5)));
  const fullPotTo = Math.min(maxTotal, Math.max(effectiveMin, state.currentBet + potAfterCall));

  return {
    canFold: !canCheck, // Allow folding anytime if facing a bet; disallow silly free-folds when check is available
    canCheck,
    canCall,
    callAmount: Math.min(callAmount, player.stack),
    canBet: isBet && canBetOrRaise,
    canRaise: !isBet && canBetOrRaise,
    minBetOrRaiseTo: effectiveMin,
    maxBetOrRaiseTo: maxTotal,
    halfPotTo,
    fullPotTo,
    canAllIn: player.stack > 0,
    allInTo: maxTotal,
    canDraw: false,
    maxDiscard: 0,
  };
}

export function applyPlayerAction(
  state: RoomState,
  playerId: string,
  action: ClientActionPayload,
  now = Date.now()
): { error?: string; needsRunoutStep?: boolean; completedHand?: boolean } {
  const legal = getLegalActions(state, playerId);
  if (!legal) {
    return { error: 'Non è il tuo turno o l\'azione non è consentita.' };
  }
  const player = state.players.find((p) => p.id === playerId)!;
  state.handActionSeq += 1;

  // Five Card Draw Exchange
  if (state.phase === 'draw_exchange') {
    if (action.type !== 'draw') {
      return { error: 'Seleziona le carte da cambiare o mantieni tutte.' };
    }
    const reqIds = Array.from(new Set(action.discardCardIds ?? []));
    const ownedIds = new Set(player.holeCards.map((c) => c.id));
    for (const id of reqIds) {
      if (!ownedIds.has(id)) {
        return { error: 'Carta da cambiare non valida.' };
      }
    }
    const keepCards = player.holeCards.filter((c) => !reqIds.includes(c.id));
    const discarded = player.holeCards.filter((c) => reqIds.includes(c.id));
    state.discardPile.push(...discarded);

    const replacements = [];
    for (let i = 0; i < discarded.length; i++) {
      replacements.push(drawOneFromDeck(state));
    }
    player.holeCards = [...keepCards, ...replacements];
    player.discardedCount = discarded.length;
    player.hasDrawn = true;
    player.stoodPat = discarded.length === 0;
    player.lastActionType = 'draw';
    player.lastActionLabel =
      discarded.length === 0
        ? 'Servito'
        : discarded.length === 1
        ? 'Cambia 1 carta'
        : `Cambia ${discarded.length} carte`;

    state.dealerPose = 'drawing';
    pushEvent(state, 'draw', `${player.name}: ${player.lastActionLabel}`, {
      playerId: player.id,
      amount: discarded.length,
    }, now);

    // Move to next player who hasn't drawn yet
    const nextDrawer = getNextSeatPlayer(state, player.seatIndex, (p) => !p.folded && !p.hasDrawn);
    if (nextDrawer) {
      setActivePlayer(state, nextDrawer.id, now);
      return {};
    }

    // Everyone has drawn -> proceed to second betting round
    beginNextBettingStreet(state, 'draw_bet2', now);
    if (!state.activePlayerId) {
      resolveShowdown(state, now);
      return { completedHand: true };
    }
    return {};
  }

  // Betting actions
  switch (action.type) {
    case 'fold': {
      if (!legal.canFold && !legal.canCheck) return { error: 'Azione fold non consentita.' };
      player.folded = true;
      player.hasActedThisStreet = true;
      player.lastActionType = 'fold';
      player.lastActionLabel = 'Passato';
      state.dealerPose = 'collecting';
      pushEvent(state, 'fold', `${player.name} passa`, { playerId: player.id }, now);
      break;
    }

    case 'check': {
      if (!legal.canCheck) return { error: 'Impossibile fare check: devi chiamare o rilanciare.' };
      player.hasActedThisStreet = true;
      player.lastActionType = 'check';
      player.lastActionLabel = 'Parola';
      state.actedSinceLastFullRaise.push(player.id);
      pushEvent(state, 'check', `${player.name} passa parola`, { playerId: player.id }, now);
      break;
    }

    case 'call': {
      if (!legal.canCall) return { error: 'Nessuna puntata da chiamare.' };
      const needed = state.currentBet - player.currentBet;
      const paid = postChips(player, needed);
      player.hasActedThisStreet = true;
      player.lastActionType = player.allIn ? 'allin' : 'call';
      player.lastActionLabel = player.allIn ? `All-in ${formatChips(paid)}` : `Chiama ${formatChips(paid)}`;
      state.actedSinceLastFullRaise.push(player.id);
      pushEvent(
        state,
        player.allIn ? 'allin' : 'call',
        player.allIn ? `${player.name} va All-in!` : `${player.name} chiama ${formatChips(paid)}`,
        { playerId: player.id, amount: paid },
        now
      );
      if (player.allIn) setVoiceCue(state, `All-in per ${player.name}.`, 'dramatic');
      break;
    }

    case 'bet':
    case 'raise': {
      const target = Math.round(action.amount ?? 0);
      if (action.type === 'bet' && !legal.canBet) return { error: 'Puntata non consentita.' };
      if (action.type === 'raise' && !legal.canRaise) return { error: 'Rilancio non consentito.' };
      if (target < legal.minBetOrRaiseTo || target > legal.maxBetOrRaiseTo) {
        return {
          error: `Importo non valido (min ${formatChips(legal.minBetOrRaiseTo)}, max ${formatChips(legal.maxBetOrRaiseTo)}).`,
        };
      }
      const prevBet = state.currentBet;
      const added = target - player.currentBet;
      postChips(player, added);
      const raiseDelta = player.currentBet - prevBet;
      const isFullRaise = prevBet === 0 ? player.currentBet >= state.config.bigBlind : raiseDelta >= state.lastRaiseSize;

      state.currentBet = Math.max(state.currentBet, player.currentBet);
      if (isFullRaise) {
        state.lastRaiseSize = prevBet === 0 ? state.currentBet : raiseDelta;
        state.minFullRaiseTo = state.currentBet + state.lastRaiseSize;
        state.actedSinceLastFullRaise = [player.id];
        for (const other of state.players) {
          if (other.id !== player.id && !other.folded && !other.allIn) {
            other.hasActedThisStreet = false;
          }
        }
      } else {
        state.actedSinceLastFullRaise.push(player.id);
      }

      player.hasActedThisStreet = true;
      player.lastActionType = player.allIn ? 'allin' : action.type;
      player.lastActionLabel = player.allIn
        ? `All-in ${formatChips(player.currentBet)}`
        : action.type === 'bet'
        ? `Punta ${formatChips(player.currentBet)}`
        : `Rilancia ${formatChips(player.currentBet)}`;

      pushEvent(
        state,
        player.allIn ? 'allin' : action.type,
        player.allIn
          ? `${player.name} va All-in a ${formatChips(player.currentBet)}!`
          : `${player.name} ${action.type === 'bet' ? 'punta' : 'rilancia a'} ${formatChips(player.currentBet)}`,
        { playerId: player.id, amount: player.currentBet },
        now
      );
      setVoiceCue(
        state,
        player.allIn ? `All-in di ${player.name}!` : `Rilancio a ${player.currentBet}.`,
        player.allIn ? 'dramatic' : 'neutral'
      );
      break;
    }

    case 'allin': {
      if (!legal.canAllIn) return { error: 'All-in non disponibile.' };
      const prevBet = state.currentBet;
      const added = player.stack;
      postChips(player, added);
      const raiseDelta = player.currentBet - prevBet;
      const isRaise = player.currentBet > prevBet;
      const isFullRaise = prevBet === 0 ? player.currentBet >= state.config.bigBlind : raiseDelta >= state.lastRaiseSize;

      if (isRaise) {
        state.currentBet = player.currentBet;
        if (isFullRaise) {
          state.lastRaiseSize = prevBet === 0 ? state.currentBet : raiseDelta;
          state.minFullRaiseTo = state.currentBet + state.lastRaiseSize;
          state.actedSinceLastFullRaise = [player.id];
          for (const other of state.players) {
            if (other.id !== player.id && !other.folded && !other.allIn) {
              other.hasActedThisStreet = false;
            }
          }
        } else {
          state.actedSinceLastFullRaise.push(player.id);
        }
      } else {
        state.actedSinceLastFullRaise.push(player.id);
      }

      player.hasActedThisStreet = true;
      player.lastActionType = 'allin';
      player.lastActionLabel = `All-in ${formatChips(player.currentBet)}`;
      pushEvent(state, 'allin', `${player.name} va All-in! (${formatChips(player.currentBet)})`, {
        playerId: player.id,
        amount: player.currentBet,
      }, now);
      setVoiceCue(state, `All-in di ${player.name}!`, 'dramatic');
      break;
    }

    default:
      return { error: 'Azione non riconosciuta.' };
  }

  syncPots(state);

  // Check if only one player remains un-folded -> immediate pot award
  const livePlayers = state.players.filter((p) => !p.folded);
  if (livePlayers.length === 1) {
    resolveUncontestedWin(state, livePlayers[0], now);
    return { completedHand: true };
  }

  // Check if current betting round is complete
  const pendingActors = state.players.filter((p) => !p.folded && !p.allIn && (!p.hasActedThisStreet || p.currentBet < state.currentBet));
  if (pendingActors.length === 0) {
    return advanceStreetOrRunout(state, now);
  }

  // Next active player clockwise
  const nextPlayer = getNextSeatPlayer(
    state,
    player.seatIndex,
    (p) => !p.folded && !p.allIn && (!p.hasActedThisStreet || p.currentBet < state.currentBet)
  );
  setActivePlayer(state, nextPlayer?.id ?? null, now);
  return {};
}

export function handleTurnTimeout(state: RoomState, now = Date.now()): { error?: string; needsRunoutStep?: boolean; completedHand?: boolean } {
  if (!state.activePlayerId) return {};
  const playerId = state.activePlayerId;
  const legal = getLegalActions(state, playerId);
  if (!legal) return {};
  if (legal.canDraw) {
    return applyPlayerAction(state, playerId, { actionId: `timeout_${now}`, type: 'draw', discardCardIds: [] }, now);
  }
  if (legal.canCheck) {
    return applyPlayerAction(state, playerId, { actionId: `timeout_${now}`, type: 'check' }, now);
  }
  return applyPlayerAction(state, playerId, { actionId: `timeout_${now}`, type: 'fold' }, now);
}

function beginNextBettingStreet(state: RoomState, nextPhase: RoomState['phase'], now: number): void {
  state.phase = nextPhase;
  state.currentBet = 0;
  state.lastRaiseSize = state.config.bigBlind;
  state.minFullRaiseTo = state.config.bigBlind;
  state.actedSinceLastFullRaise = [];

  for (const p of state.players) {
    p.currentBet = 0;
    p.hasActedThisStreet = false;
    if (!p.folded && !p.allIn && !p.eliminated) {
      p.lastActionType = null;
      p.lastActionLabel = '';
    }
  }

  const playersWhoCanAct = state.players.filter((p) => !p.folded && !p.allIn);
  if (playersWhoCanAct.length <= 1) {
    // All-in runout!
    state.allInRunout = true;
    setActivePlayer(state, null, now);
    return;
  }

  const firstToAct = getNextSeatPlayer(state, state.dealerSeatIndex, (p) => !p.folded && !p.allIn);
  setActivePlayer(state, firstToAct?.id ?? null, now);
}

export function advanceStreetOrRunout(
  state: RoomState,
  now = Date.now()
): { needsRunoutStep?: boolean; completedHand?: boolean } {
  if (state.config.variant === 'holdem') {
    if (state.phase === 'preflop') {
      state.communityCards.push(drawOneFromDeck(state), drawOneFromDeck(state), drawOneFromDeck(state));
      state.dealerPose = 'revealing';
      beginNextBettingStreet(state, 'flop', now);
      pushEvent(state, 'flop', 'Flop scoperto', undefined, now);
      setVoiceCue(state, 'Scopriamo il flop.');
      return state.allInRunout ? { needsRunoutStep: true } : {};
    }
    if (state.phase === 'flop') {
      state.communityCards.push(drawOneFromDeck(state));
      state.dealerPose = 'revealing';
      beginNextBettingStreet(state, 'turn', now);
      pushEvent(state, 'turn', 'Turn scoperto', undefined, now);
      setVoiceCue(state, 'Il turn.');
      return state.allInRunout ? { needsRunoutStep: true } : {};
    }
    if (state.phase === 'turn') {
      state.communityCards.push(drawOneFromDeck(state));
      state.dealerPose = 'revealing';
      beginNextBettingStreet(state, 'river', now);
      pushEvent(state, 'river', 'River scoperto', undefined, now);
      setVoiceCue(state, 'Signori, scopriamo il river.', 'dramatic');
      return state.allInRunout ? { needsRunoutStep: true } : {};
    }
    if (state.phase === 'river') {
      resolveShowdown(state, now);
      return { completedHand: true };
    }
  } else {
    // Five Card Draw flow
    if (state.phase === 'draw_bet1') {
      const liveNonFolded = state.players.filter((p) => !p.folded);
      if (liveNonFolded.length <= 1) {
        resolveUncontestedWin(state, liveNonFolded[0], now);
        return { completedHand: true };
      }
      state.phase = 'draw_exchange';
      state.dealerPose = 'drawing';
      state.currentBet = 0;
      for (const p of state.players) {
        p.currentBet = 0;
        p.hasDrawn = p.folded;
        p.discardedCount = 0;
        p.stoodPat = false;
      }
      const firstDrawer = getNextSeatPlayer(state, state.dealerSeatIndex, (p) => !p.folded);
      setActivePlayer(state, firstDrawer?.id ?? null, now);
      pushEvent(state, 'draw', 'Cambio Carte — seleziona le carte sullo smartphone', undefined, now);
      setVoiceCue(state, 'Cambio carte. Selezionate le carte da cambiare.');
      return {};
    }
    if (state.phase === 'draw_bet2') {
      resolveShowdown(state, now);
      return { completedHand: true };
    }
  }
  return {};
}

function finalizePostHand(state: RoomState, now: number): void {
  // Check eliminations in tournament mode
  if (state.config.format !== 'cash') {
    for (const p of state.players) {
      if (p.stack === 0 && !p.eliminated) {
        p.eliminated = true;
        p.lastActionLabel = 'Eliminato';
        pushEvent(state, 'eliminated', `${p.name} è eliminato`, { playerId: p.id }, now);
      }
    }
    const survivors = state.players.filter((p) => !p.eliminated && p.stack > 0);
    if (survivors.length === 1) {
      state.status = 'tournament_over';
      state.tournamentWinnerId = survivors[0].id;
      state.nextHandAt = null;
      pushEvent(state, 'tournament_over', `${survivors[0].name} vince il torneo Royal Table!`, {
        playerId: survivors[0].id,
      }, now);
      setVoiceCue(state, `${survivors[0].name} vince il torneo Royal Table!`, 'victory');
      return;
    }
  }

  state.nextHandAt = now + state.config.autoNextHandSeconds * 1000;
}

function resolveUncontestedWin(state: RoomState, winner: PlayerState, now: number): void {
  const total = getTotalPot(state.players);
  winner.stack += total;
  winner.handsWon += 1;
  winner.biggestPotWon = Math.max(winner.biggestPotWon, total);

  for (const p of state.players) {
    p.currentBet = 0;
    p.totalCommitted = 0;
  }
  state.pots = [];
  state.totalPot = 0;
  state.phase = 'showdown';
  state.dealerPose = 'awarding';
  setActivePlayer(state, null, now);

  const summary: ShowdownSummary = {
    winners: [
      {
        playerId: winner.id,
        playerName: winner.name,
        amountWon: total,
        potLabel: 'Piatto Principale',
        hand: {
          category: -1,
          tiebreaker: [],
          bestFive: [],
          nameIt: 'Vittoria per abbandono',
          detailIt: 'Tutti gli avversari hanno passato',
          explanationIt: `${winner.name} incassa il piatto senza dover mostrare le carte.`,
        },
        isSplit: false,
      },
    ],
    revealedHands: {},
    winningCardIds: [],
    headlineIt: winner.name.toUpperCase(),
    subtitleIt: `${winner.name} vince ${formatChips(total)} fiches`,
    isRareHand: false,
    wonByFold: true,
    completedAt: now,
  };

  state.showdown = summary;
  pushEvent(state, 'pot_award', `${winner.name} vince ${formatChips(total)} fiches`, {
    playerId: winner.id,
    amount: total,
  }, now);
  setVoiceCue(state, `Il piatto va a ${winner.name}.`, 'victory');
  finalizePostHand(state, now);
}

function resolveShowdown(state: RoomState, now: number): void {
  syncPots(state);
  const pots = state.pots;
  const livePlayers = state.players.filter((p) => !p.folded);

  const evals = new Map<string, ReturnType<typeof evaluateBestHand>>();
  for (const p of livePlayers) {
    const cards = state.config.variant === 'holdem' ? [...p.holeCards, ...state.communityCards] : p.holeCards;
    evals.set(p.id, evaluateBestHand(cards));
  }

  const totalWonByPlayer = new Map<string, number>();
  const winners: ShowdownWinner[] = [];
  const winningCardIds = new Set<string>();
  let topCategory = 0;

  for (const pot of pots) {
    const eligible = livePlayers.filter((p) => pot.eligiblePlayerIds.includes(p.id));
    if (eligible.length === 0) continue;

    // Sort eligible by evaluation desc
    let bestEval = evals.get(eligible[0].id)!;
    for (let i = 1; i < eligible.length; i++) {
      const ev = evals.get(eligible[i].id)!;
      if (compareEvaluations(ev, bestEval) > 0) bestEval = ev;
    }

    const potWinners = eligible.filter((p) => compareEvaluations(evals.get(p.id)!, bestEval) === 0);
    // Order pot winners clockwise from dealer for deterministic odd-chip award
    const orderedWinners = sortedPlayersBySeat(potWinners);
    const dealerPos = orderedWinners.findIndex((p) => p.seatIndex > state.dealerSeatIndex);
    const rotated =
      dealerPos === -1
        ? orderedWinners
        : [...orderedWinners.slice(dealerPos), ...orderedWinners.slice(0, dealerPos)];

    const share = Math.floor(pot.amount / rotated.length);
    let remainder = pot.amount - share * rotated.length;

    for (const w of rotated) {
      const award = share + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      w.stack += award;
      totalWonByPlayer.set(w.id, (totalWonByPlayer.get(w.id) ?? 0) + award);
      const ev = evals.get(w.id)!;
      topCategory = Math.max(topCategory, ev.category);
      ev.bestFive.forEach((c) => winningCardIds.add(c.id));
      winners.push({
        playerId: w.id,
        playerName: w.name,
        amountWon: award,
        potLabel: pot.label,
        hand: ev,
        isSplit: rotated.length > 1,
      });
    }
  }

  // Update stats & clear table bets
  for (const p of state.players) {
    const won = totalWonByPlayer.get(p.id) ?? 0;
    if (won > 0) {
      p.handsWon += 1;
      p.biggestPotWon = Math.max(p.biggestPotWon, won);
    }
    p.currentBet = 0;
    p.totalCommitted = 0;
  }

  const revealedHands: ShowdownSummary['revealedHands'] = {};
  for (const p of livePlayers) {
    revealedHands[p.id] = {
      cards: p.holeCards.slice(),
      evaluation: evals.get(p.id)!,
      won: (totalWonByPlayer.get(p.id) ?? 0) > 0,
    };
  }

  const mainWinner = winners[0];
  const uniqueWinnerNames = Array.from(new Set(winners.map((w) => w.playerName)));
  const totalAwarded = winners.reduce((s, w) => s + w.amountWon, 0);

  const summary: ShowdownSummary = {
    winners,
    revealedHands,
    winningCardIds: Array.from(winningCardIds),
    headlineIt: mainWinner ? mainWinner.hand.nameIt.toUpperCase() : 'SHOWDOWN',
    subtitleIt:
      uniqueWinnerNames.length === 1
        ? `${uniqueWinnerNames[0]} vince ${formatChips(totalAwarded)} fiches`
        : `Piatto diviso tra ${uniqueWinnerNames.join(', ')}`,
    isRareHand: topCategory >= 7,
    wonByFold: false,
    completedAt: now,
  };

  state.pots = [];
  state.totalPot = 0;
  state.phase = 'showdown';
  state.dealerPose = 'showdown';
  state.showdown = summary;
  setActivePlayer(state, null, now);

  pushEvent(
    state,
    'showdown',
    mainWinner
      ? `${mainWinner.hand.detailIt} — ${summary.subtitleIt}`
      : summary.subtitleIt,
    { playerId: mainWinner?.playerId, amount: totalAwarded },
    now
  );
  setVoiceCue(
    state,
    mainWinner
      ? `${mainWinner.hand.detailIt}. Il piatto va a ${uniqueWinnerNames.join(' e ')}.`
      : 'Showdown concluso.',
    'victory'
  );
  finalizePostHand(state, now);
}

/**
 * Produces strictly privacy-filtered views of the room.
 * TV view NEVER exposes hole cards prior to showdown.
 * Player view ONLY exposes that player's own hole cards (plus showdown hands).
 */
export function buildSnapshot(
  state: RoomState,
  role: 'tv' | 'player',
  selfPlayerId: string | null = null,
  now = Date.now()
): ClientSnapshot {
  const isShowdown = state.phase === 'showdown' && state.showdown !== null;

  const players: PublicPlayerView[] = sortedPlayersBySeat(state.players).map((p) => {
    const canSeeSelf = role === 'player' && p.id === selfPlayerId;
    const revealedInShowdown = isShowdown && Boolean(state.showdown?.revealedHands[p.id]);
    const visibleCards =
      canSeeSelf || revealedInShowdown ? p.holeCards.map((c) => ({ ...c })) : null;
    const evaluation = revealedInShowdown ? state.showdown?.revealedHands[p.id]?.evaluation ?? null : null;

    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      seatIndex: p.seatIndex,
      isHost: p.isHost,
      isBot: p.isBot,
      connected: p.connected,
      ready: p.ready,
      stack: p.stack,
      cardCount: p.holeCards.length,
      visibleCards,
      currentBet: p.currentBet,
      totalCommitted: p.totalCommitted,
      folded: p.folded,
      allIn: p.allIn,
      eliminated: p.eliminated,
      lastActionLabel: p.lastActionLabel,
      lastActionType: p.lastActionType,
      discardedCount: p.discardedCount,
      hasDrawn: p.hasDrawn,
      stoodPat: p.stoodPat,
      handsWon: p.handsWon,
      biggestPotWon: p.biggestPotWon,
      rebuyCount: p.rebuyCount,
      evaluation,
    };
  });

  const selfPlayer = selfPlayerId ? state.players.find((p) => p.id === selfPlayerId) : null;
  const selfEvaluation =
    selfPlayer && selfPlayer.holeCards.length > 0 && !selfPlayer.folded
      ? evaluateBestHand(
          state.config.variant === 'holdem'
            ? [...selfPlayer.holeCards, ...state.communityCards]
            : selfPlayer.holeCards
        )
      : null;

  const beginnerHint =
    state.config.beginnerMode &&
    selfPlayer &&
    selfPlayer.holeCards.length > 0 &&
    !selfPlayer.folded &&
    state.phase !== 'showdown'
      ? describeHandHint(selfPlayer.holeCards, state.communityCards, state.config.variant === 'draw')
      : null;

  return {
    role,
    selfPlayerId,
    code: state.code,
    status: state.status,
    config: { ...state.config },
    players,
    dealerSeatIndex: state.dealerSeatIndex,
    sbPlayerId: state.sbPlayerId,
    bbPlayerId: state.bbPlayerId,
    phase: state.phase,
    dealerPose: state.dealerPose as DealerPose,
    handNumber: state.handNumber,
    blindLevel: state.blindLevel,
    communityCards: state.communityCards.map((c) => ({ ...c })),
    pots: state.pots.map((pot) => ({ ...pot, eligiblePlayerIds: pot.eligiblePlayerIds.slice() })),
    totalPot: state.totalPot,
    currentBet: state.currentBet,
    activePlayerId: state.activePlayerId,
    turnDeadline: state.turnDeadline,
    turnDurationMs: state.turnDurationMs,
    allInRunout: state.allInRunout,
    showdown: state.showdown,
    nextHandAt: state.nextHandAt,
    tournamentWinnerId: state.tournamentWinnerId,
    lastEvent: state.lastEvent,
    recentEvents: state.recentEvents.slice(-8),
    voiceCue: state.voiceCue,
    legalActions: role === 'player' && selfPlayerId ? getLegalActions(state, selfPlayerId) : null,
    selfEvaluation,
    beginnerHint,
    deckReshuffledCount: state.deckReshuffledCount,
    totalChipsInPlay: state.totalChipsInPlay,
    serverNow: now,
  };
}

export function resetRoomToLobby(state: RoomState): void {
  state.status = 'lobby';
  state.phase = 'idle';
  state.dealerPose = 'idle';
  state.handNumber = 0;
  state.blindLevel = 0;
  state.handsAtCurrentLevel = 0;
  state.deck = [];
  state.discardPile = [];
  state.communityCards = [];
  state.pots = [];
  state.totalPot = 0;
  state.currentBet = 0;
  state.activePlayerId = null;
  state.turnDeadline = null;
  state.allInRunout = false;
  state.showdown = null;
  state.nextHandAt = null;
  state.tournamentWinnerId = null;
  for (const p of state.players) {
    p.stack = state.config.startingChips;
    p.holeCards = [];
    p.currentBet = 0;
    p.totalCommitted = 0;
    p.folded = false;
    p.allIn = false;
    p.eliminated = false;
    p.hasActedThisStreet = false;
    p.lastActionLabel = p.isBot ? 'Pronto (AI)' : 'Connesso';
    p.lastActionType = null;
    p.discardedCount = 0;
    p.hasDrawn = false;
    p.stoodPat = false;
    p.handsWon = 0;
    p.biggestPotWon = 0;
    p.rebuyCount = 0;
  }
  state.totalChipsInPlay = state.players.reduce((s, p) => s + p.stack, 0);
}
