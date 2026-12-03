// Repte de categories (com el joc Raresa): a partir de DAILY_CAT_FROM, un dia sí i un dia no, el repte diari són 4
// categories de resposta oberta («Digues un president de la Generalitat»…). Val qualsevol resposta correcta, però les
// que diria poca gent resten segons al cronòmetre. El rànquing, la ratxa i la imatge per compartir són els de sempre.
// Les respostes: categories-pol.js (fetes a mà), categories-wd.js (de Wikidata) i dades de l'app (partits, províncies…).

const DAILY_CAT_FROM = "2026-12-03";
const CAT_PER_DIA = 4;
// Quin repte toca un dia: "cat" (categories) o "classic" (les 10 proves de sempre)
function dailyFormat(key = todayKey()) {
  if (typeof featPreview === "function" && featPreview("diaricat")) return "cat";
  if (key < DAILY_CAT_FROM) return "classic";
  const [y, m, d] = key.split("-").map(Number), [y0, m0, d0] = DAILY_CAT_FROM.split("-").map(Number);
  const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 864e5);
  return n % 2 === 0 ? "cat" : "classic";
}
const dailyTot = (key = todayKey()) => (dailyFormat(key) === "cat" ? CAT_PER_DIA : 10);

// Les categories. "g" és el grup (per variar els del dia).
const CATS = [
  // Política d'Espanya i de Catalunya
  { id: "presgov", g: "esp", q: "Digues un president del Govern d'Espanya" },
  { id: "presgen", g: "cat", q: "Digues un president de la Generalitat de Catalunya" },
  { id: "diputat", g: "esp", q: "Digues un diputat o una diputada del Congrés (de qualsevol legislatura)" },
  { id: "parlcat", g: "cat", q: "Digues un diputat o una diputada del Parlament de Catalunya (de qualsevol legislatura)" },
  { id: "senador", g: "esp", q: "Digues un senador o una senadora (de qualsevol legislatura)" },
  { id: "conseller", g: "cat", q: "Digues un conseller o una consellera de la Generalitat (de qualsevol època)" },
  { id: "eurodip", g: "esp", q: "Digues un eurodiputat o una eurodiputada de l'Estat espanyol" },
  { id: "ministre", g: "esp", q: "Digues un ministre o una ministra d'Espanya (de qualsevol època)" },
  { id: "politicesp", g: "esp", q: "Digues un polític o una política de l'Estat espanyol" },
  { id: "alcbcn", g: "cat", q: "Digues un alcalde o una alcaldessa de Barcelona" },
  { id: "alcmad", g: "esp", q: "Digues un alcalde o una alcaldessa de Madrid" },
  { id: "prescongres", g: "esp", q: "Digues un president o una presidenta del Congrés dels Diputats" },
  { id: "presparlcat", g: "cat", q: "Digues un president o una presidenta del Parlament de Catalunya" },
  { id: "monarca", g: "esp", q: "Digues un rei o una reina d'Espanya" },
  { id: "lehendakari", g: "aut", q: "Digues un lehendakari (president del Govern Basc)" },
  { id: "andalusia", g: "aut", q: "Digues un president o una presidenta de la Junta d'Andalusia" },
  { id: "galicia", g: "aut", q: "Digues un president de la Xunta de Galícia" },
  { id: "pval", g: "aut", q: "Digues un president o una presidenta de la Generalitat Valenciana" },
  { id: "cmadrid", g: "aut", q: "Digues un president o una presidenta de la Comunitat de Madrid" },
  { id: "pbalears", g: "aut", q: "Digues un president o una presidenta del Govern de les Illes Balears" },
  { id: "parago", g: "aut", q: "Digues un president o una presidenta del Govern d'Aragó" },
  { id: "pnavarra", g: "aut", q: "Digues un president o una presidenta del Govern de Navarra" },
  { id: "candidat", g: "esp", q: "Digues un candidat o una candidata a la presidència a les eleccions generals del 2026" },
  { id: "partit", g: "esp", q: "Digues un partit polític de l'Estat espanyol" },
  { id: "partitcat", g: "cat", q: "Digues un partit que hagi tingut diputats al Parlament de Catalunya" },
  { id: "congres23", g: "esp", q: "Digues un partit que va treure escons al Congrés el 23-J de 2023" },
  { id: "figura", g: "esp", q: "Digues un personatge polític que surti a Política en Joc" },
  // Territori i institucions
  { id: "circ", g: "ter", q: "Digues una circumscripció de les eleccions al Congrés" },
  { id: "capaut", g: "ter", q: "Digues una capital de comunitat autònoma" },
  { id: "comunitat", g: "ter", q: "Digues una comunitat autònoma" },
  { id: "provincia", g: "ter", q: "Digues una província de l'Estat espanyol" },
  { id: "comarca", g: "ter", q: "Digues una comarca de Catalunya" },
  { id: "municipi", g: "ter", q: "Digues un municipi de Catalunya" },
  { id: "parlaut", g: "ins", q: "Digues el nom d'un parlament autonòmic" },
  { id: "govaut", g: "ins", q: "Digues el nom d'un govern autonòmic" },
  { id: "instest", g: "ins", q: "Digues una institució de l'Estat" },
  { id: "inscat", g: "ins", q: "Digues una institució de Catalunya" },
  { id: "insue", g: "ins", q: "Digues una institució o un organisme de la Unió Europea" },
  { id: "onu", g: "ins", q: "Digues un òrgan o una agència de les Nacions Unides" },
  { id: "seu", g: "ins", q: "Digues un edifici on hi ha una seu del poder polític" },
  { id: "carrec", g: "ins", q: "Digues un càrrec polític" },
  { id: "tipelec", g: "ins", q: "Digues un tipus d'elecció o de votació" },
  { id: "eleccio", g: "ins", q: "Digues un any en què hi va haver eleccions generals a Espanya" },
  { id: "drets", g: "ins", q: "Digues un dret fonamental" },
  { id: "impost", g: "eco", q: "Digues un impost o una taxa" },
  { id: "economia", g: "eco", q: "Digues un concepte d'economia que surti a les notícies" },
  { id: "ministeri", g: "ins", q: "Digues un ministeri que hagi existit en algun govern d'Espanya" },
  { id: "conselleria", g: "ins", q: "Digues una conselleria que hagi existit al Govern de la Generalitat" },
  { id: "llenguaoficial", g: "ter", q: "Digues una llengua oficial en algun territori de l'Estat espanyol" },
  { id: "mitja", g: "ins", q: "Digues un mitjà de comunicació en català" },
  { id: "sigla", g: "ins", q: "Digues una sigla de la política" },
  { id: "terme", g: "ins", q: "Digues una paraula del diccionari de la política" },
  // Món
  { id: "pmuk", g: "mon", q: "Digues un primer ministre o una primera ministra del Regne Unit" },
  { id: "presfr", g: "mon", q: "Digues un president de França" },
  { id: "canceller", g: "mon", q: "Digues un canceller o una cancellera d'Alemanya" },
  { id: "comissio", g: "mon", q: "Digues un president o una presidenta de la Comissió Europea" },
  { id: "sgonu", g: "mon", q: "Digues un secretari general de les Nacions Unides" },
  { id: "pmita", g: "mon", q: "Digues un primer ministre o una primera ministra d'Itàlia" },
  { id: "presport", g: "mon", q: "Digues un president de Portugal" },
  { id: "pmport", g: "mon", q: "Digues un primer ministre de Portugal" },
  { id: "argentina", g: "mon", q: "Digues un president o una presidenta de l'Argentina" },
  { id: "mexic", g: "mon", q: "Digues un president o una presidenta de Mèxic" },
  { id: "brasil", g: "mon", q: "Digues un president o una presidenta del Brasil" },
  { id: "canada", g: "mon", q: "Digues un primer ministre o una primera ministra del Canadà" },
  { id: "japo", g: "mon", q: "Digues un primer ministre o una primera ministra del Japó" },
  { id: "russia", g: "mon", q: "Digues un president de Rússia" },
  { id: "india", g: "mon", q: "Digues un primer ministre o una primera ministra de l'Índia" },
  { id: "colombia", g: "mon", q: "Digues un president de Colòmbia" },
  { id: "xile", g: "mon", q: "Digues un president o una presidenta de Xile" },
  { id: "turquia", g: "mon", q: "Digues un president de Turquia" },
  { id: "eua", g: "mon", q: "Digues un president dels Estats Units" },
  { id: "viceeua", g: "mon", q: "Digues un vicepresident o una vicepresidenta dels Estats Units" },
  { id: "reifr", g: "his", q: "Digues un rei de França" },
  { id: "emperador", g: "his", q: "Digues un emperador romà" },
  { id: "papa", g: "his", q: "Digues un papa" },
  { id: "nobelpau", g: "mon", q: "Digues una persona que hagi guanyat el Premi Nobel de la Pau" },
  // Idees, història i organitzacions
  { id: "filpol", g: "idees", q: "Digues un filòsof polític o una filòsofa política" },
  { id: "economista", g: "eco", q: "Digues un economista o una economista" },
  { id: "ideologia", g: "idees", q: "Digues una ideologia política" },
  { id: "formagov", g: "idees", q: "Digues una forma de govern" },
  { id: "sistelec", g: "idees", q: "Digues un sistema electoral" },
  { id: "revolucio", g: "his", q: "Digues una revolució" },
  { id: "guerra", g: "his", q: "Digues una guerra" },
  { id: "tractat", g: "his", q: "Digues un tractat internacional" },
  { id: "movpol", g: "idees", q: "Digues un moviment polític" },
  { id: "partitmon", g: "mon", q: "Digues un partit polític de qualsevol país" },
  { id: "orgint", g: "mon", q: "Digues una organització internacional" },
  { id: "parlament", g: "mon", q: "Digues un parlament o una cambra legislativa" },
  { id: "sindicat", g: "eco", q: "Digues un sindicat de l'Estat espanyol" },
  { id: "diari", g: "ins", q: "Digues un diari de l'Estat espanyol" },
  // Estats del món
  { id: "ue", g: "mon", q: "Digues un estat membre de la Unió Europea" },
  { id: "otan", g: "mon", q: "Digues un país membre de l'OTAN" },
  { id: "commonwealth", g: "mon", q: "Digues un país de la Commonwealth" },
  { id: "opep", g: "mon", q: "Digues un país de l'OPEP" },
  { id: "monarquia", g: "mon", q: "Digues un país que sigui una monarquia" },
  { id: "capitalue", g: "mon", q: "Digues la capital d'un estat de la Unió Europea" },
  { id: "pais", g: "mon", q: "Digues un país del món" },
  { id: "capitalmon", g: "mon", q: "Digues la capital d'un país del món" },
  { id: "llengua", g: "mon", q: "Digues una llengua" },
  { id: "moneda", g: "eco", q: "Digues la moneda d'algun país" },
  { id: "africa", g: "mon", q: "Digues un país d'Àfrica" },
  { id: "asia", g: "mon", q: "Digues un país d'Àsia" },
  { id: "america", g: "mon", q: "Digues un país d'Amèrica" },
  { id: "europa", g: "mon", q: "Digues un país d'Europa" },
  { id: "estatseua", g: "mon", q: "Digues un estat dels Estats Units" },
];

