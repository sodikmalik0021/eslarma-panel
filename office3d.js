// 3D office v3 of the eslarma agents: real people (Microsoft Rocketbox avatars, MIT) and real furniture (Poly Haven, CC0),
// a glass director's cabinet, a coffee corner, 2 relax chairs, a tea/interview table and file shelves.
// Turn 360° with a finger, pinch to zoom. Tap a worker: the camera flies to his monitors with his live work.
import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'https://esm.sh/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'https://esm.sh/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const COL = { ok: '#12A36F', work: '#12A36F', warn: '#E89B0C', err: '#E5484D', wait: '#9AA8A2' };
const ST = { ok: 'Работает', work: 'Занят делом', warn: 'Нужно внимание', err: 'Не может работать', wait: 'Ждёт данных' };
const OS = { done: ['выполнено', '#12A36F'], wait: ['в работе', '#E89B0C'], doing: ['делается', '#E89B0C'], noted: ['принято', '#38A0D6'], failed: ['ошибка', '#E5484D'], owner: ['ждёт вас', '#E5484D'] };
const FONT = 'Manrope, -apple-system, system-ui, sans-serif';
const PHONE = Math.min(innerWidth, innerHeight) < 600;
const BASE = new URL('./m/', import.meta.url), V = '?v=3';
const asset = (p) => new URL(p + V, BASE).href;

// who sits where (order of the desks) and which person plays him
const ORDER = ['lectures', 'zikr', 'painter', 'qa', 'captions', 'publisher', 'analyst', 'strategist', 'doctor', 'reporter'];
const CAST = { // everyone in business clothes (owner 2026-12-07)
  lectures: ['Business_Male_01', 'm'], zikr: ['Business_Female_02', 'f'], painter: ['Business_Male_05', 'm'], qa: ['Business_Female_01', 'f'],
  captions: ['Business_Female_03', 'f'], publisher: ['Business_Male_02', 'm'], analyst: ['Business_Male_03', 'm'], strategist: ['Business_Male_04', 'm'],
  doctor: ['Business_Male_06', 'm'], reporter: ['Business_Female_04', 'f'], director: ['Male_Adult_03', 'm'],
};
const CLIPS = { sit: 'sit_table_idle_neutral_01', think: 'sit_table_gestic_thoughtful', look: 'sit_table_idle_look_around', relax: 'sit_chair_idle_relaxed_01' };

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
  felt: M(0x2A2E33, { roughness: 1 }), mouse: M(0x18191B, { roughness: 0.25, metalness: 0.2 }), sky: new THREE.MeshBasicMaterial({ color: 0xDDEEFF, toneMapped: false }),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent && parent.add(m); return m;
}
const rb = (w, h, d, mat, x, y, z, p, r) => mesh(rgeo(w, h, d, r), mat, x, y, z, p);
const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r, mat, p) {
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
const hhmm = (s) => { const d = new Date(s); if (isNaN(d)) return ''; const t = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '') + ' ' + t; };
const ago = (s) => { if (!s) return ''; const m = Math.round((Date.now() - new Date(s)) / 60000); return m < 1 ? 'только что' : m < 60 ? m + ' мин назад' : m < 2880 ? Math.round(m / 60) + ' ч назад' : Math.round(m / 1440) + ' дн назад'; };

