// 3D office of the 10 eslarma agents: turn 360° with a finger, pinch to zoom, tap a desk to see what that agent does.
import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';

const COL = { ok: '#12A36F', work: '#12A36F', warn: '#E89B0C', err: '#E5484D', wait: '#9AA8A2' };
const FONT = 'Manrope, -apple-system, system-ui, sans-serif';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const redraw = (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
  return { tex, redraw };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function cut(g, s, max) { if (g.measureText(s).width <= max) return s; while (s.length && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
function lines(g, s, max, n) { const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); if (out.length > n) { out.length = n; out[n - 1] = cut(g, out[n - 1] + '…', max); } return out; }

export function mount(el, onPick) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 200); cam.position.set(12, 11, 14);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 7, maxDistance: 38, maxPolarAngle: 1.42, minPolarAngle: 0.25, autoRotate: true, autoRotateSpeed: 0.6 });
  ctl.target.set(0, 0.8, 0);
  const stopAuto = () => { ctl.autoRotate = false; };
  renderer.domElement.addEventListener('pointerdown', stopAuto);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8ebe2, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(8, 16, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
  scene.add(sun);

  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
  const box = (w, h, d, m, x, y, z, parent = scene) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b; };
  const W = 15, D = 11, H = 4.2;
  // floor platform, warm wood inside, white base
  box(W + 0.6, 0.4, D + 0.6, M(0xffffff), 0, -0.2, 0);
  box(W, 0.04, D, M(0xE9F1ED, { roughness: 0.9 }), 0, 0.02, 0);
  // walls: one-sided, so from outside you look straight in (360° view)
  const wallM = new THREE.MeshStandardMaterial({ color: 0xF7FAF9, roughness: 0.95, side: THREE.FrontSide });
  const walls = [[0, H / 2, -D / 2, 0, W], [0, H / 2, D / 2, Math.PI, W], [-W / 2, H / 2, 0, Math.PI / 2, D], [W / 2, H / 2, 0, -Math.PI / 2, D]];
  for (const [x, y, z, r, w] of walls) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallM); p.position.set(x, y, z); p.rotation.y = r; p.receiveShadow = true; scene.add(p); }
  // green glow strip along the floor
  const glow = new THREE.MeshBasicMaterial({ color: 0x2FD08F });
  for (const [w, d, x, z] of [[W, 0.06, 0, -D / 2 + 0.05], [W, 0.06, 0, D / 2 - 0.05], [0.06, D, -W / 2 + 0.05, 0], [0.06, D, W / 2 - 0.05, 0]]) box(w, 0.05, d, glow, x, 0.06, z).castShadow = false;

  // wall screens
  const screens = [], tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
  const big = canvasTex(1600, 800, drawBoard), side = canvasTex(900, 800, drawToday);
  const screen = (tex, w, h, x, y, z, r) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g);
    box(w + 0.16, h + 0.16, 0.08, M(0x1A2A24), 0, 0, 0.04, g);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); s.position.z = 0.09; g.add(s);
    s.userData.screen = 1; screens.push(g); return s;
  };
  screen(big.tex, 8, 4, 0, 2.35, -D / 2 + 0.02, 0);
  screen(side.tex, 4.2, 3.73, -W / 2 + 0.02, 2.25, -1.2, Math.PI / 2);

  // plants
  const plant = (x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
    box(0.55, 0.6, 0.55, M(0xffffff), 0, 0.3, 0, g);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), M(i % 2 ? 0x2E9E62 : 0x3FBF7A)); l.position.set(Math.sin(i * 1.7) * 0.28, 1.0 + (i % 3) * 0.28, Math.cos(i * 1.7) * 0.28); l.scale.set(1, 1.3, 1); l.castShadow = true; g.add(l); } };
  plant(-W / 2 + 0.7, -D / 2 + 0.7, 1.3); plant(W / 2 - 0.7, -D / 2 + 0.7, 1.1); plant(W / 2 - 0.7, D / 2 - 0.7, 1.2); plant(-W / 2 + 0.7, D / 2 - 0.7);
  // sofa corner
  box(2.6, 0.45, 0.9, M(0xB9D9CB), W / 2 - 2.2, 0.3, D / 2 - 0.75); box(2.6, 0.7, 0.25, M(0xA8CFBE), W / 2 - 2.2, 0.6, D / 2 - 0.3);

  // desks with agents
  const desks = [], picks = [];
  const skin = [0xE8B996, 0xC98E62, 0xF0C9A5, 0xA86F4C, 0xDDAA80];
  const shirt = [0x12A36F, 0xFFFFFF, 0x2D6E8E, 0x0E8A5F, 0xE6EFEA];
  for (let i = 0; i < 10; i++) {
    const row = i < 5 ? 0 : 1, col = i % 5;
    const x = -5.2 + col * 2.6, z = row ? 2.6 : -0.6;
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    box(2.0, 0.08, 1.0, M(0xFFFFFF, { roughness: 0.4 }), 0, 0.78, 0, g);
    for (const [lx, lz] of [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]]) box(0.06, 0.76, 0.06, M(0xC9D3CF), lx, 0.38, lz, g);
    box(0.5, 0.55, 0.85, M(0xF1F5F3), 0.65, 0.3, 0, g);
    // monitor
    box(0.08, 0.3, 0.08, M(0x2A3430), 0, 0.97, -0.3, g);
    const mon = canvasTex(320, 200, drawMon);
    box(1.0, 0.6, 0.05, M(0x1A2A24), 0, 1.35, -0.32, g);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.52), new THREE.MeshBasicMaterial({ map: mon.tex, toneMapped: false })); scr.position.set(0, 1.35, -0.29); g.add(scr);
    box(0.6, 0.02, 0.2, M(0xE3E9E6), 0, 0.83, 0.15, g);
    // chair
    box(0.6, 0.1, 0.6, M(0x2B3A35), 0, 0.5, 0.75, g); box(0.6, 0.65, 0.08, M(0x2B3A35), 0, 0.85, 1.05, g); box(0.06, 0.45, 0.06, M(0x8A9590), 0, 0.25, 0.75, g);
    // person
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 14), M(shirt[i % 5])); body.position.set(0, 0.95, 0.72); body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), M(skin[i % 5])); head.position.set(0, 1.47, 0.68); head.castShadow = true; g.add(head);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), M(i % 2 ? 0x1E2B26 : 0xF4F7F5)); cap.position.copy(head.position); g.add(cap);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.38, 4, 8), M(shirt[i % 5])); a.position.set(0.27 * s, 1.0, 0.45); a.rotation.x = 1.2; a.castShadow = true; g.add(a); }
    // status lamp and name tag
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9AA8A2 })); lamp.position.set(0, 2.15, 0.68); g.add(lamp);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.22, 24), new THREE.MeshBasicMaterial({ color: 0x9AA8A2, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); ring.position.copy(lamp.position); g.add(ring);
    const tag = canvasTex(512, 128, drawTag);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag.tex, depthTest: false, transparent: true })); sp.scale.set(1.9, 0.475, 1); sp.position.set(0, 2.6, 0.68); sp.renderOrder = 5; g.add(sp);
    // invisible hit box: the whole workplace is tappable
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.8, 2.2), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, 1.4, 0.3); g.add(hit);
    hit.userData.i = i; picks.push(hit);
    g.userData = { mon, tag, lamp, ring, head };
    desks.push(g);
  }

  let data = null;
  function update(o) {
    data = o; const A = (o && o.agents) || [];
    desks.forEach((g, i) => { const a = A[i]; g.visible = !!a; if (!a) return; const c = new THREE.Color(COL[a.state] || COL.wait);
      g.userData.lamp.material.color = c; g.userData.ring.material.color = c; g.userData.a = a;
      g.userData.mon.redraw(a); g.userData.tag.redraw(a); });
    big.redraw(A); side.redraw(o || {});
  }

  // tap = pick (only if the finger did not move = not a turn)
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam); const h = ray.intersectObjects(picks, false)[0];
    if (h) { const a = desks[h.object.userData.i].userData.a; if (a) onPick(a); }
  });

  function size() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 500 ? 54 : w < 800 ? 42 : 35; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(el); size();
  const clock = new THREE.Clock(); let alive = true;
  function frame() {
    if (!alive) return; requestAnimationFrame(frame);
    if (!el.offsetParent) return; // the office tab is hidden: save the battery
    const t = clock.getElapsedTime();
    desks.forEach((g, i) => { const a = g.userData.a; if (!a) return; const busy = a.state === 'work' || a.state === 'ok';
      g.userData.ring.lookAt(cam.position); g.userData.ring.scale.setScalar(1 + 0.25 * Math.sin(t * 3 + i));
      g.userData.head.position.y = 1.47 + (busy ? 0.015 * Math.sin(t * 4 + i * 2) : 0); });
    for (const g of screens) { nrm.set(0, 0, 1).applyQuaternion(g.quaternion); g.visible = tmp.copy(cam.position).sub(g.position).dot(nrm) > 0; } // a screen seen from behind would hide the room
    ctl.update(); renderer.render(scene, cam);
  }
  frame();
  return { update, zoom: (k) => { stopAuto(); const d = cam.position.clone().sub(ctl.target).multiplyScalar(k); if (d.length() > 6.5 && d.length() < 40) cam.position.copy(ctl.target).add(d); }, reset: () => { cam.position.set(12, 11, 14); ctl.autoRotate = true; }, resize: size };
}

