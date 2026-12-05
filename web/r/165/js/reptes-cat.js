// Repte de categories (com el joc Raresa): a partir de DAILY_CAT_FROM, un dia sí i un dia no, el repte diari són 4
// categories de resposta oberta («Digues un president de la Generalitat»…). Val qualsevol resposta correcta, però les
// que diria poca gent resten segons al cronòmetre. El rànquing, la ratxa i la imatge per compartir són els de sempre.
// Les respostes: categories-pol.js (fetes a mà), categories-wd.js (de Wikidata) i dades de l'app (partits, províncies…).

const DAILY_CAT_FROM = "2026-12-03";
const CAT_PER_DIA = 4;
const CAT_WD_V = 2; // puja-ho quan es regeneri js/categories-wd.js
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

  const UNIO = {
    politicesp: ["presgov", "presgen", "ministre", "conseller", "diputat", "senador", "parlcat", "eurodip", "alcmad", "prescongres", "presparlcat", "lehendakari", "andalusia", "galicia", "pval", "cmadrid", "pbalears", "parago", "pnavarra"],
    partit: ["partitesp"],
  };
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
    // Algunes categories també accepten les respostes d'altres (un diputat també és un polític)
    if (typeof CAT_WD !== "undefined") for (const o of UNIO[id] || []) for (const e of CAT_WD[o] || []) afegeix(e.slice(1).split("/"), Math.max(3, +e[0]));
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
    // La resposta és un tros sencer d'una de les nostres («successions» → «impost de successions», «Jordi Turull» →
    // «Jordi Turull i Negre»). Si n'hi ha diverses, només si és prou concreta, i es tria la més coneguda.
    if (vs[0].length >= 3) {
      const tros = ` ${vs[0]} `, c = rs.filter((r) => r.claus.some((k) => ` ${k} `.includes(tros)));
      if (c.length && (c.length <= 3 || vs[0].includes(" "))) return c.reduce((a, b) => (b.nivell < a.nivell ? b : a));
    }
    if (vs[0].length >= 5) { const c = rs.filter((r) => r.claus.some((k) => k.startsWith(vs[0] + " "))); if (c.length === 1) return c[0]; }
    let bd = 9;
    for (const v of vs) for (const r of rs) for (const c of r.claus) { const d = lev(v, c); if (d <= marge(c.length) && d < bd) { bd = d; best = r; } }
    return best;
  }

  // ---------- Les categories de cada dia ----------
  // Es recorren totes en un ordre fix abans de repetir-ne cap. La 2a i la 3a partida del dia en tenen d'altres.
  // La llista de categories en joc és fixa (no depèn de quantes respostes té cadascuna), perquè les dades grans de
  // Wikidata es carreguen només quan es juga i perquè ampliar respostes no canviï les categories de cap dia.
  const FORA = ["ministre", "russia"];
  const disponibles = () => CATS.filter((c) => !FORA.includes(c.id));
  // categories-wd.js pesa força: només es baixa quan algú juga
  let carregant = null;
  function carregaDades() {
    if (typeof CAT_WD !== "undefined") return Promise.resolve();
    if (!carregant) carregant = new Promise((ok) => {
      const sc = document.createElement("script");
      sc.src = new URL("js/categories-wd.js?v=" + CAT_WD_V, window.PEJ_CDN || document.baseURI).href;
      sc.onload = () => { for (const k in cache) delete cache[k]; ok(); };
      sc.onerror = () => { carregant = null; ok(); };
      document.head.appendChild(sc);
    });
    return carregant;
  }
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
  // El món (js/nit/campanya.js): el globus de la campanya puja més com més rara és la resposta.
  const METRES = [0, 150, 350, 600, 900, 1300];
  const ETIQ = ["Sense resposta", "Tòpica", "Previsible", "Curiosa", "Rara", "Raríssima"];
  const COL = ["#55505f", "#b07a50", "#8f98a3", "#2a8fc7", "#7a3fd0", "#c99a00"];
  const fm = (n) => Math.round(n).toLocaleString("ca-ES").replace(/\s/g, ".");
  function start(ctx, key, attempt, preview) {
    const cats = delDia(key, attempt), N = cats.length;
    let i = 0, ended = false, t0 = 0, paused = 0, pauseAt = 0, bonus = 0, penal = 0, rares = 0, tCat = 0, metres = 0;
    const fets = [], recap = [];
    const elapsed = () => (pauseAt || performance.now()) - t0 - paused + penal - bonus;
    // L'escenari ocupa tota la pantalla, darrere de la partida
    document.body.classList.add("cw-on");
    const mon = h(`<div class="cw-mon" aria-hidden="true">
      <div class="cw-alt"><span>La plaça del poble</span><em>Majoria absoluta a 4.800 m</em></div>
      <div class="cw-avis"></div>
    </div>`);
    document.body.appendChild(mon);
    let g3 = null;
    const avis = (k, b, s) => { const el = $(".cw-avis", mon); el.innerHTML = `<small>${esc(k)}</small><b>${esc(b)}</b>${s ? `<span>${esc(s)}</span>` : ""}`; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); };
    import(new URL("js/nit/campanya.js?v=1", window.PEJ_CDN || document.baseURI).href).then((m) => {
      if (ended && !preview) return;
      g3 = m.mount(mon, {
        onCapa: (nom, k) => { if (k) { avis("Nova altura", nom); Sfx.play("ok"); } },
        onTroballa: (T) => avis("Troballa", T.nom, T.txt),
        onFrame: (alt, capa) => { ctx.setHud("e", `${fm(alt)} m`); const s = $(".cw-alt span", mon); if (s) s.textContent = m.CAPES[capa].nom; const e = $(".cw-alt em", mon); if (e) e.textContent = alt >= m.ALT_MAJORIA ? "Majoria absoluta!" : `Majoria absoluta a ${fm(m.ALT_MAJORIA)} m`; },
      });
    }).catch(() => {});
    const neteja = () => { document.body.classList.remove("cw-on"); if (g3) g3.destroy(); mon.remove(); };
    const vigila = setInterval(() => { if (!ctx.alive()) { clearInterval(vigila); neteja(); } }, 1000);

    ctx.hud([["q", "Categoria", `1/${N}`], ["t", "Temps", "0,0"], ["e", "Altitud", "0 m"]]);
    // El primer cop, una explicació curta abans de començar (mentre es baixen les respostes)
    const dades = carregaDades();
    const comença = () => dades.then(() => { if (ctx.alive()) ctx.countIn(arrenca); });
    if (store.get("pej-cat-intro", false)) comença();
    else {
      ctx.body.innerHTML = "";
      const card = h(`<div class="cw-card cw-intro">
        <div class="cw-cap"><span>Com es juga</span><span>4 categories</span></div>
        <p class="cw-q">Digues respostes que no diria ningú</p>
        <ol class="cw-passos">
          <li><b>Escriu una resposta</b> per a cada categoria. Val qualsevol resposta correcta, encara que no la diguis exacta.</li>
          <li><b>Com més rara, més amunt.</b> Una resposta poc dita fa pujar el globus de la campanya i resta temps al cronòmetre.</li>
          <li><b>Si no en saps cap,</b> passa amb «No ho sé», però suma 30 segons.</li>
          <li><b>Guanya qui acaba abans</b>, amb el temps ja descomptat. L'objectiu: arribar a la majoria absoluta, a 4.800 m.</li>
        </ol>
        <button class="cw-bt gran" type="button">Som-hi</button>
      </div>`);
      ctx.body.appendChild(card);
      $(".cw-bt", card).addEventListener("click", () => { store.set("pej-cat-intro", true); Sfx.play("pick"); card.remove(); comença(); });
    }
    function arrenca() {
      t0 = performance.now();
      ctx.every(100, () => {
        if (ended) return;
        const t = fmtTime(Math.max(0, elapsed()));
        ctx.setHud("t", t);
        const big = $(".cw-rellotge", ctx.body);
        if (big) big.textContent = t;
      });
      pregunta();
    }
    const tram = () => `<div class="cw-tram">${cats.map((_, k) => `<i style="${k < fets.length ? `background:${COL[fets[k].nivell]}` : ""}" class="${k === i && k >= fets.length ? "ara" : ""}"></i>`).join("")}</div>`;

    function pregunta() {
      if (pauseAt) { paused += performance.now() - pauseAt; pauseAt = 0; }
      if (i >= N) return cimera();
      const c = cats[i], intents = [];
      tCat = performance.now();
      ctx.setHud("q", `${i + 1}/${N}`);
      ctx.body.innerHTML = "";
      const card = h(`<section class="cw-card">
        ${tram()}
        <header class="cw-cap"><span>Categoria ${i + 1} de ${N}</span><span class="cw-rellotge">${fmtTime(Math.max(0, elapsed()))}</span></header>
        <h2 class="cw-q">${esc(c.q)}</h2>
        <form class="cw-form" autocomplete="off"><input class="cw-in" type="text" placeholder="Escriu la teva resposta" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="La teva resposta"><button class="cw-bt" type="submit">Respon</button></form>
        <p class="cw-pista">Com més rara la resposta, més amunt puja el globus i menys temps compta.</p>
        <p class="cw-intents" aria-live="polite"></p>
        <button class="cw-passa" type="button">No ho sé (+30 s)</button>
      </section>`);
      ctx.body.appendChild(card);
      const inp = $(".cw-in", card);
      setTimeout(() => inp.focus({ preventScroll: true }), 50);
      $(".cw-form", card).addEventListener("submit", (e) => {
        e.preventDefault();
        const text = inp.value.trim(); inp.value = "";
        if (!text || ended) return;
        const r = busca(c.id, text);
        if (r) return resol(c, card, r);
        intents.push(text);
        Sfx.play("ko");
        $(".cw-intents", card).innerHTML = `<span>No la tenim:</span> ${intents.map((t) => `<s>${esc(t)}</s>`).join(" / ")}. Prova'n una altra.`;
        inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake");
      });
      $(".cw-passa", card).addEventListener("click", () => resol(c, card, null));
    }

    function resol(c, card, r) {
      if (ended || !ctx.alive()) return;
      pauseAt = performance.now();
      const n = r ? r.nivell : 0;
      const estalvi = r ? Math.round((pauseAt - tCat) * (1 - NIV[n].f)) : 0;
      if (r) { bonus += estalvi; if (n >= 4) rares++; Sfx.play("ok"); } else { penal += RENDICIO; Sfx.play("ko"); }
      fets.push({ nivell: n, resposta: r ? r.nom : null });
      metres += METRES[n];
      const seg = (x) => (x / 1000).toLocaleString("ca-ES", { maximumFractionDigits: 1 });
      const { rs } = respostes(c.id);
      const topics = rs.filter((x) => x.nivell === 1).slice(0, 4).map((x) => x.nom);
      const rarissimes = shuffle(rs.filter((x) => x.nivell === 5 && (!r || x.nom !== r.nom)), Math.random).slice(0, 3).map((x) => x.nom);
      recap.push({ q: c.q, a: r ? `${r.nom} (${ETIQ[n].toLowerCase()})` : "Sense resposta", note: `Ho diu molta gent: ${topics.join(", ")}.${rarissimes.length ? ` Rares: ${rarissimes.join(", ")}.` : ""}` });
      card.innerHTML = `${tram()}
        <header class="cw-cap"><span>Categoria ${i + 1} de ${N}</span><span class="cw-rellotge">${fmtTime(Math.max(0, elapsed()))}</span></header>
        <p class="cw-q petita">${esc(c.q)}</p>
        <div class="cw-ver" style="--c:${COL[n]}">
          <div class="cw-ver-et">${esc(ETIQ[n])}${r ? ` · ho diria ${QUANTS[n]}` : ""}</div>
          <div class="cw-ver-r">${r ? esc(r.nom) : "No ho sabies"}</div>
          <div class="cw-ver-n"><span><b>+${fm(METRES[n])}</b> m d'altitud</span><span><b>${r ? (estalvi ? `−${seg(estalvi)}` : "0") : "+30"}</b> s</span></div>
        </div>
        <dl class="cw-info"><dt>El que diu tothom</dt><dd>${topics.map(esc).join(", ")}</dd>${rarissimes.length ? `<dt>Gairebé ningú no diu</dt><dd>${rarissimes.map(esc).join(", ")}</dd>` : ""}</dl>
        <button class="cw-bt gran cw-seg" type="button" disabled>${r ? "El globus puja…" : "…"}</button>`;
      const bt = $(".cw-seg", card);
      const llest = () => { if (!bt.isConnected) return; bt.disabled = false; bt.textContent = i + 1 < N ? "Següent categoria" : "Mira fins on has arribat"; bt.focus({ preventScroll: true }); };
      if (g3) g3.puja(METRES[n], n, llest); else setTimeout(llest, 400);
      bt.addEventListener("click", () => { i++; pregunta(); });
    }

    // Abans del resultat: la càmera s'allunya i es veu tot el viatge
    function cimera() {
      pauseAt = pauseAt || performance.now();
      if (g3) g3.final();
      const arriba = metres >= 4800;
      ctx.body.innerHTML = "";
      ctx.body.appendChild(h(`<section class="cw-card cw-fi">
        <header class="cw-cap"><span>${arriba ? "Majoria absoluta" : "Final del viatge"}</span><span>${fets.filter((f) => f.nivell >= 4).length} rares</span></header>
        <div class="cw-fi-n">${fm(metres)}<small> m</small></div>
        <p class="cw-fi-t">${arriba ? "Has arribat a la majoria absoluta!" : `Fins a ${esc(nomCapa(metres))}`}</p>
        <div class="cw-tram gran">${fets.map((f) => `<i style="background:${COL[f.nivell]}" title="${esc(ETIQ[f.nivell])}"></i>`).join("")}</div>
        <button class="cw-bt gran" type="button">Veure el resultat</button>
      </section>`));
      $(".cw-fi .cw-bt", ctx.body).addEventListener("click", end);
    }
    const nomCapa = (m) => [[0, "la plaça del poble"], [200, "les teulades"], [900, "els núvols de propaganda"], [1800, "el cel de les enquestes"], [2800, "la tempesta del debat"], [3800, "l'estratosfera de l'escrutini"], [4800, "la majoria absoluta"]].filter(([d]) => m >= d).pop()[1];

    function end() {
      if (ended) return;
      ended = true;
      clearInterval(vigila); neteja();
      const ms = Math.max(3000, Math.round(elapsed()));
      const hits = fets.filter((f) => f.nivell > 0).length, errors = N - hits;
      const grid = fets.map((f) => NIV[f.nivell].e).join("");
      const quadres = `<div class="cw-tram gran">${fets.map((f) => `<i style="background:${COL[f.nivell]}"></i>`).join("")}</div>`;
      const unit = `${hits}/${N} categories · ${fm(metres)} m d'altitud${metres >= 4800 ? " (majoria absoluta!)" : ""}`;
      if (preview) return ctx.finish({ score: hits, noRecord: true, xp: 0, display: fmtTime(ms), ratio: hits / N, unit, verdict: "Vista prèvia del repte de categories: aquesta partida no compta per a res.", extraHtml: `<div class="daily-share">${quadres}</div>`, recap });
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
        d.scores[key] = { ms, hits, errors, grid, n: attempt, tot: N, m: metres };
        sub = window.Online?.submitDaily?.(key, { ms, hits, errors, n: attempt });
      }
      Progress.save();
      Progress.record("diari", hits, xp);
      ctx.finish({
        score: hits, noRecord: true, xp, display: fmtTime(ms), ratio: hits / N, unit,
        verdict: !first ? dailyPracticeVerdict(attempt, better, prev) : metres >= 4800 ? "Majoria absoluta. Comparteix-ho i repta els teus amics." : hits === N ? "Totes les categories! Ara prova de dir respostes més rares." : "Demà, més! Com més rara la resposta, més amunt arribes.",
        extraHtml: `<div class="daily-share">
            ${quadres}
            ${first ? `<p class="daily-streak-res"><b>${d.streak} ${d.streak === 1 ? "dia" : "dies"} de ratxa</b>${saved ? " · el comodí d'aquesta setmana l'ha salvada" : ""}</p>` : ""}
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
