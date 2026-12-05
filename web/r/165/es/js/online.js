// Funcions en línia: compte de Google, progrés al núvol, rànquing i duels 1 vs 1 en temps real.
// Fa servir Firebase (Authentication + Firestore). Sense configuració a js/firebase-config.js,
// l'app continua funcionant en mode local i aquestes seccions ho expliquen.

const SDK = "https://www.gstatic.com/firebasejs/10.12.2";
const cfg = window.FIREBASE_CONFIG;
const configured = !!(cfg && cfg.apiKey);
const USER_CACHE_KEY = "r29n-user";

let A = null, F = null, auth = null, db = null, ready = false, authLoading = configured, fbApp = null;

function cacheUser(u) {
  if (u) {
    store.set(USER_CACHE_KEY, {
      uid: u.uid,
      displayName: u.displayName || "Jugador",
      email: u.email || "",
      photoURL: u.photoURL || "",
    });
  } else {
    try { localStorage.removeItem(USER_CACHE_KEY); } catch { /* sense emmagatzematge */ }
  }
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DUEL_LEN = 10;
let roomUnsub = null;

const Online = {
  user: store.get(USER_CACHE_KEY, null),
  // Per a la píndola de la capçalera: la foto i el nom d'usuari (mai el nom de Google)
  chipUser: () => (Online.user ? { avatar: avatar(me(), 26), name: me().name } : null),
  // Espai d'usuari: tancar la sessió o canviar de compte (es desa el progrés del compte actual abans de sortir)
  signOut: () => signOutNow(),
  async switchAccount() {
    if (!ready) return;
    await signOutNow();
    signIn();
  },
  accountClick() {
    if (this.user) { location.hash = "#perfil"; return; }
    if (authLoading) return toast("Conectando con el servidor…");
    if (!ready) return toast(configured ? "No se ha podido conectar con el servidor" : "Las cuentas se activarán pronto");
    signIn();
  },
  renderAccountBox,
  renderDuel,
  // Configuració pública (especial del 29N): es llegeix sense sessió; només els admins la poden escriure
  // Dades internes de l'equip (privat/{id}): destinataris de l'informe, mòbils que reben les alertes, informes desats
  async getPrivat(id) {
    if (!ready) return null;
    try { const s = await F.getDoc(F.doc(db, "privat", id)); return s.exists() ? s.data() : {}; } catch (e) { console.warn(e); return null; }
  },
  async setPrivat(id, data) {
    if (!ready) return false;
    try { await F.setDoc(F.doc(db, "privat", id), data, { merge: true }); return true; } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return false; }
  },
  async getConfig(id) {
    if (!ready) return null;
    try { const s = await F.getDoc(F.doc(db, "config", id)); return s.exists() ? s.data() : null; } catch (e) { console.warn(e); return null; }
  },
  // Escolta en directe: cada canvi de la Sala de control arriba a tothom sense recarregar (1 lectura per canvi)
  watchConfig(id, cb) {
    if (!ready) return null;
    try { return F.onSnapshot(F.doc(db, 'config', id), (s) => cb(s.exists() ? s.data() : null), (e) => console.warn(e)); } catch (e) { console.warn(e); return null; }
  },
  // Notificacions push (notif.js): Web Push estàndard amb claus VAPID pròpies. La subscripció del dispositiu
  // (adreça i claus públiques) es desa a push/{sha256(adreça)} amb els temes triats. Els envia GitHub Actions
  // (tools/push.js) amb la clau privada, que només és allà; la web mai no la té.
  pushReady: () => ready && !!cfg?.vapidKey,
  async pushSubscribe(topics) {
    if (!ready || !cfg?.vapidKey) throw new Error("no-config");
    const reg = await navigator.serviceWorker.ready;
    if (!reg.pushManager) throw new Error("no-support");
    const raw = atob(cfg.vapidKey.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (cfg.vapidKey.length % 4)) % 4));
    const key = Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    const j = sub.toJSON();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(j.endpoint)))].map((x) => x.toString(16).padStart(2, "0")).join("");
    // Amb sessió, el dispositiu queda lligat a l'usuari: hi arriben els avisos de missatges i trucades dels amics
    await F.setDoc(F.doc(db, "push", hash), { sub: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } }, topics, t: Date.now(), ua: /iphone|ipad/i.test(navigator.userAgent) ? "ios" : /android/i.test(navigator.userAgent) ? "android" : "web", ...(Online.user ? { uid: Online.user.uid } : {}) });
    return hash;
  },
  async pushUnsubscribe(id) {
    if (!ready) return;
    if (id) { try { await F.deleteDoc(F.doc(db, "push", id)); } catch (e) { console.warn(e); } }
    try { const reg = await navigator.serviceWorker.ready; await (await reg.pushManager.getSubscription())?.unsubscribe(); } catch { /* ja no hi era */ }
  },
  // Centre de control: cua d'enviaments (pushes/), historial i nombre de dispositius
  // msg.status: "pending" (ara) o "scheduled" (a l'hora msg.at; amb rep, es repeteix: tools/push.js)
  async pushQueue(msg) {
    try { const r = await F.addDoc(F.collection(db, "pushes"), { status: "pending", ...msg, created: Date.now(), by: Online.user?.email || "" }); return r.id; } catch (e) { console.warn(e); toast("No se ha podido poner en la cola (¿permisos?)"); return null; }
  },
  async pushScheduled() {
    try { const s = await F.getDocs(F.query(F.collection(db, "pushes"), F.where("status", "==", "scheduled"), F.limit(50))); return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.at || 0) - (b.at || 0)); } catch (e) { console.warn(e); return []; }
  },
  async pushUpdate(id, patch) {
    try { await F.updateDoc(F.doc(db, "pushes", id), patch); return true; } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return false; }
  },
  async pushHistory(n = 12) {
    try { const s = await F.getDocs(F.query(F.collection(db, "pushes"), F.orderBy("created", "desc"), F.limit(n))); return s.docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); return []; }
  },
  async pushCount(topic) {
    try {
      const q = topic ? F.query(F.collection(db, "push"), F.where("topics", "array-contains", topic)) : F.collection(db, "push");
      return (await F.getCountFromServer(q)).data().count;
    } catch (e) { console.warn(e); return null; }
  },
  // Electoporra del 29N (pronostics.js): porra/{uid} (apostes i escons) i porrax/{id} (apostes personalitzades de les lligues)
  async pronGet() {
    if (!ready || !Online.user) return null;
    try { const s = await F.getDoc(F.doc(db, 'porra', Online.user.uid)); return s.exists() ? s.data() : null; } catch (e) { console.warn(e); return null; }
  },
  async pronSave(doc) {
    if (!ready || !Online.user) return false;
    const m = me();
    const photo = typeof m.photo === 'string' && m.photo.length < 60000 ? m.photo : '';
    const body = (name, extra = true) => ({ uid: m.uid, name, photo, t: F.serverTimestamp(), b: doc.b || {}, ...(doc.s ? { s: doc.s, cs: doc.cs || 0 } : {}), ...(extra && doc.pv ? { pv: doc.pv } : {}), x: (doc.x || []).slice(0, 10) });
    const ref = F.doc(db, 'porra', m.uid);
    try { await F.setDoc(ref, body(m.name)); return true; } catch (e) {
      console.warn("Electoporra: primer intent", e);
      // Les regles demanen el nom exacte del perfil (users/{uid}.name): es torna a provar amb aquest
      if (e.code === "permission-denied") {
        try {
          const ud = await F.getDoc(F.doc(db, "users", m.uid));
          const nm = ud.exists() ? ud.data().name || "Jugador" : "Jugador";
          if (!ud.exists()) await pushProfile();
          await F.setDoc(ref, body(nm)); return true;
        } catch (e2) {
          console.warn("Electoporra: segon intent", e2);
          try { const ud = await F.getDoc(F.doc(db, "users", m.uid)); await F.setDoc(ref, body(ud.exists() ? ud.data().name || "Jugador" : "Jugador", false)); toast("Guardada, pero sin el reparto por provincias"); return true; } catch (e3) { console.warn("Electoporra: tercer intent", e3); }
        }
      }
      toast(e.code === "unavailable" ? "No hay conexión: vuelve a probarlo en un momento" : `No se ha podido guardar (${e.code || e.message || "error"})`);      return false;
    }
  },
  async pronLeagues() { return ready && Online.user ? myLeagues() : []; },
  // Grups de l'Electoporra: són les Lligues d'amics (es creen i s'hi entra des de l'Electoporra mateix)
  async leagueCreate(name) {
    if (!ready || !Online.user) return null;
    const code = Array.from({ length: LEAGUE_LEN }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
    const lg = { code, name: String(name).slice(0, 30), owner: Online.user.uid, members: [Online.user.uid] };
    try { await F.setDoc(F.doc(db, "leagues", code), { ...lg, createdAt: F.serverTimestamp() }); return lg; } catch (e) { console.warn(e); toast("No se ha podido crear el grupo"); return null; }
  },
  async leagueDelete(code) {
    try { await F.deleteDoc(F.doc(db, "leagues", code)); return true; } catch (e) { console.warn(e); toast("No se ha podido borrar el grupo"); return false; }
  },
  async leagueLeave(code) {
    try { await F.updateDoc(F.doc(db, "leagues", code), { members: F.arrayRemove(Online.user.uid) }); return true; } catch (e) { console.warn(e); toast("No has podido salir"); return false; }
  },
  async leagueJoin(code) {
    if (!ready || !Online.user) return null;
    const ref = F.doc(db, "leagues", code);
    try {
      const snap = await F.getDoc(ref);
      if (!snap.exists()) { toast("No hay ningún grupo con este código"); return null; }
      const lg = snap.data();
      if (!lg.members.includes(Online.user.uid)) { await F.updateDoc(ref, { members: F.arrayUnion(Online.user.uid) }); lg.members = [...lg.members, Online.user.uid]; }
      return lg;
    } catch (e) { console.warn(e); toast("No te has podido unir"); return null; }
  },
  async pronMembers(uids) {
    const out = [];
    for (let i = 0; i < uids.length; i += 30) {
      try { const s = await F.getDocs(F.query(F.collection(db, 'porra'), F.where('uid', 'in', uids.slice(i, i + 30)))); out.push(...s.docs.map((d) => d.data())); } catch (e) { console.warn(e); }
    }
    return out;
  },
  async pronAll() {
    try { const s = await F.getDocs(F.collection(db, 'porra')); return s.docs.map((d) => d.data()); } catch (e) { console.warn(e); toast("No se han podido leer las apuestas"); return null; }
  },
  async pronPayout(uid, data) {
    try { await F.updateDoc(F.doc(db, 'porra', uid), data); return true; } catch (e) { console.warn(e); return false; }
  },
  async porraXList(lg) {
    if (!ready || !Online.user) return [];
    try { const s = await F.getDocs(F.query(F.collection(db, 'porrax'), F.where('lg', '==', lg), F.limit(60))); return s.docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); return []; }
  },
  async porraXCreate({ lg, q, kind, opts, close }) {
    if (!ready || !Online.user) return false;
    try { await F.addDoc(F.collection(db, 'porrax'), { lg, by: Online.user.uid, byName: me().name, q, kind, opts, close, t: Date.now(), res: null, bets: {} }); return true; } catch (e) { console.warn(e); toast("No se ha podido crear la apuesta"); return false; }
  },
  async porraXBet(id, bet) {
    if (!ready || !Online.user) return false;
    try { await F.updateDoc(F.doc(db, 'porrax', id), { [`bets.${Online.user.uid}`]: bet ? bet : F.deleteField() }); return true; } catch (e) { console.warn(e); toast("No se ha podido apostar (quizá ya está cerrada)"); return false; }
  },
  async porraXResolve(id, res) {
    try { await F.updateDoc(F.doc(db, 'porrax', id), { res }); return true; } catch (e) { console.warn(e); toast("No se ha podido resolver"); return false; }
  },
  async porraXDelete(id) {
    try { await F.deleteDoc(F.doc(db, 'porrax', id)); return true; } catch (e) { console.warn(e); toast("No se ha podido borrar"); return false; }
  },
  // Radiografia d'ús (stats.js): suma comptadors anònims a stats/{dia}_{n}
  async statsSend(id, data) {
    if (!ready) return false;
    const inc = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? F.increment(v) : inc(v)]));
    try { await F.setDoc(F.doc(db, "stats", id), inc(data), { merge: true }); return true; } catch (e) { console.warn(e); return false; }
  },
  async statsRange(from, to) {
    if (!ready) return null;
    try {
      const q = F.query(F.collection(db, "stats"), F.where(F.documentId(), ">=", from), F.where(F.documentId(), "<=", to + "_~"));
      return (await F.getDocs(q)).docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) { console.warn(e); return null; }
  },
  // Centre de control: els usuaris registrats, dels més actius recentment als menys (300 per pàgina)
  async registered(after = null) {
    if (!ready) return null;
    try {
      const cons = [F.orderBy("updatedAt", "desc"), F.limit(300)];
      if (after) cons.splice(1, 0, F.startAfter(after));
      const snap = await F.getDocs(F.query(F.collection(db, "users"), ...cons));
      const list = snap.docs.map((d) => {
        const u = d.data();
        return { uid: d.id, handle: u.handle || null, name: u.name || "Jugador", xp: u.xp || 0, level: u.level || 1, plays: Object.values(u.plays || {}).reduce((t, n) => t + (Number(n) || 0), 0), at: u.updatedAt?.seconds ? u.updatedAt.seconds * 1000 : null, act: u.act || {}, daily: Object.keys(u.daily?.scores || {}) };
      });
      return { list, next: snap.docs.length === 300 ? snap.docs[snap.docs.length - 1] : null };
    } catch (e) { console.warn(e); return null; }
  },
  async countOf(col) {
    if (!ready) return null;
    try { return (await F.getCountFromServer(F.collection(db, col))).data().count; } catch (e) { console.warn(e); return null; }
  },
  // Botiga: la foto del perfil i un avatar comprat
  myPhoto: () => (Online.user ? me().photo : ""),
  // Perfil: qui ets i on ets al rànquing d'experiència (2 consultes de recompte)
  meInfo: () => (Online.user ? { ...me(), email: Online.user.email || "", synced: ready } : null),
  async myRank() {
    if (!ready || !Online.user) return null;
    try {
      const xp = Progress.data.xp || 0;
      const [above, total] = await Promise.all([
        F.getCountFromServer(F.query(F.collection(db, "users"), F.where("xp", ">", xp))),
        F.getCountFromServer(F.collection(db, "users")),
      ]);
      return { pos: above.data().count + 1, total: total.data().count };
    } catch (e) { console.warn(e); return null; }
  },
  async setPhoto(photo) {
    if (!ready || !Online.user || !Online.profile) return;
    Online.profile = { ...Online.profile, photo };
    await pushProfile();
    renderAccountBtn();
  },
  // Avisos d'error (report.js): els envia qualsevol persona; l'equip els llegeix al Centre de control
  async reportSend(d) {
    if (!ready) return false;
    try { await F.addDoc(F.collection(db, "reports"), { ...d, uid: Online.user?.uid || null, status: "nou", t: F.serverTimestamp() }); return true; } catch (e) { console.warn(e); return false; }
  },
  async reportList(n = 150) {
    try { return (await F.getDocs(F.query(F.collection(db, "reports"), F.orderBy("t", "desc"), F.limit(n)))).docs.map((d) => ({ id: d.id, ...d.data(), t: d.data().t?.toMillis?.() || 0 })); } catch (e) { console.warn(e); return null; }
  },
  async reportSet(id, status) {
    try { await F.updateDoc(F.doc(db, "reports", id), { status }); return true; } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return false; }
  },
  async reportDel(id) {
    try { await F.deleteDoc(F.doc(db, "reports", id)); return true; } catch (e) { console.warn(e); toast("No se ha podido borrar (¿permisos?)"); return false; }
  },
  // Premsa (Centre de control, administradors): contactes (press_contacts/{correu}), notes (press_notes), fotos
  // (press_media/{nota}) i configuració (press_cfg/main). Els correus els envia GitHub Actions (tools/premsa.js).
  async pressList(col) {
    try { return (await F.getDocs(F.collection(db, col))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); return null; }
  },
  async pressGet(col, id) {
    try { const s = await F.getDoc(F.doc(db, col, id)); return s.exists() ? { id: s.id, ...s.data() } : null; } catch (e) { console.warn(e); return null; }
  },
  async pressSet(col, id, data) {
    try {
      if (id) { await F.setDoc(F.doc(db, col, id), data, { merge: true }); return id; }
      return (await F.addDoc(F.collection(db, col), data)).id;
    } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return null; }
  },
  async pressDel(col, id) {
    try { await F.deleteDoc(F.doc(db, col, id)); return true; } catch (e) { console.warn(e); toast("No se ha podido borrar (¿permisos?)"); return false; }
  },
  async pressImport(list) {
    try {
      for (let i = 0; i < list.length; i += 400) {
        const b = F.writeBatch(db);
        list.slice(i, i + 400).forEach(({ id, ...data }) => b.set(F.doc(db, "press_contacts", id), data, { merge: true }));
        await b.commit();
      }
      return true;
    } catch (e) { console.warn(e); toast("No se ha podido importar (¿permisos?)"); return false; }
  },
  async pressSends(id) {
    try { return (await F.getDocs(F.collection(db, "press_notes", id, "sends"))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); return null; }
  },
  // Baixa de la llista de premsa: qualsevol persona amb l'enllaç del correu (sense sessió)
  async pressUnsub(tok) {
    if (!ready) return false;
    try { await F.setDoc(F.doc(db, "press_unsub", tok), { t: F.serverTimestamp() }); return true; } catch (e) { console.warn(e); return false; }
  },
  // Equip del Centre de control (staff/{correu}: { role, t, by }). Només el propietari el pot canviar.
  // null: encara no es pot saber (sessió de Google no restaurada o error); "": no és de l'equip
  async staffRole() {
    if (!ready || !Online.user?.email || !auth?.currentUser) return null;
    try { const s = await F.getDoc(F.doc(db, "staff", auth.currentUser.email.toLowerCase())); return s.exists() ? s.data().role || "" : ""; } catch (e) { console.warn(e); return null; }
  },
  async staffList() {
    try { return (await F.getDocs(F.collection(db, "staff"))).docs.map((d) => ({ email: d.id, ...d.data() })); } catch (e) { console.warn(e); return null; }
  },
  async staffSet(email, role) {
    try { await F.setDoc(F.doc(db, "staff", email.toLowerCase()), { role, t: Date.now(), by: Online.user?.email || "" }); return true; } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return false; }
  },
  async staffRemove(email) {
    try { await F.deleteDoc(F.doc(db, "staff", email.toLowerCase())); return true; } catch (e) { console.warn(e); toast("No se ha podido quitar (¿permisos?)"); return false; }
  },
  async setConfig(id, data) {
    if (!ready || !Online.user) { toast("Hay que entrar con la cuenta"); return false; }
    try { await F.setDoc(F.doc(db, "config", id), data); return true; } catch (e) { console.warn(e); toast("No se ha podido guardar (¿permisos?)"); return false; }
  },
};
window.Online = Online;

