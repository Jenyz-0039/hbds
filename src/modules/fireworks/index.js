import * as THREE from 'three';
import { photos } from './photos.js';
import { motion } from './tuning.js';
import { createCanvasRenderer } from './canvasRenderer.js';
import './style.css';

const palette = ['#ffc2d2', '#ff9e9b', '#ffc287', '#ffe4a1', '#9cdbc7'];
const bursts = [
  [-2.8, 1.7, -.7, 0, 1.1], [2.5, 1.1, -1.2, 650, .9],
  [0, 2.1, .2, 1150, 1.3], [-4.2, .1, -1.5, 1700, .7], [4.2, 2.3, -1.6, 2200, .7],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (v) => 1 - (1 - clamp(v, 0, 1)) ** 3;

function makeTexture(photo, color, image) {
  const longest = 1024, border = 18;
  const scale = longest / Math.max(image.naturalWidth, image.naturalHeight);
  const innerWidth = Math.round(image.naturalWidth * scale), innerHeight = Math.round(image.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth + border * 2; canvas.height = innerHeight + border * 2;
  photo.aspect = image.naturalWidth / image.naturalHeight;
  photo.frameAspect = canvas.width / canvas.height;
  const c = canvas.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#4a3447'; c.fillRect(7, 7, canvas.width - 14, canvas.height - 14);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(image, border, border, innerWidth, innerHeight);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function textDots() {
  // One square per occupied cell. The same grid pitch is used on both axes.
  const glyphs = {
    H: ['101','101','101','111','101','101','101'],
    e: ['000','000','111','101','111','100','111'],
    r: ['000','000','110','101','100','100','100'],
    '’': ['010','010','100','000','000','000','000'],
    s: ['000','000','111','100','111','001','111'],
    t: ['010','010','111','010','010','010','011'],
    o: ['000','000','111','101','101','101','111'],
    2: ['111','001','001','111','100','100','111'],
    0: ['111','101','101','101','101','101','111'],
    ',': ['000','000','000','000','000','010','100'],
    S: ['111','100','100','111','001','001','111'],
    u: ['000','000','101','101','101','101','111'],
    '!': ['1','1','1','1','1','0','1'],
    ' ': ['00','00','00','00','00','00','00'],
  };
  const message = 'Here’s to 20, Su!';
  const columns = [...message].reduce((sum, letter) => sum + glyphs[letter][0].length + 1, -1);
  const dots = [];
  let cursor = 0;
  for (const letter of message) {
    const rows = glyphs[letter];
    rows.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === '1') dots.push({
        x: (cursor + x + .5 - columns / 2) / columns,
        y: (3 - y) / columns,
        delay: Math.random() * .3,
      });
    }));
    cursor += rows[0].length + 1;
  }
  return { dots, columns };
}

