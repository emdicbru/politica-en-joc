// Repte de categories en 3D (js/reptes-cat.js): l'hemicicle del Congrés amb els 350 escons i, al davant, una urna de
// vidre. Cada resposta és un sobre que vola i cau dins l'urna; com més rara és la resposta, més escons s'encenen (una
// de raríssima, daurada i amb confeti). L'objectiu és arribar a la majoria absoluta: 176 escons.
// Sense WebGL o amb menys moviment, el repte es juga igual però sense l'escena.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function can3d() {
  if (reduce()) return false;
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
// Escons que dona cada nivell de raresa (0: sense resposta … 5: raríssima)
export const ESCONS = [0, 14, 32, 52, 76, 100];
const MAJORIA = 176, TOTAL = 350;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function mount(host, { color = "#ffcf3d" } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1a1744, 5, 11);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 50);

  // ---------- Llums ----------
  const key = new THREE.SpotLight(0xfff1d6, 26, 12, 0.6, 0.5, 1.4);
  key.position.set(1.6, 4.2, 3.2); key.target.position.set(0, 0.2, 0.4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa8ff, 1.1); rim.position.set(-3, 2.5, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x221d55, 0.55));
  const urnLight = new THREE.PointLight(0xffd27a, 0, 3, 1.6); urnLight.position.set(0, 0.5, 1.3); scene.add(urnLight);

  // ---------- Sala: terra, catifa i grades ----------
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: 0x2a2458, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const carpet = new THREE.Mesh(new THREE.RingGeometry(0.55, 2.55, 64, 1, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8e1f2a, roughness: 0.95 }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.y = 0.002; carpet.receiveShadow = true; scene.add(carpet);
  // Grades de fusta (un graó per fila)
  const ROWS = 10, R0 = 0.8, DR = 0.17;
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.6, metalness: 0.05 });
  for (let r = 0; r < ROWS; r++) {
    const g = new THREE.RingGeometry(R0 + r * DR - DR * 0.45, R0 + r * DR + DR * 0.55, 72, 1, Math.PI, Math.PI);
    const step = new THREE.Mesh(g, wood);
    step.rotation.x = -Math.PI / 2; step.position.y = 0.01 + r * 0.045; step.receiveShadow = true; scene.add(step);
  }
  // Tribuna d'oradors i mesa del fons
  const tribuna = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.26, 0.16, 3, 0.02), wood);
  tribuna.position.set(0, 0.13, 0.42); tribuna.castShadow = true; scene.add(tribuna);
  const mesa = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.2, 0.22, 3, 0.03), wood);
  mesa.position.set(0, 0.1, -0.05); mesa.castShadow = true; scene.add(mesa);

  // ---------- Els 350 escons ----------
  // Per files, amb més escons a les files de fora; s'omplen d'esquerra a dreta
  const per = []; let tot = 0;
  const pes = Array.from({ length: ROWS }, (_, r) => R0 + r * DR), suma = pes.reduce((a, b) => a + b, 0);
  for (let r = 0; r < ROWS; r++) { const n = r === ROWS - 1 ? TOTAL - tot : Math.round((TOTAL * pes[r]) / suma); per.push(n); tot += n; }
  const seats = [];
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < per[r]; k++) {
    const a = Math.PI - ((k + 0.5) / per[r]) * Math.PI;
    seats.push({ a, x: Math.cos(a) * (R0 + r * DR), z: -Math.sin(a) * (R0 + r * DR) * 0.92 + 0.15, y: 0.06 + r * 0.045 });
  }
  seats.sort((p, q) => q.a - p.a); // d'esquerra a dreta
  const seatGeo = new RoundedBoxGeometry(0.075, 0.06, 0.075, 2, 0.015);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
  const inst = new THREE.InstancedMesh(seatGeo, seatMat, TOTAL);
  inst.castShadow = true; inst.receiveShadow = true;
  const BUIT = new THREE.Color(0xd9d2c3), PLE = new THREE.Color(color), OR = new THREE.Color(0xffd23a);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const anim = new Array(TOTAL).fill(null);
  const posa = (i, salt = 0, esc = 1) => {
    const s = seats[i];
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.a - Math.PI / 2);
    m4.compose(pos.set(s.x, s.y + salt, s.z), q, sc.set(esc, esc, esc)); inst.setMatrixAt(i, m4);
  };
  for (let i = 0; i < TOTAL; i++) { posa(i); inst.setColorAt(i, BUIT); }
  scene.add(inst);
  let plens = 0;

  // ---------- L'urna de vidre ----------
  const URNA = new THREE.Vector3(0, 0, 1.25), UW = 0.42, UH = 0.46;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transmission: 0.92, thickness: 0.05, ior: 1.45, transparent: true, opacity: 0.35, envMapIntensity: 1.2 });
  const urna = new THREE.Mesh(new THREE.BoxGeometry(UW, UH, UW), glass);
  urna.position.set(URNA.x, UH / 2, URNA.z); scene.add(urna);
  const metall = new THREE.MeshStandardMaterial({ color: 0xc9a54a, roughness: 0.28, metalness: 0.9 });
  const aresta = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metall); m.position.set(URNA.x + x, y, URNA.z + z); m.castShadow = true; scene.add(m); };
  const e = 0.018;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) aresta(e, UH, e, (sx * UW) / 2, UH / 2, (sz * UW) / 2);
  for (const y of [0, UH]) for (const s of [-1, 1]) { aresta(UW + e, e, e, 0, y, (s * UW) / 2); aresta(e, e, UW + e, (s * UW) / 2, y, 0); }
  const tapa = new THREE.Mesh(new THREE.BoxGeometry(UW + 0.02, 0.02, UW + 0.02), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, transparent: true, opacity: 0.45 }));
  tapa.position.set(URNA.x, UH + 0.01, URNA.z); scene.add(tapa);
  const ranura = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.025), new THREE.MeshStandardMaterial({ color: 0x15132e }));
  ranura.position.set(URNA.x, UH + 0.012, URNA.z); scene.add(ranura);

  // ---------- Sobres i confeti ----------
  const paper = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcf3d, roughness: 0.25, metalness: 0.85, emissive: 0x5a3a00, emissiveIntensity: 0.4 });
  const blau = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.35, metalness: 0.4, emissive: 0x0b2b44, emissiveIntensity: 0.3 });
  const lila = new THREE.MeshStandardMaterial({ color: 0xc69bff, roughness: 0.3, metalness: 0.6, emissive: 0x2a1250, emissiveIntensity: 0.35 });
  const sobreGeo = new THREE.BoxGeometry(0.2, 0.006, 0.14);
  const solapaGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.1, 0.004, -0.07), new THREE.Vector3(0.1, 0.004, -0.07), new THREE.Vector3(0, 0.004, 0.01)]);
  solapaGeo.setIndex([0, 2, 1]); solapaGeo.computeVertexNormals();
  const vols = [], piles = [];
  const confeti = [];
  const cfGeo = new THREE.PlaneGeometry(0.03, 0.018);
  const CF_COL = [0xffcf3d, 0xd2331a, 0x2a44e0, 0x45d483, 0xffffff, 0xff7fb6];

  function sobre(nivell) {
    const mat = nivell >= 5 ? gold : nivell === 4 ? lila : nivell === 3 ? blau : paper;
    const g = new THREE.Group();
    const cos = new THREE.Mesh(sobreGeo, mat); cos.castShadow = true; g.add(cos);
    const sol = new THREE.Mesh(solapaGeo, new THREE.MeshStandardMaterial({ color: nivell >= 3 ? 0xffffff : 0xe2dccd, roughness: 0.8, side: THREE.DoubleSide }));
    g.add(sol);
    // segell vermell
    const segell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 16), new THREE.MeshStandardMaterial({ color: 0xd2331a, roughness: 0.5 }));
    segell.position.set(0, 0.006, 0.0); g.add(segell);
    return g;
  }
  function explota(n) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(cfGeo, new THREE.MeshStandardMaterial({ color: CF_COL[k % CF_COL.length], side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2 }));
      m.position.set(URNA.x, UH + 0.05, URNA.z);
      const a = Math.random() * Math.PI * 2, v = 1.2 + Math.random() * 1.6;
      confeti.push({ m, vx: Math.cos(a) * v * 0.5, vy: 1.8 + Math.random() * 1.8, vz: Math.sin(a) * v * 0.5, rx: Math.random() * 10, ry: Math.random() * 10, t: 0 });
      scene.add(m);
    }
  }

  // ---------- Bucle ----------
  let raf = 0, last = performance.now(), t = 0, viu = true, brill = 0;
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  let fora = 0;
  function loop(now) {
    if (!viu) return;
    // si la persona ha sortit del repte, l'escena s'apaga sola
    if (!host.isConnected) { if (++fora > 90) { api.destroy(); return; } } else fora = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    // càmera que es balanceja suaument
    const yaw = Math.sin(t * 0.18) * 0.2, rad = 3.1;
    cam.position.set(Math.sin(yaw) * rad, 2.05 + Math.sin(t * 0.13) * 0.06, Math.cos(yaw) * rad + 0.5);
    cam.lookAt(0, 0.2, 0.25);
    // escons que s'encenen
    let canvi = false;
    for (let i = 0; i < TOTAL; i++) {
      const a = anim[i]; if (!a) continue;
      if (now < a.t0) continue;
      const p = Math.min(1, (now - a.t0) / 420);
      const salt = Math.sin(p * Math.PI) * 0.12, esc = 1 + Math.sin(p * Math.PI) * 0.35;
      if (p > 0.35 && !a.pintat) { inst.setColorAt(i, a.col); a.pintat = true; inst.instanceColor.needsUpdate = true; }
      posa(i, salt, esc); canvi = true;
      if (p >= 1) anim[i] = null;
    }
    if (canvi) inst.instanceMatrix.needsUpdate = true;
    // sobres que volen cap a l'urna
    for (let k = vols.length - 1; k >= 0; k--) {
      const v = vols[k], p = Math.min(1, (now - v.t0) / v.dur);
      if (p < 0.72) {
        const s = easeInOut(p / 0.72);
        v.g.position.lerpVectors(v.from, v.mid, s).lerp(new THREE.Vector3(URNA.x, UH + 0.16, URNA.z), s * s);
        v.g.rotation.set(-Math.PI / 2 * s + Math.sin(s * 6) * 0.2, s * Math.PI * 1.5, Math.sin(s * 4) * 0.4);
      } else {
        // entra per la ranura i cau a la pila
        const s = easeOut((p - 0.72) / 0.28);
        v.g.rotation.set(-Math.PI / 2 * (1 - s) + v.rf * s, v.ry * s, 0);
        v.g.position.set(URNA.x + v.px * s, UH + 0.16 - (UH + 0.16 - v.py) * s, URNA.z + v.pz * s);
      }
      if (p >= 1) { vols.splice(k, 1); piles.push(v.g); brill = 1; v.fet && v.fet(); }
    }
    brill = Math.max(0, brill - dt * 1.2);
    urnLight.intensity = brill * 6;
    glass.emissive = glass.emissive || new THREE.Color(); glass.emissive.setRGB(brill * 0.4, brill * 0.3, brill * 0.05);
    // confeti
    for (let k = confeti.length - 1; k >= 0; k--) {
      const c = confeti[k]; c.t += dt;
      c.vy -= 3.2 * dt; c.vx *= 0.99; c.vz *= 0.99;
      c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt;
      c.m.rotation.x += c.rx * dt; c.m.rotation.y += c.ry * dt;
      if (c.m.position.y < 0.01) { c.m.position.y = 0.01; c.vy = 0; c.vx *= 0.8; c.vz *= 0.8; c.rx = c.ry = 0; }
      if (c.t > 4) { scene.remove(c.m); c.m.material.dispose(); confeti.splice(k, 1); }
    }
    renderer.render(scene, cam);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && viu) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  document.addEventListener("visibilitychange", vis);

  const api = {
    // Una resposta: el sobre vola a l'urna i, quan hi cau, s'encenen els escons. fet() quan acaba.
    vot(nivell, fet) {
      const g = sobre(nivell);
      const from = new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.5, 2.4);
      g.position.copy(from); scene.add(g);
      const n = vols.length + piles.length;
      vols.push({ g, from, mid: new THREE.Vector3(from.x * 0.4, 1.25, 1.9), t0: performance.now(), dur: nivell ? 1300 : 900,
        px: (Math.random() - 0.5) * 0.18, pz: (Math.random() - 0.5) * 0.18, py: 0.03 + n * 0.012, rf: (Math.random() - 0.5) * 0.4, ry: Math.random() * 3,
        fet: () => {
          const nous = Math.min(TOTAL - plens, ESCONS[nivell] || 0), ara = performance.now();
          const col = nivell >= 5 ? OR : PLE;
          for (let k = 0; k < nous; k++) anim[plens + k] = { t0: ara + k * (900 / Math.max(1, nous)), col };
          const abans = plens; plens += nous;
          if (nivell >= 4) explota(nivell === 5 ? 140 : 60);
          if (abans < MAJORIA && plens >= MAJORIA) setTimeout(() => explota(220), 900);
          fet && fet(plens);
        } });
      if (!nivell) { /* sense resposta: el sobre cau buit, sense escons */ }
    },
    get escons() { return plens; },
    MAJORIA,
    destroy() {
      viu = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
      renderer.dispose(); pm.dispose(); renderer.domElement.remove();
    },
  };
  return api;
}
