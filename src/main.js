import './style.css';
import { assets } from './core/assets.js';
import { AudioManager } from './core/audio.js';
import { ModuleHost } from './core/moduleHost.js';
import { createFireworksModule } from './modules/fireworks/index.js';
import { createBalloonsModule } from './modules/balloons/index.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <main id="module-root"></main>
  <button class="music-toggle corner-control" type="button" aria-label="播放音乐" data-mode="sound" title="播放音乐">
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9h4l5-4v14l-5-4H4z"/>
      <path class="sound-waves" d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>
      <path class="sound-off" d="m16 10 5 5m0-5-5 5"/>
      <path class="sound-play" d="m9 5 10 7-10 7z"/>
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
let playbackBlocked = false;
const audio = new AudioManager((state) => {
  playbackBlocked = state === 'blocked';
  updateMusicToggle();
});
const music = audio.element;
music.addEventListener('playing', updateMusicToggle);
music.addEventListener('pause', updateMusicToggle);
music.addEventListener('volumechange', updateMusicToggle);
audio.setSource(assets.music);

function updateMusicToggle() {
  const label = music.paused ? '播放音乐' : music.muted ? '取消静音' : '静音';
  musicToggle.dataset.mode = music.muted ? 'muted' : playbackBlocked && music.paused ? 'play' : 'sound';
  musicToggle.setAttribute('aria-label', label);
  musicToggle.title = label;
}

musicToggle.onclick = () => {
  if (music.paused) {
    music.muted = false;
    audio.play();
    return;
  }
  music.muted = !music.muted;
  updateMusicToggle();
};

function retryAutoplay(event) {
  if (event.isTrusted && music.paused && !music.muted && !musicToggle.contains(event.target)) {
    audio.play();
  }
}
for (const event of ['pointerup', 'click', 'keydown']) {
  window.addEventListener(event, retryAutoplay, { capture: true });
}
audio.play();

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