// ---------- Utilitats ----------
// Com et veuen els altres: el nom d'usuari i la foto del perfil (o, si encara no n'hi ha, la de Google).
// El nom del compte de Google (nom i cognoms) no es publica mai: fins que no tria l'usuari, surt com a «Jugador».
const me = () => ({ uid: Online.user.uid, name: Online.profile?.handle || "Jugador", photo: Online.profile ? Online.profile.photo : (Online.user.photoURL || ""), frame: typeof Coins !== "undefined" ? Coins.eq("fr") : null, title: typeof Coins !== "undefined" ? Coins.eq("ti") : null });
const firstName = (n) => (n || "Rival").split(" ")[0];
const fresh = () => ({ i: 0, score: 0, hits: 0, done: false, picks: [], res: [], msgs: [], emote: null });
const genCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
const avFr = (p) => (p?.frame && /^fr-[a-z]+$/.test(p.frame) ? ` fr-${p.frame.slice(3)}` : "");
const avatar = (p, size = 40) => p?.photo
  ? `<img class="avatar${avFr(p)}" src="${esc(p.photo)}" alt="" width="${size}" height="${size}" referrerpolicy="no-referrer">`
  : `<span class="avatar ph${avFr(p)}" style="width:${size}px;height:${size}px">${esc((p?.name || "?")[0])}</span>`;
const duelLink = (code) => `${location.origin}${location.pathname}#duel/${code}`;
const currentView = () => location.hash.slice(1).split("/")[0] || "jocs";
function refreshView() {
  if (["perfil", "duel", "jocs", "ranking", "inici", "joc", "control", "pronostics", "amics"].includes(currentView())) route();
}
async function safe(fn, msg = "Ha habido un problema de conexión") {
  try { return await fn(); } catch (e) { console.warn(e); toast(msg); return null; }
}


// ---------- Perfil propi: nom d'usuari i foto ----------
// users/{uid}: handle (nom d'usuari públic) i photo (la de Google, un avatar o una foto pujada i reduïda a 128 px).
// usernames/{clau}: { uid, handle } reserva el nom d'usuari perquè sigui únic.
Online.profile = null;
const HANDLE_RE = /^[\p{L}\p{N}_.]{3,20}$/u;
const handleKey = (h) => String(h).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9_.]/g, "");

// Avatars il·lustrats per a qui no vol posar cap foto
const AVATAR_ART = [
  ["#d2331a", `<rect x="24" y="44" width="52" height="34" rx="6" fill="#fffaf0"/><path d="M38 22h24v26H38z" fill="#ffcf3d" stroke="#17173d" stroke-width="4"/><path d="M42 36l6 6 10-12" stroke="#17173d" stroke-width="5" fill="none"/>`],
  ["#3554ff", `<path d="M22 46l40-18v44L22 54z" fill="#fffaf0" stroke="#17173d" stroke-width="4"/><path d="M62 38a10 10 0 010 24" stroke="#fffaf0" stroke-width="5" fill="none"/>`],
  ["#ffcf3d", `<path d="M50 18l9 20 22 2-17 15 5 22-19-11-19 11 5-22-17-15 22-2z" fill="#d2331a" stroke="#17173d" stroke-width="4"/>`],
  ["#0f9d58", `<path d="M20 70a30 30 0 0160 0" fill="none" stroke="#fffaf0" stroke-width="9"/><path d="M33 70a17 17 0 0134 0" fill="none" stroke="#ffcf3d" stroke-width="9"/>`],
  ["#7b3fe4", `<path d="M26 26h40a8 8 0 018 8v42H34a8 8 0 01-8-8z" fill="#fffaf0" stroke="#17173d" stroke-width="4"/><path d="M36 42h28M36 54h22" stroke="#17173d" stroke-width="5"/>`],
  ["#17173d", `<circle cx="50" cy="44" r="20" fill="#ffcf3d"/><path d="M38 60l-6 22 18-8 18 8-6-22" fill="#d2331a"/>`],
  ["#e0306f", `<path d="M30 32h40v14a20 20 0 01-40 0z" fill="#ffcf3d" stroke="#17173d" stroke-width="4"/><path d="M50 66v12M38 80h24" stroke="#17173d" stroke-width="5"/>`],
  ["#00a37a", `<circle cx="38" cy="44" r="12" fill="#fffaf0"/><circle cx="62" cy="44" r="12" fill="#ffcf3d"/><path d="M20 80a18 18 0 0136 0M44 80a18 18 0 0136 0" fill="none" stroke="#fffaf0" stroke-width="6"/>`],
];
const avatarPreset = (k) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${AVATAR_ART[k][0]}"/>${AVATAR_ART[k][1]}</svg>`)}`;

// Redueix una foto pujada a 128 × 128 px (retall quadrat central) i la torna en JPEG
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("tipus"));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const S = 128, side = Math.min(img.width, img.height);
      const cv = document.createElement("canvas");
      cv.width = S; cv.height = S;
      cv.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imatge")); };
    img.src = url;
  });
}

// Exemple neutre: no parteix mai del nom real de la persona
const suggestHandle = () => `votante${Math.floor(100 + Math.random() * 900)}`;

let profileModal = null;
function openProfileEditor(first = false) {
  if (!Online.user || profileModal) return;
  const cur = Online.profile || {};
  const google = Online.user.photoURL || "";
  let photo = cur.photo ?? google;
  const el = h(`<div class="pf-modal" role="dialog" aria-modal="true" aria-labelledby="pf-title">
    <div class="card pf-card">
      <p class="kicker">${first ? "Ya casi estás" : "Tu perfil"}</p>
      <h3 id="pf-title">${first ? "Crea tu usuario" : "Edita el perfil"}</h3>
      <div class="pf-top"><img class="pf-preview" alt="Tu foto de perfil" referrerpolicy="no-referrer"><div class="pf-name">
        <label class="sim-field"><span>Nombre de usuario</span><input data-handle maxlength="20" autocomplete="off" spellcheck="false" value="${esc(cur.handle || "")}" placeholder="p. ej. ${suggestHandle()}"></label>
        <small>De 3 a 20 caracteres: letras, números, punto y guion bajo. Es el único nombre que verán los demás (rankings, duelos y ligas): tu nombre real no aparece en ningún sitio.</small>
      </div></div>
      <p class="pf-label">Foto de perfil</p>
      <div class="pf-photos">
        ${google ? `<button type="button" class="pf-ph" data-ph="google" aria-label="La foto de la cuenta de Google"><img src="${esc(google)}" alt="" referrerpolicy="no-referrer"></button>` : ""}
        ${AVATAR_ART.map((_, k) => `<button type="button" class="pf-ph" data-ph="${k}" aria-label="Avatar ${k + 1}"><img src="${avatarPreset(k)}" alt=""></button>`).join("")}
        ${typeof SHOP !== "undefined" ? SHOP.filter((x) => x.cat === "av" && Coins.owns(x.id)).map((x) => `<button type="button" class="pf-ph" data-ph="s:${x.id}" aria-label="${esc(x.name)}"><img src="${x.art}" alt=""></button>`).join("") : ""}
        ${first ? "" : `<a class="pf-ph pf-shop" href="#botiga" title="Más avatares en la tienda"><span>🪙</span><small>Tienda</small></a>`}
        <label class="pf-ph pf-up" title="Sube una foto"><input type="file" accept="image/*" data-up hidden><span>＋</span><small>Súbela</small></label>
      </div>
      <p class="pf-err" data-err role="alert"></p>
      <div class="row">${first ? "" : `<button class="btn ghost" data-cancel>Cancela</button>`}<button class="btn primary lg" data-save>${first ? "Empieza a jugar" : "Guarda el perfil"}</button></div>
      <p class="muted pf-note">La foto que subas se reduce en tu dispositivo antes de guardarla. Puedes cambiar el nombre y la foto cuando quieras desde el Perfil.</p>
    </div>
  </div>`);
  document.body.appendChild(el);
  profileModal = el;
  const prev = $(".pf-preview", el), err = $("[data-err]", el), input = $("[data-handle]", el);
  const phUrl = (k) => (k === "google" ? google : k.startsWith("s:") ? shopAvatarUrl(k.slice(2)) : avatarPreset(Number(k)));
  const sync = () => {
    prev.src = photo || avatarPreset(0);
    $$(".pf-ph[data-ph]", el).forEach((b) => b.classList.toggle("on", phUrl(b.dataset.ph) === photo));
    $(".pf-up", el).classList.toggle("on", !!photo && photo.startsWith("data:image/jpeg"));
  };
  sync();
  input.focus();
  $$(".pf-ph[data-ph]", el).forEach((b) => b.addEventListener("click", () => { photo = phUrl(b.dataset.ph); Sfx.play("pick"); sync(); }));
  $(".pf-shop", el)?.addEventListener("click", () => closeProfileEditor());
  $("[data-up]", el).addEventListener("change", async (e) => {
    try { photo = await shrinkPhoto(e.target.files[0]); err.textContent = ""; sync(); }
    catch { err.textContent = "No se ha podido leer la imagen. Prueba con otra."; }
  });
  input.addEventListener("input", () => { err.textContent = ""; });
  $("[data-cancel]", el)?.addEventListener("click", closeProfileEditor);
  $("[data-save]", el).addEventListener("click", async () => {
    const handle = input.value.trim();
    const key = handleKey(handle);
    if (!HANDLE_RE.test(handle) || key.length < 3) { err.textContent = "El nombre debe tener de 3 a 20 caracteres: letras, números, punto y guion bajo."; return input.focus(); }
    if (typeof simBadWord === "function" && simBadWord(handle)) { err.textContent = "Elige un nombre sin palabras ofensivas."; return input.focus(); }
    const btn = $("[data-save]", el);
    btn.disabled = true;
    const ok = await saveProfile(handle, key, photo);
    btn.disabled = false;
    if (ok === "taken") { err.textContent = "Este nombre de usuario ya es de otra persona. Prueba con otro."; return input.focus(); }
    if (!ok) { err.textContent = "No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo."; return; }
    closeProfileEditor();
    // El repte d'avui fet abans de tenir usuari es publica ara, ja amb el nom d'usuari
    if (first) { const today = dailyResult(todayKey()); if (today) Online.submitDaily(todayKey(), today); }
    Sfx.play("win");
    toast(first ? `¡Bienvenido/a, ${handle}!` : "Perfil guardado");
    renderAccountBtn();
    refreshView();
  });
}
function closeProfileEditor() { profileModal?.remove(); profileModal = null; }

async function saveProfile(handle, key, photo) {
  const uid = Online.user.uid;
  const oldKey = Online.profile?.handle ? handleKey(Online.profile.handle) : null;
  if (key !== oldKey) {
    const ref = F.doc(db, "usernames", key);
    const snap = await safe(() => F.getDoc(ref), "No se ha podido comprobar el nombre de usuario");
    if (!snap) return false;
    if (snap.exists() && snap.data().uid !== uid) return "taken";
    const ok = await safe(() => F.setDoc(ref, { uid, handle }), "No se ha podido reservar el nombre de usuario");
    if (ok === null) return false;
    if (oldKey) await F.deleteDoc(F.doc(db, "usernames", oldKey)).catch(() => {});
  }
  await cleanUsernames(uid, key);
  Online.profile = { handle, photo: photo || "" };
  await pushProfile();
  return true;
}
Online.editProfile = () => openProfileEditor(false);

// ---------- Convidats: es pot jugar sense usuari, però només al principi ----------
const GUEST_FREE = 3;
const guestPlays = () => Object.values(Progress.data.plays || {}).reduce((a, b) => a + b, 0);
Online.isGuest = () => ready && !authLoading && !Online.user;
Online.guestLeft = () => Math.max(0, GUEST_FREE - guestPlays());
// Abans d'obrir un joc: si ja s'han gastat les partides de prova, cal crear l'usuari
Online.gate = () => Online.isGuest() && guestPlays() >= GUEST_FREE;
Online.signIn = signIn;

// Per què val la pena crear-se l'usuari
const PITCH = [
  ["☁", "Tu progreso, en todas partes", "Nivel, XP, récords y logros guardados para siempre, en el móvil y en el ordenador."],
  ["🏆", "Ranking y ligas", "Compara tu tiempo del reto diario con todo el mundo y crea ligas con tu grupo."],
  ["⚔", "Duelos 1 vs 1", "Reta a tus amigos a duelos de preguntas o de campaña, con chat y revancha."],
  ["🪪", "Tu perfil", "Elige un nombre de usuario y una foto: así te verán en los rankings y en los duelos."],
];
Online.pitchHtml = (title = "Crea tu usuario en 10 segundos", sub = "") => `<div class="pitch">
  <h3>${title}</h3>
  ${sub ? `<p class="pitch-sub">${sub}</p>` : ""}
  <ul class="pitch-list">${PITCH.map(([i, t, d]) => `<li><span aria-hidden="true">${i}</span><div><b>${t}</b><small>${d}</small></div></li>`).join("")}</ul>
  <button class="btn google-btn lg" data-signin-cta>${googleIcon()} Continúa con Google</button>
  <p class="pitch-fine">Solo usamos la cuenta de Google para identificarte: no publicamos nada en tu nombre.</p>
  ${legalNote()}
</div>`;
Online.gateHtml = () => `<div class="card gate">${Online.pitchHtml("Has gastado las partidas de prueba", `Ya has jugado ${GUEST_FREE} partidas sin usuario. Créate el usuario con Google para seguir jugando: solo es un clic.`)}
  <a class="btn ghost" href="#inici">Vuelve al inicio</a></div>`;
// Recordatori suau després de cada partida, mentre encara en queden de prova
Online.guestNote = () => {
  if (!Online.isGuest()) return "";
  const left = Online.guestLeft();
  return `<div class="guest-note"><div><b>${left ? `Te ${left === 1 ? "queda 1 partida" : `quedan ${left} partidas`} sin usuario` : "Has gastado las partidas de prueba"}</b><small>Créate el usuario para guardar el progreso y salir en el ranking.</small></div><button class="btn google-btn" data-signin-cta>${googleIcon()} Crea el usuario</button></div>`;
};
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("[data-signin-cta]")) return;
  e.preventDefault();
  if (!ready) return toast(configured ? "No se ha podido conectar con el servidor" : "Las cuentas se activarán pronto");
  signIn();
});

// ---------- Sessió ----------
async function signIn() {
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  window.Stats?.step?.("compte", "inici");
  try {
    await A.signInWithPopup(auth, provider);
    window.Stats?.step?.("compte", "fet");
  } catch (e) {
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) {
      return A.signInWithRedirect(auth, provider);
    }
    if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e.code)) toast("No se ha podido iniciar la sesión");
  }
}

async function signOutNow() {
  closeRoom();
  Progress.onSave = null;
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
    await pushProfile();
  }
  cacheUser(null);
  synced = false;
  Online.user = null;
  Online.profile = null;
  renderAccountBtn();
  refreshView();
  if (auth && A) await A.signOut(auth).catch(() => {});
  toast("Sesión cerrada. El progreso se queda en este dispositivo.");
}