// ---------- simple furniture made in code ----------
function desk(p) { // white desk 1.6 x 0.8 with a drawer pedestal, the person sits at +z
  const g = new THREE.Group(); p.add(g);
  rb(1.6, 0.05, 0.8, MAT.white, 0, 0.755, 0, g, 0.02);
  rb(0.04, 0.73, 0.7, MAT.white, -0.76, 0.365, 0, g, 0.01);
  rb(0.46, 0.68, 0.72, MAT.pedestal, 0.53, 0.36, -0.02, g, 0.02);
  for (let k = 0; k < 3; k++) { rb(0.42, 0.2, 0.02, MAT.white, 0.53, 0.16 + k * 0.215, 0.345, g, 0.008); rb(0.14, 0.018, 0.02, MAT.handle, 0.53, 0.22 + k * 0.215, 0.36, g, 0.006); }
  return g;
}
function chair(p, z, exec) { // black office chair; exec = the director's tall leather one
  const g = new THREE.Group(); g.position.z = z; p.add(g); const up = exec ? MAT.leather : MAT.mesh;
  rb(0.52, 0.08, 0.5, exec ? MAT.leather : MAT.black, 0, 0.5, 0, g, 0.04);
  const back = rb(0.48, exec ? 0.85 : 0.62, 0.06, up, 0, exec ? 1.0 : 0.9, 0.26, g, 0.05); back.rotation.x = -0.12;
  for (const s of [-1, 1]) { rb(0.05, 0.2, 0.05, MAT.black, 0.28 * s, 0.62, 0.02, g, 0.02); rb(0.07, 0.035, 0.3, MAT.black, 0.28 * s, 0.73, -0.02, g, 0.017); }
  mesh(G.col ||= new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), MAT.chrome, 0, 0.3, 0, g);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, leg = rb(0.28, 0.035, 0.05, MAT.black, Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14, g, 0.015); leg.rotation.y = -a;
    mesh(G.wheel ||= new THREE.SphereGeometry(0.035, 10, 8), MAT.black, Math.cos(a) * 0.28, 0.035, Math.sin(a) * 0.28, g);
  }
  return g;
}
function monitor(p, x, z, rotY, tex) { // 27" monitor, screen faces +z of p
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; p.add(g);
  rb(0.2, 0.015, 0.14, MAT.black, 0, 0.787, 0, g, 0.006);
  rb(0.035, 0.22, 0.03, MAT.black, 0, 0.89, -0.01, g, 0.01);
  rb(0.74, 0.45, 0.028, MAT.bezel, 0, 1.17, 0, g, 0.012);
  const s = mesh(new THREE.PlaneGeometry(0.71, 0.42), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 1.17, 0.0145, g, false);
  return s;
}
function keyboard(p, x, z) { // slim aluminium keyboard with real keys
  const g = new THREE.Group(); g.position.set(x, 0.78, z); p.add(g);
  rb(0.44, 0.014, 0.135, MAT.alu, 0, 0.007, 0, g, 0.005);
  const keys = new THREE.InstancedMesh(G.key ||= new THREE.BoxGeometry(0.022, 0.006, 0.02), MAT.keycap, 17 * 5), m4 = new THREE.Matrix4();
  let n = 0; for (let r = 0; r < 5; r++) for (let c = 0; c < 17; c++) { m4.makeTranslation(-0.2 + c * 0.025, 0.016, -0.05 + r * 0.025); keys.setMatrixAt(n++, m4); }
  g.add(keys); rb(0.13, 0.007, 0.02, MAT.keycap, -0.02, 0.016, 0.075, g, 0.003); // space bar
  return g;
}
function mouse(p, x, z) { // mouse on a felt pad
  const g = new THREE.Group(); g.position.set(x, 0.78, z); p.add(g);
  rb(0.24, 0.004, 0.2, MAT.felt, 0, 0.002, 0, g, 0.01);
  const m = mesh(G.mouse ||= new THREE.SphereGeometry(0.032, 20, 14), MAT.mouse, 0, 0.016, 0.01, g); m.scale.set(0.95, 0.55, 1.6);
  return g;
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

// ---------- what the screens show ----------
function boardNow(g, w, h, A) {
  g.fillStyle = '#F7FAF9'; g.fillRect(0, 0, w, h); g.fillStyle = '#12A36F'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#13211B'; g.font = `800 72px ${FONT}`; g.fillText('Что делают сейчас', 70, 120);
  g.fillStyle = '#7B8A84'; g.font = `600 36px ${FONT}`; g.fillText('eslarma · директор и 10 сотрудников · обновляется каждый час', 70, 176);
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
function screenNow(g, w, h, a) { // left monitor: who he is, what he does now, done today
  const c = COL[a.state] || COL.wait;
  g.fillStyle = '#0F1D1A'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 14);
  g.fillStyle = '#FFFFFF'; g.font = `800 44px ${FONT}`; g.fillText(cut(g, a.name, w - 80), 36, 80);
  g.font = `800 26px ${FONT}`; const st = ST[a.state] || '', sw = g.measureText(st).width + 34;
  rr(g, 36, 102, sw, 44, 14); g.fillStyle = c + '33'; g.fill(); g.fillStyle = c; g.fillText(st, 53, 133);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `700 24px ${FONT}`; g.fillText('СЕЙЧАС', 36, 196);
  g.fillStyle = '#FFFFFF'; g.font = `600 32px ${FONT}`; wrap(g, a.line || 'Нет данных.', w - 72, 5).forEach((l, k) => g.fillText(l, 36, 238 + k * 42));
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, h - 66, w, 66);
  g.fillStyle = '#2FD08F'; g.font = `800 28px ${FONT}`; g.fillText(`Сегодня сделано: ${a.today || 0}`, 36, h - 23);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `600 24px ${FONT}`; g.textAlign = 'right'; g.fillText(a.at ? ago(a.at) : '', w - 36, h - 24); g.textAlign = 'left';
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 1.9); t.anisotropy = 8; return t;
}

