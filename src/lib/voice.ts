let lastSpokenCueId = -1;

export function speakItalianDealer(text: string, cueId: number, volume = 0.85, muted = false): void {
  if (muted || volume <= 0.02 || cueId === lastSpokenCueId) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  lastSpokenCueId = cueId;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'it-IT';
    utter.rate = 0.96;
    utter.pitch = 0.92;
    utter.volume = Math.min(1, Math.max(0, volume));

    const voices = synth.getVoices();
    const italianVoice = voices.find((v) => v.lang.toLowerCase().startsWith('it'));
    if (italianVoice) {
      utter.voice = italianVoice;
    }
    synth.speak(utter);
  } catch {
    // Graceful silent fallback on restricted environments
  }
}

export function stopItalianDealer(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