// Capçalera: amb sessió, el compte és la píndola de nivell (renderLevel, core.js) i «Entra» desapareix
function renderAccountBtn() {
  const b = $("#account-btn");
  if (!b) return;
  b.hidden = !!Online.user;
  if (!Online.user) {
    b.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg><span>Entra</span>`;
    b.title = "Inicia sesión con Google";
  }
  if (typeof renderLevel === "function") renderLevel();
}

// ---------- Progrés al núvol ----------
function mergeProgress(local, cloud) {
  const maxMap = (a = {}, b = {}) => {
    const o = { ...a };
    for (const [k, v] of Object.entries(b)) o[k] = Math.max(o[k] ?? -Infinity, v);
    return o;
  };
  const ld = local.daily || {}, cd = cloud.daily || {};
  const last = (cd.last || "") >= (ld.last || "") ? (cd.last || null) : (ld.last || null);
  const streak = (cd.last || "") === (ld.last || "")
    ? Math.max(ld.streak || 0, cd.streak || 0)
    : ((cd.last || "") > (ld.last || "") ? (cd.streak || 0) : (ld.streak || 0));
  return {
    xp: Math.max(local.xp || 0, cloud.xp || 0),
    best: maxMap(local.best, cloud.best),
    plays: maxMap(local.plays, cloud.plays),
    ach: { ...(cloud.ach || {}), ...(local.ach || {}) },
    learn: maxMap(local.learn, cloud.learn),
    act: mergeAct(local.act, cloud.act),
    daily: { last, streak, scores: { ...(ld.scores || {}), ...(cd.scores || {}) }, frozen: [...new Set([...(ld.frozen || []), ...(cd.frozen || [])])].sort().slice(-60) },
    shop: mergeShop(local.shop, cloud.shop),
  };
}

// Activitat per dia: el màxim de cada dispositiu (partides i XP), els darrers 60 dies
function mergeAct(a = {}, b = {}) {
  const o = {};
  [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().slice(-60).forEach((k) => { o[k] = { g: Math.max(a[k]?.g || 0, b[k]?.g || 0), xp: Math.max(a[k]?.xp || 0, b[k]?.xp || 0) }; });
  return o;
}
// El que s'ha comprat es suma; el que es porta posat i les monedes de la Lliga, el més recent
function mergeShop(a = {}, b = {}) {
  a ||= {}; b ||= {};
  const inv = { ...(b.inv || {}) };
  for (const [k, v] of Object.entries(a.inv || {})) inv[k] = Math.min(inv[k] ?? Infinity, v);
  const eqSrc = (a.eqT || 0) >= (b.eqT || 0) ? a : b;
  const betSrc = (a.betT || 0) >= (b.betT || 0) ? a : b;
  const epSrc = (a.ep?.t || 0) >= (b.ep?.t || 0) ? a : b;
  return { inv, eq: { ...(eqSrc.eq || {}) }, eqT: eqSrc.eqT || 0, bet: betSrc.bet || 0, betT: betSrc.betT || 0, ...(epSrc.ep ? { ep: { ...epSrc.ep } } : {}) };
}

let pushTimer = null;
function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; pushProfile(); }, 1500);
}
function flushPush() {
  if (!pushTimer) return;
  clearTimeout(pushTimer);
  pushTimer = null;
  pushProfile();
}
window.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushPush(); });
window.addEventListener("pagehide", flushPush);

// Fins que no s'ha llegit el perfil del núvol no s'hi escriu res: si la lectura falla (sense connexió en obrir l'app),
// desar-hi el progrés local esborraria el nom d'usuari i el progrés del compte.
let synced = false;
async function pushProfile() {
  if (!ready || !Online.user || !synced) return;
  const d = Progress.data;
  await safe(() => F.setDoc(F.doc(db, "users", Online.user.uid), {
    name: me().name, photo: me().photo, handle: Online.profile?.handle || null,
    xp: d.xp, level: Progress.levelIndex() + 1,
    frame: me().frame || null, title: me().title || null, shop: d.shop || {},
    best: d.best, plays: d.plays, ach: d.ach, learn: d.learn || {}, daily: d.daily, act: d.act || {},
    updatedAt: F.serverTimestamp(),
  }), "No se ha podido guardar el progreso en la nube");
}

// Allibera les reserves de nom d'usuari del compte que no són la de debò (duplicats d'abans)
async function cleanUsernames(uid, keep) {
  const olds = await safe(() => F.getDocs(F.query(F.collection(db, "usernames"), F.where("uid", "==", uid), F.limit(20))));
  for (const d of olds?.docs || []) if (d.id !== keep) await F.deleteDoc(d.ref).catch(() => {});
}
// Llegeix el perfil del núvol (amb reintents). Torna true si s'ha pogut llegir, existeixi o no.
async function syncDown() {
  const uid = Online.user.uid;
  let snap = null;
  for (let i = 0; i < 4 && !snap; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1500 * i));
    try { snap = await F.getDoc(F.doc(db, "users", uid)); } catch (e) { console.warn(e); }
  }
  if (!snap) { toast("No se ha podido cargar tu perfil. Se volverá a intentar cuando haya conexión."); return false; }
  const u = snap.exists() ? snap.data() : null;
  if (u?.handle) Online.profile = { handle: u.handle, photo: u.photo || "" };
  // Sense nom al perfil: si ja n'havia reservat un (una sessió anterior que va fallar), es recupera
  if (!Online.profile) {
    const mine = await safe(() => F.getDocs(F.query(F.collection(db, "usernames"), F.where("uid", "==", uid), F.limit(5))));
    const first = mine?.docs?.[0]?.data();
    if (first?.handle) Online.profile = { handle: first.handle, photo: u?.photo ?? Online.user.photoURL ?? "" };
  }
  if (Progress.data._uid && Progress.data._uid !== uid) {
    Progress.data = { xp: 0, best: {}, plays: {}, ach: {}, learn: {}, act: {}, daily: { last: null, streak: 0, scores: {} } };
  }
  if (u) Progress.data = mergeProgress(Progress.data, u);
  Progress.data._uid = uid;
  store.set("r29n", Progress.data);
  renderLevel();
  synced = true;
  if (Online.profile?.handle) cleanUsernames(uid, handleKey(Online.profile.handle));
  await pushProfile();
  return true;
}


// Si en entrar no s'ha pogut llegir el perfil, es torna a provar quan torni la connexió o la pestanya
function retrySync() {
  const again = async () => {
    if (synced || !Online.user || !navigator.onLine) return;
    if (await syncDown()) {
      window.removeEventListener("online", again); document.removeEventListener("visibilitychange", again);
      renderAccountBtn(); refreshView();
      if (!Online.profile) openProfileEditor(true);
    }
  };
  window.addEventListener("online", again);
  document.addEventListener("visibilitychange", again);
  setTimeout(again, 8000);
}

// ---------- Perfil: compte i rànquing ----------
function renderAccountBox() {
  const box = $("#account-box");
  if (!box) return;
  const u = Online.user;
  if (u) {
    box.innerHTML = `<div class="card account-card in">
      ${avatar(me(), 56)}
      <div class="ac-body"><b>${esc(me().name)}</b>${typeof shopTitle === "function" && shopTitle(me().title) ? `<span class="shop-ti sm">${esc(shopTitle(me().title))}</span>` : ""}<p>${esc(u.email || "")}${u.email ? " · " : ""}<span class="synced">${ready ? "Progreso sincronizado" : authLoading ? "Conectando…" : "Modo sin conexión"}</span></p></div>
      <div class="ac-btns">${ready ? `<button class="btn" data-editprof>Edita el perfil</button>` : ""}<button class="btn ghost" data-signout>Cierra la sesión</button></div>
    </div>`;
    $("[data-signout]", box).addEventListener("click", signOutNow);
    $("[data-editprof]", box)?.addEventListener("click", () => openProfileEditor(false));
    if (ready) {
      box.insertAdjacentHTML("beforeend", `<div class="account-tools">
        <p class="muted">Datos personales: se puede descargar una copia de los datos de la cuenta o eliminarla. Más información en la <a href="#legal/privacitat">Política de privacidad</a>.</p>
        <button class="btn ghost" data-export>Descargar mis datos</button>
        <button class="btn ghost danger" data-delete>Eliminar la cuenta</button>
      </div>`);
      $("[data-export]", box).addEventListener("click", exportMyData);
      $("[data-delete]", box).addEventListener("click", deleteMyAccount);
    }
    return;
  }
  if (authLoading) {
    box.innerHTML = `<div class="card account-card"><div class="ac-body"><p class="muted">Comprobando la sesión…</p></div></div>`;
    return;
  }
  if (!ready) {
    box.innerHTML = `<div class="card account-card off">
      <div class="ac-ico">☁</div>
      <div class="ac-body"><b>Modo local</b><p>Tu progreso se guarda en este navegador. ${configured ? "Ahora mismo no podemos conectar con el servidor." : "Pronto podrás iniciar sesión con Google para guardarlo en la nube y jugar duelos."}</p></div>
    </div>`;
    return;
  }
  box.innerHTML = `<div class="card account-card pitch-card">${Online.pitchHtml("Crea tu usuario", Online.guestLeft() ? `Puedes jugar ${Online.guestLeft() === 1 ? "1 partida más" : `${Online.guestLeft()} partidas más`} sin usuario.` : "Ya has gastado las partidas de prueba.")}</div>`;
}

// ---------- Drets RGPD: portabilitat i supressió ----------
function dailyKeysSinceStart() {
  const keys = [];
  for (let off = 0; off <= 90; off++) {
    const k = dateKeyOffset(-off);
    keys.push(k);
    if (dailyNumber(k) <= 1) break;
  }
  return keys;
}

async function exportMyData() {
  const uid = Online.user.uid;
  const out = { exportat: new Date().toISOString(), compte: { uid, nom: Online.user.displayName, correu: Online.user.email }, progresLocal: Progress.data, simulador: { partidaDesada: store.get("r29n-sim-save", null), preferencies: store.get("r29n-sim-prefs", {}) } };
  const prof = await safe(() => F.getDoc(F.doc(db, "users", uid)));
  out.perfil = prof?.exists() ? prof.data() : null;
  out.repteDiari = [];
  for (const k of dailyKeysSinceStart()) {
    const s = await safe(() => F.getDoc(F.doc(db, "dailies", k, "entries", uid)));
    if (s?.exists()) out.repteDiari.push({ dia: k, ...s.data() });
  }
  const duels = await safe(() => F.getDocs(F.query(F.collection(db, "duels"), F.where("players", "array-contains", uid), F.limit(200))));
  out.duels = duels ? duels.docs.map((d) => d.data()) : [];
  const camps = await safe(() => F.getDocs(F.query(F.collection(db, "campanyes"), F.where("players", "array-contains", uid), F.limit(200))));
  const amis = await safe(() => F.getDocs(F.query(F.collection(db, "amistats"), F.where("users", "array-contains", uid), F.limit(500))));
  out.amistats = [];
  for (const a of amis?.docs || []) {
    const x = a.data(), other = x.users.find((v) => v !== uid);
    const msgs = x.status === "ok" ? await safe(() => F.getDocs(F.query(F.collection(db, "amistats", a.id, "missatges"), F.where("from", "==", uid), F.limit(500)))) : null;
    out.amistats.push({ amb: x.u?.[other]?.name || "Jugador", estat: x.status, elsMeusMissatges: (msgs?.docs || []).map((m) => m.data().t) });
  }
  out.campanyesAmics = camps ? camps.docs.map((d) => { const x = d.data(); return { code: x.code, status: x.status, day: x.day, seient: x.seats?.[uid] || null }; }) : [];
  const leagues = await safe(() => F.getDocs(F.query(F.collection(db, "leagues"), F.where("members", "array-contains", uid), F.limit(100))));
  out.lligues = leagues ? leagues.docs.map((d) => d.data()) : [];
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "politica-en-joc-les-meves-dades.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Se ha descargado la copia de los datos.");
}

async function deleteMyAccount() {
  if (!confirm("Se eliminarán la cuenta y los datos asociados: perfil, resultados del reto diario y del test de actualidad, duelos, amistades y chats privados, campañas contra amigos y pertenencia a ligas. Esta acción no se puede deshacer. El progreso guardado en este dispositivo no se verá afectado.\n\n¿Quieres continuar?")) return;
  const uid = Online.user.uid;
  closeRoom();
  Progress.onSave = null;
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
  toast("Eliminando la cuenta…");
  try {
    for (const k of dailyKeysSinceStart()) {
      await F.deleteDoc(F.doc(db, "dailies", k, "entries", uid)).catch(() => {});
      await F.deleteDoc(F.doc(db, "tests", k, "entries", uid)).catch(() => {});
    }
    const duels = await F.getDocs(F.query(F.collection(db, "duels"), F.where("players", "array-contains", uid), F.limit(500)));
    for (const d of duels.docs) await F.deleteDoc(d.ref).catch(() => {});
    // Amistats i xats privats: s'esborren (també els missatges)
    const amis = await F.getDocs(F.query(F.collection(db, "amistats"), F.where("users", "array-contains", uid), F.limit(500)));
    for (const a of amis.docs) await Online.amics.remove(a.id).catch(() => {});
    // Campanyes contra amics: se'n surt (i, si n'era l'únic jugador, s'esborra)
    const camps = await F.getDocs(F.query(F.collection(db, "campanyes"), F.where("players", "array-contains", uid), F.limit(200)));
    // (també els meus missatges del xat; si la partida ja ha començat, el seient queda, però sense nom ni foto)
    for (const c of camps.docs) {
      const x = c.data();
      const mine = await F.getDocs(F.query(F.collection(db, "campanyes", c.id, "xat"), F.where("from", "==", uid), F.limit(500))).catch(() => null);
      for (const m of mine?.docs || []) await F.deleteDoc(m.ref).catch(() => {});
      await (x.players.length <= 1 ? F.deleteDoc(c.ref)
        : x.status === "lobby" ? F.updateDoc(c.ref, { players: F.arrayRemove(uid), [`seats.${uid}`]: F.deleteField(), [`turn.${uid}`]: F.deleteField() })
        : F.updateDoc(c.ref, { [`seats.${uid}.name`]: "Jugador", [`seats.${uid}.photo`]: "" })).catch(() => {});
    }
    // Sales de trucada: se'n surt (o s'esborra, si n'era l'amfitrió)
    const calls = await F.getDocs(F.query(F.collection(db, "trucades"), F.where("players", "array-contains", uid), F.limit(100)));
    for (const c of calls.docs) await (c.data().host === uid || c.data().players.length <= 1 ? F.deleteDoc(c.ref) : F.updateDoc(c.ref, { players: F.arrayRemove(uid), [`names.${uid}`]: F.deleteField() })).catch(() => {});
    // Debats entre amics: igual
    const debs = await F.getDocs(F.query(F.collection(db, "debats"), F.where("players", "array-contains", uid), F.limit(200)));
    for (const c of debs.docs) {
      const x = c.data();
      await (x.host === uid || x.players.length <= 1 ? F.deleteDoc(c.ref)
        : x.status === "lobby" ? F.updateDoc(c.ref, { players: F.arrayRemove(uid), [`seats.${uid}`]: F.deleteField() })
        : F.updateDoc(c.ref, { [`seats.${uid}.name`]: "Jugador" })).catch(() => {});
    }
    const leagues = await F.getDocs(F.query(F.collection(db, "leagues"), F.where("members", "array-contains", uid), F.limit(100)));
    for (const l of leagues.docs) await F.updateDoc(l.ref, { members: F.arrayRemove(uid) }).catch(() => {});
    if (Online.profile?.handle) await F.deleteDoc(F.doc(db, "usernames", handleKey(Online.profile.handle))).catch(() => {});
    await F.deleteDoc(F.doc(db, "pron", uid)).catch(() => {});
    await F.deleteDoc(F.doc(db, "porra", uid)).catch(() => {});
    await F.deleteDoc(F.doc(db, "users", uid));
    try {
      await A.deleteUser(auth.currentUser);
    } catch (e) {
      if (e.code !== "auth/requires-recent-login") throw e;
      await A.reauthenticateWithPopup(auth.currentUser, new A.GoogleAuthProvider());
      await A.deleteUser(auth.currentUser);
    }
  } catch (e) {
    console.warn(e);
    toast("No se ha podido completar la eliminación. Vuelve a intentarlo o escribe a la dirección de contacto.");
    return;
  }
  cacheUser(null);
  synced = false;
  Online.user = null;
  Online.profile = null;
  renderAccountBtn();
  refreshView();
  toast("La cuenta se ha eliminado.");
}

async function renderLeaderboard(box = $("#leaderboard-box"), inTab = false) {
  if (!box || !ready || !Online.user) return;
  box.innerHTML = `${inTab ? `<p class="muted">Quién ha acumulado más experiencia jugando a todos los juegos.</p>` : `<h2 class="section-title sm">Ranking</h2>`}<div class="lb"><p class="muted">Cargando…</p></div>`;
  const snap = await safe(() => F.getDocs(F.query(F.collection(db, "users"), F.orderBy("xp", "desc"), F.limit(20))));
  if (!snap) return;
  const rows = snap.docs.map((d, i) => {
    const u = d.data();
    const lvl = LEVELS[Math.min(LEVELS.length - 1, (u.level || 1) - 1)].name;
    return `<div class="lb-row ${d.id === Online.user.uid ? "me" : ""}" data-user="${d.id}" tabindex="0">
      <b class="lb-pos">${i + 1}</b>${avatar(u, 36)}
      <span class="lb-name">${esc(u.name || "Jugador")}<small>${lvl}${typeof shopTitle === "function" && shopTitle(u.title) ? ` · ${esc(shopTitle(u.title))}` : ""}</small></span>
      <strong>${fmt(u.xp || 0)} XP</strong>
    </div>`;
  }).join("");
  $(".lb", box).innerHTML = rows || `<p class="muted">Todavía no hay nadie en el ranking.</p>`;
}

const googleIcon = () => `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

// ---------- Duels ----------
function closeRoom() {
  roomUnsub?.();
  roomUnsub = null;
}
window.addEventListener("hashchange", () => {
  if (currentView() !== "duel") closeRoom();
});

function renderDuel(code) {
  closeRoom();
  const root = $("#duel-root");
  if (authLoading) {
    root.innerHTML = `<div class="card"><p class="muted">Cargando…</p></div>`;
    return;
  }
  if (!ready) {
    root.innerHTML = `<div class="card online-off">
      <div class="gc-icon" style="--c:var(--blue)">${duelIcon()}</div>
      <h3>Los duelos llegan pronto</h3>
      <p>${configured ? "Ahora mismo no podemos conectar con el servidor. Vuelve a intentarlo más tarde." : "Podrás retar a tus amigos a un duelo de 10 preguntas en tiempo real, con las mismas preguntas para los dos."}</p>
    </div>`;
    return;
  }
  if (!Online.user) {
    if (code) sessionStorage.setItem("pendingDuel", code.toUpperCase());
    root.innerHTML = `<div class="card online-off">
      <div class="gc-icon" style="--c:var(--blue)">${duelIcon()}</div>
      <h3>${code ? "¡Te han retado a un duelo!" : "Reta a tus amigos"}</h3>
      <p>Inicia sesión con Google para jugar duelos 1 vs 1: 10 preguntas, las mismas para los dos, y veréis la puntuación del otro en directo.</p>
      <button class="btn google-btn lg" data-signin>${googleIcon()} Continúa con Google</button>${legalNote()}
    </div>`;
    $("[data-signin]", root).addEventListener("click", signIn);
    return;
  }
  if (code) return renderRoom(code.toUpperCase());
  renderLobby();
}

function duelIcon() {
  return icon(`<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M9.5 6.5L18 3h3v3l-3.5 8.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>`);
}

// ---------- Reptes (pestanya Amics → Reptes): les teves partides i els reptes nous ----------
function renderLobby() {
  const root = $("#duel-root");
  const camp = typeof simAmicsOn === "function" && simAmicsOn(), deb = typeof dbmOn === "function" && dbmOn();
  const opt = (attr, ico, t, d) => `<${attr.startsWith("href") ? "a" : "button type=\"button\""} class="rp-opt" ${attr}><span class="rp-ico" aria-hidden="true">${ico}</span><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true">›</i></${attr.startsWith("href") ? "a" : "button"}>`;
  root.innerHTML = `<div class="rp">
    <section class="card rp-games"><h2 class="amx-h">Tus partidas</h2><ul class="rp-list" data-games><li class="rp-empty">Cargando…</li></ul></section>
    <aside class="rp-side">
      <section class="card rp-new"><h2 class="amx-h">Nuevo reto</h2>
        ${opt("data-create", "⚔️", "Duelo de preguntas", "1 contra 1: 10 preguntas en directo, con chat e iconos")}
        ${opt("data-create-sim", "🗳️", "Duelo de campaña", "El mismo partido para los dos: gana quien saque más escaños")}
        ${camp ? opt("href=\"#simulador/amics\"", "👥", "Campaña contra amigos", "De 2 a 4 jugadores, con pactos y legislatura") : ""}
        ${deb ? opt("href=\"#simulador/debat-amics\"", "🎙️", "Debate entre amigos", "En el plató en 3D, de 2 a 4 candidatos") : ""}
        <p class="amx-tip">💡 Para retar a un amigo concreto, hazlo desde <a href="#amics">Chats</a>: le llega la invitación al chat.</p>
      </section>
      <section class="card rp-join"><h2 class="amx-h">¿Tienes un código?</h2>
        <form class="join-form" data-join><input type="text" maxlength="6" placeholder="CÓDIGO" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código del reto"><button class="btn" type="submit">Entra</button></form>
        <small class="amx-tip">Sirve para duelos, campañas y debates.</small>
      </section>
    </aside>
  </div>`;
  $("[data-create]", root).addEventListener("click", () => createDuel());
  $("[data-create-sim]", root).addEventListener("click", () => createDuel(null, null, "sim"));
  $("[data-join]", root).addEventListener("submit", (e) => {
    e.preventDefault();
    const c = $("input", e.target).value.trim().toUpperCase();
    if (c.length === 6) joinAnyCode(c);
    else toast("El código tiene 6 caracteres");
  });
  loadMyGames();
}
// Un codi qualsevol: duel, campanya contra amics o debat entre amics
async function joinAnyCode(c) {
  const ex = async (col) => (await safe(() => F.getDoc(F.doc(db, col, c))))?.exists();
  if (await ex("duels")) return joinDuel(c);
  if (await ex("campanyes")) { location.hash = `#simulador/amics-${c}`; return; }
  if (await ex("debats")) { location.hash = `#simulador/debat-amics-${c}`; return; }
  toast("No hay ningún reto con este código");
}
// Les teves partides: duels, campanyes i debats que encara no s'han acabat primer, i després els acabats
async function loadMyGames() {
  const list = $("[data-games]");
  const uid = Online.user.uid;
  const q = (col) => safe(() => F.getDocs(F.query(F.collection(db, col), F.where("players", "array-contains", uid), F.limit(30))));
  const [ds, cs, bs] = await Promise.all([q("duels"), q("campanyes"), q("debats")]);
  if (!list?.isConnected) return;
  const t = (x) => x.createdAt?.seconds || 0;
  const rows = [];
  (ds?.docs || []).map((d) => d.data()).forEach((d) => {
    const rival = d.host?.uid === uid ? d.guest : d.host;
    const mine = d[`p_${uid}`] || fresh(), theirs = rival ? d[`p_${rival.uid}`] || fresh() : null;
    let label = "Esperando rival", cls = "wait", live = true;
    if (d.status !== "waiting") {
      if (mine.done && theirs?.done) {
        live = false;
        label = mine.score > theirs.score ? "Victoria" : mine.score < theirs.score ? "Derrota" : "Empate";
        cls = mine.score > theirs.score ? "win" : mine.score < theirs.score ? "lose" : "tie";
      } else { label = mine.done ? "Esperando al rival" : "Te toca"; cls = mine.done ? "wait" : "live"; }
    }
    rows.push({ t: t(d), live, html: `<li><a class="rp-row" href="#duel/${d.code}">${avatar(rival || { name: "?" }, 40)}<span class="amx-mid"><b>${d.kind === "sim" ? "🗳️ Duelo de campaña" : "⚔️ Duelo"} · ${rival ? esc(rival.name) : "sin rival todavía"}</b><small>${theirs ? `${fmt(mine.score)} – ${fmt(theirs.score)} · ` : ""}Codi ${d.code}</small></span><span class="dr-tag ${cls}">${label}</span></a></li>` });
  });
  (cs?.docs || []).map((d) => d.data()).forEach((d) => {
    const live = d.status !== "done", names = d.players.filter((u) => u !== uid).map((u) => d.seats?.[u]?.name).filter(Boolean);
    const st = d.status === "lobby" ? "En la sala" : !live ? "Terminada" : d.leg && !d.leg.end ? "Legislatura" : d.neg && !d.neg.result ? "Negociación" : `Día ${Math.min(d.day, 6)}`;
    rows.push({ t: t(d), live, html: `<li><a class="rp-row" href="#simulador/amics-${d.code}"><span class="rp-big" aria-hidden="true">👥</span><span class="amx-mid"><b>Campaña · ${esc(names.join(", ") || "esperando jugadores")}</b><small>Código ${d.code}</small></span><span class="dr-tag ${live ? "live" : "tie"}">${st}</span></a></li>` });
  });
  (bs?.docs || []).map((d) => d.data()).forEach((d) => {
    const live = d.status !== "done", names = d.players.filter((u) => u !== uid).map((u) => d.seats?.[u]?.name).filter(Boolean);
    rows.push({ t: t(d), live, html: `<li><a class="rp-row" href="#simulador/debat-amics-${d.code}"><span class="rp-big" aria-hidden="true">🎙️</span><span class="amx-mid"><b>Debate · ${esc(names.join(", ") || "esperando candidatos")}</b><small>Código ${d.code}</small></span><span class="dr-tag ${live ? "live" : "tie"}">${d.status === "lobby" ? "En la sala" : live ? "En juego" : "Terminado"}</span></a></li>` });
  });
  rows.sort((a, b) => (b.live - a.live) || b.t - a.t);
  const n = rows.filter((r) => r.live).length;
  $$("[data-rp-tab]").forEach((tb) => { tb.dataset.n = n || ""; });
  list.innerHTML = rows.length ? rows.slice(0, 20).map((r) => r.html).join("") : `<li class="rp-empty">Todavía no tienes ninguna partida. Crea un reto o, desde <a href="#amics">Chats</a>, reta a un amigo.</li>`;
}

async function createDuel(fromCode = null, prevData = null, kind = prevData?.kind || "quiz", go = true) {
  const uid = Online.user.uid;
  const code = genCode();
  const ok = await safe(() => F.setDoc(F.doc(db, "duels", code), {
    code, kind, createdAt: F.serverTimestamp(), status: "waiting",
    seed: Math.floor(Math.random() * 2 ** 31),
    players: [uid], host: me(), guest: null,
    [`p_${uid}`]: fresh(),
  }), "No se ha podido crear el duelo");
  if (ok !== null) {
    if (fromCode && prevData) {
      patchMyDuel(F.doc(db, "duels", fromCode), uid, prevData, { rematch: code }).catch(() => {});
    }
    if (go) location.hash = `#duel/${code}`;
    return code;
  }
  return null;
}

async function requestRematch(code) {
  const uid = Online.user.uid;
  const snap = await safe(() => F.getDoc(F.doc(db, "duels", code)));
  const d = snap?.data();
  if (!d) return;
  const rival = d.host.uid === uid ? d.guest : d.host;
  const theirs = rival && d[`p_${rival.uid}`];
  if (theirs?.rematch) return joinDuel(theirs.rematch);
  const mine = d[`p_${uid}`]?.rematch;
  if (mine) { location.hash = `#duel/${mine}`; return; }
  createDuel(code, d);
}

async function joinDuel(code) {
  const uid = Online.user.uid;
  const ref = F.doc(db, "duels", code);
  const snap = await safe(() => F.getDoc(ref));
  if (!snap) return;
  if (!snap.exists()) return toast("No existe ningún duelo con este código");
  const d = snap.data();
  if (d.players.includes(uid)) { location.hash = `#duel/${code}`; return; }
  if (d.guest) return toast("Este duelo ya está completo");
  const ok = await safe(() => F.updateDoc(ref, { guest: me(), players: F.arrayUnion(uid), status: "playing", [`p_${uid}`]: fresh() }), "No te has podido unir al duelo");
  if (ok !== null) {
    if (location.hash === `#duel/${code}`) renderRoom(code);
    else location.hash = `#duel/${code}`;
  }
}

// Estat propi autoritari en local: els instantànies del servidor poden arribar endarrerides
// i no han de desfer escriptures anteriors (p. ex. una tria de pregunta).
const localProg = {};
function patchMyDuel(ref, uid, dataObj, patch) {
  const field = `p_${uid}`;
  const key = ref.id + field;
  const cur = localProg[key] || (dataObj && dataObj[field]) || fresh();
  const next = { ...fresh(), ...cur, ...patch };
  localProg[key] = next;
  if (dataObj) dataObj[field] = next;
  return F.updateDoc(ref, { [field]: next });
}

// ---------- Xat i icones en viu per als duels ----------
const DUEL_EMOTES = ["😂", "🔥", "😱", "👏", "💀", "🏛️", "🤔", "⚡"];
const DUEL_QUICK_MSGS = ["¡Buena suerte!", "¡Qué pregunta!", "¡Uf, difícil!", "¡Buena!", "¿Revancha?"];

function popEmoteBubble(player, emoji) {
  let layer = $("#duel-emote-layer");
  if (!layer) {
    layer = h(`<div id="duel-emote-layer" class="duel-emote-layer" aria-live="polite"></div>`);
    document.body.appendChild(layer);
  }
  const el = h(`<div class="duel-emote-pop">
    ${avatar(player, 34)}
    <span class="dep-name">${esc(firstName(player?.name))}</span>
    <span class="dep-ico">${esc(emoji)}</span>
  </div>`);
  layer.appendChild(el);
  const big = h(`<div class="duel-emote-big" aria-hidden="true">${esc(emoji)}</div>`);
  document.body.appendChild(big);
  setTimeout(() => big.remove(), 1900);
  Sfx.play("pick");
  setTimeout(() => el.remove(), 2600);
}

function mountDuelSocial(container, ref, uid) {
  const wrap = h(`<div class="card duel-social">
    <div class="ds-head">
      <span class="kicker">En directo con el rival</span>
      <div class="ds-emotes" role="group" aria-label="Envía un icono">
        ${DUEL_EMOTES.map((e) => `<button type="button" class="ds-emote-btn" data-emote="${e}" title="Envía ${e}">${e}</button>`).join("")}
      </div>
    </div>
    <div class="ds-quick">
      ${DUEL_QUICK_MSGS.map((m) => `<button type="button" class="ds-chip" data-qmsg="${esc(m)}">${esc(m)}</button>`).join("")}
    </div>
    <div class="ds-msgs" aria-live="polite"><p class="muted">Envía un icono o escribe a tu rival…</p></div>
    <form class="ds-form" autocomplete="off">
      <input type="text" maxlength="120" placeholder="Escribe un mensaje al rival…" aria-label="Mensaje">
      <button class="btn primary" type="submit">Envía</button>
    </form>
  </div>`);
  container.appendChild(wrap);

  let latestData = null;
  const seenEmotes = {};
  let lastRivalMsgT = 0;
  let initialized = false;

  const myField = `p_${uid}`;

  async function sendEmote(emoji) {
    const t = Date.now();
    seenEmotes[uid] = t;
    popEmoteBubble(me(), emoji);
    if (!latestData) return;
    patchMyDuel(ref, uid, latestData, { emote: { e: emoji, t } }).catch(() => {});
  }

  async function sendMsg(text) {
    const clean = text.trim().slice(0, 120);
    if (!clean || !latestData) return;
    const prev = ((localProg[ref.id + myField] || latestData[myField])?.msgs || []).slice(-24);
    const nextMsgs = [...prev, { m: clean, t: Date.now() }];
    patchMyDuel(ref, uid, latestData, { msgs: nextMsgs }).catch(() => {});
  }

  $$("[data-emote]", wrap).forEach((b) => b.addEventListener("click", () => sendEmote(b.dataset.emote)));
  $$("[data-qmsg]", wrap).forEach((b) => b.addEventListener("click", () => sendMsg(b.dataset.qmsg)));
  $(".ds-form", wrap).addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = $("input", e.target);
    if (!inp.value.trim()) return;
    sendMsg(inp.value);
    inp.value = "";
  });

  function update(d) {
    latestData = d;
    const players = [d.host, d.guest].filter(Boolean);
    const now = Date.now();

    players.forEach((p) => {
      const em = d[`p_${p.uid}`]?.emote;
      if (!em || !em.t) return;
      if (!initialized) {
        seenEmotes[p.uid] = em.t;
      } else if (em.t > (seenEmotes[p.uid] || 0) && now - em.t < 15000) {
        seenEmotes[p.uid] = em.t;
        popEmoteBubble(p, em.e);
      }
    });

    const allMsgs = [];
    players.forEach((p) => {
      const list = d[`p_${p.uid}`]?.msgs || [];
      list.forEach((item) => {
        if (item && item.m) allMsgs.push({ ...item, user: p, isMe: p.uid === uid });
      });
    });
    allMsgs.sort((a, b) => a.t - b.t);

    const rivalMsgs = allMsgs.filter((x) => !x.isMe);
    const newestRival = rivalMsgs[rivalMsgs.length - 1];
    if (!initialized) {
      if (newestRival) lastRivalMsgT = newestRival.t;
    } else if (newestRival && newestRival.t > lastRivalMsgT) {
      lastRivalMsgT = newestRival.t;
      Sfx.play("pick");
      if (currentView() === "joc") {
        toast(`💬 ${firstName(newestRival.user.name)}: ${newestRival.m}`);
      }
    }
    initialized = true;

    const msgBox = $(".ds-msgs", wrap);
    if (!allMsgs.length) {
      msgBox.innerHTML = `<p class="muted">Envía un icono o escribe a tu rival…</p>`;
    } else {
      msgBox.innerHTML = allMsgs.slice(-30).map((x) => `
        <div class="ds-msg ${x.isMe ? "me" : "them"}">
          ${avatar(x.user, 24)}
          <div class="ds-bubble"><b>${esc(firstName(x.user.name))}</b><span>${esc(x.m)}</span></div>
        </div>`).join("");
      msgBox.scrollTop = msgBox.scrollHeight;
    }
  }

  return { update, wrap };
}