export function createFireworksModule({ onComplete }) {
  let root, stage, scene, camera, renderer, world, observer, raf = 0;
  let phase = 'idle', started = 0, textStarted = 0, fadeStarted = 0;
  let angle = 0, wantedAngle = 0, dragAngle = 0, parallax = 0, zoom = 10, wantedZoom = 10;
  let lastX = null, dragging = false, dragMoved = false, suppressClick = false, open = false;
  const viewed = new Set(), particles = [], frames = [], lettering = textDots(), dots = lettering.dots;
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), dummy = new THREE.Object3D(), sparkColor = new THREE.Color();
  const textGold = new THREE.Color('#ffdc8b');
  const faceNormal = new THREE.Vector3(), toCamera = new THREE.Vector3(), worldPosition = new THREE.Vector3(), worldQuaternion = new THREE.Quaternion(), instanceMatrix = new THREE.Matrix4();
  const textSources = [];
  let sparkMesh, textMesh;

  async function loadPhotos() {
    const pending = frames.slice().entries();
    async function loadNext() {
      for (const [index, frame] of pending) {
        if (!root) return;
        const { photo, area } = frame.userData;
        const image = new Image();
        image.src = photo.src;
        try {
          await image.decode();
          if (!root) return;
          const texture = makeTexture(photo, palette[index % 4], image);
          frame.geometry.dispose();
          frame.geometry = frameGeometry(area, photo.frameAspect);
          frame.material.color.set(0xffffff);
          frame.material.map = texture;
          frame.material.needsUpdate = true;
        } catch (error) {
          console.warn('照片加载失败', photo.src, error);
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, loadNext));
  }

  function frameGeometry(area, aspect = 1) {
    return new THREE.PlaneGeometry(Math.sqrt(area * aspect), Math.sqrt(area / aspect));
  }

  function setupScene() {
    scene = new THREE.Scene(); world = new THREE.Group(); scene.add(world);
    camera = new THREE.PerspectiveCamera(50, 1, .1, 100); camera.position.z = zoom;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: false });
    try {
      if (context) renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: false });
    } catch (error) {
      console.warn('WebGL 初始化失败', error);
    }
    renderer ??= createCanvasRenderer(frames);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); stage.append(renderer.domElement);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const totalParticles = motion.particleCount + motion.centerParticleCount;
    sparkMesh = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ vertexColors: false }), totalParticles);
    sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.add(sparkMesh);
    for (let i = 0; i < totalParticles; i++) {
      const centerParticle = i >= motion.particleCount;
      const neighbor = centerParticle ? Math.floor(Math.random() * photos.length) : -1;
      const b = bursts[(centerParticle ? neighbor : i) % bursts.length];
      const a = Math.random() * Math.PI * 2 + (i % 7 - 3) * motion.directionRandomness;
      const radius = Math.pow(Math.random(), .82);
      const speed = (0.75 + radius * 2.7) * b[4] * motion.spreadSpeed *
        (1 + (Math.random() * 2 - 1) * motion.speedRandomness);
      const color = new THREE.Color(palette[i < photos.length ? i % 4 : (i + Math.floor(i / 180)) % palette.length]);
      particles.push({
        b, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        vz: (Math.random() * 2 - 1) * speed * .4,
        size: [.026, .038, .052, .07][i % 4] * (.78 + Math.random() * .55),
        delay: Math.random() * .2, life: motion.sparkLifeMin + Math.random() * (motion.sparkLifeMax - motion.sparkLifeMin),
        brightness: .58 + Math.random() * .42, twinkle: 4 + Math.random() * 12,
        ambient: Math.random() < (centerParticle ? motion.centerAmbientFraction : motion.ambientFraction), color,
        neighbor, offsetAngle: Math.random() * Math.PI * 2,
        offsetRadius: .32 + Math.pow(Math.random(), .7) * .95,
        offsetZ: -.25 - Math.random() * .55,
      });
      sparkMesh.setColorAt(i, color);
      dummy.scale.setScalar(.00001); dummy.updateMatrix(); sparkMesh.setMatrixAt(i, dummy.matrix);
    }
    sparkMesh.instanceColor.needsUpdate = true; sparkMesh.instanceMatrix.needsUpdate = true;
    photos.forEach((photo, i) => {
      const ring = i < 8 ? 0 : i < 16 ? 1 : 2, n = ring === 0 ? i : ring === 1 ? i - 8 : i - 16;
      const theta = n / (ring === 2 ? 4 : 8) * Math.PI * 2 + (ring === 1 ? .19 : 0);
      const size = [.86, .72, .6][ring] * (1 + i % 3 * .11) * motion.frameSize;
      const area = size * size * .81;
      const mesh = new THREE.Mesh(frameGeometry(area), new THREE.MeshBasicMaterial({
        color: palette[i % 4], side: THREE.DoubleSide, transparent: true, opacity: 0,
      }));
      mesh.position.set(
        Math.cos(theta) * [2.1, 3.8, 5.1][ring] + Math.sin(i * 8.7) * .15,
        Math.sin(theta) * [1, 1.95, 2.5][ring] + .65 + Math.cos(i * 5.3) * .12,
        ((i * 7) % 9 - 4) * .2,
      );
      mesh.rotation.set((i % 3 - 1) * .07, (i % 5 - 2) * .07, (i % 4 - 1.5) * .06);
      mesh.userData.photo = photo;
      mesh.userData.area = area;
      mesh.userData.destination = mesh.position.clone();
      mesh.userData.seed = particles[i];
      mesh.userData.morphAt = .65 + i * motion.frameStagger;
      mesh.visible = false; world.add(mesh); frames.push(mesh);
    });
    textMesh = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ vertexColors: false }), dots.length);
    textMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); textMesh.visible = false; scene.add(textMesh);
    const resize = () => { const r = stage.getBoundingClientRect(); camera.aspect = r.width / Math.max(r.height, 1); camera.updateProjectionMatrix(); renderer.setSize(r.width, r.height); };
    canvas.addEventListener('webglcontextlost', () => {
      if (renderer?.domElement !== canvas) return;
      renderer.dispose();
      renderer = createCanvasRenderer(frames);
      canvas.replaceWith(renderer.domElement);
      resize();
    }, { once: true });
    observer = new ResizeObserver(resize); observer.observe(stage); resize();
  }

  function draw(now) {
    raf = requestAnimationFrame(draw);
    const elapsed = now - started;
    particles.forEach((p, i) => {
      const t = (elapsed - p.b[3]) / 1000 - p.delay;
      const rise = ease(t / .55), burst = Math.max(0, t - .55);
      const seed = i < photos.length ? frames[i] : null;
      let visible = t > 0;
      if (seed) {
        const target = seed.userData.destination;
        const travel = ease(burst / motion.frameTravelDuration);
        // The frame and its seed read this exact position each frame.
        dummy.position.set(
          THREE.MathUtils.lerp(p.b[0], target.x, travel),
          -3.8 + (p.b[1] + 3.8) * rise + (target.y - p.b[1]) * travel + Math.sin(travel * Math.PI) * .18,
          THREE.MathUtils.lerp(p.b[2], target.z, travel),
        );
        const morph = ease((burst - seed.userData.morphAt) / motion.frameMorphDuration);
        seed.position.copy(dummy.position);
        seed.scale.setScalar(Math.max(.001, p.size / (seed.geometry.parameters.width || 1) * (1 - morph) + morph));
        seed.material.opacity = morph;
        seed.visible = phase !== 'greeting' && phase !== 'done' && burst >= seed.userData.morphAt;
        visible = visible && morph < .97;
      } else {
        const age = p.ambient ? 2.9 * (1 - Math.exp(-burst / 2.9)) : burst;
        const travel = (1 - Math.exp(-motion.airDrag * age)) / motion.airDrag;
        dummy.position.set(
          p.b[0] + p.vx * travel + (p.ambient ? Math.sin(burst * .7 + i) * .025 : 0),
          -3.8 + (p.b[1] + 3.8) * rise + p.vy * travel - motion.gravity * age * age * (p.ambient ? .24 : .5),
          p.b[2] + p.vz * travel,
        );
        if (p.neighbor >= 0) {
          const target = frames[p.neighbor].userData.destination;
          const blend = ease(burst / 3.2) * .78;
          dummy.position.lerp(
            worldPosition.set(
              target.x + Math.cos(p.offsetAngle) * p.offsetRadius,
              target.y + Math.sin(p.offsetAngle) * p.offsetRadius,
              target.z + p.offsetZ,
            ),
            blend,
          );
        }
        visible = visible && (p.ambient || burst < p.life);
      }
      const fade = seed ? 1 : p.ambient ? .65 : clamp((p.life - burst) / .9, 0, 1);
      const flicker = .76 + .24 * Math.sin(burst * p.twinkle + i);
      const textFocus = phase === 'greeting' || phase === 'done'
        ? 1 - .75 * ease((now - textStarted) / 1800) : 1;
      const strength = Math.max(0, fade * flicker * p.brightness * textFocus);
      sparkMesh.setColorAt(i, sparkColor.copy(p.color).multiplyScalar(strength));
      if (p.inText) visible = false;
      dummy.scale.setScalar(visible ? p.size * (.5 + .5 * strength) : .00001);
      dummy.updateMatrix(); sparkMesh.setMatrixAt(i, dummy.matrix);
    });
    sparkMesh.instanceMatrix.needsUpdate = true; sparkMesh.instanceColor.needsUpdate = true;
    if (phase === 'fading') {
      const frameOpacity = 1 - ease((now - fadeStarted) / 550);
      frames.forEach(mesh => { mesh.material.opacity *= frameOpacity; mesh.visible = frameOpacity > .001; });
      if (frameOpacity <= .001) {
        frames.forEach(mesh => { mesh.visible = false; mesh.material.opacity = 0; });
        beginGreeting(now);
      }
    }
    if (phase === 'burst' && elapsed > 6100) {
      phase = 'explore'; root.dataset.phase = phase;
    }
    angle += (wantedAngle - angle) * .055; world.rotation.y = angle;
    zoom += (wantedZoom - zoom) * .09;
    camera.position.z = zoom + Math.max(0, (1.5 - camera.aspect) * 10);
    if (phase === 'greeting' || phase === 'done') {
      textMesh.visible = true;
      const t = (now - textStarted) / 2400;
      const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - 2.5);
      const textWidth = viewHeight * camera.aspect * .43;
      const dotSize = textWidth / lettering.columns * .55;
      dots.forEach((p, i) => {
        const v = ease((t - p.delay) / (1 - p.delay));
        const source = textSources[i];
        dummy.position.set(
          THREE.MathUtils.lerp(source.position.x, p.x * textWidth, v),
          THREE.MathUtils.lerp(source.position.y, p.y * textWidth + viewHeight * .06, v),
          THREE.MathUtils.lerp(source.position.z, 2.5, v),
        );
        dummy.scale.setScalar(THREE.MathUtils.lerp(source.size, dotSize, v));
        dummy.updateMatrix(); textMesh.setMatrixAt(i, dummy.matrix);
        const shimmer = .86 + .14 * Math.sin(now * (.0028 + i % 5 * .00021) + i * 1.9);
        textMesh.setColorAt(i, sparkColor.copy(source.color).lerp(textGold, v).multiplyScalar(shimmer));
      });
      textMesh.instanceMatrix.needsUpdate = true; textMesh.instanceColor.needsUpdate = true;
      if (t >= 1 && phase === 'greeting') { phase = 'done'; root.dataset.phase = phase; onComplete(); }
    }
    renderer.render(scene, camera);
  }

  function beginGreeting(now) {
    phase = 'greeting'; root.dataset.phase = phase; textStarted = now;
    world.updateMatrixWorld(true);
    const candidates = particles.map((p, i) => ({ p, i })).filter(({ p }) => p.ambient && p.neighbor < 0);
    // Reuse visible firework sparks as the sources of the letter pixels.
    dots.forEach((dot, i) => {
      const { p, i: sourceIndex } = candidates[Math.floor(i * candidates.length / dots.length) % candidates.length];
      sparkMesh.getMatrixAt(sourceIndex, instanceMatrix);
      const position = new THREE.Vector3().setFromMatrixPosition(instanceMatrix).applyMatrix4(world.matrixWorld);
      textSources.push({ position, size: p.size, color: p.color });
      p.inText = true;
    });
  }

  function interactiveFrame(event) {
    const r = stage.getBoundingClientRect();
    pointer.set((event.clientX - r.left) / r.width * 2 - 1, -(event.clientY - r.top) / r.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    world.updateMatrixWorld(true);
    for (const hit of raycaster.intersectObjects(frames)) {
      const mesh = hit.object;
      if (!mesh.visible || mesh.material.opacity < .95) continue;
      mesh.getWorldPosition(worldPosition); mesh.getWorldQuaternion(worldQuaternion);
      faceNormal.set(0, 0, 1).applyQuaternion(worldQuaternion);
      toCamera.copy(camera.position).sub(worldPosition).normalize();
      if (faceNormal.dot(toCamera) >= Math.SQRT1_2) return mesh;
    }
    return null;
  }

  function closeModal() {
    root.querySelector('.fireworks-modal').hidden = true;
    open = false;
    if (viewed.size === photos.length) {
      phase = 'fading'; root.dataset.phase = phase; fadeStarted = performance.now();
      stage.style.cursor = 'default';
      wantedAngle = Math.round(wantedAngle / (Math.PI * 2)) * Math.PI * 2;
    }
  }
  function showPhoto(photo) {
    viewed.add(photo.id); open = true;
    const modal = root.querySelector('.fireworks-modal'), image = modal.querySelector('img');
    const sizePhoto = (aspect) => {
      modal.querySelector('.fireworks-modal-card').style.width =
        `${Math.min(500, window.innerWidth * .85, window.innerHeight * .58 * aspect + 56)}px`;
      modal.querySelector('.fireworks-modal-image').style.aspectRatio = String(aspect);
    };
    image.onload = () => sizePhoto(image.naturalWidth / image.naturalHeight);
    image.src = photo.src; image.alt = photo.alt;
    sizePhoto(photo.aspect ?? 1);
    modal.hidden = false; modal.querySelector('.fireworks-close').focus();
  }
  function stageClick(event) {
    if (suppressClick) { suppressClick = false; return; }
    if (phase !== 'explore' || open) return;
    const hit = interactiveFrame(event);
    if (hit) showPhoto(hit.userData.photo);
  }
  function mount(container) {
    root = document.createElement('section'); root.className = 'module fireworks'; root.dataset.phase = phase;
    root.innerHTML = `<div class="fireworks-stage" aria-label="像素烟花与照片星海"></div>
      <div class="fireworks-modal" hidden><div class="fireworks-modal-card" role="dialog" aria-modal="true" aria-label="照片预览"><button class="fireworks-close" type="button" aria-label="关闭">×</button><div class="fireworks-modal-image"><img alt=""></div></div></div>`;
    container.append(root); stage = root.querySelector('.fireworks-stage'); setupScene();
    stage.addEventListener('pointerdown', e => {
      if (phase !== 'explore' || open || interactiveFrame(e)) return;
      dragging = true; dragMoved = false; lastX = e.clientX; stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false; lastX = null; suppressClick = dragMoved; stage.releasePointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (phase !== 'explore' || open) return;
      const hit = interactiveFrame(e);
      stage.style.cursor = hit ? 'pointer' : dragging ? 'grabbing' : 'crosshair';
      if (dragging) {
        if (lastX !== null && Math.abs(e.clientX - lastX) > 2) dragMoved = true;
        if (lastX !== null) dragAngle += (e.clientX - lastX) / stage.clientWidth * Math.PI * 2 * motion.dragTurnsPerScreen;
        lastX = e.clientX; parallax = 0;
      } else if (!hit) {
        const x = (e.clientX / stage.clientWidth - .5) * 2;
        parallax = clamp(x * motion.followYawLimit, -motion.followYawLimit, motion.followYawLimit);
      }
      wantedAngle = dragAngle + parallax;
    });
    stage.addEventListener('pointerleave', () => { lastX = null; if (!dragging) { parallax = 0; wantedAngle = dragAngle; } });
    stage.addEventListener('wheel', e => { if (phase !== 'explore') return; e.preventDefault(); wantedZoom = clamp(wantedZoom + Math.sign(e.deltaY) * .5, 7, 14); }, { passive: false });
    stage.addEventListener('click', stageClick);
    root.querySelector('.fireworks-close').onclick = closeModal;
    root.querySelector('.fireworks-modal').onclick = e => { if (e.target.classList.contains('fireworks-modal')) closeModal(); };
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && open) closeModal(); });
    void loadPhotos();
  }

  function start() {
    if (phase !== 'idle') return;
    started = performance.now();
    phase = 'burst';
    root.dataset.phase = phase;
    raf = requestAnimationFrame(draw);
  }

  return {
    mount, start,
    suspend() { cancelAnimationFrame(raf); raf = 0; },
    resume() { if (phase !== 'idle' && renderer && !raf) raf = requestAnimationFrame(draw); },
    unmount() {
      cancelAnimationFrame(raf); raf = 0; observer?.disconnect(); root?.remove();
      frames.forEach(m => { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); });
      sparkMesh?.geometry.dispose(); sparkMesh?.material.dispose(); textMesh?.material.dispose();
      renderer?.dispose(); frames.length = 0; particles.length = 0; renderer = null; root = null;
    },
    dispose() { if (root) this.unmount(); },
  };
}
