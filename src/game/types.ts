export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string; // e.g., "AS", "TD", "2C"
  suit: Suit;
  rank: Rank;
}

export type PokerVariant = 'holdem' | 'draw';
export type GameFormat = 'cash' | 'tournament' | 'turbo';
export type AnimationSpeed = 'normal' | 'fast' | 'instant';
export type BlindSpeed = 'slow' | 'normal' | 'fast';

export type RoomStatus = 'lobby' | 'playing' | 'tournament_over';

export type HandPhase =
  | 'idle'
  | 'shuffling'
  | 'preflop'
  | 'flop'
  | 'turn'
  | 'river'
  | 'draw_bet1'
  | 'draw_exchange'
  | 'draw_bet2'
  | 'showdown';

export type DealerPose =
  | 'idle'
  | 'collecting'
  | 'shuffling'
  | 'cutting'
  | 'dealing'
  | 'revealing'
  | 'drawing'
  | 'showdown'
  | 'awarding';

export type PlayerActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'draw';

export interface AvatarDefinition {
  id: string;
  label: string;
  accent: string;
  hair: string;
  skin: string;
  attire: string;
  style: 'gentleman' | 'lady' | 'classic' | 'noir' | 'velvet' | 'pearl';
}

export const AVATARS: AvatarDefinition[] = [
  { id: 'marco', label: 'Il Gentiluomo', accent: '#C6A15B', hair: '#2A1D15', skin: '#E6BFA0', attire: '#1B2D26', style: 'gentleman' },
  { id: 'giulia', label: 'La Contessa', accent: '#B84A4E', hair: '#3B2318', skin: '#F0CEB3', attire: '#232026', style: 'lady' },
  { id: 'matteo', label: 'Il Professore', accent: '#5D8AA8', hair: '#231A14', skin: '#E4BA98', attire: '#2D261F', style: 'classic' },
  { id: 'sofia', label: 'La Regina', accent: '#D4AF6A', hair: '#1E1410', skin: '#EAC2A3', attire: '#142922', style: 'pearl' },
  { id: 'luca', label: 'Il Duca', accent: '#7D9D7A', hair: '#382518', skin: '#DDA986', attire: '#26211D', style: 'noir' },
  { id: 'elena', label: 'La Baronessa', accent: '#9E748C', hair: '#4B2E1E', skin: '#F2D2B8', attire: '#312321', style: 'velvet' },
  { id: 'lorenzo', label: 'Il Maestro', accent: '#C28E5C', hair: '#5A5550', skin: '#E5BD9B', attire: '#1F1B1A', style: 'gentleman' },
  { id: 'chiara', label: 'La Stella', accent: '#8FA89B', hair: '#724C30', skin: '#F3D7BF', attire: '#18332B', style: 'lady' },
  { id: 'andrea', label: 'L\'Asso', accent: '#A6634B', hair: '#1A130F', skin: '#D9A782', attire: '#23262A', style: 'classic' },
  { id: 'beatrice', label: 'La Dama', accent: '#C9B37E', hair: '#2D1A12', skin: '#EBC8AC', attire: '#2C1D24', style: 'pearl' },
];

export const BOT_NAMES = [
  'Marco',
  'Giulia',
  'Matteo',
  'Sofia',
  'Luca',
  'Elena',
  'Lorenzo',
  'Chiara',
  'Andrea',
  'Beatrice',
];

export interface RoomConfig {
  roomName: string;
  variant: PokerVariant;
  format: GameFormat;
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  blindSpeed: BlindSpeed;
  turnSeconds: number;
  beginnerMode: boolean;
  animationSpeed: AnimationSpeed;
  autoNextHandSeconds: number;
  maxPlayers: number;
}

export interface PotInfo {
  amount: number;
  eligiblePlayerIds: string[];
  label: string;
}

export interface HandEvaluation {
  category: number; // 0 High Card .. 9 Royal Flush
  tiebreaker: number[];
  bestFive: Card[];
  nameIt: string;
  detailIt: string;
  explanationIt: string;
}

