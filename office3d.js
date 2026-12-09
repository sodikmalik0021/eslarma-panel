// 3D office v3 of the eslarma agents: real people (Microsoft Rocketbox avatars, MIT) and real furniture (Poly Haven, CC0),
// a glass director's cabinet, a coffee corner, 2 relax chairs, a tea/interview table and file shelves.
// Turn 360° with a finger, pinch to zoom. Tap a worker: the camera flies to his monitors with his live work.
import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'https://esm.sh/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'https://esm.sh/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'https://esm.sh/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js';

const COL = { ok: '#12A36F', work: '#12A36F', warn: '#E89B0C', err: '#E5484D', wait: '#9AA8A2' };
const ST = { ok: 'Работает', work: 'Занят делом', warn: 'Нужно внимание', err: 'Не может работать', wait: 'Ждёт данных' };
const OS = { done: ['выполнено', '#12A36F'], wait: ['в работе', '#E89B0C'], doing: ['делается', '#E89B0C'], noted: ['принято', '#38A0D6'], failed: ['ошибка', '#E5484D'], owner: ['ждёт вас', '#E5484D'] };
const FONT = 'Manrope, -apple-system, system-ui, sans-serif';
const PHONE = Math.min(innerWidth, innerHeight) < 600;
const BASE = new URL('./m/', import.meta.url), V = '?v=6';
const asset = (p) => new URL(p + V, BASE).href;

// who sits where (order of the desks) and which person plays him
const ORDER = ['lectures', 'zikr', 'painter', 'qa', 'captions', 'publisher', 'analyst', 'strategist', 'doctor', 'reporter'];
const CAST = { // everyone in business clothes (owner 2026-12-07)
  lectures: ['Business_Male_01', 'm'], zikr: ['Business_Female_02', 'f'], painter: ['Business_Male_05', 'm'], qa: ['Business_Female_01', 'f'],
  captions: ['Business_Female_03', 'f'], publisher: ['Business_Male_02', 'm'], analyst: ['Business_Male_03', 'm'], strategist: ['Business_Male_04', 'm'],
  doctor: ['Business_Male_06', 'm'], reporter: ['Business_Female_04', 'f'], director: ['Male_Adult_03', 'm'], assistant: ['Female_Adult_01', 'f'],
};
// the assistant is a young blonde woman who chooses her own outfit every day (owner 2026-12-07)
const LOOKS = ['Female_Adult_01', 'Female_Adult_13', 'Female_Adult_17'];
{ const day = Math.floor((Date.now() + 6 * 3600e3) / 864e5); CAST.assistant[0] = LOOKS[((day * 2654435761) >>> 0) % LOOKS.length]; }
const CLIPS = { sit: 'sit_table_idle_neutral_01', think: 'sit_table_gestic_thoughtful', look: 'sit_table_idle_look_around', relax: 'sit_chair_idle_relaxed_01', walk: 'walk_neutral_01', idle: 'idle_neutral_01', drink: 'drink_drinking' };

// ---------- small helpers ----------
const G = {};
const rgeo = (w, h, d, r = 0.03) => G[[w, h, d, r]] ||= new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0, ...o });
const MAT = {
  white: M(0xF7F8F8, { roughness: 0.35 }), pedestal: M(0xF2F3F3, { roughness: 0.45 }), handle: M(0x8C9399, { metalness: 0.6, roughness: 0.3 }),
  black: M(0x1E2226, { roughness: 0.55 }), mesh: M(0x23282D, { roughness: 0.85 }), chrome: M(0xB8BEC4, { metalness: 0.8, roughness: 0.25 }),
  leather: M(0x2A2420, { roughness: 0.45 }), bezel: M(0x111418, { roughness: 0.3 }), key: M(0xE9ECEE, { roughness: 0.5 }),
  pot: M(0xFFFFFF, { roughness: 0.4 }), potDark: M(0x2C3136, { roughness: 0.5 }), leaf: M(0x2F8F55, { roughness: 0.7 }), leaf2: M(0x3FAE68, { roughness: 0.7 }),
  wall: M(0xE6EAEE, { roughness: 0.95 }), base: M(0xD9DEE3, { roughness: 0.8 }), frame: M(0x2A2F34, { roughness: 0.4, metalness: 0.5 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xCFE6EE, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  frost: new THREE.MeshStandardMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.55, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  rug: M(0x9FB7AE, { roughness: 1 }), alu: M(0xC9CDD1, { metalness: 0.7, roughness: 0.3 }), keycap: M(0xF4F5F6, { roughness: 0.45 }),
  felt: M(0x2A2E33, { roughness: 1 }), mouse: M(0xF6F7F8, { roughness: 0.18 }), steel: M(0xF1F2F3, { roughness: 0.32, metalness: 0.25 }),
  apple: M(0xCDD1D5, { metalness: 0.75, roughness: 0.28 }), imacWhite: M(0xF4F5F6, { roughness: 0.15 }), sky: new THREE.MeshBasicMaterial({ color: 0xDDEEFF, toneMapped: false }),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent && parent.add(m); return m;
}
const rb = (w, h, d, mat, x, y, z, p, r) => mesh(rgeo(w, h, d, r), mat, x, y, z, p);
// a phone draws every part separately: glue the still parts that share a material into one (1500 parts -> ~150, smooth 360°)
function bake(root) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), bins = new Map();
  (function walk(o) { for (const c of o.children) { if (c.userData.solo) continue;
    if (c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && !Array.isArray(c.material) && c.visible) {
      const g = c.geometry, k = c.material.uuid + '|' + Object.keys(g.attributes).sort().join() + '|' + Object.keys(g.morphAttributes).length;
      if (!bins.has(k)) bins.set(k, []); bins.get(k).push(c); }
    walk(c); } })(root);
  for (const list of bins.values()) { if (list.length < 2) continue;
    const geos = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); });
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose()); if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material); m.castShadow = list.some((x) => x.castShadow); m.receiveShadow = true; root.add(m);
    list.forEach((x) => x.parent.remove(x)); }
  return root;
}
const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r, mat, p) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const m = mesh(G['cap' + r + len.toFixed(2)] ||= new THREE.CapsuleGeometry(r, Math.max(0.01, len), 4, 10), mat, ...A.clone().add(B).multiplyScalar(0.5).toArray(), p);
  m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