function dotsRow(res = [], total = DUEL_LEN) {
  return `<div class="duel-mini-dots">${Array.from({ length: total }, (_, i) => {
    const v = res[i];
    return `<i class="${v === true ? "ok" : v === false ? "ko" : ""}"></i>`;
  }).join("")}</div>`;
}

function liveBarHtml(d, uid) {
  const meP = d.host.uid === uid ? d.host : d.guest || me();
  const rival = d.host.uid === uid ? d.guest : d.host;
  const side = (p, cls) => {
    const pr = (p && d[`p_${p.uid}`]) || fresh();
    const pk = (pr.picks || []).length;
    const sub = !p ? "Esperando a que entre…" : pr.done ? `Terminado · ${pr.hits}/${DUEL_LEN}` : pr.i > 0 ? `Pregunta ${Math.min(pr.i + 1, DUEL_LEN)}/${DUEL_LEN}` : pk >= 5 ? "Elección hecha" : `Eligiendo (${pk}/5)`;
    return `<div class="dlb-side ${cls}" ${p?.uid ? `data-user="${p.uid}"` : ""}>
      ${avatar(p || { name: "?" }, 38)}
      <div class="dlb-info">
        <b><span>${p ? esc(cls === "me" ? "Tú" : firstName(p.name)) : "Rival"}</span><span class="dlb-pts">${fmt(pr.score)}</span></b>
        ${dotsRow(pr.res, DUEL_LEN)}
        <small class="dlb-sub">${sub}</small>
      </div>
    </div>`;
  };
  return `${side(meP, "me")}<span class="dlb-vs">VS</span>${side(rival, "them")}`;
}