// ---------- the scene ----------
export function mount(el, opts) {
  const onTask = opts && typeof opts.task === 'function' ? opts.task : null;
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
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
  bTask.onclick = () => { box.style.display = 'flex'; setTimeout(() => ta.focus(), 50); };
  const load = document.createElement('div'); load.style.cssText = 'position:absolute;left:50%;top:14px;transform:translateX(-50%);background:rgba(255,255,255,.92);font:700 13px Manrope,system-ui,sans-serif;color:#4E5D57;padding:8px 14px;border-radius:14px;z-index:3;pointer-events:none;white-space:nowrap';
  load.textContent = 'Загружаю офис…'; el.append(ui, load, box);

  const W = 14, D = 11, H = 4.2; // compact office (owner: too much empty space)
  const cam = new THREE.PerspectiveCamera(35, 1, 0.05, 200); const HOME = new THREE.Vector3(11, 11.5, 13.5), HOMET = new THREE.Vector3(0, 0.9, 0);
  cam.position.copy(HOME);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 5, maxDistance: 40, maxPolarAngle: 1.45, minPolarAngle: 0.2, autoRotate: true, autoRotateSpeed: 0.5, rotateSpeed: 0.7, zoomSpeed: 0.9 });
  ctl.target.copy(HOMET);
  const stopAuto = () => { ctl.autoRotate = false; };
  renderer.domElement.addEventListener('pointerdown', stopAuto);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 1.35));
  const fill = new THREE.DirectionalLight(0xfff4e8, 0.9); fill.position.set(-8, 7, 12); scene.add(fill); // soft light on faces
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(7, 15, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 });
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);

  rb(W + 0.7, 0.5, D + 0.7, MAT.base, 0, -0.25, 0, scene, 0.08);
  const floor = mesh(new THREE.PlaneGeometry(W, D), M(0xffffff, { map: woodTex(), roughness: 0.55 }), 0, 0.005, 0, scene, false); floor.rotation.x = -Math.PI / 2;

  // walls: a wall with everything on it hides when seen from outside, so the room turns 360°
  const walls = [];
  const wall = (x, z, ry, w) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    rb(w, H, 0.16, MAT.wall, 0, H / 2, -0.08, g, 0.02);
    rb(w, 0.14, 0.04, M(0xFFFFFF), 0, 0.07, 0.02, g, 0.01);
    for (let k = -2; k <= 2; k++) {
      const s = new THREE.Group(); s.position.set(k * (w / 5.2), H - 0.15, 0.35); g.add(s);
      rb(0.05, 0.25, 0.05, MAT.black, 0, 0.05, -0.2, s, 0.02);
      const c = mesh(G.spot ||= new THREE.CylinderGeometry(0.09, 0.07, 0.28, 14), MAT.black, 0, -0.08, 0, s); c.rotation.x = 0.7;
    }
    walls.push(g); return g;
  };
  // local x of a wall: back = world x, left = -world z, right = world z, front = -world x
  const back = wall(0, -D / 2, 0, W), left = wall(-W / 2, 0, Math.PI / 2, D), right = wall(W / 2, 0, -Math.PI / 2, D), front = wall(0, D / 2, Math.PI, W);

  const tv = (p, w, h, x, y, tex) => {
    const g = new THREE.Group(); g.position.set(x, y, 0.06); p.add(g);
    rb(w + 0.12, h + 0.12, 0.07, MAT.bezel, 0, 0, 0, g, 0.03);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.037, g, false);
  };
  const bNow = canvasTex(2048, 1024, boardNow), bViews = canvasTex(1024, 576, boardViews), bTeam = canvasTex(1024, 576, boardTeam);
  const bToday = canvasTex(1360, 860, boardToday), bNotes = canvasTex(1100, 800, boardNotes), bOrd = canvasTex(1200, 1000, boardOrders);
  tv(back, 5.0, 2.5, 1.5, 2.55, bNow.tex);
  tv(back, 2.3, 1.21, 5.45, 3.1, bViews.tex);
  tv(back, 2.3, 1.21, 5.45, 1.75, bTeam.tex);
  tv(left, 3.2, 2.02, -0.6, 2.4, bToday.tex);       // over the meeting table (world z 0.6)
  tv(front, 3.0, 2.18, -2.2, 2.4, bNotes.tex);      // world x = 2.2
  tv(left, 2.1, 1.75, 3.65, 2.35, bOrd.tex);        // inside the director's cabinet
  const art = (p, x, y, w, h, colors) => {
    const c = canvasTex(400, 600, (g) => { g.fillStyle = '#F6F1EA'; g.fillRect(0, 0, 400, 600);
      colors.forEach((cl, i) => { g.fillStyle = cl; g.beginPath(); g.ellipse(120 + i * 70, 180 + (i % 2) * 200, 150 - i * 20, 210 - i * 30, i * 0.6, 0, 7); g.fill(); }); });
    c.redraw(); rb(w + 0.08, h + 0.08, 0.05, MAT.black, x, y, 0.04, p, 0.01); mesh(new THREE.PlaneGeometry(w, h), M(0xffffff, { map: c.tex }), x, y, 0.068, p, false);
  };
  art(front, 4.0, 2.5, 1.1, 1.5, ['#E8742A', '#F2B33D', '#1F2A30']);
  // windows with daylight on the right wall
  const sky = canvasTex(256, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9CC9F0'); gr.addColorStop(0.55, '#DCEEFF'); gr.addColorStop(0.56, '#B9C7C4'); gr.addColorStop(1, '#8FA29C'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,140,150,.55)'; for (let i = 0; i < 7; i++) g.fillRect(i * 38, h * 0.38 + (i % 3) * 22, 30, h * 0.2); }); sky.redraw();
  for (const x of [-3.9, -1.3, 1.3]) { rb(1.9, 2.5, 0.06, MAT.frame, x, 2.05, 0.03, right, 0.01);
    mesh(new THREE.PlaneGeometry(1.8, 2.4), new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false }), x, 2.05, 0.065, right, false);
    rb(0.04, 2.4, 0.03, MAT.frame, x, 2.05, 0.08, right, 0.005); rb(1.8, 0.04, 0.03, MAT.frame, x, 1.6, 0.08, right, 0.005); }

  // the director's glass cabinet: back-left corner x -7..-3.2, z -5.5..-1.8
  const CX = -3.2, CZ = -1.8;
  const glassWall = (x1, z1, x2, z2, gap) => { // glass from (x1,z1) to (x2,z2); gap = door width at the end
    const len = Math.hypot(x2 - x1, z2 - z1) - (gap || 0), ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group(); g.position.set(x1, 0, z1); g.rotation.y = -ang; scene.add(g);
    mesh(new THREE.PlaneGeometry(len, H - 0.1), MAT.glass, len / 2, H / 2, 0, g, false);
    mesh(new THREE.PlaneGeometry(len, 0.3), MAT.frost, len / 2, 1.2, 0.002, g, false);
    rb(len, 0.06, 0.08, MAT.frame, len / 2, 0.03, 0, g, 0.01); rb(len, 0.06, 0.08, MAT.frame, len / 2, H - 0.03, 0, g, 0.01);
    for (let k = 0; k <= Math.round(len / 1.5); k++) rb(0.05, H, 0.07, MAT.frame, Math.min(len, k * 1.5), H / 2, 0, g, 0.01);
  };
  glassWall(CX, -D / 2, CX, CZ);
  glassWall(-W / 2, CZ, CX, CZ, 1.1);
  rb(CX + W / 2 - 0.3, 0.012, CZ + D / 2 - 0.3, MAT.rug, (CX - W / 2) / 2, 0.012, (CZ - D / 2) / 2, scene, 0.005).castShadow = false;
  const doorSign = canvasTex(600, 140, (g, w, h) => { rr(g, 0, 10, w, 120, 30); g.fillStyle = '#10202A'; g.fill(); g.fillStyle = '#F2B33D'; g.font = `800 64px ${FONT}`; g.textAlign = 'center'; g.fillText('ДИРЕКТОР', w / 2, 94); });
  doorSign.redraw();
  const sign = mesh(new THREE.PlaneGeometry(1.2, 0.28), new THREE.MeshBasicMaterial({ map: doorSign.tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }), -5.4, 2.3, CZ + 0.01, scene, false);
  sign.material.side = THREE.DoubleSide;

  plant(scene, -W / 2 + 0.6, D / 2 - 0.6, 1.2, true); plant(scene, W / 2 - 0.6, -D / 2 + 0.6, 1.2, true);
  plant(scene, W / 2 - 0.6, D / 2 - 0.6, 1.25, true); plant(scene, CX + 0.6, -D / 2 + 0.6, 1.0, true); plant(scene, -W / 2 + 0.6, CZ - 0.6, 1.0, true);

  // ---------- 10 worker desks: 5 pods of 2, back to back ----------
  const PODS = [[-1.2, -3.1], [2.2, -3.1], [5.4, -3.1], [0.5, 1.7], [3.9, 1.7]];
  const seats = []; // every agent: {id, g (desk group or cabinet), screens:[now, log], tex, tag, lamp, halo, hits:[], person}
  const picks = [];
  const lampMat = () => new THREE.MeshBasicMaterial({ color: 0x9AA8A2 });
  function seatUI(s, parent, x, y, z) {
    s.lamp = mesh(G.lamp ||= new THREE.SphereGeometry(0.09, 16, 12), lampMat(), x, y, z, parent, false);
    s.halo = mesh(G.halo ||= new THREE.RingGeometry(0.12, 0.16, 28), new THREE.MeshBasicMaterial({ color: 0x9AA8A2, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), x, y, z, parent, false);
    s.tag = canvasTex(560, 140, nameTag);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: s.tag.tex, depthTest: false, transparent: true })); sp.scale.set(1.6, 0.4, 1); sp.position.set(x, y + 0.37, z); sp.renderOrder = 5; parent.add(sp); s.sprite = sp;
  }
  function addHit(s, parent, w, h, d, x, y, z) { const m = mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }), x, y, z, parent, false); m.userData.s = s; picks.push(m); return m; }
  ORDER.forEach((id, i) => {
    const [px, pz] = PODS[i >> 1], side = i % 2 ? 1 : -1;
    const g = new THREE.Group(); g.position.set(px, 0, pz + side * 0.42); g.rotation.y = side === 1 ? 0 : Math.PI; scene.add(g);
    desk(g);
    const s = { id, g, chair: chair(g, 0.7), now: canvasTex(800, 473, screenNow), log: canvasTex(800, 473, screenLog) };
    s.screens = [monitor(g, -0.37, -0.18, 0.1, s.now.tex), monitor(g, 0.37, -0.18, -0.1, s.log.tex)];
    keyboard(g, -0.06, 0.2); mouse(g, 0.3, 0.2);
    if (i % 3 === 0) mesh(G.mug ||= new THREE.CylinderGeometry(0.04, 0.035, 0.1, 14), M(0xFFFFFF), -0.66, 0.83, 0.15, g);
    if (i % 4 === 1) { const pl = plant(g, -0.66, -0.25, 0.3); pl.position.y = 0.78; }
    seatUI(s, g, 0, 1.95, 0.7);
    addHit(s, g, 1.8, 2.6, 2.0, 0, 1.3, 0.4);
    s.deskSpot = { parent: g, pos: new THREE.Vector3(0, 0, 0.6), rot: Math.PI };
    seats.push(s);
  });
  for (const [px, pz] of PODS) rb(1.6, 0.38, 0.03, M(0xDDE5E1, { roughness: 0.9 }), px, 0.97, pz, scene, 0.01);

  // the director's desk (real model loaded below) with his own monitors and a tall chair
  const dg = new THREE.Group(); dg.position.set(-5.1, 0, -4.15); dg.rotation.y = Math.PI; scene.add(dg); // his +z looks at the back wall: he sits at local +z, faces the office
  const dir = { id: 'director', g: dg, now: canvasTex(800, 473, screenNow), log: canvasTex(800, 473, screenLog) };
  dir.screens = [monitor(dg, -0.4, -0.12, 0.12, dir.now.tex), monitor(dg, 0.4, -0.12, -0.12, dir.log.tex)];
  keyboard(dg, -0.06, 0.42); mouse(dg, 0.3, 0.42);
  dir.chair = chair(dg, 0.85, true); seatUI(dir, dg, 0, 2.0, 0.85); addHit(dir, dg, 2.2, 2.6, 2.4, 0, 1.3, 0.4);
  dir.deskSpot = { parent: dg, pos: new THREE.Vector3(0, 0, 0.78), rot: Math.PI };
  seats.push(dir);

  // round meeting table with office chairs (no living-room armchairs)
  { const t = new THREE.Group(); t.position.set(-5.0, 0, 0.6); scene.add(t);
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.035, 48), MAT.white, 0, 0.735, 0, t);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 16), MAT.chrome, 0, 0.37, 0, t);
    mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.03, 32), MAT.chrome, 0, 0.015, 0, t);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = chair(scene, 0, true); c.position.set(-5.0 + Math.sin(a) * 0.95, 0, 0.6 + Math.cos(a) * 0.95); c.rotation.y = a; } }
  for (const x of [-5.6, -4.6]) { const c = chair(scene, 0, true); c.position.set(x, 0, -2.75); } // visitors in front of the director

  // ---------- real models: furniture, then people ----------
  const loader = new GLTFLoader(); let nDone = 0, nAll = 0;
  const get = (p) => { nAll++; return loader.loadAsync(asset(p)).then((g) => { nDone++; load.textContent = `Загружаю офис… ${Math.round((nDone / nAll) * 100)}%`; return g; }); };
  const prep = (o, shadow = true) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; } }); return o; };
  const place = (name, x, z, ry = 0, parent = scene, y = 0, s = 1) => get('furn/' + name + '.glb').then((g) => {
    const o = prep(g.scene); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); parent.add(o); return o; });
  const relaxSpots = [];
  const furn = [
    place('metal_office_desk', 0, 0, 0, dg), // his desk is 2 x 0.95, the monitors stand on it
    place('drawer_cabinet', -6.3, -5.22, 0), place('wooden_display_shelves_01', -6.75, -2.9, 0),
    // tea / interview table at the left wall: tea set on top, 4 office chairs
    place('tea_set_01', -5.0, 0.6, 0.4, scene, 0.755),
    // coffee machine on its cart
    place('CoffeeCart_01', -6.45, 3.3, Math.PI / 2),
    // 2 massage chairs at the front wall, facing the room
    ...[-4.4, -2.7].map((x) => place('massage_chair', x, 4.55, Math.PI).then((o) => { const pv = new THREE.Group(); pv.position.set(x, 0, 4.55); pv.rotation.y = Math.PI; scene.add(pv); relaxSpots.push({ o, pv, x, z: 4.55 }); })),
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
  const fit = (c, names) => { const k = c.clone(); k.tracks = k.tracks.filter((t) => { const [n, p] = t.name.split('.'); return names.has(n) && p !== 'scale' && (p !== 'position' || n === 'Bip01' || n === 'Bip01_Pelvis'); }); return k; };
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
    const P = { root, mixer, acts, cur: null, base: 'sit', hands: [B('L_Hand'), B('R_Hand')],
      arms: [[B('L_UpperArm'), B('L_Forearm'), B('L_Hand')], [B('R_UpperArm'), B('R_Forearm'), B('R_Hand')]], head: B('Head'), mouseAt: Math.random() < 0.5,
      fingers: ['L', 'R'].map((sd) => ['0', '1', '2', '3', '4'].map((f) => root.getObjectByName(`Bip01_${sd}_Finger${f}1`)).filter(Boolean)),
      next: 8 + Math.random() * 30, spot: null };
    P.play = (k) => { const a = acts[k]; if (P.cur === a) return; a.reset().setEffectiveWeight(1).fadeIn(0.6).play(); if (P.cur) P.cur.fadeOut(0.6); P.cur = a; };
    mixer.addEventListener('finished', () => P.play(P.base));
    mixer.update(Math.random() * 5);
    s.person = P; seatPerson(s); return P;
  }
  function seatPerson(s) { // at the desk, or in a relax chair when he only waits
    const P = s.person; if (!P) return;
    const a = s.a || {}, wantRelax = a.state === 'wait' && s.id !== 'director';
    let spot = null;
    if (wantRelax) { spot = relaxSpots.find((r) => r.who === s.id) || relaxSpots.find((r) => !r.who); if (spot) spot.who = s.id; }
    relaxSpots.forEach((r) => { if (r.who === s.id && r !== spot) r.who = null; });
    if (spot) { spot.pv.add(P.root); P.root.position.set(0, 0.0, -0.02); P.root.rotation.set(-0.38, 0, 0); P.base = 'relax'; }
    else { const d = s.deskSpot; d.parent.add(P.root); P.root.position.copy(d.pos); P.root.rotation.set(0, d.rot, 0);
      P.base = a.state === 'err' && s.id !== 'director' ? 'think' : 'sit'; }
    if (P.spot !== (spot || 'desk')) { P.spot = spot || 'desk'; shadowsDirty = true; }
    P.play(P.base);
  }
  let shadowsDirty = true;
  Promise.all(furn).catch((e) => console.warn('office furniture', e))
    .then(() => { shadowsDirty = true; return Promise.all(seats.map((s) => person(s).catch((e) => console.warn('office person', s.id, e)))); })
    .then(() => { shadowsDirty = true; load.style.display = 'none'; });

  // ---------- live data ----------
  let lastO = null, lastD = null;
  function update(o, Dt) {
    lastO = o || lastO; lastD = Dt || lastD; const A = (lastO && lastO.agents) || [];
    const by = Object.fromEntries(A.map((a) => [a.id, a]));
    const dd = lastO && lastO.director;
    seats.forEach((s, i) => {
      const a = s.id === 'director' ? dd : by[s.id] || A[i]; if (!a) return;
      s.a = a; const c = new THREE.Color(COL[a.state] || COL.wait);
      s.lamp.material.color = c; s.halo.material.color = c;
      s.now.redraw(a); s.log.redraw(a); s.tag.redraw(a); seatPerson(s);
    });
    const tasks = ((dd && dd.tasks) || []).map((t) => ({ at: t.at, to: t.to, to_name: t.to === 'owner' ? 'вам' : t.to_name || (by[t.to] || {}).name, text: 'Ваше задание: ' + t.text, status: t.status }));
    const named = tasks.concat((dd && dd.orders || []).map((x) => ({ ...x, to_name: (by[x.to] || {}).name }))).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (dd) { const ds = seats.find((x) => x.id === 'director'); ds.log.redraw({ ...dd, log: named.slice(0, 7).map((x) => ({ at: x.at, text: (x.to_name ? x.to_name + ': ' : '') + x.text + ' — ' + ((OS[x.status] || OS.wait)[0]) })) }); }
    bNow.redraw(A); bToday.redraw(lastO || {}); bViews.redraw(lastD); bTeam.redraw(A); bNotes.redraw(A); bOrd.redraw(dd ? { ...dd, orders: named } : null);
  }
  update(null, null);
  if (document.fonts) document.fonts.ready.then(() => update());

  // ---------- the camera: whole office, or a close-up of one worker's monitors ----------
  let fly = null, focus = null; const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), nrm = new THREE.Vector3(), q = new THREE.Quaternion();
  function flyTo(pos, tgt, dur = 1.1) { fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: pos, t1: tgt, s: performance.now(), dur: dur * 1000 }; ctl.enabled = false; }
  function view(s, k) { // k = 0 now screen, 1 log screen, 2 both
    const scs = k === 2 ? s.screens : [s.screens[k]];
    const c = new THREE.Vector3(); scs.forEach((m) => c.add(m.getWorldPosition(tmpA))); c.multiplyScalar(1 / scs.length);
    nrm.set(0, 0, 0); scs.forEach((m) => nrm.add(tmpB.set(0, 0, 1).applyQuaternion(m.getWorldQuaternion(q)))); nrm.normalize();
    const w = k === 2 ? 1.6 : 0.78, h = 0.5, vf = (cam.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const dist = Math.max(h / 2 / Math.tan(vf / 2), w / 2 / Math.tan(hf / 2)) * 1.08;
    flyTo(c.clone().addScaledVector(nrm, dist).add(new THREE.Vector3(0, 0.04, 0)), c);
  }
  const marks = (on, me) => seats.forEach((x) => { x.sprite.visible = x.lamp.visible = x.halo.visible = on; if (x.person) x.person.root.visible = on || x !== me; x.chair.visible = on || x !== me; }); // in a close-up the camera sits in his place
  function open(s) {
    stopAuto(); marks(false, s); focus = { s, k: cam.aspect > 1.15 ? 2 : 0 };
    Object.assign(ctl, { minDistance: 0.3, maxDistance: 8 }); view(s, focus.k);
    ui.style.display = 'flex'; bSwap.style.display = focus.k === 2 ? 'none' : ''; bSwap.textContent = 'Журнал ›'; bTask.style.display = s.id === 'director' && onTask ? '' : 'none';
    const h = el.querySelector('.of3h'); if (h) h.style.opacity = 0;
  }
  function close() { box.style.display = 'none'; marks(true); focus = null; ui.style.display = 'none'; Object.assign(ctl, { minDistance: 5, maxDistance: 40 }); flyTo(HOME.clone(), HOMET.clone(), 1.2); }
  bBack.onclick = close;
  bSwap.onclick = () => { if (!focus) return; focus.k = focus.k ? 0 : 1; bSwap.textContent = focus.k ? '‹ Сейчас' : 'Журнал ›'; view(focus.s, focus.k); };

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam); const h = ray.intersectObjects(picks, false)[0];
    if (h && h.object.userData.s !== (focus && focus.s)) open(h.object.userData.s);
  });

  function size() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 500 ? 50 : w < 800 ? 40 : 34; cam.updateProjectionMatrix(); if (focus) view(focus.s, focus.k); }
  new ResizeObserver(size).observe(el); size();
  const wp = new THREE.Vector3(), tmp = new THREE.Vector3(); let lastR = 0;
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
  const KEYS = [new THREE.Vector3(-0.17, 0.815, 0.24), new THREE.Vector3(0.04, 0.815, 0.24)], MOUSE = new THREE.Vector3(0.3, 0.82, 0.24);
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), pole = new THREE.Vector3();
  function work(P, s, T, i) {
    P.root.updateMatrixWorld(true);
    if (Math.sin(T * 0.21 + i * 2.1) > 0.55 !== P.mouseAt) P.mouseAt = !P.mouseAt;
    const g = s.g, kz = s.deskSpot.pos.z - 0.36, tap = (k) => 0.012 * Math.max(0, Math.sin(T * (11 + k * 3) + i * 1.7 + k));
    tL.copy(KEYS[0]).add(_c.set(0.02 * Math.sin(T * 1.3 + i), tap(0), kz - 0.24)); g.localToWorld(tL);
    if (P.mouseAt) tR.copy(MOUSE).add(_c.set(0.01 * Math.sin(T * 0.9 + i), 0, kz - 0.24 + 0.01 * Math.cos(T * 0.7 + i))); else tR.copy(KEYS[1]).add(_c.set(0.02 * Math.sin(T * 1.1 + i), tap(1), kz - 0.24));
    g.localToWorld(tR);
    // elbows out and down: pole in the person's own space (he faces his +z)
    ik(P.arms[0], tL, P.root.localToWorld(pole.set(0.55, 0.5, -0.25)));
    ik(P.arms[1], tR, P.root.localToWorld(pole.set(-0.55, 0.5, -0.25)));
    P.fingers.forEach((fs, j) => fs.forEach((f, n) => f.rotateZ(0.3 * Math.max(0, Math.sin(T * 15 + n * 1.3 + j * 2 + i)))));
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function frame() {
    requestAnimationFrame(frame);
    if (!el.offsetParent || document.hidden) return;
    const now = performance.now();
    if (!fly && now - lastR < 1000 / 31) return; // ~30 fps is enough and saves the battery
    const dt = Math.min(0.1, (now - lastR) / 1000 || 0.016); lastR = now;
    if (fly) { const k = Math.min(1, (now - fly.s) / fly.dur), e = ease(k);
      cam.position.lerpVectors(fly.p0, fly.p1, e); ctl.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) { fly = null; ctl.enabled = true; } }
    ctl.update();
    for (const g of walls) { nrm.set(0, 0, 1).applyQuaternion(g.quaternion); g.visible = tmp.copy(cam.position).sub(g.getWorldPosition(wp)).dot(nrm) > 0; }
    const T = now / 1000;
    seats.forEach((s, i) => {
      if (s.a) { s.halo.lookAt(cam.position); s.halo.scale.setScalar(1 + 0.3 * (0.5 + 0.5 * Math.sin(T * 3 + i))); }
      const P = s.person; if (!P) return;
      P.mixer.update(dt);
      if (P.base === 'sit' && P.cur === P.acts.sit && P.root.visible && P.arms[0][0]) work(P, s, T, i);
    });
    if (shadowsDirty) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
    renderer.render(scene, cam);
  }
  if (/o3dbg/.test(location.hash)) window.__o3 = { cam, ctl, scene, seats, relaxSpots }; // only for checks
  frame();
  return {
    update,
    zoom: (k) => { stopAuto(); const d = cam.position.clone().sub(ctl.target).multiplyScalar(k), L = d.length(); if (L > ctl.minDistance && L < ctl.maxDistance) cam.position.copy(ctl.target).add(d); },
    reset: () => { if (focus) close(); else { cam.position.copy(HOME); ctl.target.copy(HOMET); ctl.autoRotate = true; } },
    resize: size,
  };
}