function canvasTex(w, h, draw, k = 1) { // k = pixels per unit: screens get more pixels when the camera comes close
  const c = document.createElement('canvas'); let K = k, last = []; c.width = Math.round(w * K); c.height = Math.round(h * K);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const o = { tex, redraw: (...a) => { last = a; const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; },
    setK: (n) => { if (n === K) return; K = n; c.width = Math.round(w * K); c.height = Math.round(h * K); tex.dispose(); if (last.length) o.redraw(...last); } };
  return o;
}
const SK = PHONE ? 1.35 : 1.8; // everyday sharpness of the workers' screens
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function cut(g, s, max) { s = String(s || ''); if (g.measureText(s).width <= max) return s; while (s.length && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
function wrap(g, s, max, n) { const out = []; let cur = ''; for (const w of String(s || '').split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); if (out.length > n) { out.length = n; out[n - 1] = cut(g, out[n - 1] + '…', max); } return out; }
const hhmm = (s) => { const d = new Date(s); if (isNaN(d)) return ''; const t = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '') + ' ' + t; };
const ago = (s) => { if (!s) return ''; const m = Math.round((Date.now() - new Date(s)) / 60000); return m < 1 ? 'только что' : m < 60 ? m + ' мин назад' : m < 2880 ? Math.round(m / 60) + ' ч назад' : Math.round(m / 1440) + ' дн назад'; };

// ---------- simple furniture made in code ----------
let LEG = null;
function desk(p) { // a cosy desk (owner 2026-12-08): rounded light-oak top on slim white legs, a small mint drawer unit
  const g = new THREE.Group(); p.add(g);
  rb(1.6, 0.04, 0.8, MAT.oak ||= M(0xE6CCA4, { roughness: 0.55 }), 0, 0.765, 0, g, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(LEG ||= new THREE.CylinderGeometry(0.024, 0.015, 0.745, 14), MAT.legW ||= M(0xF7F6F2, { roughness: 0.45 }), 0.72 * sx, 0.372, 0.32 * sz, g);
  rb(0.4, 0.5, 0.48, MAT.drawer ||= M(0xCDEBDD, { roughness: 0.65 }), 0.5, 0.3, -0.1, g, 0.045);
  for (let k = 0; k < 2; k++) rb(0.14, 0.014, 0.014, MAT.handle, 0.5, 0.2 + k * 0.22, 0.145, g, 0.005);
  return g;
}
let chairSrc = null; // set by mount(): name -> Promise of the loaded model
function chair(p, z, exec) { // ergonomic mesh chair with a headrest; exec = the director's tall leather one (models made in Blender)
  const g = new THREE.Group(); g.position.z = z; g.userData.solo = true; p.add(g);
  if (chairSrc) chairSrc(exec ? 'exec_chair' : 'office_chair').then((o) => { const c = o.clone(); c.rotation.y = Math.PI;
    if (!exec) c.traverse((m) => { if (m.isMesh) { const one = !Array.isArray(m.material), ms = [].concat(m.material).map((x) => { const n = x.clone(); if ((n.metalness || 0) < 0.5 && n.color) { n.color.set(0xF5F3EE); n.roughness = 0.85; n.map = null; } return n; }); m.material = one ? ms[0] : ms; } }); // soft white seat (owner 2026-12-08)
    g.add(c); });
  return g;
}
const IMAC = [0xB9CDE0, 0xC4DCC9, 0xE6C8CB, 0xD7DBDF, 0xE9DDB8, 0xD3C7E2, 0xEFCDB0];
function monitor(p, x, z, rotY, tex, kind = 'imac', tint = IMAC[3]) { // Apple: iMac 24" or Studio Display, the screen faces +z of p
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; p.add(g);
  const W = 0.62, SH = 0.355, y0 = 0.945; // screen size and its bottom edge
  if (kind === 'imac') {
    const body = M(tint, { roughness: 0.32, metalness: 0.45 });
    rb(0.17, 0.008, 0.14, body, 0, 0.784, 0.0, g, 0.004);
    const st = rb(0.15, 0.2, 0.008, body, 0, 0.87, -0.05, g, 0.004); st.rotation.x = -0.25;
    rb(W, SH + 0.12, 0.012, body, 0, y0 - 0.09 + (SH + 0.12) / 2, -0.008, g, 0.01);
    rb(W - 0.004, SH + 0.026, 0.004, MAT.imacWhite, 0, y0 + SH / 2, -0.0005, g, 0.002);
  } else {
    rb(0.2, 0.008, 0.16, MAT.apple, 0, 0.784, 0.0, g, 0.004);
    const st = rb(0.16, 0.36, 0.01, MAT.apple, 0, 0.95, -0.07, g, 0.004); st.rotation.x = -0.2;
    rb(W + 0.03, SH + 0.03, 0.022, MAT.apple, 0, y0 + SH / 2, -0.013, g, 0.008);
    rb(W + 0.026, SH + 0.026, 0.004, MAT.bezel, 0, y0 + SH / 2, -0.0005, g, 0.002);
  }
  return mesh(new THREE.PlaneGeometry(W, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, y0 + SH / 2, 0.002, g, false);
}
function keyboard(p, x, z) { // Apple Magic Keyboard: a thin aluminium wedge with white keys
  const g = new THREE.Group(); g.position.set(x, 0.78, z); p.add(g);
  rb(0.28, 0.008, 0.115, MAT.apple, 0, 0.004, 0, g, 0.003);
  const keys = new THREE.InstancedMesh(G.key ||= new THREE.BoxGeometry(0.0158, 0.003, 0.0158), MAT.keycap, 14 * 5), m4 = new THREE.Matrix4();
  let n = 0; for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { m4.makeTranslation(-0.1235 + c * 0.019, 0.0095, -0.046 + r * 0.019); keys.setMatrixAt(n++, m4); }
  g.add(keys); rb(0.095, 0.003, 0.0158, MAT.keycap, -0.01, 0.0095, 0.049, g, 0.002);
  return g;
}
function mouse(p, x, z) { // Apple Magic Mouse
  const g = new THREE.Group(); g.position.set(x, 0.78, z); p.add(g);
  const m = mesh(G.mouse ||= new THREE.SphereGeometry(0.03, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.mouse, 0, 0, 0, g); m.scale.set(0.95, 0.36, 1.9);
  return g;
}
// ---------- what the screens show ----------
function boardNow(g, w, h, A, page = 0) { // the big wall: page 0 = what everyone does now, page 1 = the team's latest work; a live clock
  g.fillStyle = '#F7FAF9'; g.fillRect(0, 0, w, h); g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#13211B'; g.font = `800 72px ${FONT}`; g.fillText(page ? 'Последние дела команды' : 'Что делают сейчас', 70, 120);
  const last = (A || []).map((a) => a.at).filter(Boolean).sort().pop();
  g.fillStyle = '#5B6B64'; g.font = `600 36px ${FONT}`; g.fillText(`eslarma · директор и 10 сотрудников${last ? ' · обновлено ' + ago(last) : ''}`, 70, 176);
  g.textAlign = 'right'; g.fillStyle = '#13211B'; g.font = `800 64px ${FONT}`; g.fillText(new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }), w - 70, 118);
  [0, 1].forEach((k) => { g.fillStyle = k === page ? '#12A36F' : '#C9D6D0'; g.beginPath(); g.arc(w - 120 + k * 40, 168, 11, 0, 7); g.fill(); }); g.textAlign = 'left';
  if (page) { // what they did, newest first
    const F = (A || []).flatMap((a) => (a.log || []).slice(0, 4).map((e) => ({ ...e, name: a.name }))).filter((e) => e.text).sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 7);
    if (!F.length) { g.fillStyle = '#5B6B64'; g.font = `600 44px ${FONT}`; g.fillText('Записей пока нет.', 70, 300); return; }
    F.forEach((e, i) => { const y = 225 + i * 112, bad = /ошибк|не может|не принимает/i.test(e.text);
      rr(g, 70, y, w - 140, 96, 26); g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = '#E3ECE8'; g.lineWidth = 3; g.stroke();
      g.fillStyle = bad ? '#E5484D' : '#12A36F'; g.beginPath(); g.arc(112, y + 48, 13, 0, 7); g.fill();
      g.fillStyle = '#5B6B64'; g.font = `700 34px ${FONT}`; g.fillText(hhmm(e.at), 146, y + 60);
      g.fillStyle = '#13211B'; g.font = `800 38px ${FONT}`; g.fillText(cut(g, e.name, 440), 380, y + 60);
      g.fillStyle = bad ? '#B42318' : '#33433D'; g.font = `600 36px ${FONT}`; g.fillText(cut(g, e.text, w - 140 - 880), 860, y + 60); });
    return;
  }
  (A || []).slice(0, 10).forEach((a, i) => {
    const col = i < 5 ? 0 : 1, row = i % 5, x = 70 + col * 1000, y = 225 + row * 156, c = COL[a.state] || COL.wait;
    rr(g, x, y, 950, 136, 30); g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = '#E3ECE8'; g.lineWidth = 3; g.stroke();
    rr(g, x + 26, y + 30, 76, 76, 22); g.fillStyle = c + '22'; g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x + 64, y + 68, 18, 0, 7); g.fill();
    g.fillStyle = '#13211B'; g.font = `800 40px ${FONT}`; g.fillText(cut(g, a.name, 560), x + 128, y + 62);
    g.font = `800 26px ${FONT}`; const st = ST[a.state] || '', sw = g.measureText(st).width + 36;
    rr(g, x + 950 - sw - 26, y + 26, sw, 46, 14); g.fillStyle = c + '1F'; g.fill(); g.fillStyle = c; g.fillText(st, x + 950 - sw - 8, y + 58);
    g.fillStyle = '#4E5D57'; g.font = `500 32px ${FONT}`; g.fillText(cut(g, a.line, 790), x + 128, y + 108);
  });
}
function boardToday(g, w, h, o) {
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0E3D2C'); bg.addColorStop(1, '#0B2E3F'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const sl = (o && o.slots) || [], zk = (o && o.zikr_slots) || [], t = (o && o.today) || {}, n = t.published || 0, pl = t.plan || sl.length || 3;
  const f = Math.min(1, n / pl), cx = 330, cy = h / 2 + 30;
  g.fillStyle = '#FFFFFF'; g.font = `800 60px ${FONT}`; g.fillText('Сегодня вышло', 70, 110);
  g.lineWidth = 56; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 200, 0, 7); g.stroke();
  g.strokeStyle = '#2FD08F'; g.beginPath(); g.arc(cx, cy, 200, -Math.PI / 2, -Math.PI / 2 + Math.max(0.0001, f) * Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; g.font = `800 120px ${FONT}`; g.fillText(`${n}/${pl}`, cx, cy + 42); g.textAlign = 'left';
  const step = Math.min(130, 600 / Math.max(1, sl.length));
  sl.forEach((s, i) => { const y = 200 + i * step, done = i < n;
    rr(g, 640, y, 640, Math.min(100, step - 18), 24); g.fillStyle = done ? 'rgba(47,208,143,.22)' : 'rgba(255,255,255,.08)'; g.fill();
    const cy2 = y + Math.min(100, step - 18) / 2;
    g.fillStyle = done ? '#2FD08F' : 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(690, cy2, 16, 0, 7); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = `800 44px ${FONT}`; g.fillText(s, 730, cy2 + 15);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `600 36px ${FONT}`; g.fillText((zk.includes(s) ? 'зикр' : 'лекция') + (done ? ' · вышла' : ''), 900, cy2 + 13); });
}
function boardViews(g, w, h, D) {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#13211B'; g.font = `800 52px ${FONT}`; g.fillText('Просмотры', 56, 92);
  g.fillStyle = '#7B8A84'; g.font = `600 30px ${FONT}`; g.fillText('последние ролики', 56, 136);
  const R = ((D && D.reels) || []).filter((r) => r.views != null).slice(0, 10).reverse();
  const vals = R.length ? R.map((r) => +r.views || 0) : [], mx = Math.max(1, ...vals);
  const x0 = 56, y0 = h - 70, bw = (w - 112) / Math.max(1, vals.length);
  g.strokeStyle = '#EEF3F1'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x0, y0 - k * (y0 - 200) / 3); g.lineTo(w - 56, y0 - k * (y0 - 200) / 3); g.stroke(); }
  if (!vals.length) { g.fillStyle = '#7B8A84'; g.font = `600 34px ${FONT}`; g.fillText('Появятся, когда аналитик соберёт цифры', 56, h / 2 + 40); }
  vals.forEach((v, i) => { const bh = Math.max(6, (v / mx) * (y0 - 210)), x = x0 + i * bw + bw * 0.18;
    const gr = g.createLinearGradient(0, y0 - bh, 0, y0); gr.addColorStop(0, i === vals.length - 1 ? '#2FD08F' : '#12A36F'); gr.addColorStop(1, '#0E8A5F');
    rr(g, x, y0 - bh, bw * 0.64, bh, Math.min(12, bh / 2)); g.fillStyle = gr; g.fill(); });
  if (R.length) { g.fillStyle = '#13211B'; g.font = `800 40px ${FONT}`; g.textAlign = 'right'; g.fillText((+R[R.length - 1].views).toLocaleString('ru-RU'), w - 56, 92); g.textAlign = 'left'; }
}
function boardTeam(g, w, h, A) {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#13211B'; g.font = `800 52px ${FONT}`; g.fillText('Команда', 56, 92);
  const parts = [['ok', 'Работают'], ['warn', 'Внимание'], ['err', 'Ошибка'], ['wait', 'Ждут']].map(([k, l]) => [l, (A || []).filter((a) => (k === 'ok' ? ['ok', 'work'] : [k]).includes(a.state)).length, COL[k]]);
  const tot = Math.max(1, parts.reduce((s, p) => s + p[1], 0)); let a0 = -Math.PI / 2; const cx = 250, cy = h / 2 + 40;
  g.lineWidth = 70; g.lineCap = 'butt';
  for (const [, n, c] of parts) { if (!n) continue; const a1 = a0 + (n / tot) * Math.PI * 2; g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, 140, a0 + 0.03, a1 - 0.03); g.stroke(); a0 = a1; }
  g.textAlign = 'center'; g.fillStyle = '#13211B'; g.font = `800 80px ${FONT}`; g.fillText(String((A || []).length || 10), cx, cy + 28); g.textAlign = 'left';
  parts.forEach(([l, n, c], i) => { const y = 230 + i * 92; g.fillStyle = c; g.beginPath(); g.arc(520, y, 16, 0, 7); g.fill();
    g.fillStyle = '#13211B'; g.font = `700 38px ${FONT}`; g.fillText(`${l}: ${n}`, 552, y + 13); });
}
function boardNotes(g, w, h, A) {
  g.fillStyle = '#F7FAF9'; g.fillRect(0, 0, w, h); g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#13211B'; g.font = `800 60px ${FONT}`; g.fillText('Отчёт и план', 64, 110);
  const pick = (id) => (A || []).find((a) => a.id === id) || {};
  [['Отчётчик', pick('reporter').line], ['Стратег', pick('strategist').line]].forEach(([t, s], i) => {
    const y = 160 + i * 300; rr(g, 64, y, w - 128, 270, 32); g.fillStyle = '#FFFFFF'; g.fill();
    g.fillStyle = '#12A36F'; g.font = `800 36px ${FONT}`; g.fillText(t, 104, y + 64);
    g.fillStyle = '#13211B'; g.font = `600 38px ${FONT}`; wrap(g, s || 'Пока нет данных.', w - 210, 3).forEach((l, k) => g.fillText(l, 104, y + 124 + k * 50));
  });
}
function boardOrders(g, w, h, d) { // the director's wall: his orders and what became of them
  g.fillStyle = '#10202A'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2B33D'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#FFFFFF'; g.font = `800 64px ${FONT}`; g.fillText('Приказы директора', 64, 112);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `600 34px ${FONT}`; g.fillText(d ? `Сегодня: ${d.today || 0} · проверял ${ago(d.at)}` : 'Директор ещё не начал смену', 64, 166);
  const O = (d && d.orders) || [];
  if (!O.length) { g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `600 40px ${FONT}`; wrap(g, d ? d.line : 'Первые приказы появятся после его проверки (каждый час).', w - 128, 3).forEach((l, k) => g.fillText(l, 64, 260 + k * 54)); return; }
  O.slice(0, 6).forEach((o, i) => { const y = 200 + i * 132, [st, c] = OS[o.status] || OS.wait;
    rr(g, 64, y, w - 128, 116, 24); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `700 28px ${FONT}`; g.fillText(hhmm(o.at) + ' · ' + (o.to === 'owner' ? 'вам' : o.to_name || o.to), 92, y + 42);
    g.font = `800 26px ${FONT}`; const sw = g.measureText(st).width + 32; rr(g, w - 92 - sw, y + 16, sw, 40, 12); g.fillStyle = c + '33'; g.fill(); g.fillStyle = c; g.fillText(st, w - 76 - sw, y + 45);
    g.fillStyle = '#FFFFFF'; g.font = `600 34px ${FONT}`; g.fillText(cut(g, o.text, w - 190), 92, y + 92); });
}
// what each worker's own computer shows while he works: the program of his job, with his real current task typed in
const APP = { lectures: 'Монтаж · лекция', zikr: 'Монтаж · зикр', painter: 'Картины к ролику', qa: 'Проверка ролика', captions: 'Подпись к ролику', publisher: 'Instagram · публикации',
  analyst: 'Аналитика', director: 'Аналитика директора', strategist: 'План роста', doctor: 'Терминал · проверка систем', reporter: 'Отчёт владельцу', assistant: 'Исправления программы' };
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
function typed(s, t, speed = 14) { s = String(s || ''); const n = Math.floor(t * speed) % (s.length + 40); return s.slice(0, Math.min(s.length, n)); }
function jobReal(g, x, y, w, h, a, t) { // the worker's real work from the program's data (agents.json "work")
  const W = a.work, id = a.id, head = (s) => { g.fillStyle = '#13211B'; g.font = `800 20px ${FONT}`; g.fillText(cut(g, s, w), x, y + 18); };
  if ((id === 'lectures' || id === 'zikr') && W.shots && W.shots.length) { // the editor: the real phrases of the reel, the one under the playhead is typed as a subtitle
    const pw = w * 0.56, ph = h - 132, n = W.shots.length, cur = Math.floor(t / 2.4) % n, gr = g.createLinearGradient(x, y + 26, x + pw, y + 26 + ph);
    head(W.title || a.name); gr.addColorStop(0, id === 'zikr' ? '#0E4D36' : '#2B3B52'); gr.addColorStop(1, id === 'zikr' ? '#1F7A55' : '#5B4A3A'); g.fillStyle = gr; rr(g, x, y + 28, pw, ph, 8); g.fill();
    g.fillStyle = 'rgba(0,0,0,.55)'; rr(g, x + 8, y + 28 + ph - 50, pw - 16, 42, 8); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = `700 18px ${FONT}`; wrap(g, typed(W.shots[cur], t % 2.4, 18), pw - 32, 2).forEach((l, k) => g.fillText(l, x + 16, y + 28 + ph - 32 + k * 20));
    g.font = `700 15px ${FONT}`; for (let i = 0; i < Math.min(n, 6); i++) { const k = (cur + i) % n, yy = y + 28 + i * 34; g.fillStyle = i ? '#EEF3F1' : '#D6F3E6'; rr(g, x + pw + 10, yy, w - pw - 10, 30, 6); g.fill(); g.fillStyle = '#33433D'; g.fillText(cut(g, (k + 1) + '. ' + W.shots[k], w - pw - 26), x + pw + 18, yy + 20); }
    const ty = y + 36 + ph; for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { g.fillStyle = ['#5B8DEF', '#2FD08F', '#F2B33D'][r]; const cw = w / n; rr(g, x + i * cw + 1, ty + r * 26, cw - 3, 22, 4); g.fill(); }
    g.fillStyle = '#FF5A5F'; g.fillRect(x + (cur + (t % 2.4) / 2.4) * (w / n), ty - 4, 3, 84);
    g.fillStyle = '#5B6B64'; g.font = `700 15px ${FONT}`; g.fillText(W.stage || '', x, y + h - 2); return true; }
  if (id === 'painter' && W.scenes && W.scenes.length) { head('Сцены: ' + (W.title || ''));
    const n = W.scenes.length, done = Math.floor(t / 1.6) % (n + 2), cw = (w - 20) / 3, ch = (h - 60) / 2;
    W.scenes.slice(0, 6).forEach((s, i) => { const cx = x + (i % 3) * (cw + 10), cy = y + 30 + Math.floor(i / 3) * (ch + 10);
      if (i < done) { const hu = (hash(s) % 360), gr = g.createLinearGradient(cx, cy, cx, cy + ch); gr.addColorStop(0, `hsl(${hu},40%,66%)`); gr.addColorStop(1, `hsl(${(hu + 40) % 360},35%,34%)`); g.fillStyle = gr; rr(g, cx, cy, cw, ch, 8); g.fill(); }
      else { g.fillStyle = '#E9EEF0'; rr(g, cx, cy, cw, ch, 8); g.fill(); if (i === done) { g.fillStyle = '#12A36F'; g.fillRect(cx + 8, cy + ch - 14, (cw - 16) * ((t % 1.6) / 1.6), 6); } }
      g.fillStyle = i < done ? '#FFFFFF' : '#5B6B64'; g.font = `700 14px ${FONT}`; wrap(g, s, cw - 16, 2).forEach((l, k) => g.fillText(l, cx + 8, cy + 20 + k * 17)); }); return true; }
  if (id === 'qa' && W.checks && W.checks.length) { head('Проверяю: ' + (W.title || '')); const n = Math.floor(t / 1.1) % (W.checks.length + 2);
    W.checks.forEach(([s, ok], i) => { const yy = y + 34 + i * 40, done = i < n; g.fillStyle = done ? (ok ? '#12A36F' : '#D92D20') : '#E1E8E5'; rr(g, x, yy, 28, 28, 7); g.fill();
      if (done) { g.strokeStyle = '#FFF'; g.lineWidth = 4; g.beginPath(); if (ok) { g.moveTo(x + 6, yy + 15); g.lineTo(x + 12, yy + 21); g.lineTo(x + 23, yy + 8); } else { g.moveTo(x + 8, yy + 8); g.lineTo(x + 20, yy + 20); g.moveTo(x + 20, yy + 8); g.lineTo(x + 8, yy + 20); } g.stroke(); }
      g.fillStyle = '#13211B'; g.font = `700 20px ${FONT}`; g.fillText(cut(g, s, w - 50), x + 40, yy + 21); }); return true; }
  if (id === 'captions' && W.caption) { head('Подпись: ' + (W.title || '')); g.font = `600 18px ${FONT}`; g.fillStyle = '#13211B';
    const txt = typed(W.caption.replace(/\n+/g, ' ¶ '), t, 22) + (t % 1 < 0.5 ? '|' : ''); wrap(g, txt, w, 8).forEach((l, i) => g.fillText(l.replace(/ ¶ /g, '  '), x, y + 50 + i * 24)); return true; }
  if (id === 'publisher' && W.slots) { head('Instagram @eslarma.uz — сегодня'); W.slots.slice(0, 4).forEach(([tm, hook, done], i) => { const yy = y + 30 + i * 54;
      g.fillStyle = '#F3F6F5'; rr(g, x, yy, w, 48, 10); g.fill(); const gr = g.createLinearGradient(x + 6, yy, x + 42, yy + 42); gr.addColorStop(0, '#F58529'); gr.addColorStop(1, '#DD2A7B'); g.fillStyle = gr; rr(g, x + 6, yy + 6, 36, 36, 8); g.fill();
      g.fillStyle = '#13211B'; g.font = `800 19px ${FONT}`; g.fillText(tm + (done ? ' ✓ вышел' : ' · ждёт'), x + 52, yy + 20); g.fillStyle = '#5B6B64'; g.font = `600 15px ${FONT}`; g.fillText(cut(g, hook || (done ? '' : 'выйдет сам'), w - 64), x + 52, yy + 40); });
    if (W.next) { g.fillStyle = '#0E7A52'; g.font = `700 16px ${FONT}`; g.fillText(cut(g, 'Следующий: ' + W.next, w), x, y + h - 4); } return true; }
  if (id === 'analyst' && W.views && W.views.length) { head('Просмотры последних роликов'); const V = W.views, mx = Math.max(1, ...V.map((v) => v[1])), bw = w / V.length, n = Math.min(V.length, 1 + Math.floor(t * 2) % (V.length + 3));
    V.forEach(([s, v], i) => { if (i >= n) return; const bh = (h - 90) * v / mx, bx = x + i * bw + 3; g.fillStyle = i === V.length - 1 ? '#F2B33D' : '#12A36F'; rr(g, bx, y + h - 40 - bh, bw - 6, bh, 4); g.fill();
      g.fillStyle = '#13211B'; g.font = `800 14px ${FONT}`; g.textAlign = 'center'; g.fillText(String(v), bx + (bw - 6) / 2, y + h - 46 - bh); g.textAlign = 'left'; });
    g.fillStyle = '#5B6B64'; g.font = `600 15px ${FONT}`; g.fillText(cut(g, 'последний: ' + V[V.length - 1][0], w), x, y + h - 14); return true; }
  if ((id === 'strategist' || id === 'director') && W.cards && W.cards.length) { head(id === 'director' ? 'Мои выводы по цифрам' : 'План роста'); g.fillStyle = '#5B6B64'; g.font = `600 15px ${FONT}`; wrap(g, W.title || '', w, 2).forEach((l, i) => g.fillText(l, x, y + 42 + i * 18));
    W.cards.forEach((c, i) => { const yy = y + 84 + i * 58, sh = Math.floor(t / 2) % (W.cards.length + 1) > i; g.fillStyle = sh ? '#FFFFFF' : '#F3F6F5'; rr(g, x, yy, w, 52, 8); g.fill(); g.fillStyle = ['#12A36F', '#F2B33D', '#5B8DEF', '#DD2A7B'][i % 4]; g.fillRect(x, yy, 5, 52);
      g.fillStyle = '#13211B'; g.font = `700 15px ${FONT}`; wrap(g, c, w - 20, 2).forEach((l, k) => g.fillText(l, x + 14, yy + 21 + k * 19)); }); return true; }
  return false;
}
function jobView(g, x, y, w, h, a, t) {
  try { if (a.work && jobReal(g, x, y, w, h, a, t)) return; } catch (e) { console.warn('screen', a.id, e); }
  const id = a.id, k = hash(a.line);
  if (id === 'lectures' || id === 'zikr') { // video editor: preview with the subtitle being typed, 3 tracks, moving playhead
    const pw = w * 0.5, ph = h - 120, gr = g.createLinearGradient(x, y, x + pw, y + ph);
    gr.addColorStop(0, id === 'zikr' ? '#0E4D36' : '#2B3B52'); gr.addColorStop(1, id === 'zikr' ? '#1F7A55' : '#5B4A3A'); g.fillStyle = gr; rr(g, x, y, pw, ph, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(x + pw / 2 - 14, y + ph / 2 - 18); g.lineTo(x + pw / 2 + 18, y + ph / 2); g.lineTo(x + pw / 2 - 14, y + ph / 2 + 18); g.fill();
    g.fillStyle = 'rgba(0,0,0,.55)'; rr(g, x + 10, y + ph - 46, pw - 20, 36, 8); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = `700 20px ${FONT}`; g.fillText(cut(g, typed(a.line, t, 10) + (t % 1 < 0.5 ? '|' : ''), pw - 40), x + 20, y + ph - 22);
    g.fillStyle = '#9FB0AA'; g.font = `700 18px ${FONT}`; g.fillText('Клипы', x + pw + 16, y + 22);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { g.fillStyle = ['#3E6B8C', '#6B8C3E', '#8C6B3E', '#3E8C7A'][(r + c + k) % 4]; rr(g, x + pw + 16 + c * ((w - pw - 32) / 2 + 4), y + 34 + r * 44, (w - pw - 40) / 2, 38, 6); g.fill(); }
    const ty = y + ph + 10, tw = w; ['#5B8DEF', '#2FD08F', '#F2B33D'].forEach((cl, r) => { let cx = x; let n = 0;
      while (cx < x + tw - 10) { const L = 60 + ((k >> (r + n)) % 5) * 30; g.fillStyle = cl; rr(g, cx, ty + r * 34, Math.min(L, x + tw - cx), 28, 5); g.fill(); cx += L + 4; n++; } });
    const px = x + ((t * 40) % tw); g.fillStyle = '#FF5A5F'; g.fillRect(px, ty - 6, 3, 110); return;
  }
  if (id === 'painter') { // pictures for the phrases appear one by one
    const n = Math.floor(t / 1.4) % 8, cw = (w - 20) / 3, ch = (h - 50) / 2;
    for (let i = 0; i < 6; i++) { const cx = x + (i % 3) * (cw + 10), cy = y + Math.floor(i / 3) * (ch + 10);
      if (i < n) { const gr = g.createLinearGradient(cx, cy, cx, cy + ch); const hu = (k + i * 47) % 360; gr.addColorStop(0, `hsl(${hu},45%,62%)`); gr.addColorStop(1, `hsl(${(hu + 40) % 360},40%,32%)`);
        g.fillStyle = gr; rr(g, cx, cy, cw, ch, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(cx + cw * 0.7, cy + ch * 0.3, ch * 0.14, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(cx, cy + ch); g.lineTo(cx + cw * 0.4, cy + ch * 0.55); g.lineTo(cx + cw, cy + ch); g.fill(); }
      else { g.fillStyle = '#E9EEF0'; rr(g, cx, cy, cw, ch, 8); g.fill(); if (i === n) { g.fillStyle = '#12A36F'; g.fillRect(cx + 10, cy + ch - 18, (cw - 20) * ((t % 1.4) / 1.4), 8); g.fillStyle = '#5B6B64'; g.font = `700 18px ${FONT}`; g.fillText('рисую…', cx + 12, cy + 28); } } }
    g.fillStyle = '#33433D'; g.font = `600 19px ${FONT}`; g.fillText(cut(g, a.line, w), x, y + h - 8); return;
  }
  if (id === 'qa') { // checklist ticks one by one
    const L = ['Звук чистый', 'Картинки по смыслу', 'Подпись без ошибок', 'Длина 15–60 сек', 'Обложка'], n = Math.floor(t / 1.1) % 7;
    L.forEach((s, i) => { const yy = y + 10 + i * 40, done = i < n;
      g.fillStyle = done ? '#12A36F' : '#E1E8E5'; rr(g, x, yy, 28, 28, 7); g.fill();
      if (done) { g.strokeStyle = '#FFF'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 6, yy + 15); g.lineTo(x + 12, yy + 21); g.lineTo(x + 23, yy + 8); g.stroke(); }
      else if (i === n) { g.strokeStyle = '#12A36F'; g.lineWidth = 4; g.beginPath(); g.arc(x + 14, yy + 14, 8, t * 6, t * 6 + 4); g.stroke(); }
      g.fillStyle = done ? '#13211B' : '#5B6B64'; g.font = `700 22px ${FONT}`; g.fillText(s, x + 42, yy + 22); });
    g.fillStyle = '#33433D'; g.font = `600 19px ${FONT}`; wrap(g, a.line, w, 2).forEach((l, i) => g.fillText(l, x, y + h - 30 + i * 24)); return;
  }
  if (id === 'analyst') { // the views chart draws itself
    const N = 12, n = Math.min(N, 2 + Math.floor(t * 1.5) % (N + 4)); g.strokeStyle = '#EEF3F1'; g.lineWidth = 2;
    for (let r = 0; r < 4; r++) { g.beginPath(); g.moveTo(x, y + 20 + r * (h - 70) / 3); g.lineTo(x + w, y + 20 + r * (h - 70) / 3); g.stroke(); }
    const pt = (i) => [x + 10 + i * (w - 20) / (N - 1), y + h - 50 - ((Math.sin(i * 0.9 + k) * 0.3 + 0.35 + i * 0.03) * (h - 90))];
    g.strokeStyle = '#12A36F'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < n; i++) { const [px, py] = pt(i); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    g.fillStyle = '#12A36F'; for (let i = 0; i < n; i++) { const [px, py] = pt(i); g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill(); }
    g.fillStyle = '#33433D'; g.font = `600 19px ${FONT}`; g.fillText(cut(g, a.line, w), x, y + h - 10); return;
  }
  if (id === 'strategist') { // plan board: cards move from "plan" to "done"
    const cols = ['План', 'Делаем', 'Готово'], cw = (w - 20) / 3, n = Math.floor(t / 2) % 4;
    cols.forEach((c, i) => { const cx = x + i * (cw + 10); g.fillStyle = '#EEF3F1'; rr(g, cx, y, cw, h - 40, 10); g.fill(); g.fillStyle = '#33433D'; g.font = `800 20px ${FONT}`; g.fillText(c, cx + 12, y + 28);
      const cnt = i === 0 ? 3 - Math.min(n, 2) : i === 1 ? 1 : 1 + Math.min(n, 2);
      for (let j = 0; j < cnt; j++) { g.fillStyle = '#FFFFFF'; rr(g, cx + 10, y + 42 + j * 50, cw - 20, 42, 8); g.fill(); g.fillStyle = ['#12A36F', '#F2B33D', '#5B8DEF'][(j + i) % 3]; g.fillRect(cx + 10, y + 42 + j * 50, 5, 42);
        g.fillStyle = '#C9D3CF'; g.fillRect(cx + 24, y + 56 + j * 50, cw * 0.55, 8); g.fillRect(cx + 24, y + 70 + j * 50, cw * 0.35, 6); } });
    g.fillStyle = '#33433D'; g.font = `600 19px ${FONT}`; g.fillText(cut(g, a.line, w), x, y + h - 10); return;
  }
  if (id === 'doctor' || id === 'assistant') { // terminal: checks (or the assistant's fix) run line by line
    g.fillStyle = '#0B1110'; rr(g, x, y, w, h, 8); g.fill(); g.font = `600 19px ui-monospace, Menlo, monospace`;
    const L = (id === 'assistant' ? ['читаю журнал запусков', 'ищу причину', 'правлю код', 'проверяю', 'выкладываю исправление', 'тороплю сотрудников'] : ['проверка ключей', 'проверка очереди роликов', 'проверка публикаций', 'проверка расписания', 'проверка агентов']).concat((a.log || []).map((e) => e.text)), n = Math.floor(t / 0.8);
    for (let i = 0; i < 8; i++) { const s = L[(n + i) % L.length], bad = /ошибк|не может/i.test(s); g.fillStyle = bad ? '#FF8A8C' : '#4BE3A0'; g.fillText(cut(g, (bad ? '✗ ' : '✓ ') + s, w - 30), x + 14, y + 28 + i * 26); }
    g.fillStyle = '#4BE3A0'; if (t % 1 < 0.5) g.fillRect(x + 14, y + 28 + 8 * 26 - 16, 11, 20); return;
  }
  if (id === 'publisher') { // today's posts with an upload bar
    const S = ['09:00 · лекция', '14:00 · зикр', '20:00 · лекция'], up = (t * 0.12) % 1;
    S.forEach((s, i) => { const yy = y + i * 62; g.fillStyle = '#F3F6F5'; rr(g, x, yy, w, 54, 10); g.fill();
      const gr = g.createLinearGradient(x + 8, yy, x + 46, yy + 46); gr.addColorStop(0, '#F58529'); gr.addColorStop(1, '#DD2A7B'); g.fillStyle = gr; rr(g, x + 8, yy + 7, 40, 40, 9); g.fill();
      g.fillStyle = '#13211B'; g.font = `800 21px ${FONT}`; g.fillText(s, x + 62, yy + 24);
      g.fillStyle = '#E1E8E5'; rr(g, x + 62, yy + 34, w - 80, 9, 4); g.fill(); g.fillStyle = '#12A36F'; rr(g, x + 62, yy + 34, (w - 80) * (i === 0 ? 1 : i === 1 ? up : 0), 9, 4); g.fill(); });
    g.fillStyle = '#33433D'; g.font = `600 19px ${FONT}`; wrap(g, a.line, w, 2).forEach((l, i) => g.fillText(l, x, y + h - 30 + i * 24)); return;
  }
  // captions, reporter and anyone else: a document being written
  g.fillStyle = '#13211B'; g.font = `800 22px ${FONT}`; g.fillText(id === 'captions' ? 'Подпись' : 'Документ', x, y + 22);
  g.font = `600 21px ${FONT}`; const txt = typed(a.line + ' ' + ((a.log || [])[0] || {}).text, t, 16) + (t % 1 < 0.5 ? '|' : ' ');
  wrap(g, txt, w, 7).forEach((l, i) => g.fillText(l, x, y + 58 + i * 28));
}
function boardHelp(g, w, h, a) { // the assistant's wall: what he found and fixed
  a = a || {}; g.fillStyle = '#0F1B2A'; g.fillRect(0, 0, w, h); g.fillStyle = '#7C9CFF'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#FFFFFF'; g.font = `800 60px ${FONT}`; g.fillText('Помощница: что исправила', 60, 104);
  g.fillStyle = 'rgba(255,255,255,.72)'; g.font = `600 32px ${FONT}`; g.fillText(cut(g, a.line || 'Слушаю вас.', w - 120), 60, 156);
  const L = (a.log || []).slice(0, 5);
  if (!L.length) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = `600 36px ${FONT}`; wrap(g, 'Пока исправлений нет. Скажите ему, что не так, — он сам найдёт причину и починит.', w - 120, 3).forEach((l, k) => g.fillText(l, 60, 250 + k * 50)); return; }
  L.forEach((e, i) => { const y = 196 + i * 108; rr(g, 60, y, w - 120, 92, 22); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `700 28px ${FONT}`; g.fillText(hhmm(e.at), 90, y + 56);
    g.fillStyle = '#FFFFFF'; g.font = `600 32px ${FONT}`; g.fillText(cut(g, e.text, w - 360), 250, y + 57); });
}
function screenNow(g, w, h, a, t = 0) { // left monitor: who he is, and his program with the work going on
  const c = COL[a.state] || COL.wait;
  g.fillStyle = '#0F1D1A'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 10);
  g.fillStyle = '#FFFFFF'; g.font = `800 34px ${FONT}`; g.fillText(cut(g, a.name, w - 300), 28, 58);
  g.font = `800 22px ${FONT}`; const st = ST[a.state] || '', sw = g.measureText(st).width + 30;
  rr(g, w - 28 - sw, 28, sw, 40, 12); g.fillStyle = c + '33'; g.fill(); g.fillStyle = c; g.fillText(st, w - 13 - sw, 55);
  const X = 20, Y = 84, WW = w - 40, HH = h - 84 - 58;
  if ((a.id === 'director' || !APP[a.id]) && !(a.work && a.work.cards && a.work.cards.length)) { g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `700 22px ${FONT}`; g.fillText('СЕЙЧАС', 28, Y + 34);
    g.fillStyle = '#FFFFFF'; g.font = `600 30px ${FONT}`; wrap(g, a.line || 'Нет данных.', w - 56, 6).forEach((l, k) => g.fillText(l, 28, Y + 76 + k * 40)); }
  else if (a.state === 'wait') { g.fillStyle = '#16302A'; rr(g, X, Y, WW, HH, 14); g.fill(); g.textAlign = 'center';
    g.fillStyle = '#FFFFFF'; g.font = `800 72px ${FONT}`; g.fillText(new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }), w / 2, Y + HH / 2);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `600 24px ${FONT}`; g.fillText(cut(g, a.line || 'Ждёт задания', WW - 40), w / 2, Y + HH / 2 + 46); g.textAlign = 'left'; }
  else { // a light app window like on a real Mac
    g.fillStyle = '#FFFFFF'; rr(g, X, Y, WW, HH, 14); g.fill(); g.fillStyle = '#ECEFF1'; rr(g, X, Y, WW, 38, 14); g.fill(); g.fillRect(X, Y + 24, WW, 14);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((cl, i) => { g.fillStyle = cl; g.beginPath(); g.arc(X + 22 + i * 22, Y + 19, 7, 0, 7); g.fill(); });
    g.fillStyle = '#33433D'; g.font = `700 19px ${FONT}`; g.textAlign = 'center'; g.fillText(APP[a.id], w / 2, Y + 26); g.textAlign = 'left';
    if (a.state === 'err') { g.fillStyle = '#FDECEC'; rr(g, X + 24, Y + 60, WW - 48, HH - 84, 12); g.fill(); g.fillStyle = '#B42318'; g.font = `800 28px ${FONT}`; g.fillText('⚠ Не может работать', X + 48, Y + 108);
      g.fillStyle = '#5A1A14'; g.font = `600 22px ${FONT}`; wrap(g, a.line, WW - 100, 4).forEach((l, k) => g.fillText(l, X + 48, Y + 148 + k * 30)); }
    else { g.save(); g.beginPath(); g.rect(X, Y + 38, WW, HH - 38); g.clip(); jobView(g, X + 18, Y + 52, WW - 36, HH - 64, a, t); g.restore(); }
  }
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, h - 52, w, 52);
  g.fillStyle = '#2FD08F'; g.font = `800 24px ${FONT}`; g.fillText(`Сегодня сделано: ${a.today || 0}`, 28, h - 18);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `600 21px ${FONT}`; g.textAlign = 'right'; g.fillText(a.at ? ago(a.at) : '', w - 28, h - 19); g.textAlign = 'left';
}
function screenLog(g, w, h, a) { // right monitor: his last actions
  g.fillStyle = '#0D2B33'; g.fillRect(0, 0, w, h); g.fillStyle = '#38D6C4'; g.fillRect(0, 0, w, 14);
  g.fillStyle = '#FFFFFF'; g.font = `800 40px ${FONT}`; g.fillText(a.id === 'director' ? 'Последние приказы' : 'Журнал работы', 36, 76);
  const L = a.log || [];
  if (!L.length) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `600 30px ${FONT}`; g.fillText('Пока пусто.', 36, 140); return; }
  let y = 120;
  for (const e of L.slice(0, 7)) {
    if (y > h - 40) break;
    const bad = /ошибк|не может|не принимает/i.test(e.text);
    g.fillStyle = bad ? '#FF8A8C' : '#38D6C4'; g.beginPath(); g.arc(46, y + 6, 7, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `700 22px ${FONT}`; g.fillText(hhmm(e.at), 66, y + 14);
    g.fillStyle = bad ? '#FFC2C3' : '#FFFFFF'; g.font = `600 30px ${FONT}`;
    const ls = wrap(g, e.text, w - 102, 2); ls.forEach((l, k) => g.fillText(l, 66, y + 52 + k * 36));
    y += 62 + ls.length * 36;
  }
}
function nameTag(g, w, h, a) {
  rr(g, 10, 22, w - 20, 100, 50); g.fillStyle = 'rgba(15,42,34,.92)'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 16; g.fill(); g.shadowBlur = 0;
  g.fillStyle = COL[a.state] || COL.wait; g.beginPath(); g.arc(62, 72, 17, 0, 7); g.fill();
  g.fillStyle = '#F3EBD8'; g.font = `700 40px ${FONT}`; g.fillText(cut(g, a.name, w - 130), 96, 86);
}
function woodTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  for (let r = 0; r < 16; r++) { const y = r * 64; let x = -(r % 3) * 170;
    while (x < 1024) { const L = 300 + ((r * 7 + x) % 5) * 40, sh = 0.82 + ((r * 13 + x * 7) % 17) / 100;
      g.fillStyle = `rgb(${Math.round(176 * sh)},${Math.round(120 * sh)},${Math.round(78 * sh)})`; g.fillRect(x, y, L, 64);
      g.fillStyle = 'rgba(60,30,10,.08)'; for (let k = 0; k < 6; k++) g.fillRect(x, y + 6 + k * 10, L, 2);
      g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(x, y, 2, 64); x += L; }
    g.fillStyle = 'rgba(40,20,5,.3)'; g.fillRect(0, y, 1024, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 1.9); t.anisotropy = 8; return t;
}

