// Replace paths here as official media arrives. Empty sources are intentional.
export const assets = {
  music: `${import.meta.env.BASE_URL}audio/background-music.flac`,
  photos: Array.from({ length: 20 }, (_, i) => ({ id: `photo-${i + 1}`, src: null })),
  balloons: [],
  envelope: { back: null, pocket: null, flap: null, letter: null },
};

export class AssetManager {
  constructor(manifest = assets) { this.manifest = manifest; this.cache = new Map(); }
  async preload(urls, onProgress = () => {}) {
    const valid = urls.filter(Boolean);
    if (!valid.length) { onProgress(1); return; }
    let done = 0;
    await Promise.all(valid.map(async (url) => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`资源加载失败：${url}`);
        this.cache.set(url, await response.blob());
      } finally { onProgress(++done / valid.length); }
    }));
  }
  get(url) { return this.cache.get(url); }
}
