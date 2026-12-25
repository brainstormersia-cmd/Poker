import React, { useState } from 'react';
import { ArrowLeft, LogIn } from 'lucide-react';
import { AVATARS } from '../../game/types';
import { AvatarPortrait } from '../avatars/AvatarPortrait';

interface MobileJoinProps {
  initialRoomCode?: string;
  defaultName?: string;
  defaultAvatarId?: string;
  error?: string | null;
  onJoin: (opts: { roomCode: string; name: string; avatarId: string }) => void;
  onBack: () => void;
}

export const MobileJoin: React.FC<MobileJoinProps> = ({
  initialRoomCode = '',
  defaultName = '',
  defaultAvatarId = AVATARS[0].id,
  error,
  onJoin,
  onBack,
}) => {
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [name, setName] = useState(defaultName);
  const [avatarId, setAvatarId] = useState(defaultAvatarId);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    const cleanName = name.trim();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      setLocalError('Inserisci il codice stanza di 4 cifre mostrato sulla TV.');
      return;
    }
    if (!cleanName) {
      setLocalError('Inserisci il tuo nome per sederti al tavolo.');
      return;
    }
    setLocalError(null);
    onJoin({ roomCode: code, name: cleanName, avatarId });
  };

  return (
    <div className="min-h-screen w-full club-wood-wall flex items-center justify-center p-4">
      <div className="w-full max-w-md walnut-rail rounded-3xl p-2.5 shadow-2xl">
        <div className="poker-felt-surface rounded-[22px] border border-[#C6A15B]/45 p-6 text-[#F3EBDD]">
          <div className="flex items-center justify-between mb-5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-[#C6A15B] hover:text-[#F3EBDD] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Indietro
            </button>
            <span className="font-display text-xs tracking-[0.22em] text-[#E5C785] uppercase">
              Royal Table
            </span>
          </div>

          <div className="text-center mb-6">
            <h1 className="font-display text-2xl font-bold tracking-[0.1em] text-[#E8CF96]">
              Entra al Tavolo
            </h1>
            <p className="text-xs text-[#F3EBDD]/75 mt-1">
              Nessuna registrazione richiesta · Fiches virtuali
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C6A15B]">
                Codice Stanza
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="es. 4826"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4))}
                className="mt-1.5 w-full px-4 py-3 rounded-xl bg-[#071D17] border border-[#C6A15B]/55 text-center font-display text-2xl tracking-[0.28em] text-[#E8CF96] placeholder:text-[#F3EBDD]/25 focus:outline-none focus:border-[#E5C785]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C6A15B]">
                Il tuo Nome
              </span>
              <input
                type="text"
                maxLength={18}
                placeholder="es. Marco"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full px-4 py-3 rounded-xl bg-[#071D17] border border-[#C6A15B]/55 text-base font-medium text-[#F3EBDD] placeholder:text-[#F3EBDD]/35 focus:outline-none focus:border-[#E5C785]"
              />
            </label>

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#C6A15B] block mb-2">
                Scegli il tuo Avatar
              </span>
              <div className="grid grid-cols-5 gap-2.5">
                {AVATARS.map((av) => {
                  const selected = avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      aria-label={av.label}
                      className={`flex flex-col items-center p-1 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-[#E5C785] bg-[#C6A15B]/20 scale-105'
                          : 'border-transparent hover:border-[#C6A15B]/40'
                      }`}
                    >
                      <AvatarPortrait avatarId={av.id} size={46} />
                    </button>
                  );
                })}
              </div>
            </div>

            {(localError || error) && (
              <div className="p-3 rounded-lg bg-[#8B2626]/35 border border-[#E57373]/55 text-xs text-[#FFE5E5]">
                {localError || error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gold-metallic font-display text-sm font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <LogIn className="w-4 h-4" />
              Siediti al Tavolo
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
