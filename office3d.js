// 3D office of the 10 eslarma agents (look of the owner's samples 1 and 3): wood floor, white desks with drawer
// pedestals, black office chairs, two monitors per desk, a wall of big TVs with live boards and charts.
// Turn 360° with a finger, pinch to zoom, tap a desk to see what that agent does.
import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'https://esm.sh/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'https://esm.sh/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';

const COL = { ok: '#12A36F', work: '#12A36F', warn: '#E89B0C', err: '#E5484D', wait: '#9AA8A2' };
const ST = { ok: 'Работает', work: 'Занят делом', warn: 'Нужно внимание', err: 'Не может работать', wait: 'Ждёт данных' };
const FONT = 'Manrope, -apple-system, system-ui, sans-serif';
const PHONE = Math.min(innerWidth, innerHeight) < 600;

// ---------- small helpers ----------
const G = {};
const rgeo = (w, h, d, r = 0.03) => G[[w, h, d, r]] ||= new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0, ...o });
const MAT = {
  white: M(0xF7F8F8, { roughness: 0.35 }), pedestal: M(0xF2F3F3, { roughness: 0.45 }), handle: M(0x8C9399, { metalness: 0.6, roughness: 0.3 }),
  black: M(0x1E2226, { roughness: 0.55 }), mesh: M(0x23282D, { roughness: 0.85 }), chrome: M(0xB8BEC4, { metalness: 0.8, roughness: 0.25 }),
  bezel: M(0x111418, { roughness: 0.3 }), key: M(0xE9ECEE, { roughness: 0.5 }), pot: M(0xFFFFFF, { roughness: 0.4 }), potDark: M(0x2C3136, { roughness: 0.5 }),
  leaf: M(0x2F8F55, { roughness: 0.7 }), leaf2: M(0x3FAE68, { roughness: 0.7 }), wall: M(0xE6EAEE, { roughness: 0.95 }), base: M(0xD9DEE3, { roughness: 0.8 }),
  sofa: M(0x7FA9C9, { roughness: 0.9 }), shelf: M(0xE9ECEF, { roughness: 0.6 }), wood: M(0x9A6B45, { roughness: 0.6 }),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent && parent.add(m); return m;
}
const rb = (w, h, d, mat, x, y, z, p, r) => mesh(rgeo(w, h, d, r), mat, x, y, z, p);
const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r, mat, p) { // a capsule from point a to point b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const m = mesh(G['cap' + r + len.toFixed(2)] ||= new THREE.CapsuleGeometry(r, Math.max(0.01, len), 4, 10), mat, ...A.clone().add(B).multiplyScalar(0.5).toArray(), p);
  m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, redraw: (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; } };
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function cut(g, s, max) { s = String(s || ''); if (g.measureText(s).width <= max) return s; while (s.length && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
function wrap(g, s, max, n) { const out = []; let cur = ''; for (const w of String(s || '').split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); if (out.length > n) { out.length = n; out[n - 1] = cut(g, out[n - 1] + '…', max); } return out; }

// ---------- furniture ----------
function desk(p) { // a white desk 1.6 x 0.8 with a drawer pedestal (sample 1), the person sits at +z
  const g = new THREE.Group(); p.add(g);
  rb(1.6, 0.05, 0.8, MAT.white, 0, 0.755, 0, g, 0.02);
  rb(0.04, 0.73, 0.7, MAT.white, -0.76, 0.365, 0, g, 0.01);
  rb(0.46, 0.68, 0.72, MAT.pedestal, 0.53, 0.36, 0, g, 0.02);
  for (let k = 0; k < 3; k++) { rb(0.42, 0.2, 0.02, MAT.white, 0.53, 0.16 + k * 0.215, 0.365, g, 0.008); rb(0.14, 0.018, 0.02, MAT.handle, 0.53, 0.22 + k * 0.215, 0.38, g, 0.006); }
  return g;
}
function chair(p, z) { // black ergonomic chair with a mesh back, arms and a five-star base on wheels
  const g = new THREE.Group(); g.position.z = z; p.add(g);
  rb(0.5, 0.08, 0.48, MAT.black, 0, 0.5, 0, g, 0.04);
  const back = rb(0.46, 0.62, 0.05, MAT.mesh, 0, 0.9, 0.24, g, 0.05); back.rotation.x = -0.12;
  rb(0.48, 0.07, 0.07, MAT.black, 0, 1.2, 0.27, g, 0.03);
  for (const s of [-1, 1]) { rb(0.05, 0.2, 0.05, MAT.black, 0.27 * s, 0.62, 0.02, g, 0.02); rb(0.07, 0.035, 0.3, MAT.black, 0.27 * s, 0.73, -0.02, g, 0.017); }
  mesh(G.col ||= new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), MAT.chrome, 0, 0.3, 0, g);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, leg = rb(0.28, 0.035, 0.05, MAT.black, Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14, g, 0.015); leg.rotation.y = -a;
    mesh(G.wheel ||= new THREE.SphereGeometry(0.035, 10, 8), MAT.black, Math.cos(a) * 0.28, 0.035, Math.sin(a) * 0.28, g);
  }
  return g;
}
function monitor(p, x, rotY, tex) {
  const g = new THREE.Group(); g.position.set(x, 0, -0.22); g.rotation.y = rotY; p.add(g);
  rb(0.18, 0.015, 0.12, MAT.black, 0, 0.787, 0, g, 0.006);
  rb(0.03, 0.2, 0.025, MAT.black, 0, 0.88, 0.02, g, 0.01);
  rb(0.62, 0.38, 0.025, MAT.bezel, 0, 1.13, 0, g, 0.012);
  return mesh(new THREE.PlaneGeometry(0.585, 0.345), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 1.13, 0.0135, g, false);
}
function person(p, look) { // a seated stylised person at +z of the desk, facing the monitors (-z)
  const g = new THREE.Group(); g.position.z = 0.62; p.add(g);
  const shirt = M(look.shirt, { roughness: 0.8 }), pants = M(look.pants, { roughness: 0.85 }), skin = M(look.skin, { roughness: 0.6 }), shoe = M(0x24282C);
  for (const s of [-1, 1]) {
    limb([0.1 * s, 0.6, 0.14], [0.1 * s, 0.57, -0.24], 0.075, pants, g);
    limb([0.1 * s, 0.55, -0.26], [0.1 * s, 0.1, -0.28], 0.06, pants, g);
    rb(0.1, 0.07, 0.2, shoe, 0.1 * s, 0.04, -0.33, g, 0.03);
  }
  const torso = mesh(G.torso ||= new THREE.CapsuleGeometry(0.19, 0.32, 6, 14), shirt, 0, 0.92, 0.16, g); torso.scale.set(1.1, 1, 0.78); torso.rotation.x = -0.08;
  for (const s of [-1, 1]) {
    limb([0.23 * s, 1.08, 0.14], [0.26 * s, 0.86, -0.02], 0.058, shirt, g);
    limb([0.26 * s, 0.86, -0.02], [0.14 * s, 0.83, -0.3], 0.048, look.sleeve ? shirt : skin, g);
    mesh(G.hand ||= new THREE.SphereGeometry(0.048, 12, 10), skin, 0.13 * s, 0.82, -0.34, g);
  }
  limb([0, 1.18, 0.14], [0, 1.27, 0.13], 0.06, skin, g);
  const head = mesh(G.head ||= new THREE.SphereGeometry(0.15, 22, 18), skin, 0, 1.41, 0.11, g); head.scale.set(1, 1.08, 1);
  if (look.doppi) { // Uzbek doppi: dark square cap with a white pattern line
    rb(0.25, 0.09, 0.25, M(0x15181B, { roughness: 0.7 }), 0, 1.535, 0.11, g, 0.03);
    rb(0.255, 0.015, 0.255, M(0xF2F2F2), 0, 1.51, 0.11, g, 0.006);
  } else {
    const hair = mesh(G.hair ||= new THREE.SphereGeometry(0.157, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.1), M(look.hair, { roughness: 0.9 }), 0, 1.43, 0.125, g);
    hair.rotation.x = 0.25;
  }
  return { g, head };
}
function plant(p, x, z, s = 1, tall = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  mesh(G.pot ||= new THREE.CylinderGeometry(0.26, 0.2, 0.5, 20), tall ? MAT.potDark : MAT.pot, 0, 0.25, 0, g);
  const n = tall ? 14 : 9;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, h = tall ? 0.7 + (i / n) * 1.3 : 0.55 + (i % 3) * 0.16, r = tall ? 0.18 + (i % 3) * 0.1 : 0.15 + (i % 2) * 0.12;
    limb([0, 0.45, 0], [Math.cos(a) * r * 0.6, h - 0.1, Math.sin(a) * r * 0.6], 0.012, MAT.leaf, g);
    const l = mesh(G.leaf ||= new THREE.SphereGeometry(0.2, 12, 8), i % 2 ? MAT.leaf : MAT.leaf2, Math.cos(a) * r, h, Math.sin(a) * r, g);
    l.scale.set(tall ? 0.9 : 0.8, 0.22, 1.25); l.rotation.set(0.5 * Math.sin(a), a, 0.4);
  }
  return g;
}