export interface ShowdownWinner {
  playerId: string;
  playerName: string;
  amountWon: number;
  potLabel: string;
  hand: HandEvaluation;
  isSplit: boolean;
}

export interface ShowdownSummary {
  winners: ShowdownWinner[];
  revealedHands: Record<string, { cards: Card[]; evaluation: HandEvaluation; won: boolean }>;
  winningCardIds: string[];
  headlineIt: string;
  subtitleIt: string;
  isRareHand: boolean; // Four of a kind or better
  wonByFold: boolean;
  completedAt: number;
}

export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canBet: boolean;
  canRaise: boolean;
  minBetOrRaiseTo: number;
  maxBetOrRaiseTo: number;
  halfPotTo: number;
  fullPotTo: number;
  canAllIn: boolean;
  allInTo: number;
  canDraw: boolean;
  maxDiscard: number;
}

export interface PlayerState {
  id: string;
  sessionToken: string;
  name: string;
  avatarId: string;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  ready: boolean;
  stack: number;
  holeCards: Card[];
  currentBet: number; // committed in current betting street
  totalCommitted: number; // committed across entire hand
  folded: boolean;
  allIn: boolean;
  eliminated: boolean;
  hasActedThisStreet: boolean;
  lastActionLabel: string;
  lastActionType: PlayerActionType | null;
  discardedCount: number;
  hasDrawn: boolean;
  stoodPat: boolean;
  handsWon: number;
  biggestPotWon: number;
  rebuyCount: number;
}

export interface VoiceCue {
  id: number;
  text: string;
  tone: 'neutral' | 'dramatic' | 'victory';
}

export interface TableEvent {
  id: number;
  type:
    | 'shuffle'
    | 'deal'
    | 'flop'
    | 'turn'
    | 'river'
    | 'bet'
    | 'raise'
    | 'call'
    | 'check'
    | 'fold'
    | 'allin'
    | 'draw'
    | 'showdown'
    | 'pot_award'
    | 'blind_up'
    | 'eliminated'
    | 'rebuy'
    | 'tournament_over';
  message: string;
  playerId?: string;
  amount?: number;
  timestamp: number;
}

export interface RoomState {
  code: string;
  status: RoomStatus;
  config: RoomConfig;
  players: PlayerState[];
  dealerSeatIndex: number;
  sbPlayerId: string | null;
  bbPlayerId: string | null;
  phase: HandPhase;
  dealerPose: DealerPose;
  handNumber: number;
  blindLevel: number;
  handsAtCurrentLevel: number;
  deck: Card[];
  discardPile: Card[];
  communityCards: Card[];
  pots: PotInfo[];
  totalPot: number;
  currentBet: number;
  lastRaiseSize: number;
  activePlayerId: string | null;
  turnDeadline: number | null;
  turnDurationMs: number;
  allInRunout: boolean;
  showdown: ShowdownSummary | null;
  nextHandAt: number | null;
  tournamentWinnerId: string | null;
  eventSeq: number;
  lastEvent: TableEvent | null;
  recentEvents: TableEvent[];
  voiceCue: VoiceCue | null;
  handActionSeq: number;
  minFullRaiseTo: number;
  actedSinceLastFullRaise: string[];
  deckReshuffledCount: number;
  totalChipsInPlay: number;
}

// Sanitized public player view sent to TV and opponents
export interface PublicPlayerView {
  id: string;
  name: string;
  avatarId: string;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  ready: boolean;
  stack: number;
  cardCount: number;
  visibleCards: Card[] | null; // null unless self or showdown-eligible!
  currentBet: number;
  totalCommitted: number;
  folded: boolean;
  allIn: boolean;
  eliminated: boolean;
  lastActionLabel: string;
  lastActionType: PlayerActionType | null;
  discardedCount: number;
  hasDrawn: boolean;
  stoodPat: boolean;
  handsWon: number;
  biggestPotWon: number;
  rebuyCount: number;
  evaluation?: HandEvaluation | null;
}

