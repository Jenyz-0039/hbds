import './style.css';
import { appStore } from './core/store.js';
import { assets, AssetManager } from './core/assets.js';
import { AudioManager } from './core/audio.js';
import { ModuleHost } from './core/moduleHost.js';
import { createFireworksModule } from './modules/fireworks/index.js';
import { createBalloonsModule } from './modules/balloons/index.js';
import { createLetterModule } from './modules/letter/index.js';

const ids = ['fireworks', 'balloons', 'letter'];
const labels = { fireworks: '烟花与照片', balloons: '气球花束', letter: '手写信封' };
const app = document.querySelector('#app');
app.innerHTML = `<header class="topbar"><div class="brand">给你的生日祝福 <span>框架预览</span></div><nav class="chapter-nav" aria-label="模块切换"></nav><button class="music-toggle" type="button">音乐素材待接入</button></header><main id="module-root"></main><button class="next-chapter" type="button">第二幕 · 气球 →</button><footer><span>毛坯版本 · 交互结构预览</span><span class="progress">模块 1 / 3</span></footer>`;
const nextChapter = app.querySelector('.next-chapter');
nextChapter.disabled = true;
nextChapter.tabIndex = -1;
nextChapter.setAttribute('aria-hidden', 'true');
let chapterTransitioning = false;
nextChapter.onclick = async () => {
  if (chapterTransitioning || nextChapter.disabled) return;
  chapterTransitioning = true;
  nextChapter.disabled = true;
  try { appStore.update({ activeModule: 'balloons' }); await host.pending; }
  finally { chapterTransitioning = false; }
};
function revealNextChapter() {
  nextChapter.disabled = false;
  nextChapter.tabIndex = 0;
  nextChapter.setAttribute('aria-hidden', 'false');
  nextChapter.classList.add('ready');
}
const nav = app.querySelector('.chapter-nav');
ids.forEach((id, i) => { const button = document.createElement('button'); button.textContent = `${i + 1} ${labels[id]}`; button.dataset.module = id; button.onclick = () => appStore.update({ activeModule: id }); nav.append(button); });
const audio = new AudioManager((music) => appStore.update({ music })); audio.setSource(assets.music);
const assetManager = new AssetManager();
const host = new ModuleHost(document.querySelector('#module-root'), {
  fireworks: () => createFireworksModule({ audio, onGreeting: revealNextChapter, onComplete: () => complete('fireworks') }),
  balloons: () => createBalloonsModule({ onComplete: () => complete('balloons') }),
  letter: () => createLetterModule({ onComplete: () => complete('letter') }),
});
function complete(id) { appStore.update({ completed: { ...appStore.get().completed, [id]: true } }); }
let previous;
appStore.subscribe((state) => {
  if (previous !== state.activeModule) { previous = state.activeModule; host.show(state.activeModule); }
  nav.querySelectorAll('button').forEach((button) => { button.classList.toggle('active', button.dataset.module === state.activeModule); button.classList.toggle('done', state.completed[button.dataset.module]); button.setAttribute('aria-current', button.dataset.module === state.activeModule ? 'page' : 'false'); });
  const music = app.querySelector('.music-toggle'); music.textContent = ({ unavailable: '音乐素材待接入', paused: '播放音乐', playing: '暂停音乐', blocked: '点击重试音乐' })[state.music]; music.disabled = state.music === 'unavailable';
  app.querySelector('.progress').textContent = `模块 ${ids.indexOf(state.activeModule) + 1} / 3`;
});
app.querySelector('.music-toggle').onclick = () => audio.toggle();
assetManager.preload(assets.photos.map((photo) => photo.src), (assetProgress) => appStore.update({ assetProgress })).catch(console.error);
window.addEventListener('beforeunload', () => { host.dispose(); audio.dispose(); });
