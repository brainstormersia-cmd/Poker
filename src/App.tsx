import { useEffect, useRef, useState } from 'react';
import { LandingScreen } from './components/LandingScreen';
import { MobileController } from './components/mobile/MobileController';
import { MobileJoin } from './components/mobile/MobileJoin';
import { GuideModal, type AccessibilitySettings } from './components/shared/GuideModal';
import { TvLobby } from './components/tv/TvLobby';
import { TvTable } from './components/tv/TvTable';
import { audioEngine, type AudioSettings } from './lib/audio';
import { loadStoredSession, useRoyalSocket } from './lib/socket';
import { speakItalianDealer, stopItalianDealer } from './lib/voice';

type ScreenMode = 'landing' | 'tv' | 'join' | 'player';

export default function App() {
  const [mode, setMode] = useState<ScreenMode>('landing');
  const [initialJoinCode, setInitialJoinCode] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [quickStartPending, setQuickStartPending] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const [audioSettings, setAudioSettings] = useState<AudioSettings>(audioEngine.getSettings());
  const [accessSettings, setAccessSettings] = useState<AccessibilitySettings>({
    highContrast: false,
    fourColor: false,
    reducedMotion: false,
  });

  const lastEventIdRef = useRef<number>(-1);
  const autoStartedRef = useRef(false);

  const { connState, snapshot, lastError, clearError, send, leaveSession } = useRoyalSocket((err) => {
    setToastError(err);
    setTimeout(() => setToastError(null), 4000);
  });

  // Sync URL params on mount (?join=XXXX or ?autostart=1 or ?tv=XXXX)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    const tvCode = params.get('tv');
    const autostart = params.get('autostart');

    if (joinCode) {
      const code = joinCode.trim().toUpperCase();
      setInitialJoinCode(code);
      const saved = loadStoredSession();
      if (saved && saved.roomCode === code) {
        send({
          type: 'player:join',
          roomCode: saved.roomCode,
          name: saved.name,
          avatarId: saved.avatarId,
          sessionToken: saved.sessionToken,
        });
        setMode('player');
      } else {
        setMode('join');
      }
      return;
    }

    if (tvCode) {
      send({ type: 'tv:attach', roomCode: tvCode.trim().toUpperCase() });
      setMode('tv');
      return;
    }

    if (autostart === '1' && !autoStartedRef.current) {
      autoStartedRef.current = true;
      setQuickStartPending(true);
      send({ type: 'tv:create' });
      setMode('tv');
    }
  }, [send]);

  // Auto-add bots & start when quick demo is triggered
  useEffect(() => {
    if (!quickStartPending || !snapshot || snapshot.role !== 'tv') return;
    if (snapshot.status === 'lobby' && snapshot.players.length < 4) {
      send({ type: 'tv:add_bot', roomCode: snapshot.code });
    } else if (snapshot.status === 'lobby' && snapshot.players.length >= 4) {
      setQuickStartPending(false);
      send({ type: 'tv:start_game', roomCode: snapshot.code });
    }
  }, [quickStartPending, snapshot, send]);

  // Update body dataset state for testing & accessibility classes
  useEffect(() => {
    document.body.dataset.state =
      mode === 'landing'
        ? 'title'
        : snapshot?.status === 'tournament_over'
        ? 'gameover'
        : snapshot?.status === 'playing'
        ? 'playing'
        : 'lobby';

    document.documentElement.classList.toggle('high-contrast-mode', accessSettings.highContrast);
    document.documentElement.classList.toggle('reduced-motion', accessSettings.reducedMotion);
  }, [mode, snapshot?.status, accessSettings]);

  // Transition into player mode automatically once server confirms join
  useEffect(() => {
    if (snapshot?.role === 'player' && mode === 'join') {
      setMode('player');
    }
  }, [snapshot?.role, mode]);

  // Trigger TV audio effects & Italian croupier voice on validated server events
  useEffect(() => {
    if (!snapshot || snapshot.role !== 'tv') return;

    const ev = snapshot.lastEvent;
    if (ev && ev.id !== lastEventIdRef.current) {
      lastEventIdRef.current = ev.id;
      switch (ev.type) {
        case 'shuffle':
          audioEngine.playShuffle();
          break;
        case 'deal':
          audioEngine.playShuffle();
          break;
        case 'flop':
        case 'turn':
        case 'river':
          audioEngine.playCardFlip();
          break;
        case 'check':
          audioEngine.playCheckKnock();
          break;
        case 'call':
        case 'bet':
        case 'raise':
          audioEngine.playChipClick(ev.type === 'raise' ? 3 : 2);
          break;
        case 'fold':
          audioEngine.playFold();
          break;
        case 'allin':
          audioEngine.playAllInDramatic();
          audioEngine.playHeartbeat();
          break;
        case 'showdown':
        case 'pot_award':
        case 'tournament_over':
          audioEngine.playVictoryFanfare();
          break;
      }
    }

    if (snapshot.voiceCue) {
      speakItalianDealer(
        snapshot.voiceCue.text,
        snapshot.voiceCue.id,
        audioSettings.voiceVolume,
        audioSettings.muted
      );
    }
  }, [snapshot, audioSettings.voiceVolume, audioSettings.muted]);

  const handleAudioChange = (patch: Partial<AudioSettings>) => {
    audioEngine.unlock();
    audioEngine.updateSettings(patch);
    setAudioSettings(audioEngine.getSettings());
    if (patch.muted) stopItalianDealer();
  };

  const handleCreateTv = () => {
    audioEngine.unlock();
    send({ type: 'tv:create' });
    setMode('tv');
  };

  const handleQuickPlayTv = () => {
    audioEngine.unlock();
    setQuickStartPending(true);
    send({ type: 'tv:create' });
    setMode('tv');
  };

  const handleToggleMute = () => {
    handleAudioChange({ muted: !audioSettings.muted });
  };

  const handleLeave = () => {
    if (snapshot?.role === 'player') {
      send({ type: 'player:leave', roomCode: snapshot.code });
    }
    leaveSession();
    setMode('landing');
    window.history.replaceState({}, '', window.location.pathname);
  };

  const savedSession = loadStoredSession();

  return (
    <div className="min-h-screen w-full bg-[#071D17] text-[#F3EBDD]">
      {/* Reconnection warning banner if socket drops */}
      {connState === 'reconnecting' && mode !== 'landing' && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[80] px-4 py-1.5 rounded-full bg-[#8B2626] border border-[#E5C785] text-xs text-[#F3EBDD] shadow-xl">
          Riconnessione al server in corso…
        </div>
      )}

      {/* Subtle transient error toast */}
      {toastError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[80] px-4 py-2 rounded-xl bg-[#6E1B1B] border border-[#E5C785] text-xs text-[#FFE5E5] shadow-2xl max-w-[90vw] text-center">
          {toastError}
        </div>
      )}

      {mode === 'landing' && (
        <LandingScreen
          onCreateTv={handleCreateTv}
          onQuickPlayTv={handleQuickPlayTv}
          onOpenJoin={() => {
            clearError();
            setMode('join');
          }}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {mode === 'join' && (
        <MobileJoin
          initialRoomCode={initialJoinCode || savedSession?.roomCode || ''}
          defaultName={savedSession?.name || ''}
          defaultAvatarId={savedSession?.avatarId}
          error={lastError}
          onJoin={({ roomCode, name, avatarId }) => {
            audioEngine.unlock();
            clearError();
            send({
              type: 'player:join',
              roomCode,
              name,
              avatarId,
              sessionToken: savedSession?.roomCode === roomCode ? savedSession.sessionToken : undefined,
            });
          }}
          onBack={() => setMode('landing')}
        />
      )}

      {mode === 'tv' && (!snapshot || snapshot.role !== 'tv') && (
        <div className="min-h-screen club-wood-wall flex items-center justify-center p-6">
          <div className="gold-banner px-8 py-6 rounded-2xl text-center">
            <div className="font-display text-xl text-[#E5C785]">Preparazione del tavolo…</div>
            <p className="text-xs text-[#F3EBDD]/70 mt-1">Connessione alla stanza in corso</p>
          </div>
        </div>
      )}

      {mode === 'tv' && snapshot?.role === 'tv' && snapshot.status === 'lobby' && (
        <TvLobby
          snapshot={snapshot}
          send={send}
          onOpenGuide={() => setGuideOpen(true)}
          onExit={handleLeave}
          muted={audioSettings.muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {mode === 'tv' && snapshot?.role === 'tv' && snapshot.status !== 'lobby' && (
        <TvTable
          snapshot={snapshot}
          send={send}
          fourColor={accessSettings.fourColor}
          muted={audioSettings.muted}
          onToggleMute={handleToggleMute}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {mode === 'player' && snapshot?.role === 'player' && (
        <MobileController
          snapshot={snapshot}
          send={send}
          fourColor={accessSettings.fourColor}
          onOpenGuide={() => setGuideOpen(true)}
          onLeave={handleLeave}
        />
      )}

      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        audioSettings={audioSettings}
        onAudioChange={handleAudioChange}
        accessSettings={accessSettings}
        onAccessChange={(patch) => setAccessSettings((prev) => ({ ...prev, ...patch }))}
      />
    </div>
  );
}