const CatRepte = (() => {
  const NIV = [
    // f: quina part del temps d'aquella categoria compta (una resposta raríssima, només el 30 %)
    { nom: "Sense resposta", e: "⬛", f: 1 }, { nom: "Tòpica", e: "🟫", f: 1 }, { nom: "Previsible", e: "🪨", f: 0.85 },
    { nom: "Curiosa", e: "🔷", f: 0.7 }, { nom: "Rara", e: "🟣", f: 0.5 }, { nom: "Raríssima", e: "💎", f: 0.3 },
  ];
  const QUANTS = ["", "1 de cada 4", "1 de cada 12", "1 de cada 40", "1 de cada 150", "menys d'1 de cada 500"];
  const RENDICIO = 30000; // «No ho sé»: +30 s

  // ---------- Comparar respostes (accents, articles, plurals, femenins i petites faltes) ----------
  const BUIDES = new Set(["el", "la", "els", "les", "l", "lo", "es", "sa", "ses", "en", "na", "un", "una", "uns", "unes", "de", "del", "dels", "d", "i", "a", "the", "y", "o"]);
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/l·l/g, "ll")
    .replace(/[·'’`´\-.,;:!?¡¿"&()«»/]/g, " ").split(/\s+/).filter((w) => w && !BUIDES.has(w)).join(" ");
  function variants(s) {
    const v = new Set([s]);
    if (s.endsWith("s")) v.add(s.slice(0, -1));
    if (s.endsWith("es")) { v.add(s.slice(0, -2)); v.add(s.slice(0, -2) + "a"); }
    if (s.endsWith("ns")) v.add(s.slice(0, -1));
    if (s.length >= 5 && s.endsWith("a")) {
      v.add(s.slice(0, -1));
      if (s.endsWith("ra")) v.add(s.slice(0, -1) + "e");
      if (s.endsWith("da")) v.add(s.slice(0, -2) + "t");
      if (s.endsWith("essa")) v.add(s.slice(0, -4) + "e");
    }
    v.add(s.replace(/ /g, ""));
    return [...v];
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const marge = (n) => (n <= 3 ? 0 : n <= 6 ? 1 : n <= 11 ? 2 : 3);

  // Respostes que surten de les dades de l'app (ordenades de més a menys conegudes)
  const nivellPerOrdre = (i, n) => { const q = i / Math.max(1, n); return q < 0.08 ? 1 : q < 0.2 ? 2 : q < 0.45 ? 3 : q < 0.75 ? 4 : 5; };
  const deLlista = (llista) => { const t = ["", "", "", "", ""]; llista.forEach((x, i) => { const k = nivellPerOrdre(i, llista.length) - 1; t[k] += (t[k] ? "|" : "") + x; }); return t; };
  function derivades(id) {
    try {
      if (id === "circ") return deLlista(PROVINCES.slice().sort((a, b) => b.seats - a.seats).map((p) => p.name));
      if (id === "partit") return deLlista(PARTIES.slice().sort((a, b) => (b.seats || 0) - (a.seats || 0)).map((p) => `${p.sig}/${p.name}`));
      if (id === "congres23") return deLlista(CONGRESS[2023].parties.slice().sort((a, b) => b.seats - a.seats).map((p) => p.name));
      if (id === "figura") return deLlista(FIGURES.map((f) => f.name));
      if (id === "sigla") return deLlista(ACRONYMS.map((a) => `${a.s}/${a.a}`));
      if (id === "terme") {
        const comuns = ["VOT", "ELECCIONS", "PARLAMENT", "GOVERN", "DEMOCRÀCIA", "CONSTITUCIÓ", "DIPUTAT", "ESCÓ", "PARTIT", "INVESTIDURA"];
        const w = [...new Set(GLOSSARY.map((x) => x.w))].sort((a, b) => (comuns.includes(b) ? 1 : 0) - (comuns.includes(a) ? 1 : 0));
        return deLlista(w.map((x) => x.charAt(0) + x.slice(1).toLowerCase()));
      }
      if (id === "parlaut") return deLlista(AUTONOMIES.map((a) => a.parl).filter(Boolean));
      if (id === "govaut") return deLlista(AUTONOMIES.map((a) => a.gov).filter(Boolean));
      if (id === "capaut") return null;
    } catch { /* si falten dades, la categoria només fa servir les altres fonts */ }
    return null;
  }
  const CAPAUT = ["Barcelona|Madrid|Sevilla|València", "Santiago de Compostel·la/Santiago|Vitòria/Gasteiz/Vitòria-Gasteiz|Palma|Saragossa/Zaragoza|Toledo", "Oviedo|Santander|Pamplona/Iruña|Valladolid|Múrcia|Logronyo/Logroño", "Mèrida/Mérida|Las Palmas de Gran Canària/Las Palmas|Santa Cruz de Tenerife", "Ceuta|Melilla"];

  const cache = {};
  function respostes(id) {
    if (cache[id]) return cache[id];
    const rs = [], ix = new Map();
    const afegeix = (noms, nivell) => {
      const claus = [...new Set(noms.flatMap((n) => { const k = norm(n); return k ? [k, k.replace(/ /g, "")] : []; }))];
      const ja = claus.map((k) => ix.get(k)).find(Boolean);
      if (ja) { for (const k of claus) if (!ix.has(k)) { ix.set(k, ja); ja.claus.push(k); } return; }
      const r = { nom: noms[0].trim(), nivell, claus: [] };
      for (const k of claus) if (!ix.has(k)) { ix.set(k, r); r.claus.push(k); }
      if (r.claus.length) rs.push(r);
    };
    const fonts = [typeof CAT_RESP !== "undefined" && CAT_RESP[id], id === "capaut" && CAPAUT, derivades(id)].filter(Boolean);
    for (const t of fonts) t.forEach((niv, i) => niv.split("|").forEach((x) => { if (x.trim()) afegeix(x.split("/"), i + 1); }));
    const w = typeof CAT_WD !== "undefined" && CAT_WD[id];
    if (w) { const fet = rs.length > 0; for (const e of w) afegeix(e.slice(1).split("/"), fet ? Math.max(3, +e[0]) : +e[0]); }
    return (cache[id] = { rs, ix });
  }
  const nResp = (id) => respostes(id).rs.length;
  function busca(id, text) {
    const { rs, ix } = respostes(id), vs = variants(norm(text));
    if (!vs[0]) return null;
    for (const v of vs) { const r = ix.get(v); if (r) return r; }
    const toks = vs[0].split(" ");
    let best = null, bl = 0;
    for (let i = 0; i < toks.length; i++) for (let j = toks.length; j > i; j--) {
      const sub = toks.slice(i, j).join(" ");
      if (sub.length < 4 || sub.length <= bl || sub === vs[0]) continue;
      const r = ix.get(sub); if (r) { best = r; bl = sub.length; }
    }
    if (best) return best;
    if (vs[0].length >= 5) { const c = rs.filter((r) => r.claus.some((k) => k.startsWith(vs[0] + " "))); if (c.length === 1) return c[0]; }
    let bd = 9;
    for (const v of vs) for (const r of rs) for (const c of r.claus) { const d = lev(v, c); if (d <= marge(c.length) && d < bd) { bd = d; best = r; } }
    return best;
  }

  // ---------- Les categories de cada dia ----------
  // Es recorren totes en un ordre fix abans de repetir-ne cap. La 2a i la 3a partida del dia en tenen d'altres.
  const disponibles = () => CATS.filter((c) => nResp(c.id) >= 6);
  function delDia(key, attempt = 1) {
    const llista = disponibles().sort((a, b) => (a.id < b.id ? -1 : 1));
    const ordre = shuffle(llista, seededRng(hashString("cat-ordre")));
    const [y, m, d] = key.split("-").map(Number), [y0, m0, d0] = DAILY_CAT_FROM.split("-").map(Number);
    const dia = Math.max(0, Math.floor(Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 864e5) / 2));
    const cicle = Math.floor(ordre.length / CAT_PER_DIA), volta = Math.floor(dia / cicle);
    const ord = volta ? shuffle(ordre, seededRng(hashString(`cat-ordre-${volta}`))) : ordre;
    const k = dia % cicle;
    const primer = ord.slice(k * CAT_PER_DIA, k * CAT_PER_DIA + CAT_PER_DIA);
    if (attempt === 1) return primer;
    const vist = new Set(primer.map((c) => c.id));
    const altres = shuffle(ord.filter((c) => !vist.has(c.id)), seededRng(hashString(`cat-${key}-${attempt}`)));
    return altres.slice((attempt - 2) * CAT_PER_DIA, (attempt - 1) * CAT_PER_DIA);
  }

  // ---------- La partida (dins del repte diari, reptes.js) ----------
  function start(ctx, key, attempt, preview) {
    const cats = delDia(key, attempt), N = cats.length;
    let i = 0, ended = false, t0 = 0, paused = 0, pauseAt = 0, bonus = 0, penal = 0, rares = 0, tCat = 0;
    const fets = [], recap = [];
    // Escena 3D (js/nit/cat3d.js): l'hemicicle i l'urna. Si no es pot, el repte es juga igual.
    const ESC = [0, 14, 32, 52, 76, 100];
    let s3d = null, escons = 0;
    const escena = h(`<div class="cat3d"><div class="cat3d-hud"><b>0</b> escons <small>Majoria absoluta: 176</small></div></div>`);
    const pintaEscons = (n) => { escons = n; const b = $(".cat3d-hud b", escena); if (b) b.textContent = n; escena.classList.toggle("majoria", n >= 176); };
    import(new URL("js/nit/cat3d.js?v=1", window.PEJ_CDN || document.baseURI).href)
      .then((m) => { if (m.can3d() && !ended && ctx.alive()) { s3d = m.mount(escena); escena.classList.add("on"); } })
      .catch(() => {});
    const elapsed = () => (pauseAt || performance.now()) - t0 - paused + penal - bonus;
    ctx.hud([["q", "Categoria", `1/${N}`], ["t", "Temps", "0,0"], ["e", "Rares", "0"]]);
    ctx.countIn(() => {
      t0 = performance.now();
      ctx.every(100, () => {
        if (ended) return;
        const t = fmtTime(Math.max(0, elapsed()));
        ctx.setHud("t", t);
        const big = $(".daily-clock", ctx.body);
        if (big) big.textContent = t;
      });
      pregunta();
    });
    const punts = () => `<div class="cat-dots">${cats.map((_, k) => `<i class="${k < fets.length ? "n" + fets[k].nivell : k === i ? "on" : ""}">${k < fets.length ? NIV[fets[k].nivell].e : k + 1}</i>`).join("")}</div>`;

    function pregunta() {
      if (pauseAt) { paused += performance.now() - pauseAt; pauseAt = 0; }
      if (i >= N) return end();
      const c = cats[i], intents = [];
      tCat = performance.now();
      ctx.setHud("q", `${i + 1}/${N}`);
      ctx.body.innerHTML = "";
      const card = h(`<div class="card qcard daily-card cat-card">
        ${punts()}
        <div class="q-head"><div class="q-label">Categoria ${i + 1} de ${N}</div><span class="daily-clock">${fmtTime(Math.max(0, elapsed()))}</span></div>
        <div class="q-text">${esc(c.q)}</div>
        <p class="dmec-hint">Val qualsevol resposta correcta. Si és rara, només compta una part del temps que hi has trigat.</p>
        <form class="cat-form" autocomplete="off"><input class="cat-in" type="text" placeholder="Escriu la teva resposta" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="La teva resposta"><button class="btn primary" type="submit">Respon</button></form>
        <div class="cat-intents" aria-live="polite"></div>
        <button class="btn ghost cat-passa" type="button">No ho sé (+30 s)</button>
      </div>`);
      ctx.body.appendChild(escena);
      ctx.body.appendChild(card);
      const inp = $(".cat-in", card);
      setTimeout(() => inp.focus({ preventScroll: true }), 50);
      $(".cat-form", card).addEventListener("submit", (e) => {
        e.preventDefault();
        const text = inp.value.trim(); inp.value = "";
        if (!text || ended) return;
        const r = busca(c.id, text);
        if (r) return resol(c, card, r, intents);
        intents.push(text);
        Sfx.play("ko");
        $(".cat-intents", card).innerHTML = intents.map((t) => `<span>${esc(t)}</span>`).join("") + `<p>No la tenim a la llista. Prova'n una altra!</p>`;
        inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake");
      });
      $(".cat-passa", card).addEventListener("click", () => resol(c, card, null, intents));
    }

    function resol(c, card, r, intents) {
      if (ended || !ctx.alive()) return;
      pauseAt = performance.now();
      const n = r ? r.nivell : 0;
      const estalvi = r ? Math.round((pauseAt - tCat) * (1 - NIV[n].f)) : 0;
      if (r) { bonus += estalvi; if (n >= 4) rares++; Sfx.play("ok"); } else { penal += RENDICIO; Sfx.play("ko"); }
      const seg = (x) => (x / 1000).toLocaleString("ca-ES", { maximumFractionDigits: 1 });
      ctx.setHud("e", rares);
      fets.push({ nivell: n, resposta: r ? r.nom : null });
      const nous = escons + ESC[n];
      if (s3d) s3d.vot(n, (e) => pintaEscons(e)); else pintaEscons(Math.min(350, nous));
      const { rs } = respostes(c.id);
      const topics = rs.filter((x) => x.nivell === 1).slice(0, 4).map((x) => x.nom);
      const rarissimes = shuffle(rs.filter((x) => x.nivell === 5 && (!r || x.nom !== r.nom)), Math.random).slice(0, 3).map((x) => x.nom);
      recap.push({ q: c.q, a: r ? `${r.nom} (${NIV[n].nom.toLowerCase()})` : "Sense resposta", note: `Ho diu molta gent: ${topics.join(", ")}.${rarissimes.length ? ` Rares: ${rarissimes.join(", ")}.` : ""}` });
      card.innerHTML = `${punts()}
        <div class="q-head"><div class="q-label">Categoria ${i + 1} de ${N}</div><span class="daily-clock">${fmtTime(Math.max(0, elapsed()))}</span></div>
        <div class="q-text">${esc(c.q)}</div>
        <div class="cat-ver n${n}">
          <span class="cat-e">${NIV[n].e}</span>
          <div><small>${r ? NIV[n].nom : "Sense resposta"}</small><b>${r ? esc(r.nom) : "No ho sabies"}</b>${r ? `<em>Ho diria ${QUANTS[n]} (estimació)</em>` : ""}</div>
          <strong>${r ? (estalvi ? `−${seg(estalvi)} s` : "✓") : "+30 s"}</strong>
        </div>
        <p class="cat-info"><b>El que diu tothom:</b> ${topics.map(esc).join(", ")}${rarissimes.length ? `<br><b>Gairebé ningú no diu:</b> ${rarissimes.map(esc).join(", ")}` : ""}</p>
        <button class="btn primary cat-seg" type="button">${i + 1 < N ? "Següent categoria" : "Acaba"}</button>`;
      if (r) floatPoints(card, estalvi ? `−${seg(estalvi)} s` : "✓"); else floatPoints(card, "+30 s", true);
      const bt = $(".cat-seg", card);
      bt.focus({ preventScroll: true });
      bt.addEventListener("click", () => { i++; pregunta(); });
    }

    function end() {
      if (ended) return;
      ended = true;
      const ms = Math.max(3000, Math.round(elapsed()));
      const hits = fets.filter((f) => f.nivell > 0).length, errors = N - hits;
      const grid = fets.map((f) => NIV[f.nivell].e).join("");
      const totEscons = Math.min(350, fets.reduce((a, f) => a + ESC[f.nivell], 0));
      const unit = `${hits}/${N} categories · ${totEscons} escons${totEscons >= 176 ? " (majoria absoluta!)" : ""}`;
      setTimeout(() => { if (s3d) { s3d.destroy(); s3d = null; } }, 0);
      if (preview) return ctx.finish({ score: hits, noRecord: true, xp: 0, display: fmtTime(ms), ratio: hits / N, unit, verdict: "Vista prèvia del repte de categories: aquesta partida no compta per a res.", extraHtml: `<div class="daily-share"><div class="share-grid">${grid}</div></div>`, recap });
      const d = Progress.data.daily;
      const prev = dailyResult(key), first = !prev;
      const counts = attempt <= DAILY_MAX, better = counts && (!prev || ms < prev.ms);
      let xp = 0, sub = null, saved = null;
      if (first) {
        const st = dailyStreakAfter(d, key);
        d.streak = st.streak; d.last = key;
        if (st.frozen) { d.frozen = [...(d.frozen || []), st.frozen].slice(-60); saved = st.frozen; }
        DAILY_MILESTONES.forEach(([n, id]) => { if (d.streak >= n) ctx.achieve(id); });
        xp = 40 + hits * 20 + rares * 15 + Math.max(0, 90 - Math.round(ms / 1000));
      } else xp = hits * 8;
      if (better) {
        d.scores[key] = { ms, hits, errors, grid, n: attempt, tot: N };
        sub = window.Online?.submitDaily?.(key, { ms, hits, errors, n: attempt });
      }
      Progress.save();
      Progress.record("diari", hits, xp);
      ctx.finish({
        score: hits, noRecord: true, xp, display: fmtTime(ms), ratio: hits / N, unit,
        verdict: !first ? dailyPracticeVerdict(attempt, better, prev) : rares >= 3 ? "Quina ment més rara! Comparteix-ho i repta els teus amics." : hits === N ? "Totes les categories! Ara prova de dir respostes més rares." : "Demà, més! Com més rara la resposta, més temps et resta.",
        extraHtml: `<div class="daily-share">
            <div class="share-grid">${grid}</div>
            ${first ? `<p class="daily-streak-res">🔥 <b>${d.streak} ${d.streak === 1 ? "dia" : "dies"} de ratxa</b>${saved ? " · el comodí 🧊 d'aquesta setmana l'ha salvada" : ""}</p>` : ""}
            <div class="daily-share-btns"><button class="btn primary" data-share-img>Comparteix la imatge</button><button class="btn" data-share-daily>Comparteix el text</button></div>
            <a class="btn ghost" href="#ranking">Veure el rànquing</a>
          </div>
          <div id="daily-rank"></div>
          ${dailyCalendar(0)}`,
        onShown(body) {
          $("[data-share-daily]", body)?.addEventListener("click", () => shareDaily(key));
          $("[data-share-img]", body)?.addEventListener("click", () => shareDailyImage(key));
          if (window.Online?.renderDailyMini) Promise.resolve(sub).then(() => window.Online.renderDailyMini($("#daily-rank", body), key));
        },
        recap,
      });
    }
  }

  return { start, delDia, nResp, busca, respostes, disponibles, NIV };
})();
