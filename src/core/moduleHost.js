export class ModuleHost {
  constructor(container, factories) { this.container = container; this.factories = factories; this.instances = new Map(); this.current = null; this.pending = null; }
  async show(id) {
    if (this.current?.id === id || this.pending) return this.pending;
    this.pending = this.switchTo(id);
    try { await this.pending; } finally { this.pending = null; }
  }
  async switchTo(id) {
    const previous = this.current;
    let instance = this.instances.get(id);
    if (!instance) { instance = this.factories[id](); this.instances.set(id, instance); await instance.prepare?.(); }
    const crossfade = previous?.id === 'fireworks' && id === 'balloons';
    if (!crossfade) { previous?.instance.suspend?.(); previous?.instance.unmount?.(); this.container.replaceChildren(); }
    instance.mount(this.container);
    instance.resume?.();
    this.current = { id, instance };
    if (crossfade) {
      const incoming = this.container.lastElementChild;
      const outgoing = this.container.firstElementChild;
      this.container.classList.add('chapter-crossfade');
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 900;
      const entering = incoming.animate([{opacity:0},{opacity:1}], {duration,easing:'ease-in-out',fill:'both'});
      const leaving = outgoing.animate([{opacity:1},{opacity:0}], {duration,easing:'ease-in-out',fill:'both'});
      await Promise.all([entering.finished,leaving.finished]);
      entering.cancel(); leaving.cancel();
      previous.instance.suspend?.(); previous.instance.unmount?.();
      this.container.classList.remove('chapter-crossfade');
    }
  }
  dispose() { this.instances.forEach((instance) => instance.dispose?.()); this.instances.clear(); }
}