// Les 10 preguntes d'un jugador amb el resultat de cadascuna (per al resum final)
function duelRecap(d, uid) {
  const isHost = d.host.uid === uid;
  const rival = isHost ? d.guest : d.host;
  const mine = d[`p_${uid}`] || fresh(), theirs = (rival && d[`p_${rival.uid}`]) || fresh();
  if ((mine.picks || []).length < 5) return [];
  return buildPlayerRounds(d.seed, isHost, mine.picks, theirs.picks, firstName(rival?.name)).map((r, i) => ({
    ok: mine.res?.[i], q: r.recapQ, a: r.recapA, origin: r.origin,
  }));
}

function recapListHtml(items, rivalName) {
  if (!items.length) return "";
  return `<div class="duel-qlist">
    <p class="kicker">Tus 10 preguntas</p>
    ${items.map((x, i) => `<div class="dq ${x.ok === true ? "ok" : x.ok === false ? "ko" : ""}">
      <span class="dq-n">${i + 1}</span>
      <div><b>${esc(x.q)}</b><small>${x.origin === "mine" ? "🎯 Elegida por ti" : `💣 Enviada por ${esc(rivalName)}`} · Respuesta: ${esc(x.a)}</small></div>
      <span class="dq-r">${x.ok === true ? "✓" : x.ok === false ? "✗" : "–"}</span>
    </div>`).join("")}
  </div>`;
}

function buildPlayerRounds(seed, isHost, myPicks, rivalPicks, rivalName) {
  const allPairs = duelPairs(seed);
  const myPairs = isHost ? allPairs.slice(0, 5) : allPairs.slice(5, 10);
  const rivalPairs = isHost ? allPairs.slice(5, 10) : allPairs.slice(0, 5);
  const rounds = [];
  for (let k = 0; k < 5; k++) {
    const mPick = myPicks?.[k] ?? 0;
    const rPick = rivalPicks?.[k] ?? 0;
    const kept = myPairs[k][mPick];
    const sent = rivalPairs[k][1 - rPick]; // La que el rival ha descartat i t'ha enviat a tu!
    rounds.push({
      ...kept,
      origin: "mine",
      label: `${kept.label} · <span class="q-origin mine">🎯 Elegida por ti</span>`,
    });
    rounds.push({
      ...sent,
      origin: "rival",
      label: `${sent.label} · <span class="q-origin rival">💣 Enviada por ${esc(rivalName)}</span>`,
    });
  }
  return rounds;
}

function renderRoom(code) {
  const root = $("#duel-root");
  root.innerHTML = `<div id="duel-room-main"><div class="card"><p class="muted">Cargando el duelo…</p></div></div><div id="duel-room-social"></div>`;
  const mainBox = $("#duel-room-main", root);
  const socialBox = $("#duel-room-social", root);
  const uid = Online.user.uid;
  const ref = F.doc(db, "duels", code);
  let social = null;

  roomUnsub = F.onSnapshot(ref, (snap) => {
    if (!snap.exists()) {
      mainBox.innerHTML = `<div class="card online-off"><h3>Este duelo no existe</h3><p>Revisa el código o crea uno nuevo.</p><a class="btn primary" href="#duel">Vuelve</a></div>`;
      socialBox.innerHTML = "";
      return;
    }
    const d = snap.data();
    const isPlayer = d.players.includes(uid);
    const rival = d.host.uid === uid ? d.guest : d.host;

    // Algú ha obert l'enllaç i encara hi ha lloc
    if (!isPlayer && !d.guest) {
      mainBox.innerHTML = `<div class="card online-off invite">
        <span data-user="${d.host.uid}">${avatar(d.host, 72)}</span>
        <h3>¡${esc(d.host.name)} te reta!</h3>
        <p>${d.kind === "sim" ? "Duelo de campaña: el mismo partido y el mismo país para los dos. Gana quien saque más escaños." : "Duelo 1 vs 1 de elección: ¡cada uno elige 5 preguntas para sí mismo y envía 5 al rival!"}</p>
        <button class="btn primary lg" data-accept>Acepta el reto</button>
      </div>`;
      $("[data-accept]", mainBox).addEventListener("click", () => joinDuel(code));
      return;
    }

    if (isPlayer && !social) {
      social = mountDuelSocial(socialBox, ref, uid);
    }
    social?.update(d);

    const prog = (p) => d[`p_${p.uid}`] || fresh();
    const myProg = isPlayer ? prog({ uid }) : null;
    const myPicksCount = (myProg?.picks || []).length;

    if (d.status === "waiting") {
      mainBox.innerHTML = `<div class="duel-live-bar card">${liveBarHtml(d, uid)}</div><div class="card waiting-room">
        <p class="kicker">Duelo creado</p>
        <h3>Envía este código a tu rival</h3>
        <div class="code-tiles">${[...code].map((c) => `<span>${c}</span>`).join("")}</div>
        <div class="row center">
          <button class="btn primary" data-copy>Copia el enlace</button>
          ${navigator.share ? `<button class="btn" data-share>Comparte</button>` : ""}
          ${isPlayer && myPicksCount < 5 && d.kind !== "sim" ? `<button class="btn" data-predraft>Ve eligiendo las 5 preguntas (${myPicksCount}/5)</button>` : ""}
        </div>
        ${d.kind === "sim" ? `<p class="waiting-dots">Esperando al rival<span>.</span><span>.</span><span>.</span></p><p class="muted">Puedes empezar la campaña ahora mismo: no hace falta jugar el duelo a la vez.</p>${isPlayer ? `<div class="row center"><button class="btn primary" data-simplay>Empieza la campaña</button></div>` : ""}` : myPicksCount >= 5 ? `<p class="synced">¡Ya has elegido tus 5 preguntas! Esperando a que entre el rival…</p>` : `<p class="waiting-dots">Esperando al rival<span>.</span><span>.</span><span>.</span></p>`}
      </div>`;
      $("[data-copy]", mainBox).addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(duelLink(code)); toast("Enlace copiado"); } catch { toast(duelLink(code)); }
      });
      $("[data-share]", mainBox)?.addEventListener("click", () => navigator.share({ title: "Política en Joc", text: "¡Te reto a un duelo de política! Código: " + code, url: duelLink(code) }).catch(() => {}));
      $("[data-predraft]", mainBox)?.addEventListener("click", () => startDuelGame(code, d));
      $("[data-simplay]", mainBox)?.addEventListener("click", () => simStartDuel(code, d, null));
      return;
    }

    // Marcador (en joc o acabat)
    const players = [d.host, d.guest].filter(Boolean);
    const allDone = players.length === 2 && players.every((p) => prog(p).done);
    const rivalProg = rival ? prog(rival) : null;
    let banner = "";
    if (allDone) {
      const [a, b] = players.map(prog);
      const winner = a.score === b.score ? null : a.score > b.score ? players[0] : players[1];
      banner = winner
        ? `<div class="duel-banner ${isPlayer ? (winner.uid === uid ? "win" : "lose") : ""}">${isPlayer ? (winner.uid === uid ? "¡Has ganado!" : `Gana ${esc(firstName(winner.name))}`) : `Gana ${esc(firstName(winner.name))}`}</div>`
        : `<div class="duel-banner tie">¡Empate!</div>`;
    }
    const rematchCode = rivalProg?.rematch || myProg?.rematch;
    mainBox.innerHTML = `<div class="card scoreboard">
      ${banner}
      <div class="sb-players">${players.map((p, k) => {
        const pr = prog(p);
        const pk = (pr.picks || []).length;
        const statusTxt = d.kind === "sim"
          ? (pr.done ? `Terminado · ${pr.hits} ${pr.hits === 1 ? "escaño" : "escaños"}` : pr.i > 0 ? `Haciendo campaña · día ${pr.i} de 6` : "Todavía no ha empezado")
          : pr.done
          ? `Terminado · ${pr.hits}/${DUEL_LEN} aciertos`
          : pr.i > 0
            ? `Pregunta ${pr.i}/${DUEL_LEN} · ${pr.hits} aciertos`
            : pk >= 5
              ? "5/5 preguntas elegidas · ¡Listo!"
              : `Eligiendo preguntas (${pk}/5)…`;
        return `${k === 1 ? `<span class="sb-vs">VS</span>` : ""}
        <div class="sb-player ${p.uid === uid ? "me" : ""}" data-user="${p.uid}">
          ${avatar(p, 64)}
          <b>${esc(firstName(p.name))}${p.uid === uid ? " (tú)" : ""}</b>
          <strong>${fmt(pr.score)}</strong>
          <div class="sb-bar"><div style="width:${(pr.i / (d.kind === "sim" ? 6 : DUEL_LEN)) * 100}%"></div></div>
          ${d.kind === "sim" ? "" : dotsRow(pr.res, DUEL_LEN)}
          <small>${statusTxt}</small>
        </div>`;
      }).join("")}</div>
      ${rivalProg?.rematch ? `<div class="rematch-alert"><b>🔥 ¡${esc(firstName(rival.name))} te pide la revancha!</b><button class="btn primary" data-go-rematch="${esc(rivalProg.rematch)}">Acepta la revancha →</button></div>` : ""}
      <div class="row center">
        ${isPlayer && !myProg.done && d.kind === "sim" ? `<button class="btn primary lg" data-simplay>${myProg.i ? "Sigue la campaña" : "Empieza la campaña"}</button>` : ""}
        ${isPlayer && !myProg.done && d.kind !== "sim" ? `<button class="btn primary lg" data-play>${myPicksCount < 5 ? (myPicksCount ? `Continúa la elección (${myPicksCount}/5)` : "Elige las preguntas y juega") : (myProg.i ? "Continúa la partida" : "Juega ahora")}</button>` : ""}
        ${allDone && isPlayer && !rematchCode ? `<button class="btn primary lg" data-rematch>Pide la revancha</button>` : ""}
        ${myProg?.rematch && !rivalProg?.rematch ? `<a class="btn primary lg" href="#duel/${esc(myProg.rematch)}">Ve a la sala de la revancha →</a>` : ""}
        <a class="btn lg" href="#duel">Todos los duelos</a>
      </div>
      ${isPlayer && myProg.done && d.kind !== "sim" ? recapListHtml(duelRecap(d, uid), firstName(rival?.name)) : ""}
      ${isPlayer && myProg.done && !allDone ? `<p class="waiting-dots">Esperando a que ${esc(firstName(rival?.name))} termine<span>.</span><span>.</span><span>.</span></p>` : ""}
    </div>`;
    $("[data-play]", mainBox)?.addEventListener("click", () => startDuelGame(code, d));
    $("[data-simplay]", mainBox)?.addEventListener("click", () => simStartDuel(code, d, rival?.name));
    $("[data-rematch]", mainBox)?.addEventListener("click", () => requestRematch(code));
    $("[data-go-rematch]", mainBox)?.addEventListener("click", (e) => joinDuel(e.currentTarget.dataset.goRematch));
  }, () => {
    mainBox.innerHTML = `<div class="card online-off"><h3>No se puede abrir el duelo</h3><p>Comprueba la conexión y vuelve a intentarlo.</p></div>`;
  });
}

function startDuelGame(code, data) {
  const uid = Online.user.uid;
  const isHost = data.host.uid === uid;
  const id = `duel-${code}`;
  const game = {
    id, kicker: `Duelo 1 vs 1`, title: "Duelo de Elección", color: "#3554ff",
    autostart: true, noReplay: true, backHref: `#duel/${code}`, backLabel: "Vuelve al duelo",
    start(ctx) {
      const ref = F.doc(db, "duels", code);
      const field = `p_${uid}`;
      let liveData = data;
      let rival = isHost ? liveData.guest : liveData.host;
      let myPicks = [...(liveData[field]?.picks || [])];
      let lastHits = 0, finished = null, questionsStarted = false, waitingForRival = false;

      // Estructura fixa: marcador 1 vs 1 en viu a dalt + escenari al mig + xat i icones a sota
      ctx.body.innerHTML = `
        <div class="duel-live-bar card" id="duel-live-bar"></div>
        <div id="duel-stage-inner"></div>
        <div id="duel-game-social"></div>`;
      const liveBar = $("#duel-live-bar", ctx.body);
      const stageInner = $("#duel-stage-inner", ctx.body);
      const socialContainer = $("#duel-game-social", ctx.body);
      const social = mountDuelSocial(socialContainer, ref, uid);

      function renderLiveBar() {
        liveBar.innerHTML = liveBarHtml(liveData, uid);
      }

      renderLiveBar();
      social.update(liveData);

      ctx.onCleanup(F.onSnapshot(ref, (snap) => {
        if (!snap.exists()) return;
        const prevRival = rival ? (liveData[`p_${rival.uid}`] || fresh()) : null;
        liveData = snap.data();
        rival = isHost ? liveData.guest : liveData.host;
        const o = rival ? (liveData[`p_${rival.uid}`] || fresh()) : null;

        // Avisos en viu quan el rival avança o respon
        if (prevRival && o && o.i > (prevRival.i || 0)) {
          const lastOk = o.res?.[o.i - 1];
          const rName = firstName(rival?.name);
          if (lastOk === true) toast(`⚡ ¡${rName} ha acertado la pregunta ${o.i}! (${fmt(o.score)} pts)`);
          else if (lastOk === false) toast(`💥 ¡${rName} ha fallado la pregunta ${o.i}!`);
        }

        renderLiveBar();
        social.update(liveData);

        if (waitingForRival && !questionsStarted && o && (o.picks || []).length >= 5) {
          waitingForRival = false;
          beginQuestions();
        } else if (waitingForRival && !questionsStarted) {
          renderWaitingForRivalPicks();
        }
        if (finished && o?.done) settle(liveData, o);
      }));

      // Fase 1: Escollir les 5 parelles (1 per a tu, 1 per al rival)
      const allPairs = duelPairs(liveData.seed);
      const myPairs = isHost ? allPairs.slice(0, 5) : allPairs.slice(5, 10);

      if (myPicks.length < 5) {
        renderDraftStep();
      } else {
        afterMyDraft();
      }

      function renderDraftStep() {
        const k = myPicks.length;
        if (k >= 5) return afterMyDraft();
        const [cardA, cardB] = myPairs[k];
        const rName = rival ? firstName(rival.name) : "tu rival";
        ctx.hud([["d", "Elección", `${k + 1}/5`]]);
        stageInner.innerHTML = "";
        const el = h(`<div class="card draft-stage">
          <div class="draft-head">
            <span class="draft-step-badge">Pareja ${k + 1} de 5</span>
            <h3>¿Qué pregunta te quedas para ti?</h3>
            <p class="muted">Toca la que quieras responder tú. <b>¡La otra se enviará directamente a ${esc(rName)}!</b></p>
          </div>
          <div class="draft-pair">
            <button type="button" class="draft-card" data-pick="0">
              <span class="dc-cat">${esc(cardA.catBadge)}</span>
              <p class="dc-preview">${esc(cardA.preview)}</p>
              <span class="dc-cta">✓ Me la quedo para mí</span>
              <small class="dc-sub">La otra va para ${esc(rName)}</small>
            </button>
            <div class="draft-or">O</div>
            <button type="button" class="draft-card" data-pick="1">
              <span class="dc-cat">${esc(cardB.catBadge)}</span>
              <p class="dc-preview">${esc(cardB.preview)}</p>
              <span class="dc-cta">✓ Me la quedo para mí</span>
              <small class="dc-sub">La otra va para ${esc(rName)}</small>
            </button>
          </div>
        </div>`);
        stageInner.appendChild(el);

        let picked = false;
        const draftTimer = questionTimer(ctx, $(".draft-head", el), 10, () => {
          toast("Tiempo agotado: se ha elegido al azar");
          choose(Math.random() < 0.5 ? 0 : 1);
        });
        $$("[data-pick]", el).forEach((btn) => btn.addEventListener("click", () => choose(Number(btn.dataset.pick))));
        function choose(choice) {
          if (picked) return;
          picked = true;
          draftTimer.stop();
          const btn = $(`[data-pick="${choice}"]`, el);
          const otherBtn = $(`[data-pick="${1 - choice}"]`, el);
          btn.classList.add("chosen-mine");
          $(".dc-cta", btn).textContent = "✓ PARA TI";
          otherBtn.classList.add("chosen-rival");
          $(".dc-cta", otherBtn).textContent = `↗ ENVIADA A ${rName.toUpperCase()}`;
          Sfx.play("pick");

          myPicks.push(choice);
          patchMyDuel(ref, uid, liveData, { picks: [...myPicks] }).catch(() => {});
          ctx.after(650, renderDraftStep);
        }
      }

      function afterMyDraft() {
        const o = rival ? (liveData[`p_${rival.uid}`] || fresh()) : null;
        if (o && (o.picks || []).length >= 5) {
          beginQuestions();
        } else {
          waitingForRival = true;
          renderWaitingForRivalPicks();
        }
      }

      function renderWaitingForRivalPicks() {
        const o = rival ? (liveData[`p_${rival.uid}`] || fresh()) : null;
        const rName = rival ? firstName(rival.name) : null;
        const rPicks = (o?.picks || []).length;
        ctx.hud([["d", "Elección", "5/5"]]);
        stageInner.innerHTML = `<div class="card waiting-room">
          <p class="kicker">Elección completada (5/5)</p>
          <h3>¡Ya has elegido tus 5 preguntas y las 5 para el rival!</h3>
          ${rName
            ? `<p class="waiting-dots">Esperando a que <b>${esc(rName)}</b> termine de escoger las suyas (${rPicks}/5)<span>.</span><span>.</span><span>.</span></p>
               <p class="muted">En cuanto termine de elegir empezará solo, o puedes empezar ya tus preguntas.</p>
               <div class="row center">
                 <button class="btn primary lg" data-start-now>Empieza ya las preguntas →</button>
                 <a class="btn lg" href="#duel/${code}">Vuelve a la sala</a>
               </div>`
            : `<p class="waiting-dots">Esperando a que tu rival se una al duelo<span>.</span><span>.</span><span>.</span></p>
               <a class="btn lg" href="#duel/${code}">Vuelve a la sala del duelo</a>`}
        </div>`;
        $("[data-start-now]", stageInner)?.addEventListener("click", () => {
          waitingForRival = false;
          beginQuestions();
        });
      }

      function beginQuestions() {
        if (questionsStarted) return;
        questionsStarted = true;
        const o = rival ? (liveData[`p_${rival.uid}`] || fresh()) : fresh();
        const rName = firstName(rival?.name);
        const rounds = buildPlayerRounds(liveData.seed, isHost, myPicks, o.picks, rName);
        const subCtx = { ...ctx, body: stageInner };
        const myRes = [];

        subCtx.countIn(() => {
          runChoiceRounds(subCtx, rounds, {
            timer: 15, lifelines: false,
            points: (left, timer) => 100 + Math.round((60 * left) / timer),
            onAnswer: ({ index, correct, score, hits }) => {
              lastHits = hits;
              myRes[index] = correct;
              patchMyDuel(ref, uid, liveData, {
                i: index + 1,
                score,
                hits,
                res: [...myRes],
                done: false,
              }).catch(() => {});
              renderLiveBar();
            },
            onFinish: async (res) => {
              finished = res;
              await safe(() => patchMyDuel(ref, uid, liveData, {
                i: DUEL_LEN,
                score: res.score,
                hits: lastHits,
                res: [...myRes],
                done: true,
              }));
              stageInner.innerHTML = `<div class="card waiting-room">
                <p class="kicker">Has terminado</p>
                <div class="result-score">${fmt(res.score)}</div>
                <p class="waiting-dots">Esperando a que ${esc(firstName(rival?.name))} termine<span>.</span><span>.</span><span>.</span></p>
                <a class="btn" href="#duel/${code}">Vuelve al duelo</a>
              </div>`;
              const snap = await safe(() => F.getDoc(ref));
              const d = snap?.data();
              const latestO = d && rival ? d[`p_${rival.uid}`] : null;
              if (latestO?.done) settle(d, latestO);
            },
          });
        });
      }

      let settled = false;
      function settle(d, o) {
        if (settled || !ctx.alive()) return;
        settled = true;
        if (d.status !== "done") F.updateDoc(ref, { status: "done" }).catch(() => {});
        const mine = finished.score, theirs = o.score;
        const outcome = mine > theirs ? "win" : mine < theirs ? "lose" : "tie";
        const xp = finished.xp + (outcome === "win" ? 60 : outcome === "tie" ? 25 : 10);
        Progress.record("duel", mine, xp);
        if (outcome === "win") Progress.unlock("duelista");
        const name = firstName(rival?.name);
        ctx.finish({
          ...finished, xp, noRecord: true,
          verdict: outcome === "win" ? `¡Has ganado a ${name}: ${fmt(mine)} a ${fmt(theirs)}!`
            : outcome === "lose" ? `${name} te ha ganado: ${fmt(theirs)} a ${fmt(mine)}.`
            : `Empate a ${fmt(mine)} puntos con ${name}.`,
          recap: [],
          extraHtml: `<div class="duel-live-bar card">${liveBarHtml(d, uid)}</div>
            <div class="rematch-slot"></div>
            <div class="row center"><button class="btn primary lg" data-rematch>Volver a jugar (Revancha)</button></div>
            ${recapListHtml(duelRecap(d, uid), name)}`,
          onShown(body) {
            $("[data-rematch]", body)?.addEventListener("click", () => requestRematch(code));
            // Continua escoltant: si el rival demana la revenja, avisa en directe
            closeRoom();
            let alerted = false;
            roomUnsub = F.onSnapshot(ref, (s2) => {
              const dd = s2.data();
              const r = dd && rival && dd[`p_${rival.uid}`];
              if (!r?.rematch || alerted || !document.body.contains(body)) return;
              alerted = true;
              Sfx.play("pick");
              toast(`🔥 ¡${name} te pide la revancha!`);
              const slot = $(".rematch-slot", body);
              if (slot) {
                slot.innerHTML = `<div class="rematch-alert"><b>🔥 ¡${esc(name)} te pide la revancha!</b><button class="btn primary" data-go>Acepta la revancha →</button></div>`;
                $("[data-go]", slot).addEventListener("click", () => joinDuel(r.rematch));
              }
            }, () => {});
          },
        });
      }
    },
  };
  DYNAMIC_GAMES.set(id, game);
  endSession();
  if (location.hash === `#joc/${id}`) route();
  else location.hash = `#joc/${id}`;
}

