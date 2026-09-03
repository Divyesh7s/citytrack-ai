// High-tech tactile cyber audio synthesizer using Web Audio API (Zero external assets)
let audioCtx = null;
let soundEnabled = false; // Default off, user can toggle on

export function toggleCyberSound() {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    playCyberBeep(950, 'triangle', 0.06);
  }
  return soundEnabled;
}

export function isCyberSoundEnabled() {
  return soundEnabled;
}

export function playCyberBeep(freq = 800, type = 'sine', duration = 0.04) {
  if (!soundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Silent fail
  }
}
