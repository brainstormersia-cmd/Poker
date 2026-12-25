import React, { useState } from 'react';
import { BookOpen, Sliders, Volume2, X } from 'lucide-react';
import { cardFromId } from '../../game/cards';
import type { AudioSettings } from '../../lib/audio';
import { PlayingCard } from '../cards/PlayingCard';

export interface AccessibilitySettings {
  highContrast: boolean;
  fourColor: boolean;
  reducedMotion: boolean;
}

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  audioSettings: AudioSettings;
  onAudioChange: (next: Partial<AudioSettings>) => void;
  accessSettings: AccessibilitySettings;
  onAccessChange: (next: Partial<AccessibilitySettings>) => void;
}

const RANKINGS: Array<{ name: string; desc: string; cards: string[] }> = [
  { name: '1. Scala Reale', desc: 'Dieci, Fante, Donna, Re e Asso dello stesso seme.', cards: ['TS', 'JS', 'QS', 'KS', 'AS'] },
  { name: '2. Scala Colore', desc: 'Cinque carte consecutive dello stesso seme.', cards: ['5H', '6H', '7H', '8H', '9H'] },
  { name: '3. Poker', desc: 'Quattro carte dello stesso valore.', cards: ['AD', 'AC', 'AH', 'AS', 'KC'] },
  { name: '4. Full', desc: 'Un tris più una coppia.', cards: ['KS', 'KH', 'KD', '7C', '7S'] },
  { name: '5. Colore', desc: 'Cinque carte dello stesso seme non consecutive.', cards: ['2D', '5D', '9D', 'JD', 'AD'] },
  { name: '6. Scala', desc: 'Cinque carte consecutive di semi diversi.', cards: ['4C', '5D', '6H', '7S', '8C'] },
  { name: '7. Tris', desc: 'Tre carte dello stesso valore.', cards: ['QC', 'QD', 'QH', '4S', '9H'] },
  { name: '8. Doppia Coppia', desc: 'Due coppie distinte.', cards: ['JS', 'JH', '4D', '4C', 'AS'] },
  { name: '9. Coppia', desc: 'Due carte dello stesso valore.', cards: ['TC', 'TD', '8H', '5S', '2C'] },
  { name: '10. Carta Alta', desc: 'Nessuna combinazione: vince la carta più alta.', cards: ['AS', 'JH', '8D', '5C', '3S'] },
];

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  audioSettings,
  onAudioChange,
  accessSettings,
  onAccessChange,
}) => {
  const [tab, setTab] = useState<'hands' | 'rules' | 'audio'>('hands');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4">
      <div className="gold-banner w-full max-w-2xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col border-2 border-[#C6A15B]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C6A15B]/25">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#E5C785]" />
            <h2 className="font-display text-xl font-bold text-[#E5C785] tracking-wider">
              Guida, Audio & Accessibilità
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi guida"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#F3EBDD] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-2 bg-[#071D17]/80 border-b border-[#C6A15B]/20">
          {[
            { id: 'hands', label: 'Combinazioni', icon: BookOpen },
            { id: 'rules', label: 'Regole Rapide', icon: Sliders },
            { id: 'audio', label: 'Audio & Accessibilità', icon: Volume2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-gold-metallic' : 'text-[#F3EBDD]/80 hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'hands' &&
            RANKINGS.map((row) => (
              <div
                key={row.name}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-[#C6A15B]/15 last:border-0"
              >
                <div className="min-w-[180px] flex-1">
                  <div className="font-display text-sm font-bold text-[#E5C785]">{row.name}</div>
                  <div className="text-xs text-[#F3EBDD]/80 mt-0.5">{row.desc}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {row.cards.map((id) => (
                    <PlayingCard key={id} card={cardFromId(id)} size="xs" fourColor={accessSettings.fourColor} />
                  ))}
                </div>
              </div>
            ))}

          {tab === 'rules' && (
            <div className="space-y-4 text-sm text-[#F3EBDD]/90 leading-relaxed">
              <div>
                <h3 className="font-display text-base font-bold text-[#E5C785] mb-1">Texas Hold&apos;em No Limit (2–10 giocatori)</h3>
                <p className="text-xs text-[#F3EBDD]/80">
                  Ogni giocatore riceve 2 carte private visibili solo sul proprio smartphone. Sul tavolo televisivo vengono scoperte 5 carte comuni in tre fasi: Flop (3), Turn (1) e River (1). Vinci formando la migliore combinazione di 5 carte tra le tue 2 e le 5 comuni. Nel testa a testa (2 giocatori) il Dealer versa lo Small Blind e parla per primo nel pre-flop.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#E5C785] mb-1">Poker Classico — Five Card Draw (2–6 giocatori)</h3>
                <p className="text-xs text-[#F3EBDD]/80">
                  Ogni giocatore riceve 5 carte coperte dopo aver versato l&apos;ante. Dopo il primo giro di puntate puoi selezionare sullo smartphone quali carte scartare e sostituire (o restare Servito). Segue un secondo giro di puntate e lo showdown finale.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#E5C785] mb-1">Privacy e Fiches Virtuali</h3>
                <p className="text-xs text-[#F3EBDD]/80">
                  Tutte le decisioni e il mescolamento del mazzo avvengono sul server. Le carte private non vengono mai trasmesse alla TV prima dello showdown. Il gioco usa esclusivamente fiches virtuali.
                </p>
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-5 text-sm">
              <div className="space-y-3">
                <label className="block">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#E5C785]">Effetti sonori (carte e fiches)</span>
                    <span className="tabular-nums">{Math.round(audioSettings.sfxVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.sfxVolume}
                    onChange={(e) => onAudioChange({ sfxVolume: Number(e.target.value) })}
                    className="w-full royal-slider"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#E5C785]">Musica Jazz Lounge</span>
                    <span className="tabular-nums">{Math.round(audioSettings.musicVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.musicVolume}
                    onChange={(e) => onAudioChange({ musicVolume: Number(e.target.value) })}
                    className="w-full royal-slider"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#E5C785]">Voce Croupier Italiano</span>
                    <span className="tabular-nums">{Math.round(audioSettings.voiceVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audioSettings.voiceVolume}
                    onChange={(e) => onAudioChange({ voiceVolume: Number(e.target.value) })}
                    className="w-full royal-slider"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-[#C6A15B]/20 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#F3EBDD]">Semi a 4 Colori</div>
                    <div className="text-xs text-[#F3EBDD]/65">Distingue Quadri (blu) e Fiori (verde) per massima leggibilità</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={accessSettings.fourColor}
                    onChange={(e) => onAccessChange({ fourColor: e.target.checked })}
                    className="w-5 h-5 accent-[#C6A15B]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#F3EBDD]">Contrasto Elevato</div>
                    <div className="text-xs text-[#F3EBDD]/65">Rafforza bianchi e ori su sfondi scuri</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={accessSettings.highContrast}
                    onChange={(e) => onAccessChange({ highContrast: e.target.checked })}
                    className="w-5 h-5 accent-[#C6A15B]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#F3EBDD]">Riduci Animazioni</div>
                    <div className="text-xs text-[#F3EBDD]/65">Minimizza movimenti e rotazioni delle carte</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={accessSettings.reducedMotion}
                    onChange={(e) => onAccessChange({ reducedMotion: e.target.checked })}
                    className="w-5 h-5 accent-[#C6A15B]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