export interface ClientSnapshot {
  role: 'tv' | 'player';
  selfPlayerId: string | null;
  code: string;
  status: RoomStatus;
  config: RoomConfig;
  players: PublicPlayerView[];
  dealerSeatIndex: number;
  sbPlayerId: string | null;
  bbPlayerId: string | null;
  phase: HandPhase;
  dealerPose: DealerPose;
  handNumber: number;
  blindLevel: number;
  communityCards: Card[];
  pots: PotInfo[];
  totalPot: number;
  currentBet: number;
  activePlayerId: string | null;
  turnDeadline: number | null;
  turnDurationMs: number;
  allInRunout: boolean;
  showdown: ShowdownSummary | null;
  nextHandAt: number | null;
  tournamentWinnerId: string | null;
  lastEvent: TableEvent | null;
  recentEvents: TableEvent[];
  voiceCue: VoiceCue | null;
  legalActions: LegalActions | null;
  selfEvaluation: HandEvaluation | null;
  beginnerHint: string | null;
  deckReshuffledCount: number;
  totalChipsInPlay: number;
  serverNow: number;
}

export interface ClientActionPayload {
  actionId: string;
  type: PlayerActionType;
  amount?: number; // total bet on street for bet/raise
  discardCardIds?: string[]; // for Five Card Draw
}

export type ClientToServerMessage =
  | { type: 'tv:create'; config?: Partial<RoomConfig> }
  | { type: 'tv:attach'; roomCode: string }
  | { type: 'tv:update_config'; roomCode: string; config: Partial<RoomConfig> }
  | { type: 'tv:add_bot'; roomCode: string }
  | { type: 'tv:remove_player'; roomCode: string; playerId: string }
  | { type: 'tv:start_game'; roomCode: string }
  | { type: 'tv:next_hand'; roomCode: string }
  | { type: 'tv:restart_lobby'; roomCode: string }
  | { type: 'tv:kick_to_menu'; roomCode: string }
  | { type: 'player:join'; roomCode: string; name: string; avatarId: string; sessionToken?: string }
  | { type: 'player:ready'; roomCode: string; ready: boolean }
  | { type: 'player:update_profile'; roomCode: string; name?: string; avatarId?: string }
  | { type: 'player:action'; roomCode: string; action: ClientActionPayload }
  | { type: 'player:rebuy'; roomCode: string }
  | { type: 'player:leave'; roomCode: string }
  | { type: 'ping' };

export type ServerToClientMessage =
  | { type: 'room:created'; roomCode: string; snapshot: ClientSnapshot }
  | { type: 'player:joined'; roomCode: string; playerId: string; sessionToken: string; snapshot: ClientSnapshot }
  | { type: 'snapshot'; snapshot: ClientSnapshot }
  | { type: 'error'; message: string; code?: string }
  | { type: 'pong'; serverNow: number };

export const DEFAULT_CONFIG: RoomConfig = {
  roomName: 'Royal Table — Serata Privata',
  variant: 'holdem',
  format: 'cash',
  startingChips: 5000,
  smallBlind: 25,
  bigBlind: 50,
  ante: 25,
  blindSpeed: 'normal',
  turnSeconds: 30,
  beginnerMode: true,
  animationSpeed: 'normal',
  autoNextHandSeconds: 7,
  maxPlayers: 10,
};

export const BLIND_LEVELS = [
  { sb: 25, bb: 50, ante: 0 },
  { sb: 50, bb: 100, ante: 10 },
  { sb: 75, bb: 150, ante: 15 },
  { sb: 100, bb: 200, ante: 25 },
  { sb: 150, bb: 300, ante: 30 },
  { sb: 200, bb: 400, ante: 50 },
  { sb: 300, bb: 600, ante: 75 },
  { sb: 400, bb: 800, ante: 100 },
  { sb: 600, bb: 1200, ante: 150 },
  { sb: 1000, bb: 2000, ante: 250 },
];