// ---------- the scene ----------
export function mount(el, opts) {
  const onTask = opts && typeof opts.task === 'function' ? opts.task : null, onChat = opts && typeof opts.chat === 'function' ? opts.chat : null; const onDesign = opts && typeof opts.design === 'function' ? opts.design : null;
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(PHONE ? 1.25 : 2, devicePixelRatio)); // phones: less GPU memory, otherwise iOS drops the 3D after loading the people
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
  el.appendChild(renderer.domElement);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();

  // overlay: loading line, and in the close-up: "back" and "other screen"
  const ui = document.createElement('div'); ui.style.cssText = 'position:absolute;inset:auto 12px 12px 12px;display:none;justify-content:space-between;gap:8px;z-index:3';
  const btn = (t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
    b.style.cssText = 'all:unset;cursor:pointer;min-height:44px;padding:0 16px;border-radius:14px;background:rgba(255,255,255,.95);box-shadow:0 6px 16px -8px rgba(16,70,50,.45);font:800 15px/44px Manrope,system-ui,sans-serif;color:#0E7A52'; ui.appendChild(b); return b; };
  const bBack = btn('← Весь офис'), bTask = btn('✎ Задание'), bSwap = btn('Журнал ›');
  // the owner writes a task on the director's computer
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,30,22,.45);z-index:4;padding:16px';
  box.innerHTML = '<div style="background:#fff;border-radius:22px;padding:18px;width:100%;max-width:460px;box-shadow:0 20px 40px -16px rgba(0,0,0,.4);font:600 15px Manrope,system-ui,sans-serif;color:#13211B">'
    + '<div style="font-weight:800;font-size:18px;margin-bottom:4px">Задание директору</div><div style="color:#5B6B64;font-size:14px;margin-bottom:10px">Он сам передаст его нужному сотруднику. То, что касается Instagram, — только с вашего «да».</div>'
    + '<textarea maxlength="400" rows="4" style="width:100%;box-sizing:border-box;border:1px solid #D5E2DC;border-radius:14px;padding:12px;font:500 16px Manrope,system-ui,sans-serif;resize:none" placeholder="Например: сделайте больше зикров про салават"></textarea>'
    + '<div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end"><button type="button" data-x style="all:unset;cursor:pointer;min-height:44px;padding:0 16px;border-radius:14px;background:#EEF3F1;font-weight:800">Отмена</button><button type="button" data-ok style="all:unset;cursor:pointer;min-height:44px;padding:0 18px;border-radius:14px;background:#12A36F;color:#fff;font-weight:800">Отправить</button></div></div>';
  const ta = box.querySelector('textarea');
  box.querySelector('[data-x]').onclick = () => { box.style.display = 'none'; };
  box.querySelector('[data-ok]').onclick = async () => { const t = ta.value.trim(); if (t.length < 3 || !onTask) return; box.querySelector('[data-ok]').textContent = '…';
    const ok = await onTask(t); box.querySelector('[data-ok]').textContent = 'Отправить'; if (ok !== false) { ta.value = ''; box.style.display = 'none'; } };
  bTask.onclick = () => { if (focus && focus.s && focus.s.id === 'painter') { onDesign && onDesign(); return; } if (focus && focus.s && focus.s.id === 'assistant') { onChat && onChat(); return; } box.style.display = 'flex'; setTimeout(() => ta.focus(), 50); };
  const load = document.createElement('div'); load.style.cssText = 'position:absolute;left:50%;top:14px;transform:translateX(-50%);background:rgba(255,255,255,.92);font:700 13px Manrope,system-ui,sans-serif;color:#4E5D57;padding:8px 14px;border-radius:14px;z-index:3;pointer-events:none;white-space:nowrap';
  load.textContent = 'Загружаю офис…'; el.append(ui, load, box);
  const loader = new GLTFLoader(); let nDone = 0, nAll = 0;
  const get = (p) => { nAll++; return loader.loadAsync(asset(p)).then((g) => { nDone++; load.textContent = `Загружаю офис… ${Math.round((nDone / nAll) * 100)}%`; return g; }); };
  let boucle = null;
  const boucleMap = () => boucle ||= canvasTex(256, 256, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); g.lineWidth = 1.3;
    for (let i = 0; i < 2400; i++) { g.strokeStyle = Math.random() < 0.5 ? '#E8E8E8' : '#9A9A9A'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.4 + Math.random() * 2.4, 0, 7); g.stroke(); } });
  const prep = (o, shadow = true) => { o.traverse((m) => { if (!m.isMesh) return; m.castShadow = shadow; m.receiveShadow = true;
    if (m.material && /^steel/.test(m.material.name)) { m.material.metalness = 0.55; m.material.roughness = 0.3; m.material.envMapIntensity = 1.6; } // stainless looks black in the office light otherwise
    if (m.material && m.material.name === 'boucle') { // soft curly fabric of the white sofa
      const gm = m.geometry; if (!gm.attributes.uv) { const P = gm.attributes.position, uv = new Float32Array(P.count * 2); for (let k = 0; k < P.count; k++) { uv[2 * k] = (P.getX(k) + P.getZ(k)) * 1.6; uv[2 * k + 1] = P.getY(k) * 1.6; } gm.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      const t = boucleMap(); t.redraw && !t.done && (t.redraw(), t.done = 1); t.tex.wrapS = t.tex.wrapT = THREE.RepeatWrapping; t.tex.colorSpace = THREE.NoColorSpace;
      m.material.bumpMap = t.tex; m.material.bumpScale = 1.2; m.material.roughness = 1; m.material.needsUpdate = true; } }); return o; };
  const models = {};
  chairSrc = (n) => models[n] ||= get('furn/' + n + '.glb').then((g) => { shadowsDirty = true; return bake(prep(g.scene)); });

  const W = 14, D = 11, H = 4.2; // compact office (owner: too much empty space)
  const cam = new THREE.PerspectiveCamera(35, 1, 0.05, 200); const HOME = new THREE.Vector3(14.6, 13.4, 17.6), HOMET = new THREE.Vector3(2.3, 0.9, 1.7); // the fitness room at the front is in view too
  cam.position.copy(HOME);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: true, screenSpacePanning: true, zoomToCursor: true, minDistance: 1.2, maxDistance: 40, maxPolarAngle: 1.45, minPolarAngle: 0.2, autoRotate: true, autoRotateSpeed: 0.5, rotateSpeed: 0.7, zoomSpeed: 0.9 });
  ctl.target.copy(HOMET);
  const stopAuto = () => { ctl.autoRotate = false; };
  renderer.domElement.addEventListener('pointerdown', stopAuto);
  let turning = 0; ctl.addEventListener('start', () => { turning = 1e12; }); ctl.addEventListener('end', () => { turning = performance.now() + 900; }); // full frame rate while the finger turns the room

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 1.35));
  const fill = new THREE.DirectionalLight(0xfff4e8, 0.9); fill.position.set(-8, 7, 12); scene.add(fill); // soft light on faces
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(7, 15, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(PHONE ? 512 : 2048, PHONE ? 512 : 2048); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);

  rb(W + 0.7, 0.5, D + 0.7, MAT.base, 0, -0.25, 0, scene, 0.08);
  const floor = mesh(new THREE.PlaneGeometry(W, D), M(0xffffff, { map: woodTex(), roughness: 0.55 }), 0, 0.005, 0, scene, false); floor.rotation.x = -Math.PI / 2;
  // two rooms built on at the right: the director (back) and his assistant (front), each with a door to the hall
  const EXT = 4.6, RX = W / 2 + EXT, RC = W / 2 + EXT / 2;
  // the fitness room built on at the front (owner 2026-12-08): x GX0..RX, z D/2..GZ1, its door from the hall at x = GDX
  const GX0 = 3.0, GZ1 = D / 2 + 4.0, GDX = 5.0, GZA = D / 2 + 1.1;
  rb(EXT + 0.35, 0.5, D + 0.7, MAT.base, RC + 0.175, -0.25, 0, scene, 0.08);
  for (const [z, c] of [[-D / 4, 0x8E6A4E], [D / 4, 0xD9D3CB]]) { const f = mesh(new THREE.PlaneGeometry(EXT, D / 2), M(c, { map: z < 0 ? woodTex() : null, roughness: z < 0 ? 0.5 : 0.95 }), RC, 0.006, z, scene, false); f.rotation.x = -Math.PI / 2; }

  // walls: a wall with everything on it hides when seen from outside, so the room turns 360°
  const walls = [];
  const wall = (x, z, ry, w, doors) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.userData.solo = true; scene.add(g);
    if (doors) doorWall(g, w, doors); else rb(w, H, 0.16, MAT.wall, 0, H / 2, -0.08, g, 0.02);
    rb(w, 0.14, 0.04, M(0xFFFFFF), 0, 0.07, 0.02, g, 0.01);
    for (let k = -2; k <= 2; k++) {
      const s = new THREE.Group(); s.position.set(k * (w / 5.2), H - 0.15, 0.35); g.add(s);
      rb(0.05, 0.25, 0.05, MAT.black, 0, 0.05, -0.2, s, 0.02);
      const c = mesh(G.spot ||= new THREE.CylinderGeometry(0.09, 0.07, 0.28, 14), MAT.black, 0, -0.08, 0, s); c.rotation.x = 0.7;
    }
    walls.push(g); return g;
  };
  function doorWall(g, w, doors) { // a wall with door openings: [local x, sign text]
    const DW = 1.0, DH = 2.2, cuts = doors.map(([dx]) => dx).sort((a, b) => a - b); let x0 = -w / 2;
    for (const dx of cuts.concat(w / 2 + DW / 2)) { const x1 = dx - DW / 2; if (x1 > x0 + 0.01) rb(x1 - x0, H, 0.16, MAT.wall, (x0 + x1) / 2, H / 2, -0.08, g, 0.02); x0 = dx + DW / 2; }
    g.userData.signs = [];
    for (const [dx, text] of doors) {
      rb(DW, H - DH, 0.16, MAT.wall, dx, DH + (H - DH) / 2, -0.08, g, 0.02);
      for (const sx of [-1, 1]) rb(0.05, DH, 0.2, MAT.frame, dx + sx * (DW / 2 + 0.01), DH / 2, -0.08, g, 0.01);
      rb(DW + 0.12, 0.05, 0.2, MAT.frame, dx, DH + 0.02, -0.08, g, 0.01);
      const leaf = new THREE.Group(); leaf.position.set(dx - DW / 2 + 0.03, 0, -0.16); leaf.rotation.y = 1.25; g.add(leaf);
      rb(DW - 0.06, DH - 0.03, 0.045, M(0xB08A64, { roughness: 0.5 }), (DW - 0.06) / 2, (DH - 0.03) / 2, 0, leaf, 0.006);
      rb(0.03, 0.2, 0.06, MAT.chrome, DW - 0.16, 1.02, 0, leaf, 0.01);
      const t = canvasTex(600, 140, (c, cw) => { rr(c, 0, 10, cw, 120, 30); c.fillStyle = '#10202A'; c.fill(); c.fillStyle = '#F2B33D'; c.font = `800 60px ${FONT}`; c.textAlign = 'center'; c.fillText(text, cw / 2, 92); }); t.redraw();
      g.userData.signs.push(mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshBasicMaterial({ map: t.tex, transparent: true, toneMapped: false }), dx, DH + 0.3, 0.012, g, false));
    }
  }
  const inners = []; // walls between rooms: low when they would hide the room behind them
  const innerWall = (x, z, ry, w, doors = []) => { // doors: [local x, sign text]
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.userData.solo = true; scene.add(g);
    const DW = 1.0, DH = 2.2, cuts = doors.map(([dx]) => dx).sort((a, b) => a - b); let x0 = -w / 2;
    for (const dx of cuts.concat(w / 2 + DW / 2)) { const x1 = dx - DW / 2; if (x1 > x0 + 0.01) rb(x1 - x0, H, 0.16, MAT.wall, (x0 + x1) / 2, H / 2, -0.08, g, 0.02); x0 = dx + DW / 2; }
    g.userData.signs = [];
    for (const [dx, text] of doors) {
      rb(DW, H - DH, 0.16, MAT.wall, dx, DH + (H - DH) / 2, -0.08, g, 0.02);                       // above the door
      for (const sx of [-1, 1]) rb(0.05, DH, 0.2, MAT.frame, dx + sx * (DW / 2 + 0.01), DH / 2, -0.08, g, 0.01);
      rb(DW + 0.12, 0.05, 0.2, MAT.frame, dx, DH + 0.02, -0.08, g, 0.01);
      const leaf = new THREE.Group(); leaf.position.set(dx - DW / 2 + 0.03, 0, -0.16); leaf.rotation.y = 1.25; g.add(leaf); // open into the room
      rb(DW - 0.06, DH - 0.03, 0.045, M(0xB08A64, { roughness: 0.5 }), (DW - 0.06) / 2, (DH - 0.03) / 2, 0, leaf, 0.006);
      rb(0.03, 0.2, 0.06, MAT.chrome, DW - 0.16, 1.02, 0, leaf, 0.01);
      const t = canvasTex(600, 140, (c, cw) => { rr(c, 0, 10, cw, 120, 30); c.fillStyle = '#10202A'; c.fill(); c.fillStyle = '#F2B33D'; c.font = `800 60px ${FONT}`; c.textAlign = 'center'; c.fillText(text, cw / 2, 92); }); t.redraw();
      g.userData.signs.push(mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshBasicMaterial({ map: t.tex, transparent: true, toneMapped: false }), dx, DH + 0.3, 0.012, g, false));
    }
    rb(w, 0.14, 0.04, M(0xFFFFFF), 0, 0.07, 0.02, g, 0.01);
    inners.push(g); return g;
  };
  // local x of a wall: back = world x, left = -world z, right = world z, front = -world x
  const back = wall(0, -D / 2, 0, W), left = wall(-W / 2, 0, Math.PI / 2, D), front = wall(0, D / 2, Math.PI, W, [[-GDX, 'ФИТНЕС']]);
  const right = innerWall(W / 2, 0, -Math.PI / 2, D, [[-2.4, 'ДИРЕКТОР'], [1.3, 'ПОМОЩНИЦА']]);
  const right2 = wall(RX, 0, -Math.PI / 2, D), back2 = wall(RC, -D / 2, 0, EXT), front2 = wall(RC, D / 2, Math.PI, EXT);
  const split = innerWall(RC, 0, Math.PI, EXT); // between the two rooms, its face looks into the director's room

  const tvs = []; // wall screens: a tap flies the camera in front of one
  const tv = (p, w, h, x, y, tex, b, pages = 1) => {
    const g = new THREE.Group(); g.position.set(x, y, 0.06); p.add(g);
    rb(w + 0.12, h + 0.12, 0.07, MAT.bezel, 0, 0, 0, g, 0.03);
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.037, g, false);
    m.userData.tv = { m, w, h, b, pages }; tvs.push(m); return m;
  };
  const bNow = canvasTex(2048, 1024, boardNow), bViews = canvasTex(1024, 576, boardViews), bTeam = canvasTex(1024, 576, boardTeam);
  const bToday = canvasTex(1360, 860, boardToday), bNotes = canvasTex(1100, 800, boardNotes), bOrd = canvasTex(1200, 1000, boardOrders);
  tv(back, 5.0, 2.5, 1.5, 2.55, bNow.tex, bNow, 2);
  tv(back, 2.3, 1.21, 5.45, 3.1, bViews.tex, bViews);
  tv(back, 2.3, 1.21, 5.45, 1.75, bTeam.tex, bTeam);
  tv(left, 3.2, 2.02, -0.6, 2.4, bToday.tex, bToday);       // over the meeting table (world z 0.6)
  tv(front, 3.0, 2.18, -2.2, 2.4, bNotes.tex, bNotes);      // world x = 2.2
  tv(split, 2.4, 2.0, 0, 2.35, bOrd.tex, bOrd);             // the director looks at it from his desk
  const bHelp = canvasTex(1360, 760, boardHelp); tv(front2, 3.0, 1.68, 0, 2.35, bHelp.tex, bHelp); // the assistant's wall: what he fixed
  const art = (p, x, y, w, h, colors) => {
    const c = canvasTex(400, 600, (g) => { g.fillStyle = '#F6F1EA'; g.fillRect(0, 0, 400, 600);
      colors.forEach((cl, i) => { g.fillStyle = cl; g.beginPath(); g.ellipse(120 + i * 70, 180 + (i % 2) * 200, 150 - i * 20, 210 - i * 30, i * 0.6, 0, 7); g.fill(); }); });
    c.redraw(); rb(w + 0.08, h + 0.08, 0.05, MAT.black, x, y, 0.04, p, 0.01); mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: c.tex }), x, y, 0.068, p, false);
  };
  { const lt = new THREE.TextureLoader().load('mark.png?8'); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8; // our logo on the wall (owner 2026-12-08)
    rb(1.5, 1.5, 0.05, M(0xFFFFFF, { roughness: 0.4 }), 4.0, 2.4, 0.04, front, 0.03);
    mesh(new THREE.PlaneGeometry(1.36, 1.36), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false, transparent: true }), 4.0, 2.4, 0.068, front, false); }
  // windows with daylight on the right wall
  const sky = canvasTex(256, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9CC9F0'); gr.addColorStop(0.55, '#DCEEFF'); gr.addColorStop(0.56, '#B9C7C4'); gr.addColorStop(1, '#8FA29C'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,140,150,.55)'; for (let i = 0; i < 7; i++) g.fillRect(i * 38, h * 0.38 + (i % 3) * 22, 30, h * 0.2); }); sky.redraw();
  for (const x of [-3.4, 3.6]) { rb(1.9, 2.5, 0.06, MAT.frame, x, 2.05, 0.03, right2, 0.01);
    mesh(new THREE.PlaneGeometry(1.8, 2.4), new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false }), x, 2.05, 0.065, right2, false);
    rb(0.04, 2.4, 0.03, MAT.frame, x, 2.05, 0.08, right2, 0.005); rb(1.8, 0.04, 0.03, MAT.frame, x, 1.6, 0.08, right2, 0.005); }

  // the old corner of the director (x -7..-3.2, z -5.5..-1.8): now open, he has his own room
  const CX = -3.2, CZ = -1.8;
  rb(3.2, 0.012, 2.6, MAT.rug, RC, 0.012, -3.2, scene, 0.005).castShadow = false; // the director's rug


  // ---------- 10 worker desks: 5 pods of 2, back to back ----------
  const PODS = [[-1.2, -3.1], [2.2, -3.1], [5.4, -3.1], [0.5, 1.7], [3.9, 1.7]];
  const seats = []; // every agent: {id, g (desk group or cabinet), screens:[now, log], tex, tag, lamp, halo, hits:[], person}
  const picks = [];
  const lampMat = () => new THREE.MeshBasicMaterial({ color: 0x9AA8A2 });
  function seatUI(s, parent, x, y, z) {
    s.lamp = mesh(G.lamp ||= new THREE.SphereGeometry(0.09, 16, 12), lampMat(), x, y, z, parent, false);
    s.halo = mesh(G.halo ||= new THREE.RingGeometry(0.12, 0.16, 28), new THREE.MeshBasicMaterial({ color: 0x9AA8A2, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), x, y, z, parent, false);
    s.tag = canvasTex(560, 140, nameTag);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: s.tag.tex, depthTest: true, transparent: true, sizeAttenuation: false })); sp.scale.set(0.12, 0.03, 1); sp.position.set(x, y + 0.3, z); sp.renderOrder = 5; parent.add(sp); s.sprite = sp; // same small size on the screen near or far, hidden behind walls
  }
  function addHit(s, parent, w, h, d, x, y, z) { const m = mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }), x, y, z, parent, false); m.userData.s = s; picks.push(m); return m; }
  ORDER.forEach((id, i) => {
    const [px, pz] = PODS[i >> 1], side = i % 2 ? 1 : -1;
    const g = new THREE.Group(); g.position.set(px, 0, pz + side * 0.42); g.rotation.y = side === 1 ? 0 : Math.PI; scene.add(g);
    desk(g);
    const s = { id, g, chair: chair(g, 0.7), now: canvasTex(800, 473, screenNow, SK), log: canvasTex(800, 473, screenLog, SK) };
    // the main screen (his work) straight in front of his eyes, the second one turned to him from the right
    s.screens = [monitor(g, 0, -0.2, 0, s.now.tex, 'imac', IMAC[i % IMAC.length]), monitor(g, 0.56, -0.1, -0.55, s.log.tex, 'studio')];
    keyboard(g, 0, 0.2); mouse(g, 0.3, 0.2);
    if (i % 3 === 0) mesh(G.mug ||= new THREE.CylinderGeometry(0.04, 0.035, 0.1, 14), M(0xFFFFFF), -0.66, 0.83, 0.15, g);
    seatUI(s, g, 0, 1.95, 0.7);
    addHit(s, g, 1.8, 2.6, 2.0, 0, 1.3, 0.4);
    s.deskSpot = { parent: g, pos: new THREE.Vector3(0, 0, 0.6), rot: Math.PI };
    seats.push(s);
  });
  for (const [px, pz] of PODS) rb(1.6, 0.34, 0.025, M(0xF3F5F4, { roughness: 0.85 }), px, 0.95, pz, scene, 0.01);

  // the director's desk (real model loaded below) with his own monitors and a tall chair
  const dg = new THREE.Group(); dg.position.set(RC, 0, -3.55); dg.rotation.y = Math.PI; scene.add(dg); // his +z looks at the back wall: he sits at local +z, faces the office
  const dir = { id: 'director', g: dg, now: canvasTex(800, 473, screenNow, SK), log: canvasTex(800, 473, screenLog, SK) };
  dir.screens = [monitor(dg, 0, -0.14, 0, dir.now.tex, 'studio'), monitor(dg, 0.62, -0.04, -0.55, dir.log.tex, 'studio')];
  keyboard(dg, 0, 0.42); mouse(dg, 0.3, 0.42);
  dir.chair = chair(dg, 0.85, true); seatUI(dir, dg, 0, 2.0, 0.85); addHit(dir, dg, 2.2, 2.6, 2.4, 0, 1.3, 0.4);
  dir.deskSpot = { parent: dg, pos: new THREE.Vector3(0, 0, 0.78), rot: Math.PI };
  seats.push(dir);

  // round meeting table with office chairs (no living-room armchairs)
  { const t = new THREE.Group(); t.position.set(-5.0, 0, 0.6); scene.add(t);
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.035, 48), MAT.white, 0, 0.735, 0, t);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 16), MAT.chrome, 0, 0.37, 0, t);
    mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.03, 32), MAT.chrome, 0, 0.015, 0, t);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = chair(scene, 0); c.position.set(-5.0 + Math.sin(a) * 0.95, 0, 0.6 + Math.cos(a) * 0.95); c.rotation.y = a; } }
  for (const x of [RC - 0.5, RC + 0.5]) { const c = chair(scene, 0); c.position.set(x, 0, -2.2); } // visitors in front of the director

  // the assistant: fixes the program himself and hurries the others; his own room next to the director
  const ag = new THREE.Group(); ag.position.set(RC + 0.95, 0, 1.45); ag.rotation.y = Math.PI; scene.add(ag); desk(ag);
  const asst = { id: 'assistant', g: ag, chair: chair(ag, 0.7), now: canvasTex(800, 473, screenNow, SK), log: canvasTex(800, 473, screenLog, SK) };
  asst.screens = [monitor(ag, 0, -0.2, 0, asst.now.tex, 'imac', 0xD3C7E2), monitor(ag, 0.56, -0.1, -0.55, asst.log.tex, 'studio')];
  keyboard(ag, 0, 0.2); mouse(ag, 0.3, 0.2); mesh(G.mug ||= new THREE.CylinderGeometry(0.04, 0.035, 0.1, 14), M(0xFFFFFF), -0.66, 0.83, 0.15, ag);
  seatUI(asst, ag, 0, 1.95, 0.7); addHit(asst, ag, 1.8, 2.6, 2.0, 0, 1.3, 0.4);
  asst.deskSpot = { parent: ag, pos: new THREE.Vector3(0, 0, 0.6), rot: Math.PI };
  seats.push(asst);
  // her fitness corner: a mat, dumbbells, a kettlebell and a ball in the free half of the room (she trains there in leggings)
  const FIT = { pos: new THREE.Vector3(RC - 0.55, 0, 3.95), ry: 0, fit: true };
  { const mat = rb(0.72, 0.012, 1.85, M(0x6FA79A, { roughness: 0.9 }), FIT.pos.x, 0.006, FIT.pos.z, scene, 0.004); mat.castShadow = false;
    const iron = M(0x2B2E33, { roughness: 0.35, metalness: 0.4 }), pink = M(0xE7A2B4, { roughness: 0.5 });
    for (const [dx, dz] of [[0.55, -0.55], [0.55, -0.3]]) { const db = new THREE.Group(); db.position.set(FIT.pos.x + dx, 0.05, FIT.pos.z + dz); scene.add(db);
      mesh(G.dbar ||= new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10), MAT.chrome, 0, 0, 0, db).rotation.z = Math.PI / 2;
      for (const sx of [-0.11, 0.11]) mesh(G.dw ||= new THREE.CylinderGeometry(0.048, 0.048, 0.06, 16), pink, sx, 0, 0, db).rotation.z = Math.PI / 2; }
    const kb = mesh(G.kb ||= new THREE.SphereGeometry(0.11, 18, 14), iron, FIT.pos.x + 0.62, 0.11, FIT.pos.z + 0.1, scene);
    mesh(G.kbh ||= new THREE.TorusGeometry(0.06, 0.013, 8, 18, Math.PI), iron, 0, 0.11, 0, kb);
    mesh(G.ball ||= new THREE.SphereGeometry(0.32, 28, 20), M(0xC9D6E8, { roughness: 0.4 }), FIT.pos.x - 1.15, 0.32, FIT.pos.z + 0.85, scene); }

  // ---------- the fitness room (owner 2026-12-08): workers with free time train here in sports clothes ----------
  const GYM = []; // stations: { kind, pos, ry, app (where he steps in from), who, pv }
  { const GW = RX - GX0, GC = (GX0 + RX) / 2, GZm = (D / 2 + GZ1) / 2, GD = GZ1 - D / 2;
    rb(GW + 0.35, 0.5, GD + 0.35, MAT.base, GC - 0.175 + 0.175, -0.25, GZm + 0.175, scene, 0.08);
    const rub = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#E3E7E8'; g.fillRect(0, 0, w, h); // light rubber sports floor with fine flecks
      for (let i = 0; i < 2600; i++) { const v = 150 + ((i * 97) % 90); g.fillStyle = `rgba(${v},${v + 6},${v + 8},.55)`; g.fillRect((i * 7919) % w, (i * 104729) % h, 2, 2); }
      g.strokeStyle = 'rgba(150,160,165,.35)'; g.lineWidth = 2; for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(0, k * 256); g.lineTo(w, k * 256); g.moveTo(k * 256, 0); g.lineTo(k * 256, h); g.stroke(); } }); rub.redraw();
    rub.tex.wrapS = rub.tex.wrapT = THREE.RepeatWrapping; rub.tex.repeat.set(GW / 1.6, GD / 1.6);
    const fl = mesh(new THREE.PlaneGeometry(GW, GD), M(0xffffff, { map: rub.tex, roughness: 0.92 }), GC, 0.006, GZm, scene, false); fl.rotation.x = -Math.PI / 2;
    const gf = wall(GC, GZ1, Math.PI, GW), gr = wall(RX, GZm, -Math.PI / 2, GD); // gf local x = -(world x - GC)
    // the side to the lounge: a low wall with glass above, so the hall stays in view; our sign on it
    { const gl = new THREE.Group(); gl.position.set(GX0, 0, GZm); gl.rotation.y = Math.PI / 2; scene.add(gl); // local x = -(world z - GZm)
      rb(GD, 1.05, 0.16, MAT.wall, 0, 0.525, -0.08, gl, 0.02); rb(GD, 0.05, 0.2, MAT.frame, 0, 1.07, -0.08, gl, 0.01);
      mesh(new THREE.PlaneGeometry(GD, 1.85), MAT.glass, 0, 2.02, -0.08, gl, false); rb(GD, 0.05, 0.12, MAT.frame, 0, 2.96, -0.08, gl, 0.01);
      for (let k = -2; k <= 2; k++) rb(0.04, 1.9, 0.1, MAT.frame, k * GD / 4, 2.02, -0.08, gl, 0.005);
      const sg = canvasTex(900, 180, (c, w, h) => { c.fillStyle = '#12A36F'; c.font = `900 92px ${FONT}`; c.textAlign = 'center'; c.fillText('ESLARMA · FIT', w / 2, 126); }); sg.redraw();
      for (const sd of [1, -1]) { const m = mesh(new THREE.PlaneGeometry(1.6, 0.32), new THREE.MeshBasicMaterial({ map: sg.tex, transparent: true, toneMapped: false }), 0.6, 0.66, sd > 0 ? 0.002 : -0.162, gl, false); if (sd < 0) m.rotation.y = Math.PI; } }
    // a big mirror on the far wall behind the mats and dumbbells (light glass with soft reflections)
    const mir = canvasTex(512, 320, (c, w, h) => { const g2 = c.createLinearGradient(0, 0, w, h); g2.addColorStop(0, '#F4F8FA'); g2.addColorStop(0.45, '#DCE7EC'); g2.addColorStop(0.55, '#EEF4F6'); g2.addColorStop(1, '#C9D7DD'); c.fillStyle = g2; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(w * 0.15, 0); c.lineTo(w * 0.3, 0); c.lineTo(w * 0.1, h); c.lineTo(-w * 0.05, h); c.fill(); }); mir.redraw();
    rb(3.12, 1.92, 0.04, M(0xF4F5F6, { roughness: 0.3 }), 2.3, 1.45, 0.03, gf, 0.01);
    mesh(new THREE.PlaneGeometry(3.0, 1.8), M(0xffffff, { map: mir.tex, roughness: 0.08, metalness: 0.1 }), 2.3, 1.45, 0.056, gf, false);
    rb(1.9, 2.2, 0.06, MAT.frame, -3.0, 2.0, 0.03, gf, 0.01); mesh(new THREE.PlaneGeometry(1.8, 2.1), new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false }), -3.0, 2.0, 0.065, gf, false); rb(0.04, 2.1, 0.03, MAT.frame, -3.0, 2.0, 0.08, gf, 0.005);
    const tvT = canvasTex(1024, 576, (c, w, h) => { const gr2 = c.createLinearGradient(0, 0, w, h); gr2.addColorStop(0, '#12A36F'); gr2.addColorStop(1, '#0B6E8C'); c.fillStyle = gr2; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = `900 92px ${FONT}`; c.fillText('Тренировка', 60, 170); c.font = `600 44px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.85)';
      ['Разминка · 5 мин', 'Бег / велосипед · 15 мин', 'Гантели · 3 × 12', 'Растяжка · 5 мин'].forEach((t, i) => c.fillText('•  ' + t, 70, 270 + i * 70)); }); tvT.redraw();
    rb(2.02, 1.16, 0.06, MAT.bezel, -0.6, 2.55, 0.05, gf, 0.02); mesh(new THREE.PlaneGeometry(1.92, 1.08), new THREE.MeshBasicMaterial({ map: tvT.tex, toneMapped: false }), -0.6, 2.55, 0.082, gf, false);

    const iron = M(0x2B2E33, { roughness: 0.35, metalness: 0.45 }), graph = M(0x3A3F45, { roughness: 0.45, metalness: 0.2 }), rubber = M(0x1C1F22, { roughness: 0.9 });
    const green = M(0x14B37D, { roughness: 0.4 }), soft = M(0xF3F4F5, { roughness: 0.4 }), pad = M(0x2E3338, { roughness: 0.7 });
    const station = (kind, x, z, ry, app, extra = {}) => { const pv = new THREE.Group(); pv.position.set(x, 0, z); pv.rotation.y = ry; scene.add(pv);
      const st = { kind, gym: true, pos: new THREE.Vector3(x, 0, z), ry, app: new THREE.Vector3(app[0], 0, app[1]), who: null, pv, ...extra }; GYM.push(st); return st; };
    // treadmills (facing the far wall): deck, moving belt, rails, a console with a lit screen
    const beltT = canvasTex(64, 512, (g, w, h) => { g.fillStyle = '#25292D'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.06)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3); }); beltT.redraw();
    beltT.tex.wrapS = beltT.tex.wrapT = THREE.RepeatWrapping; beltT.tex.repeat.set(1, 3);
    const conT = canvasTex(320, 120, (c, w, h) => { c.fillStyle = '#0E1A16'; c.fillRect(0, 0, w, h); c.fillStyle = '#3DDC97'; c.font = `800 46px ${FONT}`; c.fillText('8.5', 22, 70); c.font = `600 22px ${FONT}`; c.fillText('км/ч', 22, 102);
      c.fillStyle = '#fff'; c.font = `800 46px ${FONT}`; c.fillText('12:40', 150, 70); c.fillStyle = '#9AA8A2'; c.font = `600 22px ${FONT}`; c.fillText('время', 150, 102); }); conT.redraw();
    for (const x of [9.35, 10.65]) { const t = new THREE.Group(); t.position.set(x, 0, 8.45); scene.add(t);
      rb(0.8, 0.14, 1.9, graph, 0, 0.09, 0, t, 0.04); rb(0.84, 0.05, 1.86, soft, 0, 0.165, 0, t, 0.02);
      const belt = mesh(new THREE.PlaneGeometry(0.5, 1.62), new THREE.MeshStandardMaterial({ map: beltT.tex.clone(), roughness: 0.85 }), 0, 0.195, -0.05, t, false); belt.rotation.x = -Math.PI / 2; belt.material.map.needsUpdate = true;
      rb(0.82, 0.24, 0.34, soft, 0, 0.2, 0.86, t, 0.08); rb(0.6, 0.02, 0.05, green, 0, 0.33, 0.7, t, 0.01);
      for (const sx of [-1, 1]) { limb([sx * 0.36, 0.28, 0.82], [sx * 0.33, 1.22, 0.98], 0.03, soft, t); limb([sx * 0.33, 1.02, 0.92], [sx * 0.36, 1.02, 0.42], 0.022, MAT.chrome, t); }
      const con = new THREE.Group(); con.position.set(0, 1.3, 0.98); con.rotation.x = -0.55; t.add(con); rb(0.74, 0.3, 0.06, soft, 0, 0, 0, con, 0.03); rb(0.56, 0.06, 0.08, graph, 0, -0.17, 0.02, con, 0.02);
      mesh(new THREE.PlaneGeometry(0.36, 0.135), new THREE.MeshBasicMaterial({ map: conT.tex, toneMapped: false }), 0, 0.04, 0.032, con, false);
      station('tread', x, 8.2, 0, [x, 7.2], { belt }); }
    // exercise bike
    { const x = 8.05, z = 8.45, b = new THREE.Group(); b.position.set(x, 0, z); scene.add(b);
      for (const zz of [-0.42, 0.42]) rb(0.56, 0.06, 0.08, graph, 0, 0.03, zz, b, 0.03);
      limb([0, 0.06, -0.42], [0, 0.78, -0.22], 0.035, soft, b); limb([0, 0.06, 0.42], [0, 1.0, 0.28], 0.04, soft, b); limb([0, 0.35, -0.3], [0, 0.35, 0.36], 0.03, soft, b);
      const fw = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 32), graph, 0, 0.38, 0.3, b); fw.rotation.z = Math.PI / 2; mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 32), green, 0.032, 0.38, 0.3, b).rotation.y = Math.PI / 2;
      rb(0.26, 0.07, 0.3, pad, 0, 0.82, -0.24, b, 0.03);
      limb([-0.22, 1.02, 0.32], [0.22, 1.02, 0.32], 0.018, MAT.chrome, b); limb([-0.22, 1.02, 0.32], [-0.24, 1.0, 0.12], 0.018, rubber, b); limb([0.22, 1.02, 0.32], [0.24, 1.0, 0.12], 0.018, rubber, b);
      rb(0.22, 0.14, 0.04, soft, 0, 1.13, 0.33, b, 0.02);
      const crank = new THREE.Group(); crank.position.set(0, 0.34, 0.02); crank.userData.solo = true; b.add(crank);
      for (const sx of [-1, 1]) { const arm = new THREE.Group(); arm.position.x = sx * 0.09; arm.rotation.x = sx > 0 ? 0 : Math.PI; crank.add(arm); rb(0.02, 0.17, 0.03, MAT.chrome, 0, 0.085, 0, arm, 0.008); rb(0.1, 0.025, 0.06, rubber, sx * 0.05, 0.17, 0, arm, 0.008); }
      station('bike', x, z - 0.24, 0, [x + 0.55, 7.2], { crank }); }
    // yoga mats with kettlebells and a ball
    [[6.1, 0x8FC9B5], [7.0, 0xC9B9E6]].forEach(([x, c], i) => { const m = rb(0.66, 0.012, 1.78, M(c, { roughness: 0.92 }), x, 0.007, 8.4, scene, 0.004); m.castShadow = false; station('mat', x, 8.25, 0, [x, 7.2]); });
    for (const [x, z, r] of [[6.55, 9.2, 0.1], [6.8, 9.22, 0.12], [7.05, 9.2, 0.09]]) { const kb = mesh(new THREE.SphereGeometry(r, 18, 14), iron, x, r, z, scene); mesh(new THREE.TorusGeometry(r * 0.55, r * 0.12, 8, 18, Math.PI), iron, 0, r, 0, kb); }
    mesh(new THREE.SphereGeometry(0.3, 28, 20), M(0x9CD3C2, { roughness: 0.4 }), 5.4, 0.3, 9.1, scene);
    // dumbbell rack along the mirror wall
    { const r = new THREE.Group(); r.position.set(3.42, 0, 7.9); r.rotation.y = Math.PI / 2; scene.add(r);
      for (const sx of [-0.95, 0, 0.95]) { limb([sx, 0, -0.18], [sx, 0.78, -0.1], 0.025, iron, r); limb([sx, 0, 0.18], [sx, 0.5, 0.18], 0.025, iron, r); }
      rb(2.0, 0.03, 0.22, iron, 0, 0.72, -0.08, r, 0.01).rotation.x = 0.35; rb(2.0, 0.03, 0.24, iron, 0, 0.46, 0.12, r, 0.01).rotation.x = 0.35;
      const hex = new THREE.CylinderGeometry(1, 1, 1, 6);
      for (let k = 0; k < 7; k++) for (const [y, zz] of [[0.8, -0.1], [0.53, 0.12]]) { const s2 = 0.045 + k * 0.006, db = new THREE.Group(); db.position.set(-0.85 + k * 0.28, y + s2 * 0.6, zz); r.add(db);
        mesh(G.dbh ||= new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), MAT.chrome, 0, 0, 0, db).rotation.x = Math.PI / 2;
        for (const e of [-1, 1]) { const h2 = mesh(hex, rubber, 0, 0, e * (0.08 + s2 * 0.5), db); h2.scale.set(s2, s2 * 0.9, s2); h2.rotation.x = Math.PI / 2; } } }
    station('curl', 4.5, 7.35, 0, [4.5, 6.8]); station('curl', 4.5, 8.75, 0, [4.05, 7.9]);
    // free-standing punching bag, lockers with a bench, a water cooler, plants
    { const pb = new THREE.Group(); pb.position.set(11.0, 0, 6.5); scene.add(pb); mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 32), graph, 0, 0.03, 0, pb);
      limb([0, 0.06, -0.2], [0, 2.25, -0.2], 0.035, soft, pb); limb([0, 2.25, -0.2], [0, 2.25, 0.1], 0.03, soft, pb);
      mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 24), M(0xC0392B, { roughness: 0.5 }), 0, 1.45, 0.1, pb); limb([0, 1.95, 0.1], [0, 2.24, 0.1], 0.008, MAT.chrome, pb); }
    for (let k = 0; k < 5; k++) { const x = 6.0 + k * 0.42; rb(0.4, 1.9, 0.45, k % 2 ? M(0xEDE7DE, { roughness: 0.5 }) : M(0xF7F8F8, { roughness: 0.35 }), x, 0.95, D / 2 + 0.26, scene, 0.02);
      rb(0.02, 0.14, 0.03, MAT.chrome, x + 0.13, 1.05, D / 2 + 0.5, scene, 0.008); rb(0.26, 0.03, 0.01, MAT.black, x, 1.75, D / 2 + 0.49, scene, 0.004); }
    rb(1.6, 0.06, 0.34, M(0xC8A27A, { roughness: 0.5 }), 6.85, 0.44, D / 2 + 0.78, scene, 0.02); for (const x of [6.2, 7.5]) rb(0.05, 0.42, 0.28, MAT.chrome, x, 0.21, D / 2 + 0.78, scene, 0.01);
    { const wc = new THREE.Group(); wc.position.set(3.45, 0, D / 2 + 0.4); scene.add(wc); rb(0.34, 1.0, 0.34, soft, 0, 0.5, 0, wc, 0.04);
      mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.42, 24), MAT.glass, 0, 1.22, 0, wc); mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 24), M(0x9FD8F0, { transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 1.2, 0, wc, false); }
  }

  // ---------- real models: furniture, then people ----------
  const place = (name, x, z, ry = 0, parent = scene, y = 0, s = 1) => get('furn/' + name + '.glb').then((g) => {
    const o = bake(prep(g.scene)); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); parent.add(o); return o; });
  const relaxSpots = [];
  const addSpot = (kind, x, z, ry) => { const pv = new THREE.Group(); pv.position.set(x, 0, z); pv.rotation.y = ry; scene.add(pv); relaxSpots.push({ kind, pv, x, z }); };
  rb(3.4, 0.01, 1.9, M(0xCFD2CE, { roughness: 1 }), 1.7, 0.011, 4.45, scene, 0.004).castShadow = false;
  { const t = new THREE.Group(); t.position.set(1.0, 0, 4.0); scene.add(t);
    mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.04, 48), M(0xF3F1EC, { roughness: 0.25 }), 0, 0.36, 0, t);
    mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.32, 40), M(0x2B2C2E, { roughness: 0.4 }), 0, 0.17, 0, t);
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 16), M(0x6E7E74, { roughness: 0.3 }), 0.1, 0.46, -0.05, t);
    mesh(new THREE.TorusGeometry(0.06, 0.018, 10, 24, Math.PI), M(0xC9A24A, { metalness: 0.8, roughness: 0.3 }), -0.1, 0.38, 0.05, t); }
  bake(scene); walls.forEach(bake); inners.forEach(bake); // all the code-made furniture is ready: glue it
  const furn = [
    place('metal_office_desk', 0, 0, 0, dg), // his desk is 2 x 0.95, the monitors stand on it
    place('drawer_cabinet', -6.3, -5.22, 0), place('wooden_display_shelves_01', -6.75, -2.9, 0),
    place('drawer_cabinet', RX - 0.3, -4.9, -Math.PI / 2), place('wooden_display_shelves_01', RX - 0.25, -1.0, 0), place('plant_mid', RX - 0.45, -0.5, 0.3),
    place('plant_leafy', RX - 0.45, 0.55, 1.7), place('plant_tall', W / 2 + 0.55, D / 2 - 0.55, 2.6),
    // tea / interview table at the left wall: tea set on top, 4 office chairs
    place('tea_set_01', -5.0, 0.6, 0.4, scene, 0.755),
    // coffee station at the left wall: espresso machine with 2 groups, grinder, cups (made in Blender)
    place('coffee_station', -6.68, 3.35, Math.PI / 2),
    // real plants (Poly Haven scans) in modern planters
    place('plant_tall', -W / 2 + 0.55, D / 2 - 0.55, 0.4), place('plant_tall', W / 2 - 0.55, -D / 2 + 0.55, 2.1), place('plant_mid', W / 2 - 0.55, D / 2 - 0.55, 1.2),
    place('plant_mid', CX + 0.55, -D / 2 + 0.55, 0.7), place('plant_leafy', -W / 2 + 0.5, CZ - 0.55, 2.5), place('plant_leafy', -6.6, 2.2, 1.0),
    ...seats.filter((x, i) => i % 4 === 1).map((x, i) => place('plant_desk', -0.66, -0.25, i * 1.3, x.g, 0.78)),
    // 2 massage chairs at the front wall, facing the room
    ...[-4.4, -2.7].map((x) => place('massage_chair', x, 4.55, Math.PI).then(() => addSpot('massage', x, 4.55, Math.PI))),
    // lounge at the front wall: curved white boucle sofa, a round armchair, a marble coffee table
    place('boucle_sofa', 1.0, 5.0, Math.PI).then(() => { addSpot('sofa', 0.55, 4.97, Math.PI); addSpot('sofa', 1.45, 4.97, Math.PI); }),
    place('boucle_armchair', 3.1, 4.7, -2.68).then(() => addSpot('arm', 3.1, 4.7, -2.68)),
    place('potted_plant_04', -3.55, 5.0, 0, scene, 0, 2.2),
    // file shelves at the right wall
    place('drawer_cabinet', 6.72, 2.9, -Math.PI / 2), place('drawer_cabinet', 6.72, 4.05, -Math.PI / 2),
    place('wooden_display_shelves_01', 6.75, 5.0, 0),
    place('binder_notebook', 6.7, 2.8, -Math.PI / 2, scene, 1.885), place('binder_notebook', 6.7, 4.15, -Math.PI / 2 + 0.3, scene, 1.885),
    place('wall_clock', 5.5, 0.03, 0, front, 3.2),
  ];

  // people
  const clipP = {};
  const clip = (n) => clipP[n] ||= get('anim/' + n + '.glb').then((g) => g.animations[0]);
  const fit = (c, names) => { const k = c.clone(); k.tracks = k.tracks.filter((t) => { const [n, p] = t.name.split('.'); return names.has(n) && p !== 'scale' && (p !== 'position' || n === 'Bip01' || n === 'Bip01_Pelvis'); });
    // the walk clip carries the body 1.2 m forward and jumps back every loop: keep only the up-down bob, the code moves him along the route
    k.tracks.forEach((t) => { if (t.name === 'Bip01.position' && Math.hypot(t.values[t.values.length - 3] - t.values[0], t.values[t.values.length - 1] - t.values[2]) > 0.3) { t.values = t.values.slice(); for (let j = 0; j < t.values.length; j += 3) { t.values[j] = t.values[0]; t.values[j + 2] = t.values[2]; } } }); return k; };
  async function person(s) {
    const [file, sex] = CAST[s.id];
    const g = await get('people/' + file + '.glb'), root = g.scene, names = new Set();
    root.traverse((o) => { names.add(o.name); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      for (const m of [].concat(o.material)) { m.envMapIntensity = 1.0; m.metalness = 0; m.roughness = Math.min(0.75, Math.max(0.55, m.roughness));
        if (/opacity/i.test(m.name)) { m.alphaTest = 0.5; m.transparent = false; m.side = THREE.DoubleSide; } } } });
    const mixer = new THREE.AnimationMixer(root), acts = {};
    await Promise.all(Object.entries(CLIPS).map(async ([k, n]) => { acts[k] = mixer.clipAction(fit(await clip(sex + '_' + n), names)); }));
    acts.look.setLoop(THREE.LoopOnce, 1); acts.look.clampWhenFinished = true;
    const B = (n) => root.getObjectByName('Bip01_' + n);
    let body = null; root.traverse((o) => { if (o.isSkinnedMesh && [].concat(o.material).some((m) => /_body$/.test(m.name))) body = o; });
    const P = { root, mixer, acts, cur: null, base: 'sit', hands: [B('L_Hand'), B('R_Hand')], body, sportFile: s.id !== 'director' && s.id !== 'assistant' && body ? file : null,
      arms: [[B('L_UpperArm'), B('L_Forearm'), B('L_Hand')], [B('R_UpperArm'), B('R_Forearm'), B('R_Hand')]], head: B('Head'), mouseAt: Math.random() < 0.5,
      // every finger joint with its straight rest pose, and the bones that tell where the palm looks
      fingers: ['L', 'R'].map((sd) => [0, 1, 2, 3, 4].map((f) => ['', '1', '2'].map((k) => root.getObjectByName(`Bip01_${sd}_Finger${f}${k}`)).filter(Boolean).map((b) => ({ b, q: b.quaternion.clone() })))),
      palm: ['L', 'R'].map((sd) => [2, 1, 4].map((f) => root.getObjectByName(`Bip01_${sd}_Finger${f}`))),
      next: 8 + Math.random() * 30 };
    P.play = (k) => { const a = acts[k]; if (P.cur === a) return; a.reset().setEffectiveWeight(1).fadeIn(0.6).play(); if (P.cur) P.cur.fadeOut(0.6); P.cur = a; };
    mixer.addEventListener('finished', () => P.play(P.base));
    mixer.update(Math.random() * 5);
    s.person = P; P.at = undefined; seatPerson(s); return P;
  }
  // ---------- where people are, and walking between places along the aisles ----------
  const AISLE = [-4.85, -0.7, 3.35], LINK = [[-2.25, 0.5, 3.8], [-1.0, 2.2, 5.8]];
  const COFFEE = { pos: new THREE.Vector3(-5.92, 0, 3.35), ry: -Math.PI / 2 };
  function wanted(s) { // the desk, or a relax place when he only waits
    const a = s.a || {};
    const free = () => { relaxSpots.concat(GYM).forEach((r) => { if (r.who === s.id) r.who = null; }); };
    if (s.id === 'director' || s.id === 'assistant' || a.state !== 'wait' || (focus && focus.s === s)) { free(); return 'desk'; }
    // free time: to the fitness room (owner 2026-12-08), and only when it is full, to the lounge
    const r = GYM.find((x) => x.who === s.id) || relaxSpots.find((x) => x.who === s.id) || GYM.find((x) => !x.who) || ['massage', 'sofa', 'arm'].map((k) => relaxSpots.find((x) => !x.who && x.kind === k)).find(Boolean); if (!r) return 'desk'; r.who = s.id; return r;
  }
  function poseOf(s, spot) { // where he is and which way he leaves
    if (spot === 'desk') { const d = s.deskSpot; d.parent.updateMatrixWorld(true); const p = d.parent.localToWorld(d.pos.clone());
      return { p, out: d.parent.localToWorld(d.pos.clone().add(new THREE.Vector3(0, 0, 1))).sub(p).normalize(), chair: true }; }
    if (spot === COFFEE) return { p: COFFEE.pos.clone(), out: new THREE.Vector3(1, 0, 0) };
    if (spot === FIT) return { p: FIT.pos.clone(), out: new THREE.Vector3(0, 0, -1) };
    return { p: spot.pv.position.clone(), out: new THREE.Vector3(Math.sin(spot.pv.rotation.y), 0, Math.cos(spot.pv.rotation.y)) };
  }
  const aisleOf = (q) => { if (Math.abs(q.out.z) < 0.5) { let b = 0; AISLE.forEach((z, k) => { if (Math.abs(z - q.p.z) < Math.abs(AISLE[b] - q.p.z)) b = k; }); return b; }
    if (q.out.z < 0) { for (let k = AISLE.length - 1; k >= 0; k--) if (AISLE[k] < q.p.z) return k; return 0; }
    for (let k = 0; k < AISLE.length; k++) if (AISLE[k] > q.p.z) return k; return AISLE.length - 1; };
  const near = (xs, x) => xs.reduce((m, c) => (Math.abs(c - x) < Math.abs(m - x) ? c : m), xs[0]);
  function route(a, b) { // out beside the chair, along the aisles, in again
    const V = (x, z) => new THREE.Vector3(x, 0, z), ia = aisleOf(a), ib = aisleOf(b), pts = [];
    const side = (q) => (q.chair ? q.p.clone().addScaledVector(V(q.out.z, -q.out.x), 0.45) : q.p.clone());
    const A1 = side(a), B1 = side(b); if (a.chair) pts.push(A1); pts.push(V(A1.x, AISLE[ia]));
    let x = A1.x;
    for (let k = ia; k !== ib; k += ib > ia ? 1 : -1) { const L = LINK[Math.min(k, k + (ib > ia ? 1 : -1))], c = near(L, (x + B1.x) / 2), n = k + (ib > ia ? 1 : -1);
      pts.push(V(c, AISLE[k]), V(c, AISLE[n])); x = c; }
    pts.push(V(B1.x, AISLE[ib])); if (b.chair) pts.push(B1); pts.push(b.p.clone());
    return pts;
  }
  function settle(P, s, spot) { // sit down (or stand with a coffee) at a place
    P.at = spot; P.walk = null; P.goal = null; if (spot !== FIT && !(spot && spot.gym)) sporty(P, false);
    if (spot && spot.gym) { scene.add(P.root); P.root.position.copy(spot.pos); P.root.rotation.set(0, spot.ry, 0); sporty(P, true); P.back = performance.now() + 100000 + Math.random() * 80000;
      P.base = spot.kind === 'tread' ? 'walk' : spot.kind === 'bike' ? 'sit' : 'idle'; if (spot.kind === 'tread') { P.root.position.y = 0.2; P.acts.walk.timeScale = 1.55; }
      if (spot.kind === 'curl') dumbbells(P, true); shadowsDirty = true; P.play(P.base); return; }
    if (spot === 'desk') { const d = s.deskSpot; d.parent.add(P.root); P.root.position.copy(d.pos); P.root.rotation.set(0, d.rot, 0);
      P.base = (s.a || {}).state === 'err' && s.id !== 'director' ? 'think' : 'sit'; }
    else if (spot === FIT) { scene.add(P.root); P.root.position.copy(FIT.pos); P.root.rotation.set(0, FIT.ry, 0); P.base = 'idle'; P.back = performance.now() + 40000 + Math.random() * 20000; sporty(P, true); }
    else if (spot === COFFEE) { scene.add(P.root); P.root.position.copy(COFFEE.pos); P.root.rotation.set(0, COFFEE.ry, 0); P.base = 'drink'; P.back = performance.now() + 9000; }
    else { spot.pv.add(P.root); const m = spot.kind === 'massage'; P.root.position.set(0, m ? 0.08 : spot.kind === 'arm' ? -0.09 : -0.11, m ? 0.17 : spot.kind === 'arm' ? 0.06 : -0.1); P.root.rotation.set(m ? -0.46 : 0, 0, 0); P.base = 'relax'; }
    shadowsDirty = true; P.play(P.base);
  }
  function roomRoute(a, b) { // the assistant only walks inside her room: from the chair, past the desk's left end, to the mat (and back)
    const V = (x, z) => new THREE.Vector3(x, 0, z), side = (q) => (q.chair ? q.p.clone().addScaledVector(V(q.out.z, -q.out.x), 0.45) : null);
    const turn = V(ag.position.x - 1.3, 0.9), pts = [];
    if (a.chair) pts.push(side(a), turn); else pts.push(turn);
    if (b.chair) pts.push(side(b)); pts.push(b.p.clone()); return pts;
  }
  const GV = (x, z, sp) => { const v = new THREE.Vector3(x, 0, z); if (sp !== undefined) v.sp = sp; return v; };
  const DOOR_HALL_OUT = { p: GV(GDX, AISLE[2] + 0.01), out: new THREE.Vector3(0, 0, -1) }, DOOR_HALL_IN = { p: GV(GDX, AISLE[2] - 0.01), out: new THREE.Vector3(0, 0, 1) };
  function gymPath(s, from, to) { // hall aisle -> the door -> the gym aisle -> the station (and back)
    const fg = from && from.gym, tg = to && to.gym, pts = [];
    if (fg) pts.push(GV(from.app.x, from.app.z), GV(from.app.x, GZA));
    if (!fg) pts.push(...route(poseOf(s, from), DOOR_HALL_IN), GV(GDX, D / 2), GV(GDX, GZA, true));
    if (tg) { pts.push(GV(to.app.x, GZA), GV(to.app.x, to.app.z), to.pos.clone()); return pts; }
    pts.push(GV(GDX, GZA), GV(GDX, D / 2 - 0.15, false), ...route(DOOR_HALL_OUT, poseOf(s, to))); return pts;
  }
  function walkTo(P, s, spot) {
    if (P.at && P.at.gym) { if (P.at.kind === 'curl') dumbbells(P, false); if (P.at.who === s.id && P.at !== spot) P.at.who = null; }
    P.acts.walk.timeScale = 1; if (spot && spot.gym && P.sportFile && !P.sport) { sporty(P, true); sporty(P, false); } // fetch the sports clothes on the way, so they are ready at the door
    const pts = (P.at && P.at.gym) || (spot && spot.gym) ? gymPath(s, P.at, spot) : s.id === 'assistant' ? roomRoute(poseOf(s, P.at), poseOf(s, spot)) : route(poseOf(s, P.at), poseOf(s, spot));
    scene.attach(P.root); const r = P.root.position, t = pts[0]; r.y = 0;
    P.root.rotation.set(0, Math.atan2(t.x - r.x, t.z - r.z), 0);
    P.walk = { pts, k: 0, to: spot }; P.at = null; P.play('walk');
  }
  function stepWalk(P, s, dt) {
    const w = P.walk, t = w.pts[w.k], r = P.root.position, dx = t.x - r.x, dz = t.z - r.z, L = Math.hypot(dx, dz), v = 0.99 * dt; // the speed of the steps in the clip, so the feet do not slide
    if (L > 0.02) { let d = Math.atan2(dx, dz) - P.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); P.root.rotation.y += d * Math.min(1, dt * 7); }
    if (L <= v) { r.x = t.x; r.z = t.z; if (t.sp !== undefined) sporty(P, t.sp); if (++w.k >= w.pts.length) { settle(P, s, w.to); seatPerson(s); } }
    else { r.x += (dx / L) * v; r.z += (dz / L) * v; }
  }
  function seatPerson(s) {
    const P = s.person; if (!P) return;
    const want = wanted(s);
    if (P.at === undefined) { settle(P, s, want); return; }       // first time: he is already there
    if (P.walk || P.at === COFFEE || P.at === FIT) return;        // finishes the trip (or the workout) first
    if (P.at !== want) { walkTo(P, s, want); return; }
    if (want.gym) return;
    const base = want === 'desk' ? ((s.a || {}).state === 'err' && s.id !== 'director' ? 'think' : 'sit') : 'relax';
    if (P.base !== base) { P.base = base; P.play(base); }
  }
  function sporty(P, on) {
    if (P.sportFile) { P.wantSport = on;
      if (on && !P.sport) { P.sport = 'loading'; get('sport/' + P.sportFile + '.glb').then((g) => { let sm = null; g.scene.traverse((o) => { if (o.isSkinnedMesh) sm = o; });
        const bones = sm.skeleton.bones.map((b) => P.root.getObjectByName(b.name)); if (bones.some((b) => !b)) throw new Error('кости');
        const m = new THREE.SkinnedMesh(sm.geometry, sm.material); Object.assign(m, { castShadow: true, receiveShadow: true, frustumCulled: false, name: 'sport' });
        sm.material.envMapIntensity = 1; sm.material.metalness = 0; sm.material.roughness = 0.72;
        P.body.parent.add(m); m.position.copy(P.body.position); m.quaternion.copy(P.body.quaternion); m.scale.copy(P.body.scale);
        m.bind(new THREE.Skeleton(bones, sm.skeleton.boneInverses), P.body.bindMatrix); P.sport = m; sporty(P, P.wantSport); }).catch((e) => { P.sport = null; P.sportFile = null; oops('спортивная форма', e); }); }
      if (P.sport && P.sport !== 'loading') { P.sport.visible = on; P.body.visible = !on; shadowsDirty = true; } return; }
    // the assistant: denim blue of the body texture -> black leggings
    P.root.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) {
      if (!m.map || !m.map.image || /head|opacity/i.test(m.name)) continue;
      if (!m.userData.day) m.userData.day = m.map;
      if (on && !m.userData.gym) { const im = m.map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
        for (let i = 0; i < px.length; i += 4) { const r = px[i], gg = px[i + 1], b = px[i + 2];
          if (b > r + 4 && b >= gg - 2 && b > 50) { const l = (r + gg + b) / 3; px[i] = px[i + 1] = 14 + l * 0.16; px[i + 2] = 18 + l * 0.18; } }
        g.putImageData(d, 0, 0); const t = m.map.clone(); t.image = c; t.needsUpdate = true; m.userData.gym = t; }
      const want = on ? m.userData.gym : m.userData.day; if (want && m.map !== want) { m.map = want; m.needsUpdate = true; } } });
  }
  function dumbbells(P, on) {
    if (!on) { (P.dbs || []).forEach((d) => d.removeFromParent()); return; }
    P.dbs ||= P.hands.map((h) => { const d = new THREE.Group(), hx = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6);
      mesh(G.dbh ||= new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), MAT.chrome, 0, 0, 0, d).rotation.x = Math.PI / 2;
      for (const e of [-1, 1]) mesh(hx, M(0x1C1F22, { roughness: 0.9 }), 0, 0, e * 0.095, d).rotation.x = Math.PI / 2; d.rotation.set(DBR[0], DBR[1], DBR[2]); return d; });
    P.hands.forEach((h, i) => { if (!h) return; const d = P.dbs[i]; h.add(d); d.position.set(0.085, -0.02, i ? 0.01 : -0.01); d.scale.setScalar(1 / Math.max(1e-3, h.getWorldScale(tmp).x)); });
  }
  const FB = (P) => P.fitB ||= ((B) => ({ th: [B('L_Thigh'), B('R_Thigh')], ca: [B('L_Calf'), B('R_Calf')], ft: [B('L_Foot'), B('R_Foot')], ua: [B('L_UpperArm'), B('R_UpperArm')], fa: [B('L_Forearm'), B('R_Forearm')], sp: B('Spine'), sp1: B('Spine1') }))((n) => P.root.getObjectByName('Bip01_' + n));
  function gymMove(P, s, T, dt) {
    const st = P.at, F = FB(P);
    if (st.kind === 'mat') exercise(P, T + s.g.id);
    else if (st.kind === 'bike') { const a = T * 6.0; st.crank.rotation.x = -a; // pedals turn, the legs push them
      F.th.forEach((b, j) => b && b.rotateZ(0.22 * Math.sin(a + j * Math.PI))); F.ca.forEach((b, j) => b && b.rotateZ(-0.3 - 0.28 * Math.sin(a + j * Math.PI + 0.9)));
      P.root.position.y = GYMSIT; }
    else if (st.kind === 'curl') { const k = 0.5 - 0.5 * Math.cos(T * 2.4), alt = Math.floor(T * 2.4 / (2 * Math.PI)) % 2; // biceps curls, one hand after the other
      F.fa.forEach((b, j) => b && b.rotateZ(CURL * (j === alt ? k : 0.05))); }
    else if (st.kind === 'tread') { st.belt.material.map.offset.y -= dt * 1.9; }
  }
  let GYMSIT = 0.3, CURL = -1.9; const DBR = [0, 0, 0];
  let nextFit = performance.now() + 20000; // now and then she goes to train
  function exercise(P, T) { // squats with the arms forward, then overhead reaches
    const B = (n) => P.root.getObjectByName('Bip01_' + n), k = 0.5 - 0.5 * Math.cos(T * 2.2), sq = Math.floor(T / 12) % 2 === 0;
    P.fitB ||= { th: [B('L_Thigh'), B('R_Thigh')], ca: [B('L_Calf'), B('R_Calf')], ft: [B('L_Foot'), B('R_Foot')], ua: [B('L_UpperArm'), B('R_UpperArm')], pel: B('Pelvis'), sp: B('Spine'), root: B('') || P.root.getObjectByName('Bip01') };
    const F = P.fitB, a = (sq ? 0.9 : 0) * k; // measured on the Rocketbox rig: +Z on a thigh swings it forward, -Z on a calf bends the knee, +Z on the spine leans forward
    F.th.forEach((b) => b && b.rotateZ(a)); F.ca.forEach((b) => b && b.rotateZ(-2 * a)); F.ft.forEach((b) => b && b.rotateZ(a));
    if (F.sp) F.sp.rotateZ(0.45 * a);
    F.ua.forEach((b, j) => b && (sq ? b.rotateZ(-1.35 * k) : b.rotateY((j ? 1 : -1) * 2.5 * k))); // arms forward in a squat, up over the head in a reach
    P.root.position.y = -0.83 * (1 - Math.cos(a)); // the hips go down as much as the bent legs get shorter, so the feet stay on the mat
  }
  let nextCoffee = performance.now() + 15000; // now and then someone goes for a coffee
  function coffeeBreak(now) {
    if (now < nextCoffee) return; nextCoffee = now + 45000 + Math.random() * 45000;
    if (seats.some((x) => x.person && (x.person.walk || x.person.at === COFFEE))) return;
    const c = seats.filter((x) => x.id !== 'director' && x.id !== 'assistant' && x.person && x.person.at === 'desk' && !(focus && focus.s === x));
    const s = c[Math.floor(Math.random() * c.length)]; if (s) walkTo(s.person, s, COFFEE);
  }
  let shadowsDirty = true, walkShadow = false, lastShadow = 0;
  // show what went wrong on the screen (the owner uses a phone, there is no console there)
  const errs = []; const oops = (what, e) => { console.warn('office', what, e); errs.push(what + ': ' + String((e && e.message) || e).slice(0, 80)); load.style.display = 'block'; load.style.whiteSpace = 'normal'; load.style.maxWidth = '90%'; load.textContent = '⚠️ ' + errs.slice(-2).join(' · '); };
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); load.style.display = 'block'; load.style.whiteSpace = 'normal'; load.textContent = '⚠️ Телефону не хватило памяти для 3D. Закройте другие приложения и откройте офис снова.'; });
  Promise.all(furn).catch((e) => oops('мебель', e))
    .then(() => { shadowsDirty = true; return Promise.all(seats.map((s) => person(s).catch((e) => oops('сотрудник ' + s.id, e)))); })
    .then(() => { shadowsDirty = true; if (!errs.length) load.style.display = 'none'; });

  // ---------- live data ----------
  let lastO = null, lastD = null;
  const ASSIST0 = { id: 'assistant', name: 'Помощница', state: 'wait', today: 0, line: 'Слушаю вас: скажите, что исправить или почему не вышел ролик.', log: [] };
  function update(o, Dt) {
    lastO = o || lastO; lastD = Dt || lastD; const A = (lastO && lastO.agents) || [];
    const by = Object.fromEntries(A.map((a) => [a.id, a]));
    const dd = lastO && lastO.director;
    seats.forEach((s, i) => {
      const a = s.id === 'director' ? dd : s.id === 'assistant' ? by.assistant || (lastO && lastO.assistant) || ASSIST0 : by[s.id] || A[i]; if (!a) return;
      s.a = a; const c = new THREE.Color(COL[a.state] || COL.wait);
      s.lamp.material.color = c; s.halo.material.color = c;
      s.now.redraw(a, performance.now() / 1000); s.log.redraw(a); s.tag.redraw(a); seatPerson(s);
    });
    const tasks = ((dd && dd.tasks) || []).map((t) => ({ at: t.at, to: t.to, to_name: t.to === 'owner' ? 'вам' : t.to_name || (by[t.to] || {}).name, text: 'Ваше задание: ' + t.text, status: t.status }));
    const named = tasks.concat((dd && dd.orders || []).map((x) => ({ ...x, to_name: (by[x.to] || {}).name }))).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (dd) { const ds = seats.find((x) => x.id === 'director'); ds.log.redraw({ ...dd, log: named.slice(0, 7).map((x) => ({ at: x.at, text: (x.to_name ? x.to_name + ': ' : '') + x.text + ' — ' + ((OS[x.status] || OS.wait)[0]) })) }); }
    ordData = dd ? { ...dd, orders: named } : null; boards.forEach((b) => drawBoard(b));
  }
  let ordData = null, bPage = 0;
  const boards = [bNow, bToday, bViews, bTeam, bNotes, bOrd, bHelp];
  function drawBoard(b) { const A = (lastO && lastO.agents) || [];
    if (b === bNow) b.redraw(A, bPage); else if (b === bToday) b.redraw(lastO || {}); else if (b === bViews) b.redraw(lastD);
    else if (b === bTeam || b === bNotes) b.redraw(A); else if (b === bHelp) b.redraw((seats.find((x) => x.id === 'assistant') || {}).a); else b.redraw(ordData); }
  update(null, null);
  if (document.fonts) document.fonts.ready.then(() => update());

  // ---------- the camera: whole office, or a close-up of one worker's monitors ----------
  let fly = null, focus = null; const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), nrm = new THREE.Vector3(), q = new THREE.Quaternion();
  function flyTo(pos, tgt, dur = 1.1) { fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: pos, t1: tgt, s: performance.now(), dur: dur * 1000 }; ctl.enabled = false; }
  function view(s, k) { // k = 0 now screen, 1 log screen, 2 both
    const scs = k === 2 ? s.screens : [s.screens[k]];
    const c = new THREE.Vector3(); scs.forEach((m) => c.add(m.getWorldPosition(tmpA))); c.multiplyScalar(1 / scs.length);
    nrm.set(0, 0, 0); scs.forEach((m) => nrm.add(tmpB.set(0, 0, 1).applyQuaternion(m.getWorldQuaternion(q)))); nrm.normalize();
    const w = k === 2 ? 1.42 : 0.7, h = 0.44, vf = (cam.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const dist = Math.max(h / 2 / Math.tan(vf / 2), w / 2 / Math.tan(hf / 2)) * 1.08;
    flyTo(c.clone().addScaledVector(nrm, dist).add(new THREE.Vector3(0, 0.04, 0)), c);
  }
  let marksOn = true; const sp0 = new THREE.Vector3();
  const marks = (on, who) => { marksOn = on; seats.forEach((x) => { x.sprite.visible = x.lamp.visible = x.halo.visible = on; if (x.person) x.person.root.visible = on || x !== who; x.chair.visible = on || x !== who; }); if (me) me.root.visible = on; meButtons && meButtons(); }; // in a close-up the camera sits in his place
  const PR = Math.min(PHONE ? 1.25 : 2, devicePixelRatio);
  const sharp = (s, on) => { if (!s || !s.now) return; s.now.setK(on ? 3 : SK); s.log.setK(on ? 2.6 : SK); renderer.setPixelRatio(on ? Math.min(2, devicePixelRatio) : PR); };
  function open(s) {
    sharp(focus && focus.s, false); sharp(s, true);
    stopAuto(); marks(false, s); focus = { s, k: cam.aspect > 1.15 ? 2 : 0 };
    Object.assign(ctl, { minDistance: 0.3, maxDistance: 8 }); view(s, focus.k);
    ui.style.display = 'flex'; bSwap.style.display = focus.k === 2 ? 'none' : ''; bSwap.textContent = 'Журнал ›'; bTask.style.display = (s.id === 'director' && onTask) || (s.id === 'assistant' && onChat) || (s.id === 'painter' && onDesign) ? '' : 'none'; bTask.textContent = s.id === 'assistant' ? '💬 Написать' : s.id === 'painter' ? '🎨 Замечание' : '✎ Задание';
    if (s.id === 'assistant' && onChat) setTimeout(onChat, 900); // tapping the assistant opens the conversation
    const h = el.querySelector('.of3h'); if (h) h.style.opacity = 0;
  }
  function viewTv(t) { // straight in front of the wall screen, the whole screen in view
    const c = t.m.getWorldPosition(tmpA.clone()), n = tmpB.set(0, 0, 1).applyQuaternion(t.m.getWorldQuaternion(q)).clone();
    const vf = (cam.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const dist = Math.max(t.h / 2 / Math.tan(vf / 2), t.w / 2 / Math.tan(hf / 2)) * 1.22;
    flyTo(c.clone().addScaledVector(n, dist), c);
  }
  function openTv(t) {
    stopAuto(); marks(false, null); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); focus = { tv: t }; Object.assign(ctl, { minDistance: 0.3, maxDistance: 12 }); viewTv(t);
    ui.style.display = 'flex'; bSwap.style.display = t.pages > 1 ? '' : 'none'; bSwap.textContent = 'Дальше ›'; bTask.style.display = 'none';
    drawBoard(t.b); const h = el.querySelector('.of3h'); if (h) h.style.opacity = 0;
  }
  function close() { box.style.display = 'none'; if (focus) { sharp(focus.s, false); if (focus.tv) renderer.setPixelRatio(PR); } focus = null; marks(true); ui.style.display = 'none'; if (meOn && me) { Object.assign(ctl, { minDistance: 2, maxDistance: 12 }); follow(); return; } Object.assign(ctl, { minDistance: 1.2, maxDistance: 40 }); flyTo(HOME.clone(), HOMET.clone(), 1.2); }
  bBack.onclick = close;
  bSwap.onclick = () => { if (!focus) return; if (focus.tv) { bPage = (bPage + 1) % focus.tv.pages; pageAt = performance.now() + 12000; drawBoard(focus.tv.b); return; } focus.k = focus.k ? 0 : 1; bSwap.textContent = focus.k ? '‹ Сейчас' : 'Журнал ›'; view(focus.s, focus.k); };


  // ---------- the owner walks in the office himself, makes a coffee and treats anyone (owner 2026-12-08) ----------
  const meBar = document.createElement('div'); meBar.style.cssText = 'position:absolute;left:12px;top:12px;display:flex;gap:8px;z-index:3;flex-wrap:wrap;max-width:calc(100% - 24px)';
  const meBtn = (t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
    b.style.cssText = 'all:unset;cursor:pointer;min-height:40px;padding:0 14px;border-radius:14px;background:rgba(255,255,255,.95);box-shadow:0 6px 16px -8px rgba(16,70,50,.45);font:800 14px/40px Manrope,system-ui,sans-serif;color:#0E7A52'; meBar.appendChild(b); return b; };
  const bWalk = meBtn('🚶 Войти в офис'), bCoffee = meBtn('☕ Сделать кофе'), bGive = meBtn('☕ Угостить'), bScreen = meBtn('🖥 Экран'), bOut = meBtn('✕ Выйти');
  const hint = document.createElement('div'); hint.style.cssText = 'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:rgba(16,32,26,.82);color:#fff;font:700 13px Manrope,system-ui,sans-serif;padding:8px 14px;border-radius:14px;z-index:3;pointer-events:none;display:none;max-width:86%;text-align:center';
  el.append(meBar, hint);
  let me = null, meOn = false, meNear = null, cup = null, meLoading = null, hintT = 0;
  const say = (s, ms = 3500) => { hint.textContent = s; hint.style.display = 'block'; hintT = performance.now() + ms; };
  const DOORS = { director: new THREE.Vector3(W / 2, 0, -2.4), assistant: new THREE.Vector3(W / 2, 0, 1.3), gym: new THREE.Vector3(GDX, 0, D / 2) };
  const INTO = { director: new THREE.Vector3(1, 0, 0), assistant: new THREE.Vector3(1, 0, 0), gym: new THREE.Vector3(0, 0, 1) }; // which way is "into the room" at its door
  const roomOf = (p) => (p.z > D / 2 ? 'gym' : p.x < W / 2 ? 'hall' : p.z < 0 ? 'director' : 'assistant');
  const clampTo = (p, room) => { const m = 0.4; if (room === 'gym') { p.x = Math.min(RX - m, Math.max(GX0 + m, p.x)); p.z = Math.min(GZ1 - m, Math.max(D / 2 + m, p.z)); }
    else if (room === 'hall') { p.x = Math.min(W / 2 - m, Math.max(-W / 2 + m, p.x)); p.z = Math.min(D / 2 - m, Math.max(-D / 2 + m, p.z)); }
    else { p.x = Math.min(RX - m, Math.max(W / 2 + m, p.x)); p.z = room === 'director' ? Math.min(-m, Math.max(-D / 2 + m, p.z)) : Math.min(D / 2 - m, Math.max(m, p.z)); } return p; };
  function hallRoute(a, b) { const q = (p) => ({ p: p.clone(), out: new THREE.Vector3(1, 0, 0) }); return route(q(a), q(b)); }
  function meRoute(from, to) { // along the aisles of the hall, through the doors into the rooms
    const ra = roomOf(from), rb = roomOf(to), pts = [];
    const inDoor = (r) => DOORS[r].clone().addScaledVector(INTO[r], 0.7), outDoor = (r) => DOORS[r].clone().addScaledVector(INTO[r], -0.7);
    if (ra === rb && ra !== 'hall') return [to.clone()];
    let start = from.clone();
    if (ra !== 'hall') { pts.push(inDoor(ra), outDoor(ra)); start = outDoor(ra); }
    const hallEnd = rb === 'hall' ? to.clone() : outDoor(rb);
    pts.push(...hallRoute(start, hallEnd));
    if (rb !== 'hall') pts.push(inDoor(rb), to.clone());
    return pts;
  }
  async function loadMe() {
    const g = await get('people/Male_Adult_03.glb'), root = g.scene, names = new Set();
    root.traverse((o) => { names.add(o.name); if (o.isMesh) { o.castShadow = true; o.frustumCulled = false;
      for (const m of [].concat(o.material)) { m.envMapIntensity = 1; m.metalness = 0; if (/opacity/i.test(m.name)) { m.alphaTest = 0.5; m.transparent = false; m.side = THREE.DoubleSide; }
        else if (!/head|hair/i.test(m.name) && m.color) m.color.multiplyScalar(0.62); } } }); // darker suit: the director wears the light one
    const mixer = new THREE.AnimationMixer(root), acts = {};
    for (const [k, n] of [['walk', 'walk_neutral_01'], ['idle', 'idle_neutral_01'], ['drink', 'drink_drinking']]) acts[k] = mixer.clipAction(fit(await clip('m_' + n), names));
    const P = { root, mixer, acts, cur: null, hand: root.getObjectByName('Bip01_R_Hand') };
    P.play = (k) => { const a = acts[k]; if (P.cur === a) return; a.reset().setEffectiveWeight(1).fadeIn(0.4).play(); if (P.cur) P.cur.fadeOut(0.4); P.cur = a; };
    root.position.set(2.0, 0, 4.4); root.rotation.y = Math.PI; scene.add(root); P.play('idle'); shadowsDirty = true; return P;
  }
  function follow() { const p = me.root.position; flyTo(new THREE.Vector3(p.x + 2.6, 4.2, p.z + 5.2), new THREE.Vector3(p.x, 1.1, p.z), 1.0); }
  const joy = document.createElement('div'), knob = document.createElement('div'), jv = { x: 0, y: 0, on: false };
  joy.style.cssText = 'position:absolute;left:50%;bottom:18px;width:116px;height:116px;margin-left:-58px;border-radius:50%;background:rgba(255,255,255,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 26px -10px rgba(0,0,0,.35),inset 0 0 0 2px rgba(20,179,125,.35);z-index:4;display:none;touch-action:none';
  knob.style.cssText = 'position:absolute;left:33px;top:33px;width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,#3DDC97,#14B37D);box-shadow:0 6px 14px -4px rgba(20,179,125,.8);pointer-events:none';
  joy.appendChild(knob); el.appendChild(joy);
  const joyMove = (e) => { const r = joy.getBoundingClientRect(); let x = (e.clientX - r.left - 58) / 44, y = (e.clientY - r.top - 58) / 44; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
    jv.x = x; jv.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  joy.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); joy.setPointerCapture(e.pointerId); jv.on = true; if (me) me.walk = null; joyMove(e); });
  joy.addEventListener('pointermove', (e) => { if (jv.on) { e.stopPropagation(); joyMove(e); } });
  const joyEnd = (e) => { jv.on = false; jv.x = jv.y = 0; knob.style.transform = ''; if (me && !me.walk) me.play('idle'); meButtons(); };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), nxt = new THREE.Vector3();
  function joyStep(dt) { // forward = away from the camera; he turns where he goes; through the doors into the rooms
    const m = Math.hypot(jv.x, jv.y); if (m < 0.15) { if (me.cur === me.acts.walk && !me.walk) me.play('idle'); return; }
    fwd.copy(ctl.target).sub(cam.position); fwd.y = 0; fwd.normalize(); rgt.set(-fwd.z, 0, fwd.x);
    const d = nxt.copy(fwd).multiplyScalar(-jv.y).addScaledVector(rgt, jv.x).normalize(), r = me.root.position, ox = r.x, oz = r.z, v = 1.25 * Math.min(1, m) * dt;
    nxt.set(r.x + d.x * v, 0, r.z + d.z * v); const from = roomOf(r), to = roomOf(nxt);
    const door = to !== from && Object.entries(DOORS).some(([k, q]) => (INTO[k].x ? Math.abs(nxt.z - q.z) < 0.55 && Math.abs(nxt.x - q.x) < 0.8 : Math.abs(nxt.x - q.x) < 0.55 && Math.abs(nxt.z - q.z) < 0.8));
    clampTo(nxt, door ? to : from); r.x = nxt.x; r.z = nxt.z;
    let a = Math.atan2(d.x, d.z) - me.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); me.root.rotation.y += a * Math.min(1, dt * 8);
    me.play('walk'); meNear = null;
    if (!fly && !focus) { cam.position.x += r.x - ox; cam.position.z += r.z - oz; ctl.target.set(r.x, 1.1, r.z); } walkShadow = true;
    if (!cup && r.distanceTo(COFFEE.pos) < 1.3) meButtons();
    const s = seats.find((x) => x.person && x.person.root.position.distanceTo(r) < 1.5); if (s) { meNear = s; meButtons(); }
  }
  function meButtons() {
    const show = (b, on) => { b.style.display = on ? '' : 'none'; };
    joy.style.display = meOn && me && !focus ? 'block' : 'none'; hint.style.bottom = meOn && !focus ? '146px' : '16px';
    show(bWalk, !meOn && !focus); show(bOut, meOn && !focus); show(bCoffee, meOn && !focus && !cup && me && !me.walk && me.root.position.distanceTo(COFFEE.pos) < 1.3);
    show(bGive, meOn && !focus && !!cup && !!meNear && !me.walk); show(bScreen, meOn && !focus && !!meNear && !me.walk);
  }
  bWalk.onclick = async () => { if (meLoading) return; stopAuto(); meOn = true; bWalk.textContent = '…';
    try { me = me || await (meLoading = loadMe()); } catch (e) { meOn = false; oops('вы', e); } meLoading = null; bWalk.textContent = '🚶 Войти в офис';
    if (!me) return; me.root.visible = true; Object.assign(ctl, { minDistance: 2, maxDistance: 12 }); follow(); say('Ведите зелёный кружок внизу: вперёд — идёт вперёд, назад — назад. Можно и просто нажать на пол или на сотрудника.', 6000); meButtons(); };
  bOut.onclick = () => { meOn = false; meNear = null; meButtons(); Object.assign(ctl, { minDistance: 1.2, maxDistance: 40 }); flyTo(HOME.clone(), HOMET.clone(), 1.2); };
  function meGo(target, near) { const pts = meRoute(me.root.position.clone(), target); me.walk = { pts, k: 0 }; meNear = near || null; me.play('walk'); meButtons(); }
  function meStep(dt) { const w = me.walk, t = w.pts[w.k], r = me.root.position, dx = t.x - r.x, dz = t.z - r.z, L = Math.hypot(dx, dz), v = 0.99 * dt, ox = r.x, oz = r.z;
    if (L > 0.02) { let d = Math.atan2(dx, dz) - me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); me.root.rotation.y += d * Math.min(1, dt * 7); }
    if (L <= v) { r.x = t.x; r.z = t.z; if (++w.k >= w.pts.length) { me.walk = null; me.play(cup ? 'idle' : 'idle');
        if (meNear) { const s = meNear; me.root.getWorldPosition(tmp); const tp = poseOf(s, s.person && s.person.at && s.person.at !== 'desk' && s.person.at.pv ? s.person.at : 'desk').p; me.root.rotation.y = Math.atan2(tp.x - r.x, tp.z - r.z); say(cup ? `Вы у сотрудника «${(s.a || {}).name || ''}». Нажмите «☕ Угостить».` : `Вы у сотрудника «${(s.a || {}).name || ''}». Нажмите «🖥 Экран», чтобы посмотреть его работу.`); }
        else if (!cup && r.distanceTo(COFFEE.pos) < 1.3) say('Нажмите «☕ Сделать кофе».'); meButtons(); } }
    else { r.x += (dx / L) * v; r.z += (dz / L) * v; }
    if (!fly && !focus) { cam.position.x += r.x - ox; cam.position.z += r.z - oz; ctl.target.set(r.x, 1.1, r.z); } walkShadow = true; }
  function standBy(s) { const q2 = poseOf(s, s.person && s.person.at && s.person.at.pv ? s.person.at : 'desk'); const side = new THREE.Vector3(q2.out.z, 0, -q2.out.x);
    return clampTo(q2.p.clone().addScaledVector(q2.out, 0.75).addScaledVector(side, 0.55), roomOf(q2.p)); }
  bCoffee.onclick = () => { if (!me || cup) return; me.root.rotation.y = COFFEE.ry + Math.PI; say('Готовлю кофе… ☕', 3200); bCoffee.style.display = 'none';
    setTimeout(() => { cup = new THREE.Group(); mesh(G.mug ||= new THREE.CylinderGeometry(0.04, 0.035, 0.1, 14), M(0xFFFFFF), 0, 0, 0, cup); mesh(new THREE.CircleGeometry(0.036, 18), M(0x5A3A22, { roughness: 0.3 }), 0, 0.048, 0, cup).rotation.x = -Math.PI / 2;
      if (me.hand) { me.hand.add(cup); cup.position.set(0.06, -0.05, 0.03); cup.scale.setScalar(1 / Math.max(1e-3, me.hand.getWorldScale(tmp).x)); } else me.root.add(cup);
      say('Кофе готов. Нажмите на сотрудника, которого хотите угостить.', 5000); meButtons(); }, 3000); };
  const bubble = (s, text) => { const t = canvasTex(420, 120, (g) => { rr(g, 6, 6, 408, 96, 40); g.fillStyle = '#FFFFFF'; g.fill(); g.fillStyle = '#13211B'; g.font = `800 44px ${FONT}`; g.textAlign = 'center'; g.fillText(text, 210, 70); }); t.redraw();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex, depthTest: false, transparent: true })); sp.scale.set(1.2, 0.34, 1); sp.renderOrder = 6;
    const p = (s.person ? s.person.root : s.g).getWorldPosition(new THREE.Vector3()); sp.position.set(p.x, 2.35, p.z); scene.add(sp); setTimeout(() => { scene.remove(sp); t.tex.dispose(); }, 5000); };
  bGive.onclick = () => { if (!cup || !meNear) return; const s = meNear; cup.removeFromParent();
    if (s.person && s.person.at === 'desk') { s.g.add(cup); cup.scale.setScalar(1); cup.position.set(-0.5, 0.83, 0.32); s.person.play('look'); }
    else if (s.person && s.person.hands && s.person.hands[1]) { s.person.hands[1].add(cup); cup.position.set(0.06, -0.05, 0.03); cup.scale.setScalar(1 / Math.max(1e-3, s.person.hands[1].getWorldScale(tmp).x)); }
    else s.g.add(cup);
    const given = cup; cup = null; setTimeout(() => given.removeFromParent(), 120000); // the cup stays on his desk for two minutes
    bubble(s, s.id === 'assistant' ? 'Спасибо! ☕' : 'Рахмат! ☕'); say(`Вы угостили: ${(s.a || {}).name || ''}.`); shadowsDirty = true; meButtons(); };
  bScreen.onclick = () => { if (meNear) open(meNear); };
  meButtons();
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam); const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const h = ray.intersectObjects(picks.concat(tvs), false).find((x) => x.object.userData.tv ? shown(x.object) : true);
    if (meOn && me && !focus) { if (h && h.object.userData.s) { const s = h.object.userData.s; meGo(standBy(s), s); return; }
      if (h && h.object.userData.tv) { openTv(h.object.userData.tv); return; }
      const fp = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), fp)) { const rm = roomOf(fp); clampTo(fp, rm); meGo(fp, null); } return; }
    if (!h) return;
    const t = h.object.userData.tv;
    if (t) { if (!focus || focus.tv !== t) openTv(t); } else if (h.object.userData.s !== (focus && focus.s)) open(h.object.userData.s);
  });

  function size() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 500 ? 50 : w < 800 ? 40 : 34; cam.updateProjectionMatrix(); if (focus) focus.tv ? viewTv(focus.tv) : view(focus.s, focus.k); }
  new ResizeObserver(size).observe(el); size();
  const wp = new THREE.Vector3(), tmp = new THREE.Vector3(); let lastR = 0, scrAt = 0, scrK = 0, focAt = 0, pageAt = performance.now() + 10000, tvAt = 0;
  setTimeout(() => { ctl.autoRotate = false; }, 25000);
  // ---------- real work: both hands on the keyboard, the right one goes to the mouse now and then ----------
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3();
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
  function aim(bone, from, to) { // turn a bone in world space so that direction "from" becomes "to"
    _q.setFromUnitVectors(from, to); bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
    bone.parent.getWorldQuaternion(_pq); bone.quaternion.copy(_pq.invert().multiply(_q2)); bone.updateMatrixWorld(true);
  }
  function ik([up, fo, ha], T, pole) { // two-bone arm: the hand reaches T, the elbow bends towards the pole
    up.getWorldPosition(_a); fo.getWorldPosition(_b); ha.getWorldPosition(_c);
    const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c), d = Math.min(l1 + l2 - 0.002, Math.max(0.05, _a.distanceTo(T)));
    const dir = _d.copy(T).sub(_a).normalize(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const pv = _p.copy(pole).sub(_a); pv.addScaledVector(dir, -pv.dot(dir)).normalize();
    const E = _e.copy(_a).addScaledVector(dir, x).addScaledVector(pv, h);
    aim(up, _b.sub(_a).normalize(), E.sub(_a).normalize());
    fo.getWorldPosition(_b); ha.getWorldPosition(_c);
    aim(fo, _c.sub(_b).normalize(), _d.copy(T).sub(_b).normalize());
  }
  const KEYS = [new THREE.Vector3(-0.07, 0.86, 0.255), new THREE.Vector3(0.07, 0.86, 0.255)], MOUSE = new THREE.Vector3(0.3, 0.83, 0.27);
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), pole = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
  function work(P, s, T, i) {
    P.root.updateMatrixWorld(true);
    if (Math.sin(T * 0.21 + i * 2.1) > 0.55 !== P.mouseAt) P.mouseAt = !P.mouseAt;
    const burst = Math.sin(T * 0.7 + i * 1.3) + 0.5 * Math.sin(T * 1.9 + i) > -0.45; // types in bursts, then reads what he wrote
    const g = s.g, kz = s.deskSpot.pos.z - 0.36, tap = (k) => (burst ? 0.022 * Math.max(0, Math.sin(T * (13 + k * 4) + i * 1.7 + k)) : 0);
    tL.copy(KEYS[0]).add(_c.set(0.035 * Math.sin(T * 2.3 + i), tap(0), kz - 0.24 + 0.012 * Math.sin(T * 1.7 + i))); g.localToWorld(tL);
    if (P.mouseAt) tR.copy(MOUSE).add(_c.set(0.03 * Math.sin(T * 1.6 + i), 0, kz - 0.24 + 0.025 * Math.cos(T * 1.2 + i))); else tR.copy(KEYS[1]).add(_c.set(0.035 * Math.sin(T * 2.1 + i * 2), tap(1), kz - 0.24 + 0.012 * Math.cos(T * 1.5 + i)));
    g.localToWorld(tR);
    // elbows out and down: pole in the person's own space (he faces his +z)
    ik(P.arms[0], tL, P.root.localToWorld(pole.set(0.55, 0.5, -0.25)));
    ik(P.arms[1], tR, P.root.localToWorld(pole.set(-0.55, 0.5, -0.25)));
    // hands lie on the keys: palm down, fingers forward and a little down, the index finger inside
    P.root.localToWorld(_f.set(0, -0.2, 1)).sub(P.root.getWorldPosition(_o)).normalize();
    P.fingers.forEach((fs, j) => { const typing = j === 0 || !P.mouseAt;
      fs.forEach((seg, f) => seg.forEach(({ b, q }, k) => { b.quaternion.copy(q);
        const press = typing && burst && f ? 0.45 * Math.max(0, Math.sin(T * (11 + f * 3.3) + i * 1.7 + f * 2.1 + j)) : 0;
        b.rotateZ(f === 0 ? 0.12 + 0.1 * k : (typing ? [0.22, 0.35, 0.25][k] : [0.12, 0.18, 0.1][k]) + (k === 0 ? press : press * 0.6)); })); });
    P.palm.forEach(([mid, idx, pnk], j) => { if (!mid || !idx || !pnk) return; const ha = P.arms[j][2];
      ha.getWorldPosition(_o); mid.getWorldPosition(_s); aim(ha, _s.sub(_o).normalize(), _f);
      P.root.localToWorld(_t.set(j ? 1 : -1, 0, 0)).sub(P.root.getWorldPosition(_o)); _t.addScaledVector(_f, -_t.dot(_f)).normalize();
      idx.getWorldPosition(_s); pnk.getWorldPosition(_o); _s.sub(_o); _s.addScaledVector(_f, -_s.dot(_f)).normalize(); aim(ha, _s, _t); });
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function frame() {
    requestAnimationFrame(frame);
    if (!el.offsetParent || document.hidden) return;
    const now = performance.now();
    if (now - lastR < (fly || now < turning ? 1000 / 61 : 1000 / 31)) return; // ~30 fps is enough and saves the battery
    const dt = Math.min(0.1, (now - lastR) / 1000 || 0.016); lastR = now;
    if (fly) { const k = Math.min(1, (now - fly.s) / fly.dur), e = ease(k);
      cam.position.lerpVectors(fly.p0, fly.p1, e); ctl.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) { fly = null; ctl.enabled = true; } }
    ctl.update();
    for (const g of walls) { nrm.set(0, 0, 1).applyQuaternion(g.quaternion); g.visible = tmp.copy(cam.position).sub(g.getWorldPosition(wp)).dot(nrm) > 0; }
    for (const g of inners) { nrm.set(0, 0, 1).applyQuaternion(g.quaternion); const low = tmp.copy(cam.position).sub(g.getWorldPosition(wp)).dot(nrm) < 0 && cam.position.y > 2.6;
      if (low !== !!g.userData.low) { g.userData.low = low; g.scale.y = low ? 0.28 : 1; g.userData.signs.forEach((m) => { m.visible = !low; }); shadowsDirty = true; } } // a wall between the camera and a room drops low
    const T = now / 1000;
    seats.forEach((s, i) => {
      { s.sprite.getWorldPosition(sp0); const d = sp0.distanceTo(cam.position), v = marksOn && d > 3.2; s.sprite.visible = s.lamp.visible = s.halo.visible = v; } // no giant labels right in front of the camera
      if (s.a) { s.halo.lookAt(cam.position); s.halo.scale.setScalar(1 + 0.3 * (0.5 + 0.5 * Math.sin(T * 3 + i))); }
      const P = s.person; if (!P) return;
      P.mixer.update(dt);
      if (P.walk) { stepWalk(P, s, dt); walkShadow = true; }
      else if (P.at === COFFEE && now > P.back) walkTo(P, s, wanted(s));
      else if (P.at && P.at.gym) { if (focus && focus.s === s) { P.root.position.y = 0; walkTo(P, s, wanted(s)); }
        else if (now > P.back) { const nx = GYM.filter((x) => !x.who && x.kind !== P.at.kind); P.back = now + 60000; if (nx.length) { const n = nx[Math.floor(Math.random() * nx.length)]; P.at.who = null; n.who = s.id; P.root.position.y = 0; walkTo(P, s, n); } else gymMove(P, s, T, dt); }
        else gymMove(P, s, T, dt); }
      else if (P.at === FIT) { if (now > P.back || (focus && focus.s === s) || (s.a && s.a.state !== 'wait')) { P.root.position.y = 0; walkTo(P, s, 'desk'); } else exercise(P, T); }
      else if (s.id === 'assistant' && P.at === 'desk' && now > nextFit && !(focus && focus.s === s) && (!s.a || s.a.state === 'wait')) { nextFit = now + 120000 + Math.random() * 90000; walkTo(P, s, FIT); }
      else if (P.base === 'sit' && P.cur === P.acts.sit && P.root.visible && P.arms[0][0]) work(P, s, T, i);
    });
    if (me) { try { me.mixer.update(dt); if (me.walk) meStep(dt); else if (meOn && !focus) joyStep(dt); } catch (e) { me.walk = null; oops('прогулка', e); } }
    if (hintT && now > hintT) { hintT = 0; hint.style.display = 'none'; }
    if (seats.length && seats.every((x) => !x.person || x.person.at !== undefined)) coffeeBreak(now);
    // live screens: one worker's monitor at a time (each every ~3 s), the one in a close-up 4 times a second, the big wall turns its page every 10 s
    if (now > scrAt) { scrAt = now + 300; const s = seats[scrK++ % seats.length]; if (s.a && !(focus && focus.s === s)) s.now.redraw(s.a, T); }
    if (focus && focus.s && focus.s.a && now > focAt) { focAt = now + 250; focus.s.now.redraw(focus.s.a, T); }
    if (now > pageAt) { pageAt = now + 10000; bPage = (bPage + 1) % 2; drawBoard(bNow); }
    if (focus && focus.tv && now > tvAt) { tvAt = now + 1000; drawBoard(focus.tv.b); }
    if (walkShadow && now - lastShadow > 450) { shadowsDirty = true; walkShadow = false; } // shadows of walking people: twice a second is enough
    if (shadowsDirty) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; lastShadow = now; }
    renderer.render(scene, cam);
  }
  if (/o3dbg/.test(location.hash)) window.__o3 = { cam, ctl, scene, seats, relaxSpots, walkTo, settle, COFFEE, FIT, GYM, wanted, tune: (a, b, r) => { GYMSIT = a; CURL = b; if (r) DBR.splice(0, 3, ...r); }, sim: (sec) => { for (let t = 0; t < sec; t += 0.05) seats.forEach((s) => { const P = s.person; if (P && P.walk) stepWalk(P, s, 0.05); }); }, fit: () => { nextFit = 0; }, go: () => { nextCoffee = 0; }, meGo, me: () => me, standBy, coffee: () => bCoffee.click(), give: () => bGive.click(), walk: () => bWalk.click() }; // only for checks
  frame();
  return {
    update,
    zoom: (k) => { stopAuto(); const d = cam.position.clone().sub(ctl.target).multiplyScalar(k), L = d.length(); if (L > ctl.minDistance && L < ctl.maxDistance) cam.position.copy(ctl.target).add(d); },
    reset: () => { if (focus) close(); else { cam.position.copy(HOME); ctl.target.copy(HOMET); ctl.autoRotate = true; } },
    resize: size,
  };
}