// ---------- Repte diari: rànquing mundial i lligues d'amics ----------
// dailies/{data}/entries/{uid}: { uid, name, photo, ms, hits, errors, createdAt } (només el primer intent)
// leagues/{codi}: { code, name, owner, members: [uid], createdAt }
const LEAGUE_LEN = 5;
let rankTab = "world";

// Al rànquing del dia hi va el millor temps de les 3 primeres partides (n = número de partida): el primer es crea i,
// si una partida posterior el millora, s'actualitza (les regles només deixen baixar el temps i fins a la 3a partida).
Online.submitDaily = async (key, { ms, hits, errors, n = 1, f = null, f1 = null }) => {
  // Sense nom d'usuari no es publica res (es fa en desar-lo)
  if (!ready || !Online.user || !Online.profile?.handle || n > 3) return;
  const ref = F.doc(db, "dailies", key, "entries", Online.user.uid);
  const snap = await safe(() => F.getDoc(ref), "No se ha podido publicar el tiempo");
  if (!snap) return;
  ms = Math.max(3000, Math.round(ms));
  if (!snap.exists()) {
    const base = { ...me(), ms, hits, errors, n, createdAt: F.serverTimestamp() };
    const fails = f || f1;
    if (Array.isArray(fails)) {
      try { await F.setDoc(ref, { ...base, f: fails.slice(0, 10), fd: true }); return; } catch { /* regles sense el camp f: es desa sense el detall */ }
    }
    return safe(() => F.setDoc(ref, base), "No se ha podido publicar el tiempo");
  }
  const cur = snap.data();
  if (ms >= cur.ms || n <= (cur.n || 1)) return;
  await safe(() => F.updateDoc(ref, { ms, hits, errors, n, t: F.serverTimestamp() }), "No se ha podido publicar el tiempo");
};

// Test d'actualitat: tests/{dia}/entries/{uid}: { uid, name, photo, hits, n, ms, sc, createdAt }. Només compta la primera
// partida. sc = (n - hits) · 3.600.000 + ms: primer qui encerta més i, amb els mateixos encerts, qui ho fa més ràpid.
Online.submitTest = async (key, { hits, n, ms }) => {
  if (!ready || !Online.user || !Online.profile?.handle) return;
  ms = Math.max(3000, Math.min(3599000, Math.round(ms)));
  const ref = F.doc(db, "tests", key, "entries", Online.user.uid);
  const snap = await safe(() => F.getDoc(ref), "No se ha podido publicar el resultado");
  if (!snap || snap.exists()) return;
  return safe(() => F.setDoc(ref, { ...me(), hits, n, ms, sc: (n - hits) * 3600000 + ms, createdAt: F.serverTimestamp() }), "No se ha podido publicar el resultado");
};
// Cada joc amb rànquing: on es desa, per quin camp s'ordena i com es pinta cada fila
const RANK_GAMES = {
  diari: { col: "dailies", by: "ms", href: "#joc/diari", name: "repte" },
  test: { col: "tests", by: "sc", href: "#joc/actualitat", name: "test" },
};
let rankGame = "diari";
async function worldTop(key, n = 50, g = RANK_GAMES.diari) {
  const snap = await safe(() => F.getDocs(F.query(F.collection(db, g.col, key, "entries"), F.orderBy(g.by, "asc"), F.limit(n))));
  return snap ? snap.docs.map((d) => d.data()) : null;
}
async function myPosition(key, g = RANK_GAMES.diari) {
  const mine = await safe(() => F.getDoc(F.doc(db, g.col, key, "entries", Online.user.uid)));
  if (!mine?.exists()) return null;
  const v = mine.data()[g.by];
  const c = await safe(() => F.getCountFromServer(F.query(F.collection(db, g.col, key, "entries"), F.where(g.by, "<", v))));
  return c ? c.data().count + 1 : null;
}
// Resultat del test, per a la pantalla final: posició, percentil i els 5 primers
Online.renderTestMini = async (box, key) => {
  if (!box || !ready) return;
  if (!Online.user) {
    box.innerHTML = `<div class="card account-card"><div class="ac-ico">🏆</div><div class="ac-body"><b>Entra en el ranking del test</b><p>Inicia sesión para publicar tu resultado y compararte con todo el mundo.</p></div><button class="btn google-btn" data-signin>${googleIcon()} Continúa con Google</button>${legalNote()}</div>`;
    $("[data-signin]", box).addEventListener("click", signIn);
    return;
  }
  await new Promise((r) => setTimeout(r, 900));
  const g = RANK_GAMES.test, top = await worldTop(key, 5, g), pos = await myPosition(key, g);
  if (!top) return;
  const total = await safe(() => F.getCountFromServer(F.collection(db, g.col, key, "entries")));
  const n = total?.data().count || 0, pct = pos && n >= 5 ? Math.round((100 * (n - pos)) / (n - 1)) : null;
  box.innerHTML = `${pct !== null ? `<div class="dsoc"><p class="dsoc-pct"><b>${pct} %</b><span>Has quedado por delante del ${pct} % de las ${fmt(n)} personas que han hecho el test hoy.</span></p></div>` : ""}
    <h4 class="section-title sm" style="margin-top:0">Ranking del test de hoy${pos ? ` · eres el #${fmt(pos)}` : ""}</h4>${testRows(top)}`;
};
Online.fillTestRank = async (key) => {
  const el = $("#th-rank");
  if (!el || !ready || !Online.user) return;
  const pos = await myPosition(key, RANK_GAMES.test);
  if (pos && $("#th-rank")) $("#th-rank").textContent = `#${fmt(pos)}`;
};

Online.fillDailyRank = async (key) => {
  if (!$("#dh-rank") || !ready || !Online.user || !dailyResult(key)) return;
  const pos = await myPosition(key);
  if (pos && $("#dh-rank")) $("#dh-rank").textContent = `#${fmt(pos)}`;
};

Online.renderDailyMini = async (box, key) => {
  if (!box || !ready) return;
  if (!Online.user) {
    box.innerHTML = `<div class="card account-card"><div class="ac-ico">🏆</div><div class="ac-body"><b>Entra en el ranking mundial</b><p>Inicia sesión para publicar tu tiempo y compararte con todo el mundo.</p></div><button class="btn google-btn" data-signin>${googleIcon()} Continúa con Google</button>${legalNote()}</div>`;
    $("[data-signin]", box).addEventListener("click", signIn);
    return;
  }
  // Donem un moment perquè s'hagi desat el temps
  await new Promise((r) => setTimeout(r, 900));
  const top = await worldTop(key, 5);
  const pos = await myPosition(key);
  if (!top) return;
  box.innerHTML = `<div class="dsoc" data-soc></div><h4 class="section-title sm" style="margin-top:0">Ranking mundial de hoy${pos ? ` · eres el #${fmt(pos)}` : ""}</h4>${rankRows(top, dailyTot(key))}`;
  const soc = $("[data-soc]", box), lines = [];
  const paint = () => { soc.innerHTML = lines.join(""); };
  // Percentil: quanta gent ha fet un temps pitjor
  const total = await safe(() => F.getCountFromServer(F.collection(db, "dailies", key, "entries")));
  const n = total?.data().count || 0;
  const pct = pos && n >= 5 ? Math.round((100 * (n - pos)) / (n - 1)) : null;
  (Online.dailySocial ||= {})[key] = { pct, n };
  if (pct !== null) lines.push(`<p class="dsoc-pct"><b>${pct} %</b><span>Has sido más rápido que el ${pct} % de las ${fmt(n)} personas que han hecho el reto hoy.</span></p>`);
  paint();
  // La prova que més gent ha fallat a la partida de tothom
  const hard = await dailyHardest(key);
  if (hard) {
    const it = dailyItems(key, 1)[hard.k];
    const mine = dailyResult(key)?.f1;
    const you = Array.isArray(mine) ? (mine.includes(hard.k) ? "Tú también la has fallado." : "¡Tú la has acertado!") : "";
    lines.push(`<div class="dsoc-hard"><small>La prueba más difícil de hoy</small><b>«${esc(String(it?.recapQ || "").slice(0, 120))}»</b><span>Solo la ha acertado el ${hard.pct} % de la gente. ${you}</span></div>`);
    paint();
  }
  // Posició a les lligues d'amics
  const leagues = (await myLeagues()).slice(0, 3);
  for (const lg of leagues) {
    const entries = await leagueEntries(lg, key);
    const i = entries.findIndex((e) => e.uid === Online.user.uid);
    if (i < 0) continue;
    lines.push(`<a class="dsoc-lg" href="#ranking"><span>🏆 ${esc(lg.name)}</span><b>#${i + 1}</b><small>de ${entries.length} ${entries.length === 1 ? "miembro" : "miembros"} que lo han hecho hoy</small></a>`);
    paint();
  }
};

// Prova més fallada del dia (comptadors al servidor, guardats 10 minuts en aquesta sessió). Cal un mínim de 10 partides.
async function dailyHardest(key) {
  const ck = `r29n-dhard-${key}`;
  try { const c = JSON.parse(sessionStorage.getItem(ck) || "null"); if (c && Date.now() - c.t < 6e5) return c.v; } catch { /* sense memòria */ }
  const col = F.collection(db, "dailies", key, "entries");
  const base = await safe(() => F.getCountFromServer(F.query(col, F.where("fd", "==", true))));
  const n = base?.data().count || 0;
  let v = null;
  if (n >= 10) {
    const counts = [];
    for (let k = 0; k < 10; k++) {
      const c = await safe(() => F.getCountFromServer(F.query(col, F.where("f", "array-contains", k))));
      counts.push(c?.data().count || 0);
    }
    const k = counts.indexOf(Math.max(...counts));
    if (counts[k] > 0) v = { k, pct: Math.round(100 * (1 - counts[k] / n)), n };
  }
  try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), v })); } catch { /* sense memòria */ }
  return v;
}

// ---------- Duel de campanya: el simulador informa del progrés i del resultat ----------
// Al duel, «i» és el dia de campanya i «score» i «hits» són els escons. Les regles de Firestore ja permeten que cada jugador actualitzi el seu camp p_<uid>.
Online.reportSimDuel = async (code, patch) => {
  if (!ready || !Online.user) return;
  const ref = F.doc(db, "duels", code);
  const snap = await safe(() => F.getDoc(ref));
  const d = snap?.data();
  if (!d || !d.players.includes(Online.user.uid)) return;
  await safe(() => patchMyDuel(ref, Online.user.uid, d, patch), "No se ha podido guardar el resultado del duelo");
};

