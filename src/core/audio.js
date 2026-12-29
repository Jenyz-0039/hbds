export class AudioManager {
  constructor(onChange) {
    this.element = new Audio();
    this.element.preload = 'metadata';
    this.element.loop = true;
    this.element.volume = 0.65;
    this.onChange = onChange;
    this.source = null;
  }
  setSource(source) {
    this.source = source;
    this.element.src = source || '';
    this.onChange(source ? 'paused' : 'unavailable');
  }
  async play() {
    if (!this.source) { this.onChange('unavailable'); return false; }
    try { await this.element.play(); this.onChange('playing'); return true; }
    catch { this.onChange('blocked'); return false; }
  }
  pause() { this.element.pause(); this.onChange(this.source ? 'paused' : 'unavailable'); }
  toggle() { return this.element.paused ? this.play() : this.pause(); }
  dispose() { this.pause(); this.element.removeAttribute('src'); this.element.load(); }
}
