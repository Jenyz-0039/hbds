import './style.css';
import { assets } from './core/assets.js';
import { AudioManager } from './core/audio.js';
import { ModuleHost } from './core/moduleHost.js';
import { createFireworksModule } from './modules/fireworks/index.js';
import { createBalloonsModule } from './modules/balloons/index.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <main id="module-root"></main>
  <button class="music-toggle corner-control" type="button" aria-label="静音" aria-pressed="false" title="静音">
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9h4l5-4v14l-5-4H4z"/>
      <path class="sound-waves" d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>
      <path class="sound-off" d="m16 10 5 5m0-5-5 5"/>
    </svg>
  </button>
  <button class="next-chapter corner-control" type="button" aria-label="前往气球" title="前往气球" hidden>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12h14m-6-6 6 6-6 6"/>
    </svg>
  </button>
`;

const musicToggle = app.querySelector('.music-toggle');
const nextChapter = app.querySelector('.next-chapter');
let needsAudioGesture = false;
const audio = new AudioManager((state) => {
  needsAudioGesture = state === 'blocked';
});
audio.setSource(assets.music);
audio.play();

musicToggle.onclick = () => {
  const muted = !audio.element.muted;
  audio.element.muted = muted;
  musicToggle.setAttribute('aria-pressed', String(muted));
  musicToggle.title = muted ? '取消静音' : '静音';
  if (!muted && audio.element.paused) audio.play();
};

function retryAutoplay(event) {
  if (needsAudioGesture && !audio.element.muted && !musicToggle.contains(event.target)) {
    audio.play();
  }
}
window.addEventListener('click', retryAutoplay, { capture: true });

const host = new ModuleHost(app.querySelector('#module-root'), {
  fireworks: () => createFireworksModule({ onComplete: () => { nextChapter.hidden = false; } }),
  balloons: createBalloonsModule,
});

nextChapter.onclick = async () => {
  nextChapter.hidden = true;
  await host.show('balloons');
};
host.show('fireworks');

window.addEventListener('beforeunload', () => {
  host.dispose();
  audio.dispose();
});
