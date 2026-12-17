const BEEP_HZ = 1800;
const BEEP_SECONDS = 0.05;

export function signalScanned(): void {
  navigator.vibrate?.(50);
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = BEEP_HZ;
    gain.gain.value = 0.08;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + BEEP_SECONDS);
    oscillator.onended = () => void context.close();
  } catch {
    // Sound is optional.
  }
}
