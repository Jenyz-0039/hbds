export function createLetterModule({ onComplete }) {
  let root, state = 'closed';
  function mount(container) {
    root = document.createElement('section'); root.className = 'module letter';
    root.innerHTML = `<div class="module-copy"><p class="module-kicker">模块三 · 分层信封预留</p><h1>有一封信给你</h1><p>点击信封打开，再点击抽出的信纸收回。当前图形仅用于验证图层与状态。</p></div><div class="letter-stage"><button class="envelope" aria-label="打开信封"><span class="envelope-back"></span><span class="paper"><span>亲爱的你：<br><br>手写信素材待接入。</span></span><span class="envelope-pocket"></span><span class="envelope-flap"></span></button></div><p class="letter-status" aria-live="polite">信封闭合</p>`;
    container.append(root); const envelope = root.querySelector('.envelope');
    function update() { root.dataset.state = state; root.querySelector('.letter-status').textContent = ({ closed:'信封闭合', open:'信纸已抽出', half:'信纸已收回，信封保持半开' })[state]; envelope.setAttribute('aria-label', state === 'open' ? '收回信纸' : '打开并抽出信纸'); }
    envelope.onclick = () => { if (state === 'open') { state = 'half'; onComplete(); } else state = 'open'; update(); };
    update();
  }
  return { mount, unmount() { root?.remove(); }, dispose() {} };
}