const ST = { ok: 'Работает', work: 'Занят делом', warn: 'Нужно внимание', err: 'Не может работать', wait: 'Ждёт данных' };
function drawBoard(g, w, h, A) {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 10);
  g.fillStyle = '#13211B'; g.font = `800 56px ${FONT}`; g.fillText('Что делают сейчас', 56, 96);
  g.fillStyle = '#7B8A84'; g.font = `600 30px ${FONT}`; g.fillText('eslarma · 10 сотрудников', 56, 140);
  (A || []).slice(0, 10).forEach((a, i) => {
    const col = i < 5 ? 0 : 1, row = i % 5, x = 56 + col * 770, y = 190 + row * 118;
    rr(g, x, y, 730, 100, 24); g.fillStyle = '#F3F8F6'; g.fill();
    g.fillStyle = COL[a.state] || COL.wait; g.beginPath(); g.arc(x + 42, y + 50, 14, 0, 7); g.fill();
    g.fillStyle = '#13211B'; g.font = `800 32px ${FONT}`; g.fillText(cut(g, a.name, 600), x + 76, y + 42);
    g.fillStyle = '#4E5D57'; g.font = `500 26px ${FONT}`; g.fillText(cut(g, a.line || ST[a.state] || '', 630), x + 76, y + 80);
  });
}
function drawToday(g, w, h, o) {
  g.fillStyle = '#0E3D2C'; g.fillRect(0, 0, w, h);
  const t = o.today || {}, n = t.published || 0, pl = t.plan || 6, f = Math.min(1, n / pl);
  g.fillStyle = '#FFFFFF'; g.font = `700 44px ${FONT}`; g.fillText('Сегодня вышло', 60, 100);
  g.lineWidth = 46; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(w / 2, 400, 190, 0, 7); g.stroke();
  g.strokeStyle = '#2FD08F'; g.beginPath(); g.arc(w / 2, 400, 190, -Math.PI / 2, -Math.PI / 2 + Math.max(0.001, f) * Math.PI * 2); g.stroke();
  g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.font = `800 120px ${FONT}`; g.fillText(`${n}/${pl}`, w / 2, 440);
  const A = o.agents || [], ok = A.filter((a) => a.state === 'ok' || a.state === 'work').length, er = A.filter((a) => a.state === 'err').length;
  g.font = `700 38px ${FONT}`; g.fillStyle = '#2FD08F'; g.fillText(`${ok} работают`, w / 2 - (er ? 170 : 0), 700);
  if (er) { g.fillStyle = '#FF6B6E'; g.fillText(`${er} с ошибкой`, w / 2 + 190, 700); }
  g.textAlign = 'left';
}
function drawMon(g, w, h, a) {
  const c = COL[a.state] || COL.wait;
  g.fillStyle = '#0F1F1A'; g.fillRect(0, 0, w, h);
  g.fillStyle = c; g.fillRect(0, 0, w, 14);
  g.fillStyle = '#FFFFFF'; g.font = `800 30px ${FONT}`; g.fillText(cut(g, ST[a.state] || '', w - 40), 20, 62);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `500 22px ${FONT}`;
  lines(g, a.line || '', w - 40, 4).forEach((l, k) => g.fillText(l, 20, 100 + k * 26));
}
function drawTag(g, w, h, a) {
  rr(g, 8, 18, w - 16, 92, 46); g.fillStyle = 'rgba(255,255,255,.96)'; g.shadowColor = 'rgba(16,70,50,.25)'; g.shadowBlur = 14; g.fill(); g.shadowBlur = 0;
  g.fillStyle = COL[a.state] || COL.wait; g.beginPath(); g.arc(56, 64, 15, 0, 7); g.fill();
  g.fillStyle = '#13211B'; g.font = `800 36px ${FONT}`; g.fillText(cut(g, a.name, w - 120), 88, 77);
}
