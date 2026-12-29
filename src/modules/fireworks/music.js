// A small, self-contained chiptune until a licensed music file is supplied.
export function createPixelMusic() {
  let context, timer, step = 0;
  const notes = [392, 494, 587, 784, 587, 494, 440, 523, 659, 880, 659, 523, 392, 494, 587, 740];
  function tick() {
    if (!context) return;
    const now = context.currentTime;
    const tone = (frequency, volume, duration, type = 'triangle') => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now); oscillator.stop(now + duration + 0.02);
    };
    tone(notes[step % notes.length], 0.035, 0.22);
    if (step % 4 === 0) tone([196, 174.6, 220, 164.8][Math.floor(step / 4) % 4], 0.022, 0.7, 'sine');
    step++;
  }
  return {
    async play() {
      if (timer) return;
      context ||= new (window.AudioContext || window.webkitAudioContext)();
      await context.resume(); tick(); timer = window.setInterval(tick, 280);
    },
    stop() { clearInterval(timer); timer = null; context?.suspend(); },
    dispose() { clearInterval(timer); timer = null; context?.close(); context = null; },
  };
}