// ---------- boards on the TVs ----------
function boardNow(g, w, h, A) { // the big wall board: what every agent does now
  g.fillStyle = '#F7FAF9'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#13211B'; g.font = `800 72px ${FONT}`; g.fillText('Что делают сейчас', 70, 120);
  g.fillStyle = '#7B8A84'; g.font = `600 36px ${FONT}`; g.fillText('eslarma · 10 сотрудников · обновляется каждый час', 70, 176);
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
  const t = o.today || {}, n = t.published || 0, pl = t.plan || 6, f = Math.min(1, n / pl), cx = 330, cy = h / 2 + 30;
  g.fillStyle = '#FFFFFF'; g.font = `800 60px ${FONT}`; g.fillText('Сегодня вышло', 70, 110);
  g.lineWidth = 56; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 200, 0, 7); g.stroke();
  g.strokeStyle = '#2FD08F'; g.beginPath(); g.arc(cx, cy, 200, -Math.PI / 2, -Math.PI / 2 + Math.max(0.0001, f) * Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; g.font = `800 120px ${FONT}`; g.fillText(`${n}/${pl}`, cx, cy + 42); g.textAlign = 'left';
  const slots = ['06:30', '09:00', '12:00', '15:00', '18:00', '21:00'], kinds = ['зикр', 'лекция', 'зикр', 'лекция', 'зикр', 'лекция'];
  slots.forEach((s, i) => { const y = 200 + i * 108, done = i < n;
    rr(g, 640, y, 640, 86, 24); g.fillStyle = done ? 'rgba(47,208,143,.22)' : 'rgba(255,255,255,.08)'; g.fill();
    g.fillStyle = done ? '#2FD08F' : 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(690, y + 43, 16, 0, 7); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = `800 40px ${FONT}`; g.fillText(s, 730, y + 57);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `600 34px ${FONT}`; g.fillText(kinds[i] + (done ? ' · вышла' : ''), 900, y + 57); });
}
function boardViews(g, w, h, D) { // bar chart: views of the latest reels (sample 3)
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#13211B'; g.font = `800 52px ${FONT}`; g.fillText('Просмотры', 56, 92);
  g.fillStyle = '#7B8A84'; g.font = `600 30px ${FONT}`; g.fillText('последние ролики', 56, 136);
  const R = ((D && D.reels) || []).filter((r) => r.views != null).slice(0, 10).reverse();
  const vals = R.length ? R.map((r) => +r.views || 0) : [3, 5, 4, 7, 6, 8, 5, 9, 7, 10], mx = Math.max(1, ...vals);
  const x0 = 56, y0 = h - 70, bw = (w - 112) / vals.length;
  g.strokeStyle = '#EEF3F1'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x0, y0 - k * (y0 - 200) / 3); g.lineTo(w - 56, y0 - k * (y0 - 200) / 3); g.stroke(); }
  vals.forEach((v, i) => { const bh = Math.max(6, (v / mx) * (y0 - 210)), x = x0 + i * bw + bw * 0.18;
    const gr = g.createLinearGradient(0, y0 - bh, 0, y0); gr.addColorStop(0, i === vals.length - 1 ? '#2FD08F' : '#12A36F'); gr.addColorStop(1, '#0E8A5F');
    rr(g, x, y0 - bh, bw * 0.64, bh, Math.min(12, bh / 2)); g.fillStyle = gr; g.fill(); });
  if (R.length) { g.fillStyle = '#13211B'; g.font = `800 40px ${FONT}`; g.textAlign = 'right'; g.fillText((+R[R.length - 1].views).toLocaleString('ru-RU'), w - 56, 92); g.textAlign = 'left'; }
}
function boardTeam(g, w, h, A) { // donut: how the team is doing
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
function boardNotes(g, w, h, A) { // strategist and reporter say
  g.fillStyle = '#F7FAF9'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#13211B'; g.font = `800 60px ${FONT}`; g.fillText('Отчёт и план', 64, 110);
  const pick = (id) => (A || []).find((a) => a.id === id) || {};
  [['Отчётчик', pick('reporter').line], ['Стратег', pick('strategist').line]].forEach(([t, s], i) => {
    const y = 160 + i * 300; rr(g, 64, y, w - 128, 270, 32); g.fillStyle = '#FFFFFF'; g.fill();
    g.fillStyle = '#12A36F'; g.font = `800 36px ${FONT}`; g.fillText(t, 104, y + 64);
    g.fillStyle = '#13211B'; g.font = `600 38px ${FONT}`; wrap(g, s || 'Пока нет данных.', w - 210, 3).forEach((l, k) => g.fillText(l, 104, y + 124 + k * 50));
  });
}
function screenAgent(g, w, h, a) { // the left monitor of each desk
  const c = COL[a.state] || COL.wait;
  g.fillStyle = '#0F1D1A'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 16);
  g.fillStyle = '#FFFFFF'; g.font = `800 44px ${FONT}`; g.fillText(cut(g, ST[a.state], w - 60), 30, 82);
  g.fillStyle = 'rgba(255,255,255,.78)'; g.font = `500 32px ${FONT}`; wrap(g, a.line, w - 60, 4).forEach((l, k) => g.fillText(l, 30, 140 + k * 40));
}
function screenWork(g, w, h, seed) { // the right monitor: teal work screen like sample 1
  g.fillStyle = '#0D3B3E'; g.fillRect(0, 0, w, h);
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  if (seed % 2) { for (let i = 0; i < 11; i++) { g.fillStyle = ['#38D6C4', '#7FE7D9', '#2FD08F'][i % 3]; rr(g, 30 + rnd() * 40, 30 + i * 30, 80 + rnd() * 340, 14, 7); g.fill(); } }
  else { g.strokeStyle = '#38D6C4'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 12; i++) { const x = 30 + i * ((w - 60) / 12), y = h - 60 - rnd() * (h - 140); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(56,214,196,.35)'; const bh = 30 + rnd() * 80; g.fillRect(40 + i * 80, h - 20 - bh, 50, bh); } }
}
function nameTag(g, w, h, a) {
  rr(g, 10, 22, w - 20, 100, 50); g.fillStyle = 'rgba(255,255,255,.97)'; g.shadowColor = 'rgba(16,70,50,.28)'; g.shadowBlur = 16; g.fill(); g.shadowBlur = 0;
  g.fillStyle = COL[a.state] || COL.wait; g.beginPath(); g.arc(62, 72, 17, 0, 7); g.fill();
  g.fillStyle = '#13211B'; g.font = `800 40px ${FONT}`; g.fillText(cut(g, a.name, w - 130), 96, 86);
}
function woodTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  for (let r = 0; r < 16; r++) { const y = r * 64; let x = -(r % 3) * 170;
    while (x < 1024) { const L = 300 + ((r * 7 + x) % 5) * 40, sh = 0.82 + ((r * 13 + x * 7) % 17) / 100;
      g.fillStyle = `rgb(${Math.round(176 * sh)},${Math.round(120 * sh)},${Math.round(78 * sh)})`; g.fillRect(x, y, L, 64);
      g.fillStyle = 'rgba(60,30,10,.08)'; for (let k = 0; k < 6; k++) g.fillRect(x, y + 6 + k * 10, L, 2);
      g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(x, y, 2, 64); x += L; }
    g.fillStyle = 'rgba(40,20,5,.3)'; g.fillRect(0, y, 1024, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.2, 1.6); t.anisotropy = 8; return t;
}

// ---------- the scene ----------
export function mount(el, onPick) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  el.appendChild(renderer.domElement);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();

  const W = 16, D = 12, H = 4.4;
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 200); const HOME = new THREE.Vector3(13, 12.5, 15); cam.position.copy(HOME);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 5, maxDistance: 36, maxPolarAngle: 1.45, minPolarAngle: 0.2, autoRotate: true, autoRotateSpeed: 0.5, rotateSpeed: 0.7, zoomSpeed: 0.9 });
  ctl.target.set(0, 0.9, -0.3);
  const stopAuto = () => { ctl.autoRotate = false; };
  renderer.domElement.addEventListener('pointerdown', stopAuto);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd8de, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(7, 15, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);

  // base slab + wood floor (sample 1)
  rb(W + 0.7, 0.5, D + 0.7, MAT.base, 0, -0.25, 0, scene, 0.08);
  const floor = mesh(new THREE.PlaneGeometry(W, D), M(0xffffff, { map: woodTex(), roughness: 0.55 }), 0, 0.005, 0, scene, false); floor.rotation.x = -Math.PI / 2;

  // walls: each wall with everything hung on it hides when you look at it from outside, so the room turns 360°
  const walls = [];
  const wall = (x, z, ry, w) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    rb(w, H, 0.16, MAT.wall, 0, H / 2, -0.08, g, 0.02);
    rb(w, 0.14, 0.04, M(0xFFFFFF), 0, 0.07, 0.02, g, 0.01);
    for (let k = -2; k <= 2; k++) { // ceiling track spots like sample 1
      const s = new THREE.Group(); s.position.set(k * (w / 5.2), H - 0.15, 0.35); g.add(s);
      rb(0.05, 0.25, 0.05, MAT.black, 0, 0.05, -0.2, s, 0.02);
      const c = mesh(G.spot ||= new THREE.CylinderGeometry(0.09, 0.07, 0.28, 14), MAT.black, 0, -0.08, 0, s); c.rotation.x = 0.7;
    }
    walls.push(g); return g;
  };
  const back = wall(0, -D / 2, 0, W), left = wall(-W / 2, 0, Math.PI / 2, D), right = wall(W / 2, 0, -Math.PI / 2, D), front = wall(0, D / 2, Math.PI, W);

  // TVs
  const tv = (p, w, h, x, y, tex) => {
    const g = new THREE.Group(); g.position.set(x, y, 0.06); p.add(g);
    rb(w + 0.12, h + 0.12, 0.07, MAT.bezel, 0, 0, 0, g, 0.03);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.037, g, false);
  };
  const bNow = canvasTex(2048, 1024, boardNow), bViews = canvasTex(1024, 576, boardViews), bTeam = canvasTex(1024, 576, boardTeam);
  const bToday = canvasTex(1360, 860, boardToday), bNotes = canvasTex(1100, 800, boardNotes);
  tv(back, 6.4, 3.2, -1.6, 2.45, bNow.tex); // the video wall (sample 3)
  tv(back, 2.9, 1.53, 3.8, 3.25, bViews.tex);
  tv(back, 2.9, 1.53, 3.8, 1.62, bTeam.tex);
  tv(left, 4.4, 2.78, 0.6, 2.45, bToday.tex);
  tv(front, 3.6, 2.62, -2.5, 2.45, bNotes.tex);
  // wall art (sample 1) and a shelf with books (sample 3)
  const art = (p, x, y, w, h, colors) => {
    const c = canvasTex(400, 600, (g) => { g.fillStyle = '#F6F1EA'; g.fillRect(0, 0, 400, 600);
      colors.forEach((cl, i) => { g.fillStyle = cl; g.beginPath(); g.ellipse(120 + i * 70, 180 + (i % 2) * 200, 150 - i * 20, 210 - i * 30, i * 0.6, 0, 7); g.fill(); }); });
    c.redraw(); rb(w + 0.08, h + 0.08, 0.05, MAT.black, x, y, 0.04, p, 0.01); mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: c.tex }), x, y, 0.068, p, false);
  };
  art(left, -3.9, 2.3, 1.4, 2.0, ['#E8742A', '#F2B33D', '#1F2A30']);
  art(right, -2.2, 2.3, 1.4, 2.0, ['#12A36F', '#2E3F4A', '#F2B33D']);
  art(right, 0.0, 2.3, 1.4, 2.0, ['#7FA9C9', '#E8742A', '#13211B']);
  const shelf = new THREE.Group(); shelf.position.set(2.6, 0, 0.35); back.add(shelf);
  rb(3.0, 0.7, 0.5, MAT.shelf, 0, 0.35, 0, shelf, 0.03);
  for (let k = 0; k < 9; k++) rb(0.08, 0.3 + (k % 3) * 0.05, 0.3, M([0x12A36F, 0xF2B33D, 0x2E3F4A, 0xE8EEF0][k % 4]), -1.2 + k * 0.1, 0.86 + (k % 3) * 0.025, 0, shelf, 0.01);
  rb(0.5, 0.36, 0.36, M(0xE8B33D), 0.9, 0.88, 0, shelf, 0.03);

  // sofa corner and plants
  const sofa = new THREE.Group(); sofa.position.set(W / 2 - 1.1, 0, D / 2 - 2.6); sofa.rotation.y = -Math.PI / 2; scene.add(sofa);
  rb(2.6, 0.42, 0.9, MAT.sofa, 0, 0.3, 0, sofa, 0.12); rb(2.6, 0.6, 0.25, MAT.sofa, 0, 0.66, 0.36, sofa, 0.1);
  for (const s of [-1, 1]) rb(0.22, 0.55, 0.9, MAT.sofa, 1.32 * s, 0.42, 0, sofa, 0.1);
  plant(scene, -W / 2 + 0.6, -D / 2 + 0.6, 1.3, true); plant(scene, W / 2 - 0.6, -D / 2 + 0.6, 1.2, true);
  plant(scene, W / 2 - 0.6, D / 2 - 0.6, 1.25, true); plant(scene, -W / 2 + 0.6, D / 2 - 0.6, 1.1); plant(scene, 0.8, -D / 2 + 0.6, 0.9);

  // 5 pods of 2 desks back to back (sample 1), 10 agents
  const LOOK = [
    { shirt: 0x12A36F, pants: 0x2B3440, skin: 0xE8B996, hair: 0x1B1410, doppi: 1 }, { shirt: 0xF4F6F7, pants: 0x3A4250, skin: 0xC98E62, hair: 0x2A1A10 },
    { shirt: 0x2D6E8E, pants: 0x23282E, skin: 0xF0C9A5, hair: 0x8A5A2B }, { shirt: 0x0E8A5F, pants: 0x2B3440, skin: 0xA86F4C, hair: 0x111111, doppi: 1 },
    { shirt: 0xE6EFEA, pants: 0x4A5260, skin: 0xDDAA80, hair: 0x3A2414 }, { shirt: 0x3B5B7A, pants: 0x23282E, skin: 0xE8B996, hair: 0x111111, doppi: 1 },
    { shirt: 0x1F7A5A, pants: 0x3A4250, skin: 0xC98E62, hair: 0x2A1A10, sleeve: 1 }, { shirt: 0xFFFFFF, pants: 0x2B3440, skin: 0xF0C9A5, hair: 0x5A3A1E },
    { shirt: 0x2E3F4A, pants: 0x23282E, skin: 0xA86F4C, hair: 0x111111 }, { shirt: 0x6FB89A, pants: 0x3A4250, skin: 0xDDAA80, hair: 0x1B1410, doppi: 1 },
  ];
  const PODS = [[-4.4, -1.4], [0, -1.4], [4.4, -1.4], [-2.2, 2.6], [2.2, 2.6]];
  const desks = [], picks = [];
  for (let i = 0; i < 10; i++) {
    const [px, pz] = PODS[i >> 1], side = i % 2 ? 1 : -1;
    const g = new THREE.Group(); g.position.set(px, 0, pz + side * 0.42); g.rotation.y = side === 1 ? 0 : Math.PI; scene.add(g);
    desk(g); chair(g, 0.98);
    const mA = canvasTex(640, 380, screenAgent), mW = canvasTex(640, 380, screenWork); mW.redraw(i + 1);
    monitor(g, -0.33, 0.12, mA.tex); monitor(g, 0.33, -0.12, mW.tex);
    rb(0.46, 0.02, 0.15, MAT.key, -0.05, 0.79, 0.1, g, 0.008); rb(0.06, 0.025, 0.1, MAT.key, 0.32, 0.79, 0.12, g, 0.02);
    if (i % 3 === 0) mesh(G.mug ||= new THREE.CylinderGeometry(0.04, 0.035, 0.1, 14), M(0xFFFFFF), -0.62, 0.83, 0.15, g);
    if (i % 4 === 1) { const pl = plant(g, -0.62, -0.2, 0.32); pl.position.y = 0.78; }
    const { head } = person(g, LOOK[i]);
    const lamp = mesh(G.lamp ||= new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9AA8A2 }), 0, 1.95, 0.73, g, false);
    const halo = mesh(G.halo ||= new THREE.RingGeometry(0.12, 0.16, 28), new THREE.MeshBasicMaterial({ color: 0x9AA8A2, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0, 1.95, 0.73, g, false);
    const tag = canvasTex(560, 140, nameTag);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag.tex, depthTest: false, transparent: true })); sp.scale.set(1.6, 0.4, 1); sp.position.set(0, 2.32, 0.73); sp.renderOrder = 5; g.add(sp);
    const hit = mesh(new THREE.BoxGeometry(1.8, 2.6, 2.0), new THREE.MeshBasicMaterial({ visible: false }), 0, 1.3, 0.4, g, false); hit.userData.i = i; picks.push(hit);
    g.userData = { mA, tag, lamp, halo, head };
    desks.push(g);
  }
  for (const [px, pz] of PODS) rb(1.6, 0.34, 0.03, M(0xDDE5E1, { roughness: 0.9 }), px, 0.95, pz, scene, 0.01); // dividers

  let lastO = null, lastD = null, dirty = 3;
  function update(o, Dt) {
    lastO = o || lastO; lastD = Dt || lastD; const A = (lastO && lastO.agents) || [];
    desks.forEach((g, i) => { const a = A[i]; if (!a) return; const c = new THREE.Color(COL[a.state] || COL.wait);
      g.userData.lamp.material.color = c; g.userData.halo.material.color = c;
      g.userData.a = a; g.userData.mA.redraw(a); g.userData.tag.redraw(a); });
    bNow.redraw(A); bToday.redraw(lastO || {}); bViews.redraw(lastD); bTeam.redraw(A); bNotes.redraw(A);
    dirty = 3;
  }
  update(null, null);
  if (document.fonts) document.fonts.ready.then(() => update());

  // tap = pick (only if the finger did not move = it was not a turn)
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam); const h = ray.intersectObjects(picks, false)[0];
    if (h) { const a = desks[h.object.userData.i].userData.a; if (a) onPick(a); }
  });

  ctl.addEventListener('change', () => { dirty = 2; });
  function size() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 500 ? 50 : w < 800 ? 40 : 34; cam.updateProjectionMatrix(); dirty = 2; }
  new ResizeObserver(size).observe(el); size();
  const nrm = new THREE.Vector3(), tmp = new THREE.Vector3(), wp = new THREE.Vector3();
  const clock = new THREE.Clock(); let last = 0, shadowsDone = false;
  setTimeout(() => { ctl.autoRotate = false; }, 25000); // turns by itself only for the first seconds
  function frame() {
    requestAnimationFrame(frame);
    if (!el.offsetParent || document.hidden) return; // the office tab is hidden: no work, no battery
    const t = clock.getElapsedTime();
    ctl.update();
    const pulse = t - last > 0.08; // the status lamps breathe at ~12 fps when nothing moves
    if (!dirty && !ctl.autoRotate && !pulse) return;
    last = t; if (dirty) dirty--;
    for (const g of walls) { nrm.set(0, 0, 1).applyQuaternion(g.quaternion); g.visible = tmp.copy(cam.position).sub(g.getWorldPosition(wp)).dot(nrm) > 0; }
    desks.forEach((g, i) => { if (!g.userData.a) return; g.userData.halo.lookAt(cam.position); g.userData.halo.scale.setScalar(1 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3 + i))); });
    if (!shadowsDone) { renderer.shadowMap.needsUpdate = true; shadowsDone = true; } // the room does not move: shadows once
    renderer.render(scene, cam);
  }
  frame();
  return {
    update,
    zoom: (k) => { stopAuto(); const d = cam.position.clone().sub(ctl.target).multiplyScalar(k); if (d.length() > 4.5 && d.length() < 38) { cam.position.copy(ctl.target).add(d); dirty = 2; } },
    reset: () => { cam.position.copy(HOME); ctl.autoRotate = true; dirty = 2; },
    resize: size,
  };
}