// ---------- Amics: sol·licituds d'amistat i xat privat ----------
// amistats/{a_b} (uids ordenats): { users: [a, b], from, status: "pendent" | "ok", u: { uid: { name, photo } }, last, read }
// amistats/{a_b}/missatges/{id}: { from, t, ts }. Les pantalles són a amistat.js.
const amiId = (a, b) => [a, b].sort().join("_");
const amiRef = (id) => F.doc(db, "amistats", id);
const amiMe = () => { const m = me(); return { name: m.name, photo: m.photo || "" }; };
Online.amics = {
  ok: () => ready && !!Online.user,
  uid: () => Online.user?.uid,
  id: (other) => amiId(Online.user.uid, other),
  // Tota la llista (sol·licituds i amics), en directe
  watch(cb) {
    const q = F.query(F.collection(db, "amistats"), F.where("users", "array-contains", Online.user.uid), F.limit(500));
    return F.onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { console.warn(e); cb(null); });
  },
  // Perfil públic d'un usuari (per uid o pel nom d'usuari)
  async user(uid) {
    const s = await safe(() => F.getDoc(F.doc(db, "users", uid)));
    if (!s?.exists()) return null;
    const u = s.data();
    return { uid, name: u.name || "Jugador", photo: u.photo || "", level: u.level || 1, xp: u.xp || 0, handle: u.handle || null };
  },
  async byHandle(handle) {
    const s = await safe(() => F.getDoc(F.doc(db, "usernames", handleKey(handle))));
    return s?.exists() ? this.user(s.data().uid) : null;
  },
  async request(other) {
    const uid = Online.user.uid, id = amiId(uid, other.uid);
    const cur = await safe(() => F.getDoc(amiRef(id)));
    if (cur === null) return null;
    if (cur.exists()) {
      const d = cur.data();
      // Si l'altre ja te l'havia enviada, l'accepta
      if (d.status === "pendent" && d.from !== uid) return this.accept(id);
      return true;
    }
    return safe(() => F.setDoc(amiRef(id), {
      users: [uid, other.uid].sort(), from: uid, status: "pendent", createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(),
      u: { [uid]: amiMe(), [other.uid]: { name: other.name || "Jugador", photo: other.photo || "" } }, last: null, read: {},
    }), "No se ha podido enviar la solicitud");
  },
  accept(id) {
    return safe(() => F.updateDoc(amiRef(id), { status: "ok", [`u.${Online.user.uid}`]: amiMe(), updatedAt: F.serverTimestamp() }), "No se ha podido aceptar");
  },
  // Rebutjar, cancel·lar o deixar de ser amics: s'esborra la relació i el xat
  async remove(id) {
    const msgs = await safe(() => F.getDocs(F.query(F.collection(db, "amistats", id, "missatges"), F.limit(500))));
    for (const d of msgs?.docs || []) await F.deleteDoc(d.ref).catch(() => {});
    return safe(() => F.deleteDoc(amiRef(id)), "No se ha podido borrar");
  },
  watchChat(id, cb) {
    const q = F.query(F.collection(db, "amistats", id, "missatges"), F.orderBy("ts", "asc"), F.limitToLast(150));
    return F.onSnapshot(q, (s) => cb(s.docs.map((d) => { const x = d.data(); return { id: d.id, from: x.from, t: x.t, re: x.re || null, r: x.r || null, card: x.card || null, ts: x.ts?.seconds ? x.ts.seconds * 1000 : Date.now() }; })), (e) => { console.warn(e); cb(null); });
  },
  // extra: { re: { id, t, from } } (resposta) o { card: { k: "call" | "camp" | "duel", code } } (invitació)
  async send(id, t, extra = {}) {
    const uid = Online.user.uid;
    const ok = await safe(() => F.addDoc(F.collection(db, "amistats", id, "missatges"), { from: uid, t, ts: F.serverTimestamp(), ...extra }), "No se ha podido enviar el mensaje");
    if (ok === null) return null;
    await safe(() => F.updateDoc(amiRef(id), { last: { from: uid, t: t.slice(0, 120), ts: Date.now() }, [`read.${uid}`]: Date.now(), [`typing.${uid}`]: F.deleteField(), updatedAt: F.serverTimestamp() }));
    if (!extra.card) Online.avisa("msg", id); // les invitacions ja avisen per la seva banda (trucada) o no cal
    return true;
  },
  react(id, msg, emoji) { return safe(() => F.updateDoc(F.doc(db, "amistats", id, "missatges", msg), { [`r.${Online.user.uid}`]: emoji || F.deleteField() })); },
  delMsg(id, msg) { return safe(() => F.deleteDoc(F.doc(db, "amistats", id, "missatges", msg)), "No se ha podido borrar"); },
  typing(id) { return F.updateDoc(amiRef(id), { [`typing.${Online.user.uid}`]: Date.now() }).catch(() => {}); },
  // Un duel nou per convidar-hi un amic des del xat (no hi entra: torna el codi)
  newDuel(kind = "quiz") { return createDuel(null, null, kind, false); },
  read(id) { return safe(() => F.updateDoc(amiRef(id), { [`read.${Online.user.uid}`]: Date.now() })); },
  // Trucades entre amics: amistats/{id}.call = { from, code (sala trucades/), video, st, ts }. st: ring (sona),
  // ok (contestada), no (rebutjada), perduda (ningú no ha contestat) o fi (qui truca ha penjat abans)
  async ring(id, code, video) {
    const ok = await safe(() => F.updateDoc(amiRef(id), { call: { from: Online.user.uid, code, video: !!video, st: "ring", ts: Date.now() } }), "No se ha podido llamar");
    if (ok !== null) Online.avisa("call", id);
    return ok;
  },
  async callState(id, st) {
    const ok = await safe(() => F.updateDoc(amiRef(id), { "call.st": st }));
    if (ok !== null) Online.avisa("end", id);
    return ok;
  },
};

// ---------- Debat entre amics (simulador de debat, de 2 a 4 candidats) ----------
// debats/{code}: players, seats.<uid> (nom i candidat), st (estat del debat, JSON, l'escriu l'amfitrió),
// ch.<uid> (la tria de cada jugador: { k: "bloc:fase", v }), rd.<uid> (fins on ha mirat). Motor: debat-multi.js.
const debRef = (code) => F.doc(db, "debats", code);
// ---------- Avisos a l'instant (servei d'avisos, worker/avisos.js a Cloudflare) ----------
// Demana al servei que enviï la notificació push a l'amic (missatge nou o trucada), encara que tingui l'app tancada.
// El servei comprova la sessió i l'amistat i fa servir el que hi ha a Firestore; aquí només li diem quina amistat.
Online.avisa = async (kind, fid) => {
  if (!ready || !Online.user || !cfg?.avisosUrl || !auth?.currentUser?.getIdToken) return;
  try {
    const token = await auth.currentUser.getIdToken();
    await fetch(`${cfg.avisosUrl}/avisa`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ kind, fid }), keepalive: true });
  } catch (e) { console.warn(e); }
};
Online.avisosOn = () => !!cfg?.avisosUrl;
// Servidors TURN per a les trucades (credencials temporals del servei d'avisos): { iceServers, ttl } o null
Online.turn = async () => {
  if (!ready || !Online.user || !cfg?.avisosUrl || !auth?.currentUser?.getIdToken) return null;
  try {
    const token = await auth.currentUser.getIdToken();
    const r = await fetch(`${cfg.avisosUrl}/turn`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}" });
    return r.ok ? await r.json() : null;
  } catch (e) { console.warn(e); return null; }
};

// ---------- Trucades i videotrucades entre amics (trucada.js) ----------
// L'àudio i el vídeo van directament entre els navegadors (WebRTC). Firestore només fa de bústia per posar-los en contacte:
// {campanyes|debats|trucades}/{code}/senyal/{id}: presència (in_<uid>: nom, sessió, micro, càmera) i missatges de connexió
// (offer, answer, ice) adreçats a una sola persona, que els esborra en llegir-los. En penjar, s'esborra tot el que és teu.
// trucades/{code}: sales de trucada soles (la sala de prova del Laboratori): players, names.
const callRef = (code) => F.doc(db, "trucades", code);
Online.call = {
  ok: () => ready && !!Online.user,
  uid: () => Online.user?.uid,
  async create() {
    const uid = Online.user.uid, code = genCode();
    const ok = await safe(() => F.setDoc(callRef(code), { code, host: uid, players: [uid], names: { [uid]: me().name }, createdAt: F.serverTimestamp() }), "No se ha podido crear la sala");
    return ok === null ? null : code;
  },
  async join(code) {
    const uid = Online.user.uid;
    const snap = await safe(() => F.getDoc(callRef(code)));
    if (!snap) return { err: "connexio" };
    if (!snap.exists()) return { err: "No existe ninguna sala con este código." };
    const d = snap.data();
    if (d.players.includes(uid)) return { ok: true, d };
    if (d.players.length >= 4) return { err: "Esta sala ya tiene cuatro personas." };
    const ok = await safe(() => F.updateDoc(callRef(code), { players: F.arrayUnion(uid), [`names.${uid}`]: me().name }), "No te has podido unir a la sala");
    return ok === null ? { err: "connexio" } : { ok: true };
  },
  watchRoom(code, cb) { return F.onSnapshot(callRef(code), (s) => cb(s.exists() ? s.data() : null), (e) => { console.warn(e); cb(null); }); },
  async leaveRoom(code) {
    const uid = Online.user.uid;
    const s = await safe(() => F.getDoc(callRef(code)));
    if (!s?.exists()) return;
    const d = s.data();
    if (d.host === uid || d.players.length <= 1) return safe(() => F.deleteDoc(callRef(code)));
    return safe(() => F.updateDoc(callRef(code), { players: F.arrayRemove(uid), [`names.${uid}`]: F.deleteField() }));
  },
  // La bústia de senyals d'una sala: put (presència), send (a una persona), del, watch (canvis de documents)
  transport(parent, code) {
    const uid = Online.user.uid, col = F.collection(db, parent, code, "senyal");
    return {
      uid,
      put: (id, d) => F.setDoc(F.doc(col, id), d).catch((e) => console.warn(e)),
      send: (d) => { const r = F.doc(col); return F.setDoc(r, d).then(() => r.id).catch((e) => { console.warn(e); return null; }); },
      del: (id) => F.deleteDoc(F.doc(col, id)).catch(() => {}),
      watch(cb) {
        return F.onSnapshot(F.query(col, F.where("to", "in", ["all", uid]), F.limit(300)),
          (s) => cb(s.docChanges().map((c) => ({ type: c.type, id: c.doc.id, d: c.doc.data() }))), (e) => console.warn(e));
      },
    };
  },
};

Online.debat = {
  ok: () => ready && !!Online.user,
  uid: () => Online.user?.uid,
  async create(cand) {
    const uid = Online.user.uid, code = genCode();
    const ok = await safe(() => F.setDoc(debRef(code), { code, createdAt: F.serverTimestamp(), status: "lobby", host: uid, players: [uid], seats: { [uid]: { name: me().name, cand } }, st: null, ch: {}, rd: {} }), "No se ha podido crear la sala");
    return ok === null ? null : code;
  },
  async join(code, cand) {
    const uid = Online.user.uid;
    const snap = await safe(() => F.getDoc(debRef(code)));
    if (!snap) return { err: "connexio" };
    if (!snap.exists()) return { err: "No existe ningún debate con este código." };
    const d = snap.data();
    if (d.players.includes(uid)) return { ok: true };
    if (d.status !== "lobby") return { err: "Este debate ya ha empezado." };
    if (d.players.length >= 4) return { err: "Este debate ya tiene cuatro candidatos." };
    const ok = await safe(() => F.updateDoc(debRef(code), { players: F.arrayUnion(uid), [`seats.${uid}`]: { name: me().name, cand } }), "No te has podido unir al debate");
    return ok === null ? { err: "connexio" } : { ok: true };
  },
  watch(code, cb) { return F.onSnapshot(debRef(code), (s) => cb(s.exists() ? s.data() : null), (e) => { console.warn(e); cb(null); }); },
  setCand(code, cand) { return safe(() => F.updateDoc(debRef(code), { [`seats.${Online.user.uid}.cand`]: cand })); },
  host(code, patch) { return safe(() => F.updateDoc(debRef(code), patch), "No se ha podido guardar"); },
  choose(code, k, v) { return safe(() => F.updateDoc(debRef(code), { [`ch.${Online.user.uid}`]: { k, v } }), "No se ha podido enviar la respuesta"); },
  ready(code, k) { return safe(() => F.updateDoc(debRef(code), { [`rd.${Online.user.uid}`]: k })); },
  leave(code) { return safe(() => F.updateDoc(debRef(code), { players: F.arrayRemove(Online.user.uid), [`seats.${Online.user.uid}`]: F.deleteField() })); },
  remove(code) { return safe(() => F.deleteDoc(debRef(code))); },
};

// ---------- Campanya contra amics (simulador, de 2 a 4 jugadors) ----------
// campanyes/{code}: sala (players, seats), món del dia (world, day) i el torn de cada jugador (turn.<uid>).
// El motor és a js/sim/sim-multi.js; aquí només es llegeix i s'escriu el document.
const CAMP_MAX = 4;
const campRef = (code) => F.doc(db, "campanyes", code);
const campSeat = (extra = {}) => { const m = me(); return { name: m.name, photo: m.photo || "", party: null, ready: false, ...extra }; };
Online.camp = {
  ok: () => ready && !!Online.user,
  uid: () => Online.user?.uid,
  async create(diff = "normal") {
    const uid = Online.user.uid, code = genCode();
    const ok = await safe(() => F.setDoc(campRef(code), {
      code, createdAt: F.serverTimestamp(), status: "lobby", host: uid, diff,
      seed: `amics-${code}-${Math.random().toString(36).slice(2, 8)}`,
      players: [uid], seats: { [uid]: campSeat() }, day: 0, world: null, turn: {},
    }), "No se ha podido crear la sala");
    return ok === null ? null : code;
  },
  async join(code) {
    const uid = Online.user.uid;
    const snap = await safe(() => F.getDoc(campRef(code)));
    if (!snap) return { err: "connexio" };
    if (!snap.exists()) return { err: "No existe ninguna campaña con este código." };
    const d = snap.data();
    if (d.players.includes(uid)) return { ok: true };
    if (d.status !== "lobby") return { err: "Esta campaña ya ha empezado." };
    if (d.players.length >= CAMP_MAX) return { err: "Esta campaña ya tiene cuatro jugadores." };
    const ok = await safe(() => F.updateDoc(campRef(code), { players: F.arrayUnion(uid), [`seats.${uid}`]: campSeat() }), "No te has podido unir a la campaña");
    return ok === null ? { err: "connexio" } : { ok: true };
  },
  // La sala i, quan ja hi ets, el xat (campanyes/{code}/xat): cada missatge només el poden llegir qui l'envia i a qui va
  // (o tothom, si va a «all»). Es retorna dins la sala com a «chat», ordenat, perquè les pantalles no canviïn.
  watch(code, cb) {
    const uid = Online.user.uid, col = F.collection(db, "campanyes", code, "xat");
    let doc, a = [], b = [], subs = [];
    const out = () => {
      if (doc === undefined) return;
      const chat = [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.ts - y.ts).slice(-300);
      cb(doc && { ...doc, chat });
    };
    const msgs = (s) => s.docs.map((d) => d.data());
    const main = F.onSnapshot(campRef(code), (s) => {
      doc = s.exists() ? s.data() : null;
      if (doc?.players.includes(uid) && !subs.length) {
        subs = [
          F.onSnapshot(F.query(col, F.where("to", "in", ["all", uid]), F.limit(500)), (q) => { a = msgs(q); out(); }, (e) => console.warn(e)),
          F.onSnapshot(F.query(col, F.where("from", "==", uid), F.limit(500)), (q) => { b = msgs(q); out(); }, (e) => console.warn(e)),
        ];
      }
      out();
    }, (e) => { console.warn(e); cb(null, e); });
    return () => { main(); subs.forEach((u) => u()); };
  },
  setSeat(code, patch) {
    const uid = Online.user.uid;
    return safe(() => F.updateDoc(campRef(code), Object.fromEntries(Object.entries(patch).map(([k, v]) => [`seats.${uid}.${k}`, v]))), "No se ha podido guardar");
  },
  leave(code) {
    const uid = Online.user.uid;
    return safe(() => F.updateDoc(campRef(code), { players: F.arrayRemove(uid), [`seats.${uid}`]: F.deleteField() }));
  },
  // Abans d'esborrar la sala, els missatges del xat que pots veure
  async remove(code) {
    const uid = Online.user.uid, col = F.collection(db, "campanyes", code, "xat");
    for (const w of [F.where("to", "in", ["all", uid]), F.where("from", "==", uid)]) {
      const s = await F.getDocs(F.query(col, w, F.limit(500))).catch(() => null);
      for (const d of s?.docs || []) await F.deleteDoc(d.ref).catch(() => {});
    }
    return safe(() => F.deleteDoc(campRef(code)));
  },
  // L'amfitrió comença: el món del primer dia (JSON)
  start(code, world) {
    return safe(() => F.updateDoc(campRef(code), { status: "playing", day: 1, world, turn: {} }), "No se ha podido empezar la campaña");
  },
  // El meu dia, acabat
  submit(code, day, world) {
    const uid = Online.user.uid;
    return safe(() => F.updateDoc(campRef(code), { [`turn.${uid}`]: { day, world } }), "No se ha podido enviar tu día. Vuelve a intentarlo.");
  },
  // Tanca el dia per a tothom (si encara no ho ha fet un altre jugador). extra: altres camps (la negociació, l'últim dia)
  async resolve(code, day, world, done = false, extra = {}) {
    try {
      return await F.runTransaction(db, async (tx) => {
        const s = await tx.get(campRef(code));
        if (!s.exists() || s.data().day !== day) return false;
        tx.update(campRef(code), { day: day + 1, world, ...(done ? { status: "done" } : {}), ...extra });
        return true;
      });
    } catch (e) { console.warn(e); return false; }
  },
  // Xat dels equips: missatges a tothom o privats (to: uid)
  chat(code, msg) { return safe(() => F.setDoc(F.doc(db, "campanyes", code, "xat", msg.id), msg), "No se ha podido enviar el mensaje"); },
  react(code, msg, emoji) { return safe(() => F.updateDoc(F.doc(db, "campanyes", code, "xat", msg), { [`r.${Online.user.uid}`]: emoji || F.deleteField() })); },
  delMsg(code, msg) { return safe(() => F.deleteDoc(F.doc(db, "campanyes", code, "xat", msg)), "No se ha podido borrar"); },
  // Negociació: pactes i votacions (camps amb punts, p. ex. «neg.pacts.<id>»)
  neg(code, patch) { return safe(() => F.updateDoc(campRef(code), patch), "No se ha podido guardar"); },
  async mine() {
    const uid = Online.user.uid;
    const snap = await safe(() => F.getDocs(F.query(F.collection(db, "campanyes"), F.where("players", "array-contains", uid), F.limit(20))));
    return snap ? snap.docs.map((d) => d.data()).filter((d) => d.status !== "done").sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)) : [];
  },
};

function rankRows(list, tot = 10) {
  if (!list.length) return `<p class="muted">Todavía no hay ningún tiempo. ¡Sé el primero!</p>`;
  return `<div class="lb">${list.map((e, i) => `
    <div class="lb-row ${e.uid === Online.user?.uid ? "me" : ""}" ${e.uid ? `data-user="${e.uid}" tabindex="0"` : ""}>
      <b class="lb-pos">${i + 1}</b>${avatar(e, 34)}
      <span class="lb-name">${esc(e.name || "Jugador")}<small>${e.hits}/${tot}${tot === 10 ? ` · ${e.errors} ${e.errors === 1 ? "error" : "errores"}` : ""}</small></span>
      <strong>${fmtSecs(e.ms)}</strong>
    </div>`).join("")}</div>`;
}

