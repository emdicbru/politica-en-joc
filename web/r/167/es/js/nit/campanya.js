// El globus de la campanya (repte de categories, js/reptes-cat.js). Un globus amb una urna per cistella s'enlaira des de
// la plaça del poble i, com més rares són les respostes, més amunt arriba: les teulades, els núvols de propaganda, el
// cel de les enquestes, la tempesta del debat, l'estratosfera de l'escrutini i, al capdamunt, la majoria absoluta, una
// constel·lació de 350 estrelles en forma d'hemicicle. Tot es dibuixa en un canvas 2D (sense dependències).
export const CAPES = [
  { d: 0, nom: "La plaza del pueblo", a: [152, 206, 240], b: [124, 186, 236] },
  { d: 200, nom: "Los tejados", a: [124, 186, 236], b: [100, 164, 230] },
  { d: 900, nom: "Nubes de propaganda", a: [100, 164, 230], b: [84, 140, 214] },
  { d: 1800, nom: "El cielo de las encuestas", a: [78, 128, 204], b: [58, 92, 176] },
  { d: 2800, nom: "La tormenta del debate", a: [54, 56, 104], b: [36, 34, 76] },
  { d: 3800, nom: "La estratosfera del escrutinio", a: [26, 24, 66], b: [12, 10, 40] },
  { d: 4800, nom: "La mayoría absoluta", a: [9, 7, 28], b: [3, 2, 12] },
];
export const TROBALLES = [
  { d: 100, id: "cartells", nom: "Carteles electorales", txt: "Toda la plaza empapelada de caras sonrientes." },
  { d: 450, id: "dirigible", nom: "El dirigible del mitin", txt: "Banderas, música y un megáfono que no calla." },
  { d: 1200, id: "paperetes", nom: "Lluvia de papeletas", txt: "Miles de votos vuelan por el cielo." },
  { d: 2200, id: "enquesta", nom: "La encuesta del día", txt: "Las barras suben y bajan sin parar." },
  { d: 3300, id: "debat", nom: "El debate televisado", txt: "Focos, rayos y réplicas." },
  { d: 4300, id: "reflexio", nom: "Jornada de reflexión", txt: "Silencio absoluto. Solo se oye el viento." },
  { d: 5000, id: "majoria", nom: "La mayoría absoluta", txt: "El hemiciclo se enciende en el cielo." },
];
export const ALT_MAJORIA = 4800;

const reduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const rgb = (c, k = 1, al = 1) => `rgba(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0},${al})`;
function rng(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const COLORS = ["#d2331a", "#2a44e0", "#ffcf3d", "#12804a", "#e0306f", "#f59f24", "#20b8c8", "#5cbf2a", "#1e88d6"];

export function mount(host, { color = "#d2331a", onCapa, onTroballa, onFrame } = {}) {
  const cv = document.createElement("canvas");
  host.appendChild(cv);
  const g = cv.getContext("2d");
  const S = 0.5, CEL = 80;
  let W = 0, H = 0, DPR = 1;
  const st = { alt: 0, capa: 0, cam: 0, z: 1, zT: 1, offY: 0.44, offT: 0.44, t: 0, anim: null, parades: [], vistes: new Set(), mode: "joc", llamp: 0, sway: 0 };
  const parts = [], cache = new Map();
  const capaIdx = (a) => { let i = 0; while (i + 1 < CAPES.length && a >= CAPES[i + 1].d) i++; return i; };
  function colorA(a) {
    a = Math.max(0, a);
    const i = capaIdx(a), c = CAPES[i], n = CAPES[i + 1], fi = n ? n.d : c.d + 1500;
    let col = mix(c.a, c.b, (a - c.d) / (fi - c.d));
    if (n && a > n.d - 160) col = mix(col, n.a, (a - (n.d - 160)) / 160);
    return col;
  }
  const foscor = (a) => clamp((a - 2600) / 2400, 0, 1);

  // ---------- Elements del cel (per cel·les d'altitud, sempre iguals) ----------
  function gen(c) {
    if (cache.has(c)) return cache.get(c);
    const R = rng(c * 7919 + 77), a0 = c * CEL, b = capaIdx(a0 + CEL / 2), fs = [];
    const Y = () => -(a0 + R() * CEL) * S, X = (m = 60) => (R() < 0.5 ? -1 : 1) * (m + R() * 700);
    const s = () => (R() * 1e9) | 0;
    if (a0 > 150 && b <= 3 && R() < 0.55) fs.push({ t: "nuvol", x: X(0), y: Y(), w: 60 + R() * 140, k: R() });
    if (b === 1) { if (R() < 0.5) fs.push({ t: "ocells", x: X(), y: Y(), n: 3 + ((R() * 5) | 0), s: s() }); if (R() < 0.25) fs.push({ t: "globet", x: X(120), y: Y(), c: COLORS[(R() * COLORS.length) | 0], r: 8 + R() * 8 }); }
    if (b === 2) { for (let i = 0; i < 3; i++) if (R() < 0.6) fs.push({ t: "fulla", x: X(40), y: Y(), rot: R() * 6, s: s(), c: COLORS[(R() * COLORS.length) | 0] }); if (R() < 0.3) fs.push({ t: "dron", x: X(100), y: Y(), c: COLORS[(R() * COLORS.length) | 0], s: s() }); }
    if (b === 3) { if (R() < 0.45) fs.push({ t: "barres", x: X(120), y: Y(), n: 3 + ((R() * 3) | 0), s: s() }); if (R() < 0.3) fs.push({ t: "pct", x: X(80), y: Y(), v: (10 + R() * 30).toFixed(1).replace(".", ",") }); }
    if (b === 4) { if (R() < 0.6) fs.push({ t: "tempesta", x: X(0), y: Y(), w: 90 + R() * 160, s: s() }); }
    if (b >= 4) for (let i = 0; i < 6; i++) fs.push({ t: "estel", x: (R() - 0.5) * 1800, y: Y(), r: 0.6 + R() * 1.4, f: R() * 6 });
    if (b === 5) { if (R() < 0.25) fs.push({ t: "xifra", x: X(80), y: Y(), v: (90 + R() * 9.9).toFixed(1).replace(".", ",") + " %" }); if (R() < 0.08) fs.push({ t: "satel", x: X(150), y: Y() }); }
    cache.set(c, fs);
    return fs;
  }
  function nuvol(f, fosc) {
    const c = fosc ? `rgba(70,72,110,.85)` : `rgba(255,255,255,${0.75 + f.k * 0.2})`;
    g.fillStyle = c; g.beginPath();
    g.ellipse(f.x, f.y, f.w, f.w * 0.26, 0, 0, 7); g.ellipse(f.x - f.w * 0.4, f.y - f.w * 0.12, f.w * 0.45, f.w * 0.26, 0, 0, 7);
    g.ellipse(f.x + f.w * 0.32, f.y - f.w * 0.16, f.w * 0.42, f.w * 0.28, 0, 0, 7); g.fill();
    g.fillStyle = fosc ? "rgba(40,40,70,.5)" : "rgba(150,180,220,.35)"; g.beginPath(); g.ellipse(f.x, f.y + f.w * 0.12, f.w * 0.9, f.w * 0.1, 0, 0, 7); g.fill();
  }
  function paperet(x, y, rot, c, esc = 1) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(esc, esc);
    g.fillStyle = "#fbf8f0"; g.fillRect(-9, -6, 18, 12);
    g.strokeStyle = "rgba(23,23,61,.55)"; g.lineWidth = 1; g.strokeRect(-9, -6, 18, 12);
    g.fillStyle = c; g.fillRect(-7, -4, 4, 8);
    g.fillStyle = "rgba(23,23,61,.45)"; g.fillRect(-1, -3, 8, 1); g.fillRect(-1, 0, 7, 1); g.fillRect(-1, 3, 5, 1);
    g.restore();
  }
  const BASE = {
    nuvol: (f) => nuvol(f, false),
    ocells(f) { const R = rng(f.s); g.strokeStyle = "rgba(23,23,61,.6)"; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < f.n; i++) { const x = f.x + i * 12 + Math.sin(st.t + i) * 3 + st.t * 8 % 400, y = f.y + R() * 20, a = Math.sin(st.t * 7 + i) * 3; g.moveTo(x - 5, y - a); g.quadraticCurveTo(x - 1, y - 1, x, y); g.quadraticCurveTo(x + 1, y - 1, x + 5, y - a); } g.stroke(); },
    globet(f) { const y = f.y + Math.sin(st.t * 0.8 + f.x) * 6; g.fillStyle = f.c; g.beginPath(); g.ellipse(f.x, y, f.r, f.r * 1.2, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(23,23,61,.5)"; g.beginPath(); g.moveTo(f.x, y + f.r * 1.2); g.lineTo(f.x, y + f.r * 2.2); g.stroke(); g.fillStyle = "#6b4a2c"; g.fillRect(f.x - 2.5, y + f.r * 2.2, 5, 4); },
    fulla(f) { const R = rng(f.s); paperet(f.x + Math.sin(st.t * 1.3 + f.rot) * 14, f.y + Math.cos(st.t + f.rot) * 6, f.rot + Math.sin(st.t * 2 + R() * 6) * 0.8, f.c, 0.9); },
    dron(f) {
      const x = f.x + Math.sin(st.t * 0.6 + f.s) * 30, y = f.y + Math.sin(st.t * 1.4 + f.s) * 6;
      g.fillStyle = "#2b2b33"; g.fillRect(x - 10, y - 2, 20, 4); g.fillRect(x - 13, y - 5, 6, 1.6); g.fillRect(x + 7, y - 5, 6, 1.6);
      g.strokeStyle = "rgba(23,23,61,.6)"; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y + 12); g.stroke();
      g.fillStyle = f.c; g.fillRect(x - 16, y + 12, 32, 12); g.fillStyle = "#fff"; g.font = "800 8px 'DM Sans',sans-serif"; g.textAlign = "center"; g.fillText("VOTA", x, y + 21);
    },
    barres(f) {
      const R = rng(f.s); g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(f.x - 4, f.y - 50, f.n * 14 + 8, 54);
      g.strokeStyle = "#17173d"; g.lineWidth = 1.5; g.strokeRect(f.x - 4, f.y - 50, f.n * 14 + 8, 54);
      for (let i = 0; i < f.n; i++) { const h = 12 + R() * 30 + Math.sin(st.t * 1.5 + i + f.s) * 4; g.fillStyle = COLORS[(i * 3 + f.s) % COLORS.length]; g.fillRect(f.x + i * 14, f.y - h, 10, h); }
      g.fillStyle = "#17173d"; g.fillRect(f.x - 4, f.y, f.n * 14 + 8, 1.5);
    },
    pct(f) { g.fillStyle = "rgba(255,255,255,.75)"; g.font = "800 18px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText(f.v + " %", f.x, f.y); },
    tempesta: (f) => nuvol(f, true),
    estel() {},
    xifra(f) { g.fillStyle = "rgba(255,255,255,.18)"; g.font = "700 22px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText(f.v, f.x, f.y); },
    satel(f) { const x = f.x + Math.sin(st.t * 0.2) * 40; g.fillStyle = "#cfd4d8"; g.fillRect(x - 5, f.y - 4, 10, 8); g.fillStyle = "#2a44e0"; g.fillRect(x - 22, f.y - 3, 15, 6); g.fillRect(x + 7, f.y - 3, 15, 6); },
  };
  const LLUM = {
    estel(f) { const a = 0.5 + Math.sin(st.t * 2 + f.f) * 0.4; g.fillStyle = `rgba(255,250,230,${a * foscor(-f.y / S)})`; g.fillRect(f.x, f.y, f.r, f.r); },
    tempesta(f) { if (st.llamp > 0 && (f.s % 3) === 0) { g.fillStyle = `rgba(200,210,255,${st.llamp * 0.5})`; g.beginPath(); g.ellipse(f.x, f.y, f.w, f.w * 0.3, 0, 0, 7); g.fill(); g.strokeStyle = `rgba(255,255,230,${st.llamp})`; g.lineWidth = 2; g.beginPath(); let x = f.x, y = f.y + 10; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 20; y += 14; g.lineTo(x, y); } g.stroke(); } },
  };

  // ---------- La plaça del poble ----------
  function placa(xh) {
    // muntanyes i ciutat al fons
    g.fillStyle = "rgba(90,120,170,.45)"; g.beginPath(); g.moveTo(-xh, 0); for (let x = -xh; x <= xh; x += 20) g.lineTo(x, -40 - Math.abs(Math.sin(x * 0.006 + 1) * 40)); g.lineTo(xh, 0); g.fill();
    const R = rng(12);
    for (let x = -xh; x < xh; x += 22) { const h = 20 + R() * 60; g.fillStyle = `rgba(70,80,120,${0.35 + R() * 0.2})`; g.fillRect(x, -h, 20, h); }
    // edificis de la plaça amb cartells
    const R2 = rng(5);
    for (let x = -xh; x < xh; x += 52) {
      if (x > -95 && x < 95) continue;
      const h = 70 + R2() * 50, c = ["#e9dcc2", "#d9c3a3", "#e4cfb2", "#cdb391"][(R2() * 4) | 0];
      g.fillStyle = c; g.fillRect(x, -h, 50, h); g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x, -h, 50, 4);
      g.fillStyle = "#3a3550"; for (let yy = -h + 12; yy < -18; yy += 16) for (const xx of [x + 8, x + 22, x + 36]) g.fillRect(xx, yy, 7, 9);
      if (R2() < 0.7) { const pc = COLORS[(R2() * COLORS.length) | 0]; g.fillStyle = pc; g.fillRect(x + 6, -36, 38, 22); g.fillStyle = "#fff"; g.fillRect(x + 10, -32, 12, 14); g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x + 25, -30, 15, 2.5); g.fillRect(x + 25, -25, 12, 2.5); }
    }
    // l'ajuntament, darrere del globus
    g.fillStyle = "#efe4cd"; g.fillRect(-90, -120, 180, 120); g.fillStyle = "#c9b48e"; g.fillRect(-90, -124, 180, 6);
    g.beginPath(); g.moveTo(-30, -124); g.lineTo(0, -150); g.lineTo(30, -124); g.fill();
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(0, -134, 8, 0, 7); g.fill(); g.strokeStyle = "#17173d"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -134); g.lineTo(0, -139); g.moveTo(0, -134); g.lineTo(3, -134); g.stroke();
    g.fillStyle = "#3a3550"; for (const xx of [-72, -48, 36, 60]) for (const yy of [-100, -60]) g.fillRect(xx, yy, 12, 22);
    g.fillStyle = "#5a3b28"; g.fillRect(-12, -40, 24, 40);
    g.fillStyle = "#17173d"; g.fillRect(-60, -82, 120, 3);
    for (let i = 0; i < 6; i++) { g.fillStyle = COLORS[i]; g.beginPath(); g.moveTo(-55 + i * 20, -79); g.lineTo(-45 + i * 20, -79); g.lineTo(-50 + i * 20, -66); g.fill(); }
    // escenari del míting i gent
    g.fillStyle = "#17173d"; g.fillRect(130, -24, 90, 24); g.fillStyle = "#d2331a"; g.fillRect(130, -28, 90, 4);
    g.fillStyle = "#2b2b33"; g.fillRect(134, -48, 8, 20); g.fillRect(208, -48, 8, 20);
    const R3 = rng(9);
    for (let i = 0; i < 70; i++) { const x = -xh + R3() * xh * 2; if (Math.abs(x) < 40) continue; const y = -2 - R3() * 6; g.fillStyle = ["#3a3550", "#5a3b28", "#2a44e0", "#d2331a", "#2b2b33"][(R3() * 5) | 0]; g.beginPath(); g.arc(x, y - 6, 3.2, 0, 7); g.fill(); g.fillRect(x - 3, y - 3, 6, 7); if (R3() < 0.2) { g.fillStyle = COLORS[(R3() * COLORS.length) | 0]; g.fillRect(x + 2, y - 18, 1.2, 12); g.fillRect(x + 3, y - 18, 8, 5); } }
    // terra: llambordes
    g.fillStyle = "#b9ad97"; g.fillRect(-xh, 0, xh * 2, 60);
    g.fillStyle = "rgba(90,80,60,.25)"; for (let x = -xh; x < xh; x += 9) for (let y = 4; y < 60; y += 7) g.fillRect(x + ((y / 7) % 2) * 4, y, 7, 1);
  }

  // ---------- Troballes ----------
  const TB = {
    cartells(y) { g.fillStyle = "#17173d"; g.fillRect(-260, y - 10, 6, 70); g.fillRect(-170, y - 10, 6, 70); g.fillStyle = "#fbf8f0"; g.fillRect(-280, y - 70, 130, 64); g.strokeStyle = "#17173d"; g.lineWidth = 3; g.strokeRect(-280, y - 70, 130, 64); g.fillStyle = "#d2331a"; g.fillRect(-280, y - 70, 130, 16); g.fillStyle = "#fff"; g.font = "800 11px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText("TU VOTO", -215, y - 58); g.fillStyle = "#ffcf3d"; g.beginPath(); g.arc(-245, y - 30, 14, 0, 7); g.fill(); g.fillStyle = "#17173d"; g.fillRect(-222, y - 38, 60, 5); g.fillRect(-222, y - 28, 46, 5); },
    dirigible(y) {
      const x = 200 + Math.sin(st.t * 0.3) * 20;
      g.fillStyle = "#e9e4d8"; g.beginPath(); g.ellipse(x, y, 90, 28, 0, 0, 7); g.fill(); g.strokeStyle = "#17173d"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#d2331a"; g.fillRect(x - 60, y - 9, 120, 18); g.fillStyle = "#fff"; g.font = "800 12px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText("MITIN CENTRAL", x, y + 4);
      g.fillStyle = "#17173d"; g.beginPath(); g.moveTo(x + 80, y - 8); g.lineTo(x + 104, y - 22); g.lineTo(x + 104, y + 22); g.lineTo(x + 80, y + 8); g.fill(); g.fillRect(x - 18, y + 26, 36, 10);
    },
    paperetes(y) { for (let i = 0; i < 60; i++) { const a = i * 2.4 + st.t * 0.4, r = 60 + (i % 7) * 26; paperet(Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 0.5, a * 2, COLORS[i % COLORS.length], 0.8); } },
    enquesta(y) {
      const x = -230; g.fillStyle = "#fffaf0"; g.fillRect(x - 70, y - 90, 170, 110); g.strokeStyle = "#17173d"; g.lineWidth = 3; g.strokeRect(x - 70, y - 90, 170, 110);
      g.fillStyle = "#17173d"; g.font = "800 11px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "left"; g.fillText("ENCUESTA", x - 58, y - 72);
      for (let i = 0; i < 6; i++) { const h = 20 + (i * 37 % 50) + Math.sin(st.t * 2 + i) * 8; g.fillStyle = COLORS[i]; g.fillRect(x - 58 + i * 25, y + 10 - h, 18, h); }
    },
    debat(y) {
      g.fillStyle = "rgba(70,72,110,.9)"; g.beginPath(); g.ellipse(0, y + 30, 260, 40, 0, 0, 7); g.fill();
      for (const sx of [-1, 1]) { g.fillStyle = "#fffaf0"; g.fillRect(sx * 90 - 18, y - 10, 36, 40); g.fillStyle = sx < 0 ? "#d2331a" : "#2a44e0"; g.fillRect(sx * 90 - 18, y - 10, 36, 8); g.strokeStyle = "#17173d"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx * 90, y - 10); g.lineTo(sx * 90 - sx * 10, y - 26); g.stroke(); }
    },
    reflexio(y) { g.fillStyle = "rgba(255,255,255,.08)"; g.font = "800 46px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText("SILENCIO", 0, y); },
    majoria() {},
  };
  const TBL = {
    debat(y) { for (const sx of [-1, 1]) { const gr = g.createRadialGradient(sx * 90, y - 200, 5, sx * 90, y, 220); gr.addColorStop(0, "rgba(255,250,220,.35)"); gr.addColorStop(1, "rgba(255,250,220,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(sx * 90 - 6, y - 260); g.lineTo(sx * 90 + 6, y - 260); g.lineTo(sx * 90 + 60, y + 20); g.lineTo(sx * 90 - 60, y + 20); g.fill(); } },
    reflexio(y) { const gr = g.createRadialGradient(220, y - 60, 5, 220, y - 60, 120); gr.addColorStop(0, "rgba(255,250,235,.9)"); gr.addColorStop(0.25, "rgba(255,250,235,.35)"); gr.addColorStop(1, "rgba(255,250,235,0)"); g.fillStyle = gr; g.fillRect(100, y - 180, 240, 240); g.fillStyle = "#f4f1e6"; g.beginPath(); g.arc(220, y - 60, 26, 0, 7); g.fill(); },
    majoria(y) {
      // 350 estrelles en forma d'hemicicle: s'encenen quan hi arribes
      const on = clamp((st.alt - ALT_MAJORIA + 200) / 400, 0, 1), ROWS = 9;
      let k = 0;
      for (let r = 0; r < ROWS; r++) {
        const rad = 110 + r * 18, n = Math.round(350 * (rad / (110 + 18 * 4)) / ROWS);
        for (let i = 0; i < n && k < 350; i++, k++) {
          const a = Math.PI - ((i + 0.5) / n) * Math.PI, x = Math.cos(a) * rad * 1.6, yy = y - Math.sin(a) * rad;
          const lit = k < 176 * on * 2;
          const al = lit ? 0.7 + Math.sin(st.t * 3 + k) * 0.3 : 0.18;
          g.fillStyle = lit ? `rgba(255,214,90,${al})` : `rgba(255,255,255,${al})`;
          g.beginPath(); g.arc(x, yy, lit ? 2.6 : 1.5, 0, 7); g.fill();
        }
      }
    },
  };

  // ---------- El globus ----------
  function globus(x, y, sc) {
    g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(Math.sin(st.t * 0.9) * 0.04 + st.sway * 0.08);
    // cordes
    g.strokeStyle = "#5a4630"; g.lineWidth = 1.2; g.beginPath(); for (const sx of [-1, 1]) { g.moveTo(sx * 26, -40); g.lineTo(sx * 11, 6); g.moveTo(sx * 12, -36); g.lineTo(sx * 5, 6); } g.stroke();
    // urna com a cistella
    g.fillStyle = "#fbf8f0"; g.fillRect(-14, 6, 28, 22); g.strokeStyle = "#17173d"; g.lineWidth = 2; g.strokeRect(-14, 6, 28, 22);
    g.fillStyle = "#17173d"; g.fillRect(-7, 9, 14, 2.4); g.fillRect(-14, 6, 28, 3);
    g.fillStyle = color; g.fillRect(-14, 18, 28, 4);
    // cremador
    g.fillStyle = "#2b2b33"; g.fillRect(-4, -4, 8, 8);
    // la bossa del globus, amb grills
    const R = 46;
    g.save(); g.beginPath(); g.moveTo(-24, -36); g.bezierCurveTo(-58, -60, -54, -122, 0, -126); g.bezierCurveTo(54, -122, 58, -60, 24, -36); g.closePath(); g.clip();
    const gores = 8;
    for (let i = 0; i < gores; i++) { g.fillStyle = i % 2 ? color : "#fbf8f0"; g.beginPath(); g.moveTo(0, -130); g.quadraticCurveTo(-R + (i * 2 * R) / gores - 20, -80, -R * 0.5 + (i * R) / gores, -30); g.lineTo(-R * 0.5 + ((i + 1) * R) / gores, -30); g.quadraticCurveTo(-R + ((i + 1) * 2 * R) / gores - 20, -80, 0, -130); g.fill(); }
    const sh = g.createLinearGradient(-50, 0, 50, 0); sh.addColorStop(0, "rgba(255,255,255,.25)"); sh.addColorStop(0.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.28)");
    g.fillStyle = sh; g.fillRect(-60, -130, 120, 100);
    g.fillStyle = "#17173d"; g.fillRect(-60, -64, 120, 14);
    g.fillStyle = "#fff"; g.font = "800 10px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText("VOTA", 0, -53.5);
    g.restore();
    g.strokeStyle = "#17173d"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-24, -36); g.bezierCurveTo(-58, -60, -54, -122, 0, -126); g.bezierCurveTo(54, -122, 58, -60, 24, -36); g.closePath(); g.stroke();
    g.restore();
  }
  function flama(x, y, sc) {
    if (!st.anim) return;
    const f = 0.7 + Math.random() * 0.3;
    const gr = g.createRadialGradient(x, y - 14 * sc, 1, x, y - 14 * sc, 30 * sc * f);
    gr.addColorStop(0, "rgba(255,240,180,.95)"); gr.addColorStop(0.4, "rgba(255,150,40,.6)"); gr.addColorStop(1, "rgba(255,90,20,0)");
    g.fillStyle = gr; g.fillRect(x - 32 * sc, y - 46 * sc, 64 * sc, 64 * sc);
  }
  function pancarta(p, i) {
    const y = -p.d * S, x = (i % 2 ? 1 : -1) * 120;
    const txt = ["", "TÓPICA", "PREVISIBLE", "CURIOSA", "RARA", "RARÍSIMA"][p.n] || "SIN RESPUESTA";
    g.strokeStyle = "rgba(23,23,61,.5)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 34, y - 14); g.lineTo(x - 34, y - 60); g.moveTo(x + 34, y - 14); g.lineTo(x + 34, y - 60); g.stroke();
    g.fillStyle = p.n >= 4 ? "#ffcf3d" : "#fbf8f0"; g.fillRect(x - 42, y - 22, 84, 18); g.strokeStyle = "#17173d"; g.lineWidth = 2; g.strokeRect(x - 42, y - 22, 84, 18);
    g.fillStyle = "#17173d"; g.font = "800 9px 'Unbounded','Arial Black',sans-serif"; g.textAlign = "center"; g.fillText(txt, x, y - 9.5);
  }

  // ---------- Partícules ----------
  const emet = (o) => { if (parts.length < 400) parts.push(o); };
  function confeti(n, y) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 180; emet({ x: Math.cos(a) * 20, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 160, v: 0, max: 2 + Math.random(), c: COLORS[i % COLORS.length], rot: Math.random() * 6, av: (Math.random() - 0.5) * 12, w: 4, h: 7 }); } }

  // ---------- Bucle ----------
  function mida() { DPR = Math.min(2, devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  const ro = new ResizeObserver(mida); ro.observe(host); mida();
  let ultim = performance.now(), raf = 0, viu = true;
  function frame(now) {
    if (!viu) return;
    if (!host.isConnected) { api.destroy(); return; }
    const dt = Math.min(0.05, (now - ultim) / 1000); ultim = now; st.t += dt;
    const ant = st.alt;
    if (st.anim) {
      const a = st.anim, p = Math.min(1, (now - a.t0) / a.dur);
      st.alt = a.from + (a.to - a.from) * ease(p);
      if (Math.random() < 0.5) emet({ x: (Math.random() - 0.5) * 20, y: -st.alt * S + 40, vx: (Math.random() - 0.5) * 40, vy: 80 + Math.random() * 60, g: 0, v: 0, max: 1.2, c: "rgba(255,255,255,.5)", fum: true, w: 6 + Math.random() * 8 });
      if (p >= 1) { st.anim = null; st.parades.push({ d: a.to, n: a.n }); a.fet && a.fet(); }
    }
    st.sway += ((st.anim ? 1 : 0) - st.sway) * dt * 2;
    if (st.alt > ant) {
      const ci = capaIdx(st.alt);
      if (ci !== st.capa) { st.capa = ci; onCapa && onCapa(CAPES[ci].nom, ci); }
      for (const T of TROBALLES) if (ant < T.d && st.alt >= T.d && !st.vistes.has(T.id)) { st.vistes.add(T.id); onTroballa && onTroballa(T); }
    }
    if (st.capa === 4 && Math.random() < dt * 0.6) st.llamp = 1;
    st.llamp = Math.max(0, st.llamp - dt * 3);
    // càmera
    let camT, zT, offT;
    if (st.mode === "final") { const top = Math.max(st.alt, 600); zT = clamp((H * 0.34) / (top * S + 260), 0.08, 1); offT = 0.3; camT = -top * S; }
    else { camT = -st.alt * S; zT = W >= 900 ? 1.25 : 1; offT = W >= 900 ? 0.4 : 0.44; }
    const k = 1 - Math.exp(-dt * (st.mode === "final" ? 2 : 6));
    st.cam += (camT - st.cam) * k; st.z += (zT - st.z) * (1 - Math.exp(-dt * 2)); st.offY += (offT - st.offY) * (1 - Math.exp(-dt * 2));
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.v += dt; if (p.v >= p.max) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.av) p.rot += p.av * dt; }
    pinta();
    onFrame && onFrame(st.alt, st.capa);
    raf = requestAnimationFrame(frame);
  }
  function pinta() {
    const z = st.z, oy = H * st.offY, cam = st.cam;
    const aMon = (sy) => cam + (sy - oy) / z;
    const y0 = aMon(0), y1 = aMon(H);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (let sy = 0; sy < H; sy += 3) { const y = aMon(sy); g.fillStyle = y > 0 ? rgb([185 - Math.min(80, y * 0.15), 173 - Math.min(80, y * 0.15), 151 - Math.min(70, y * 0.13)]) : rgb(colorA(-y / S)); g.fillRect(0, sy, W, 3); }
    g.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2), DPR * (oy - cam * z));
    const xh = W / 2 / z + 40;
    // sol (a baixa altura)
    if (y1 > -1600 * S) { const sy = -520 * S, sx = -180; const gr = g.createRadialGradient(sx, sy, 8, sx, sy, 160); gr.addColorStop(0, "rgba(255,248,220,.9)"); gr.addColorStop(1, "rgba(255,248,220,0)"); g.fillStyle = gr; g.fillRect(sx - 160, sy - 160, 320, 320); g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(sx, sy, 26, 0, 7); g.fill(); }
    const c0 = Math.max(0, Math.floor(-y1 / S / CEL) - 1), c1 = Math.floor(-y0 / S / CEL) + 1;
    for (let c = c0; c <= c1; c++) for (const f of gen(c)) if (Math.abs(f.x) < xh + 200) BASE[f.t](f);
    if (y1 > -10) placa(xh);
    for (const T of TROBALLES) { const y = -T.d * S; if (y > y0 - 300 && y < y1 + 300) TB[T.id](y); }
    st.parades.forEach(pancarta);
    for (const p of parts) {
      if (p.fum) { g.fillStyle = `rgba(255,255,255,${0.35 * (1 - p.v / p.max)})`; g.beginPath(); g.arc(p.x, p.y, p.w * (1 + p.v), 0, 7); g.fill(); continue; }
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = 1 - p.v / p.max; g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    g.globalAlpha = 1;
    const by = -st.alt * S, sc = st.mode === "final" ? Math.min(3, 0.9 / z) : 1;
    globus(0, by, sc);
    // llums
    g.globalCompositeOperation = "lighter";
    for (let c = c0; c <= c1; c++) for (const f of gen(c)) if (LLUM[f.t]) LLUM[f.t](f);
    for (const T of TROBALLES) { const y = -T.d * S; if (TBL[T.id] && y > y0 - 400 && y < y1 + 400) TBL[T.id](y); }
    flama(0, by, sc);
    g.globalCompositeOperation = "source-over";
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (st.llamp > 0.6) { g.fillStyle = `rgba(220,225,255,${(st.llamp - 0.6) * 0.5})`; g.fillRect(0, 0, W, H); }
    const vg = g.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.3, W / 2, H * 0.4, Math.max(W, H) * 0.8);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,10,.35)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  raf = requestAnimationFrame(frame);

  const api = {
    // Puja uns metres. Torna quant durarà l'animació (ms).
    puja(metres, n, fet) {
      if (metres <= 0) { st.parades.push({ d: st.alt, n: 0 }); setTimeout(() => fet && fet(), 500); return 500; }
      const dur = reduit() ? 300 : Math.min(3200, 1200 + metres * 1.4);
      st.anim = { from: st.alt, to: st.alt + metres, n, t0: performance.now(), dur, fet };
      if (n >= 4) confeti(n === 5 ? 90 : 50, -st.alt * S - 70);
      return dur;
    },
    final() { st.mode = "final"; if (st.alt >= ALT_MAJORIA) confeti(160, -st.alt * S - 70); },
    get alt() { return st.alt; },
    destroy() { viu = false; cancelAnimationFrame(raf); ro.disconnect(); cv.remove(); },
  };
  return api;
}