function testRows(list) {
  if (!list.length) return `<p class="muted">Aún no lo ha hecho nadie. ¡Sé el primero!</p>`;
  return `<div class="lb">${list.map((e, i) => `
    <div class="lb-row ${e.uid === Online.user?.uid ? "me" : ""}" ${e.uid ? `data-user="${e.uid}" tabindex="0"` : ""}>
      <b class="lb-pos">${i + 1}</b>${avatar(e, 34)}
      <span class="lb-name">${esc(e.name || "Jugador")}<small>${fmtSecs(e.ms)}</small></span>
      <strong>${e.hits}/${e.n}</strong>
    </div>`).join("")}</div>`;
}
const rowsOf = (g) => (g === RANK_GAMES.test ? testRows : rankRows);

Online.renderRanking = (root, arg) => {
  const key = todayKey();
  if (arg) sessionStorage.setItem("pendingLeague", arg.toUpperCase());
  if (authLoading) {
    root.innerHTML = `<div class="card"><p class="muted">Cargando…</p></div>`;
    return;
  }
  if (!ready) {
    root.innerHTML = `<div class="card rank-off"><h3>El ranking se activará pronto</h3><p>${configured ? "Ahora mismo no podemos conectar con el servidor." : "Cuando la app esté publicada podrás comparar tu tiempo con todo el mundo y crear ligas con tus amigos."}</p></div>`;
    return;
  }
  if (!Online.user) {
    root.innerHTML = `<div class="card rank-off">
      <h3>${arg ? "¡Te han invitado a una liga!" : "Compite cada día"}</h3>
      <p>Inicia sesión para publicar el tiempo del reto diario, ver el ranking mundial y crear ligas con tus amigos.</p>
      <button class="btn google-btn lg" data-signin>${googleIcon()} Continúa con Google</button>${legalNote()}
    </div>`;
    $("[data-signin]", root).addEventListener("click", signIn);
    return;
  }
  const pending = sessionStorage.getItem("pendingLeague");
  if (pending) { sessionStorage.removeItem("pendingLeague"); joinLeaguePrompt(root, pending); return; }
  // Des de la targeta o el resultat del test, el rànquing s'obre al del test
  if (window.__rankGame) { rankGame = window.__rankGame; window.__rankGame = null; }
  // En castellà no hi ha test d'actualitat (les preguntes són en català)
  const hasTest = window.PEJ_LANG !== "es";
  if (!hasTest) rankGame = "diari";
  if (rankGame === "test" && rankTab === "xp") rankTab = "world";
  root.innerHTML = `
    ${hasTest ? `<div class="rk-games" role="tablist" aria-label="Joc">
      <button class="rk-game ${rankGame === "diari" ? "on" : ""}" data-game="diari" role="tab"><span aria-hidden="true">🗓️</span><b>Reto diario</b><small>El más rápido</small></button>
      <button class="rk-game ${rankGame === "test" ? "on" : ""}" data-game="test" role="tab"><span aria-hidden="true">📰</span><b>Test de actualidad</b><small>Quien acierta más</small></button>
    </div>` : ""}
    <div class="rank-tabs">
      <button class="rank-tab ${rankTab === "world" ? "active" : ""}" data-tab="world">Mundial</button>
      <button class="rank-tab ${rankTab === "amics" ? "active" : ""}" data-tab="amics">Entre amigos</button>
      <button class="rank-tab ${rankTab === "friends" ? "active" : ""}" data-tab="friends">Ligas</button>
      ${rankGame === "diari" ? `<button class="rank-tab ${rankTab === "xp" ? "active" : ""}" data-tab="xp">Experiencia</button>` : ""}
    </div>
    <div id="rank-body"><p class="muted">Cargando…</p></div>`;
  $$("[data-tab]", root).forEach((b) => b.addEventListener("click", () => { rankTab = b.dataset.tab; Online.renderRanking(root); }));
  $$("[data-game]", root).forEach((b) => b.addEventListener("click", () => { rankGame = b.dataset.game; Online.renderRanking(root); }));
  if (rankTab === "world") renderWorld($("#rank-body"), key);
  else if (rankTab === "amics") renderFriendsRank($("#rank-body"), key);
  else if (rankTab === "xp") renderLeaderboard($("#rank-body"), true);
  else renderLeagues($("#rank-body"), key);
};

// Entre amics: tu i els teus amics, al repte d'avui (qui l'ha fet i en quin temps) i per experiència.
// Llegeix les amistats acceptades, el perfil i el temps d'avui de cadascú (2 lectures per amic, fins a 40 amics).
async function renderFriendsRank(box, key) {
  const uid = Online.user.uid;
  const snap = await safe(() => F.getDocs(F.query(F.collection(db, "amistats"), F.where("users", "array-contains", uid), F.limit(200))));
  if (!snap || !box.isConnected) return;
  const ids = [uid, ...snap.docs.map((d) => d.data()).filter((f) => f.status === "ok").map((f) => f.users.find((u) => u !== uid))].slice(0, 41);
  if (ids.length === 1) {
    box.innerHTML = `<div class="card rk-empty"><p><b>Todavía no tienes amigos con los que compararte.</b></p><p class="muted">Añade alguno en <a href="#amics">Chats</a> y aquí veréis quién hace el reto diario más rápido y quién tiene más experiencia.</p></div>`;
    return;
  }
  const rows = await Promise.all(ids.map(async (u) => {
    const [p, d] = await Promise.all([safe(() => F.getDoc(F.doc(db, "users", u))), safe(() => F.getDoc(F.doc(db, RANK_GAMES[rankGame].col, key, "entries", u)))]);
    const P = p?.exists() ? p.data() : {};
    return { uid: u, name: P.name || "Jugador", photo: P.photo || "", xp: P.xp || 0, level: P.level || 1, day: d?.exists() ? d.data() : null };
  }));
  if (!box.isConnected) return;
  const g = RANK_GAMES[rankGame], isTest = g === RANK_GAMES.test;
  const done = rows.filter((r) => r.day).sort((a, b) => a.day[g.by] - b.day[g.by]);
  const pending = rows.filter((r) => !r.day);
  const byXp = [...rows].sort((a, b) => b.xp - a.xp);
  const row = (r, i, right) => `<div class="lb-row ${r.uid === uid ? "me" : ""}" data-user="${esc(r.uid)}" tabindex="0"><b class="lb-pos">${i + 1}</b>${avatar(r, 34)}<span class="lb-name">${esc(r.name)}${r.uid === uid ? " · tú" : ""}</span><strong>${right}</strong></div>`;
  box.innerHTML = `<div class="rk-amics">
    <section class="card"><h2 class="amx-h">${isTest ? "Test de actualidad de hoy" : `Reto de hoy <small class="muted">#${dailyNumber(key)}</small>`}</h2>
      ${done.length ? `<div class="lb">${done.map((r, i) => row(r, i, isTest ? `${r.day.hits}/${r.day.n}<small>${fmtSecs(r.day.ms)}</small>` : `${fmtSecs(r.day.ms)}<small>${r.day.hits}/${dailyTot(key)}</small>`)).join("")}</div>` : `<p class="muted">Nadie lo ha hecho todavía. <a href="${g.href}">Sé el primero</a>!</p>`}
      ${pending.length ? `<p class="rk-pending">Todavía no lo han hecho: ${pending.map((r) => `<span data-user="${esc(r.uid)}" tabindex="0">${esc(r.uid === uid ? "ti" : r.name)}</span>`).join(", ")}${pending.some((r) => r.uid === uid) ? ` · <a href="${g.href}">Juega ahora</a>` : ""}</p>` : ""}
    </section>
    <section class="card"><h2 class="amx-h">Experiencia</h2><div class="lb">${byXp.map((r, i) => row(r, i, `${fmt(r.xp)} XP`)).join("")}</div></section>
  </div>`;
}

async function renderWorld(box, key) {
  const g = RANK_GAMES[rankGame], top = await worldTop(key, 50, g);
  if (!top) return;
  const done = rankGame === "test" ? (typeof testResult === "function" && testResult(key)) : dailyResult(key);
  const pos = done ? await myPosition(key, g) : null;
  const head = rankGame === "test" ? "Test de actualidad de hoy" : `Reto #${dailyNumber(key)}`;
  box.innerHTML = `
    <p class="muted" style="margin-bottom:12px">${head} · ${pos ? `Eres el <b>#${fmt(pos)}</b> del mundo.` : done ? "" : `Todavía no lo has hecho. <a href="${g.href}">Juega ahora</a>.`}</p>
    ${rowsOf(g)(top)}`;
}

// Temps d'avui dels membres d'una lliga (de 30 en 30, el límit de Firestore per a «in»)
async function leagueEntries(lg, key, g = RANK_GAMES.diari) {
  const entries = [];
  for (let i = 0; i < lg.members.length; i += 30) {
    const chunk = lg.members.slice(i, i + 30);
    const snap = await safe(() => F.getDocs(F.query(F.collection(db, g.col, key, "entries"), F.where("uid", "in", chunk))));
    if (snap) entries.push(...snap.docs.map((d) => d.data()));
  }
  return entries.sort((a, b) => a[g.by] - b[g.by]);
}

async function myLeagues() {
  const snap = await safe(() => F.getDocs(F.query(F.collection(db, "leagues"), F.where("members", "array-contains", Online.user.uid), F.limit(20))));
  return snap ? snap.docs.map((d) => d.data()) : [];
}

async function renderLeagues(box, key) {
  const leagues = await myLeagues();
  box.innerHTML = `
    <div class="duel-grid">
      <div class="card duel-card">
        <p class="kicker">Nuevo grupo</p>
        <h3>Crea un grupo</h3>
        <form class="join-form" data-create-league>
          <input type="text" class="name-input" maxlength="30" placeholder="Nombre del grupo" aria-label="Nombre del grupo">
          <button class="btn primary" type="submit">Crea</button>
        </form>
      </div>
      <div class="card duel-card">
        <p class="kicker">¿Te han pasado un código?</p>
        <h3>Únete</h3>
        <form class="join-form" data-join-league>
          <input type="text" maxlength="${LEAGUE_LEN}" placeholder="CÓDIGO" autocomplete="off" aria-label="Código del grupo">
          <button class="btn" type="submit">Entra</button>
        </form>
      </div>
    </div>
    <div id="league-list"></div>`;
  $("[data-create-league]", box).addEventListener("submit", (e) => { e.preventDefault(); createLeague($("input", e.target).value.trim()); });
  $("[data-join-league]", box).addEventListener("submit", (e) => {
    e.preventDefault();
    const c = $("input", e.target).value.trim().toUpperCase();
    if (c.length === LEAGUE_LEN) joinLeague(c);
    else toast(`El código tiene ${LEAGUE_LEN} caracteres`);
  });
  const list = $("#league-list", box);
  if (!leagues.length) {
    list.innerHTML = `<p class="muted" style="margin-top:18px">Aún no estás en ningún grupo. ¡Crea uno e invita a tus amigos!</p>`;
    return;
  }
  for (const lg of leagues) {
    const sec = h(`<section class="league">
      <div class="group-head"><span class="group-dot" style="--c:var(--yellow)"></span><h3>${esc(lg.name)}</h3>
        <p>${lg.members.length} ${lg.members.length === 1 ? "miembro" : "miembros"} · código ${lg.code}</p>
        <button class="btn ghost" data-invite style="margin-left:auto">Invita</button>
        ${lg.owner === Online.user.uid ? `<button class="btn ghost" data-ldel title="Borra el grupo">🗑️ Borra</button>` : `<button class="btn ghost" data-lleave>Salir</button>`}</div>
      <div class="league-body"><p class="muted">Cargando…</p></div>
    </section>`);
    list.appendChild(sec);
    $("[data-invite]", sec).addEventListener("click", () => inviteLeague(lg));
    $("[data-ldel]", sec)?.addEventListener("click", async () => { if (confirm(`¿Quieres borrar el grupo «${lg.name}»? Se borrará para todos los miembros.`) && (await Online.leagueDelete(lg.code))) { toast("Grupo borrado"); renderLeagues(box, key); } });
    $("[data-lleave]", sec)?.addEventListener("click", async () => { if (confirm(`¿Quieres salir del grupo «${lg.name}»?`) && (await Online.leagueLeave(lg.code))) { toast("Has salido del grupo"); renderLeagues(box, key); } });
    const g = RANK_GAMES[rankGame], entries = await leagueEntries(lg, key, g);
    const missing = lg.members.length - entries.length;
    $(".league-body", sec).innerHTML = rowsOf(g)(entries) +
      (missing > 0 ? `<p class="muted" style="margin-top:8px">${missing} ${missing === 1 ? "miembro aún no ha" : "miembros aún no han"} hecho el reto de hoy.</p>` : "");
  }
}

const leagueLink = (code) => `${location.origin}${location.pathname}#ranking/${code}`;
async function inviteLeague(lg) {
  const text = `¡Únete a mi liga «${lg.name}» en Política en Joc y compitamos cada día en el reto diario! Código: ${lg.code}`;
  try {
    if (navigator.share) await navigator.share({ title: "Política en Joc", text, url: leagueLink(lg.code) });
    else { await navigator.clipboard.writeText(`${text}\n${leagueLink(lg.code)}`); toast("Invitación copiada"); }
  } catch { /* cancel·lat */ }
}

async function createLeague(name) {
  if (!name) return toast("Ponle un nombre a la liga");
  const code = Array.from({ length: LEAGUE_LEN }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
  const ok = await safe(() => F.setDoc(F.doc(db, "leagues", code), {
    code, name: name.slice(0, 30), owner: Online.user.uid, members: [Online.user.uid], createdAt: F.serverTimestamp(),
  }), "No se ha podido crear la liga");
  if (ok === null) return;
  rankTab = "friends";
  toast("¡Liga creada! Invita a tus amigos.");
  Online.renderRanking($("#ranking-root"));
}

async function joinLeague(code) {
  const ref = F.doc(db, "leagues", code);
  const snap = await safe(() => F.getDoc(ref));
  if (!snap) return;
  if (!snap.exists()) return toast("No existe ninguna liga con este código");
  if (!snap.data().members.includes(Online.user.uid)) {
    const ok = await safe(() => F.updateDoc(ref, { members: F.arrayUnion(Online.user.uid) }), "No te has podido unir a la liga");
    if (ok === null) return;
    toast(`Te has unido a «${snap.data().name}»`);
  }
  rankTab = "friends";
  if (location.hash !== "#ranking") location.hash = "#ranking";
  else Online.renderRanking($("#ranking-root"));
}

async function joinLeaguePrompt(root, code) {
  const snap = await safe(() => F.getDoc(F.doc(db, "leagues", code)));
  if (!snap?.exists()) { toast("Esta liga no existe"); location.hash = "#ranking"; return; }
  const lg = snap.data();
  root.innerHTML = `<div class="card online-off invite">
    <h3>Te invitan a «${esc(lg.name)}»</h3>
    <p>${lg.members.length} ${lg.members.length === 1 ? "persona ya juega" : "personas ya juegan"}. Comparad vuestros tiempos del reto diario cada día.</p>
    <button class="btn primary lg" data-accept>Únete</button>
  </div>`;
  $("[data-accept]", root).addEventListener("click", () => joinLeague(code));
}

// ---------- Arrencada (al final, quan ja hi ha totes les funcions definides) ----------
renderAccountBtn();
refreshView();

if (configured) {
  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    const app = appMod.initializeApp(cfg);
    fbApp = app;
    A = authMod;
    F = fsMod;
    try {
      auth = A.initializeAuth(app, {
        persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence],
        popupRedirectResolver: A.browserPopupRedirectResolver,
      });
    } catch {
      auth = A.getAuth(app);
      await A.setPersistence(auth, A.browserLocalPersistence).catch(() => {});
    }
    db = F.getFirestore(app);
    ready = !!db;
  } catch (e) {
    console.warn("No se ha podido cargar Firebase:", e);
  }
  authLoading = false;
}

if (ready) {
  // Demana al navegador que no esborri les dades de la sessió quan va just d'espai
  try { navigator.storage?.persist?.(); } catch { /* no disponible */ }
  // El resultat d'una redirecció no ha de bloquejar mai l'escolta de la sessió
  A.getRedirectResult(auth).catch(() => {});
  let firstAuthEvent = true;
  A.onAuthStateChanged(auth, async (user) => {
    // Si el navegador encara no ha restaurat la sessió i hi ha un usuari desat, no el donem per sortit
    // abans d'hora: reintentem un cop després d'una breu espera.
    if (!user && firstAuthEvent && store.get(USER_CACHE_KEY, null)) {
      firstAuthEvent = false;
      await new Promise((r) => setTimeout(r, 1500));
      if (auth.currentUser) user = auth.currentUser;
    }
    firstAuthEvent = false;
    Online.user = user;
    cacheUser(user);
    renderAccountBtn();
    // El grau al Centre de control es torna a mirar ara que la sessió és vàlida
    window.ctlRoleReset?.();
    // Amics: sol·licituds i missatges en directe
    window.amicsAuth?.();
    if (user) {
      synced = false;
      const okSync = await syncDown();
      Progress.onSave = schedulePush;
      // Si ha fet el repte d'avui sense sessió, el publiquem ara (només compta si encara no hi és).
      // Sense usuari triat encara, es publica quan el desi.
      const today = dailyResult(todayKey());
      if (okSync && !Online.profile) openProfileEditor(true);
      else if (!okSync) retrySync();
      else if (today) Online.submitDaily(todayKey(), today);
      const pending = sessionStorage.getItem("pendingDuel");
      if (pending) {
        sessionStorage.removeItem("pendingDuel");
        // Si ja som a l'enllaç del duel no hi ha hashchange: cal tornar a pintar
        if (location.hash === `#duel/${pending}`) route();
        else location.hash = `#duel/${pending}`;
        return;
      }
    } else {
      Progress.onSave = null;
    }
    refreshView();
  });
} else {
  renderAccountBtn();
  refreshView();
}
