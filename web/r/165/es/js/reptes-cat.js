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
  { id: "presgov", g: "esp", q: "Di un presidente del Gobierno de España" },
  { id: "presgen", g: "cat", q: "Di un presidente de la Generalitat de Cataluña" },
  { id: "diputat", g: "esp", q: "Di un diputado o una diputada del Congreso (de cualquier legislatura)" },
  { id: "parlcat", g: "cat", q: "Di un diputado o una diputada del Parlament de Catalunya (de cualquier legislatura)" },
  { id: "senador", g: "esp", q: "Di un senador o una senadora (de cualquier legislatura)" },
  { id: "conseller", g: "cat", q: "Di un consejero o una consejera de la Generalitat (de cualquier época)" },
  { id: "eurodip", g: "esp", q: "Di un eurodiputado o una eurodiputada del Estado español" },
  { id: "ministre", g: "esp", q: "Di un ministro o una ministra de España (de cualquier época)" },
  { id: "politicesp", g: "esp", q: "Di un político o una política del Estado español" },
  { id: "alcbcn", g: "cat", q: "Di un alcalde o una alcaldesa de Barcelona" },
  { id: "alcmad", g: "esp", q: "Di un alcalde o una alcaldesa de Madrid" },
  { id: "prescongres", g: "esp", q: "Di un presidente o una presidenta del Congreso de los Diputados" },
  { id: "presparlcat", g: "cat", q: "Di un presidente o una presidenta del Parlament de Catalunya" },
  { id: "monarca", g: "esp", q: "Di un rey o una reina de España" },
  { id: "lehendakari", g: "aut", q: "Di un lehendakari (presidente del Gobierno Vasco)" },
  { id: "andalusia", g: "aut", q: "Di un presidente o una presidenta de la Junta de Andalucía" },
  { id: "galicia", g: "aut", q: "Di un presidente de la Xunta de Galicia" },
  { id: "pval", g: "aut", q: "Di un presidente o una presidenta de la Generalitat Valenciana" },
  { id: "cmadrid", g: "aut", q: "Di un presidente o una presidenta de la Comunidad de Madrid" },
  { id: "pbalears", g: "aut", q: "Di un presidente o una presidenta del Gobierno de las Islas Baleares" },
  { id: "parago", g: "aut", q: "Di un presidente o una presidenta del Gobierno de Aragón" },
  { id: "pnavarra", g: "aut", q: "Di un presidente o una presidenta del Gobierno de Navarra" },
  { id: "candidat", g: "esp", q: "Di un candidato o una candidata a la presidencia en las elecciones generales de 2026" },
  { id: "partit", g: "esp", q: "Di un partido político del Estado español" },
  { id: "partitcat", g: "cat", q: "Di un partido que haya tenido diputados en el Parlament de Catalunya" },
  { id: "congres23", g: "esp", q: "Di un partido que sacó escaños en el Congreso el 23-J de 2023" },
  { id: "figura", g: "esp", q: "Di un personaje político que salga en Política en Joc" },
  // Territori i institucions
  { id: "circ", g: "ter", q: "Di una circunscripción de las elecciones al Congreso" },
  { id: "capaut", g: "ter", q: "Di una capital de comunidad autónoma" },
  { id: "comunitat", g: "ter", q: "Di una comunidad autónoma" },
  { id: "provincia", g: "ter", q: "Di una provincia del Estado español" },
  { id: "comarca", g: "ter", q: "Di una comarca de Cataluña" },
  { id: "municipi", g: "ter", q: "Di un municipio de Cataluña" },
  { id: "parlaut", g: "ins", q: "Di el nombre de un parlamento autonómico" },
  { id: "govaut", g: "ins", q: "Di el nombre de un gobierno autonómico" },
  { id: "instest", g: "ins", q: "Di una institución del Estado" },
  { id: "inscat", g: "ins", q: "Di una institución de Cataluña" },
  { id: "insue", g: "ins", q: "Di una institución o un organismo de la Unión Europea" },
  { id: "onu", g: "ins", q: "Di un órgano o una agencia de las Naciones Unidas" },
  { id: "seu", g: "ins", q: "Di un edificio donde hay una sede del poder político" },
  { id: "carrec", g: "ins", q: "Di un cargo político" },
  { id: "tipelec", g: "ins", q: "Di un tipo de elección o de votación" },
  { id: "eleccio", g: "ins", q: "Di un año en que hubo elecciones generales en España" },
  { id: "drets", g: "ins", q: "Di un derecho fundamental" },
  { id: "impost", g: "eco", q: "Di un impuesto o una tasa" },
  { id: "economia", g: "eco", q: "Di un concepto de economía que salga en las noticias" },
  { id: "ministeri", g: "ins", q: "Di un ministerio que haya existido en algún gobierno de España" },
  { id: "conselleria", g: "ins", q: "Di una consejería que haya existido en el Govern de la Generalitat" },
  { id: "llenguaoficial", g: "ter", q: "Di una lengua oficial en algún territorio del Estado español" },
  { id: "mitja", g: "ins", q: "Di un medio de comunicación en catalán" },
  { id: "sigla", g: "ins", q: "Di una sigla de la política" },
  { id: "terme", g: "ins", q: "Di una palabra del diccionario de la política" },
  // Món
  { id: "pmuk", g: "mon", q: "Di un primer ministro o una primera ministra del Reino Unido" },
  { id: "presfr", g: "mon", q: "Di un presidente de Francia" },
  { id: "canceller", g: "mon", q: "Di un canciller o una canciller de Alemania" },
  { id: "comissio", g: "mon", q: "Di un presidente o una presidenta de la Comisión Europea" },
  { id: "sgonu", g: "mon", q: "Di un secretario general de las Naciones Unidas" },
  { id: "pmita", g: "mon", q: "Di un primer ministro o una primera ministra de Italia" },
  { id: "presport", g: "mon", q: "Di un presidente de Portugal" },
  { id: "pmport", g: "mon", q: "Di un primer ministro de Portugal" },
  { id: "argentina", g: "mon", q: "Di un presidente o una presidenta de Argentina" },
  { id: "mexic", g: "mon", q: "Di un presidente o una presidenta de México" },
  { id: "brasil", g: "mon", q: "Di un presidente o una presidenta de Brasil" },
  { id: "canada", g: "mon", q: "Di un primer ministro o una primera ministra de Canadá" },
  { id: "japo", g: "mon", q: "Di un primer ministro o una primera ministra de Japón" },
  { id: "russia", g: "mon", q: "Di un presidente de Rusia" },
  { id: "india", g: "mon", q: "Di un primer ministro o una primera ministra de la India" },
  { id: "colombia", g: "mon", q: "Di un presidente de Colombia" },
  { id: "xile", g: "mon", q: "Di un presidente o una presidenta de Chile" },
  { id: "turquia", g: "mon", q: "Di un presidente de Turquía" },
  { id: "eua", g: "mon", q: "Di un presidente de los Estados Unidos" },
  { id: "viceeua", g: "mon", q: "Di un vicepresidente o una vicepresidenta de los Estados Unidos" },
  { id: "reifr", g: "his", q: "Di un rey de Francia" },
  { id: "emperador", g: "his", q: "Di un emperador romano" },
  { id: "papa", g: "his", q: "Di un papa" },
  { id: "nobelpau", g: "mon", q: "Di una persona que haya ganado el Premio Nobel de la Paz" },
  // Idees, història i organitzacions
  { id: "filpol", g: "idees", q: "Di un filósofo político o una filósofa política" },
  { id: "economista", g: "eco", q: "Di un economista o una economista" },
  { id: "ideologia", g: "idees", q: "Di una ideología política" },
  { id: "formagov", g: "idees", q: "Di una forma de gobierno" },
  { id: "sistelec", g: "idees", q: "Di un sistema electoral" },
  { id: "revolucio", g: "his", q: "Di una revolución" },
  { id: "guerra", g: "his", q: "Di una guerra" },
  { id: "tractat", g: "his", q: "Di un tratado internacional" },
  { id: "movpol", g: "idees", q: "Di un movimiento político" },
  { id: "partitmon", g: "mon", q: "Di un partido político de cualquier país" },
  { id: "orgint", g: "mon", q: "Di una organización internacional" },
  { id: "parlament", g: "mon", q: "Di un parlamento o una cámara legislativa" },
  { id: "sindicat", g: "eco", q: "Di un sindicato del Estado español" },
  { id: "diari", g: "ins", q: "Di un periódico del Estado español" },
  // Estats del món
  { id: "ue", g: "mon", q: "Di un estado miembro de la Unión Europea" },
  { id: "otan", g: "mon", q: "Di un país miembro de la OTAN" },
  { id: "commonwealth", g: "mon", q: "Di un país de la Commonwealth" },
  { id: "opep", g: "mon", q: "Di un país de la OPEP" },
  { id: "monarquia", g: "mon", q: "Di un país que sea una monarquía" },
  { id: "capitalue", g: "mon", q: "Di la capital de un estado de la Unión Europea" },
  { id: "pais", g: "mon", q: "Di un país del mundo" },
  { id: "capitalmon", g: "mon", q: "Di la capital de un país del mundo" },
  { id: "llengua", g: "mon", q: "Di una lengua" },
  { id: "moneda", g: "eco", q: "Di la moneda de algún país" },
  { id: "africa", g: "mon", q: "Di un país de África" },
  { id: "asia", g: "mon", q: "Di un país de Asia" },
  { id: "america", g: "mon", q: "Di un país de América" },
  { id: "europa", g: "mon", q: "Di un país de Europa" },
  { id: "estatseua", g: "mon", q: "Di un estado de los Estados Unidos" },
];

const CatRepte = (() => {
  const NIV = [
    // f: quina part del temps d'aquella categoria compta (una resposta raríssima, només el 30 %)
    { nom: "Sin respuesta", e: "⬛", f: 1 }, { nom: "Típica", e: "🟫", f: 1 }, { nom: "Previsible", e: "🪨", f: 0.85 },
    { nom: "Curiosa", e: "🔷", f: 0.7 }, { nom: "Rara", e: "🟣", f: 0.5 }, { nom: "Rarísima", e: "💎", f: 0.3 },
  ];
  const QUANTS = ["", "1 de cada 4", "1 de cada 12", "1 de cada 40", "1 de cada 150", "menos de 1 de cada 500"];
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
        const comuns = ["VOTO", "ELECCIONS", "PARLAMENT", "GOVERN", "DEMOCRACIA", "CONSTITUCIÓN", "DIPUTAT", "ESCAÑO", "PARTIT", "INVESTIDURA"];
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
  const ETIQ = ["Sin respuesta", "Típica", "Previsible", "Curiosa", "Rara", "Rarísima"];
  const COL = ["#55505f", "#b07a50", "#8f98a3", "#2a8fc7", "#7a3fd0", "#c99a00"];
  const fm = (n) => Math.round(n).toLocaleString("es-ES").replace(/\s/g, ".");
  function start(ctx, key, attempt, preview) {
    const cats = delDia(key, attempt), N = cats.length;
    let i = 0, ended = false, t0 = 0, paused = 0, pauseAt = 0, bonus = 0, penal = 0, rares = 0, tCat = 0, metres = 0;
    const fets = [], recap = [];
    const elapsed = () => (pauseAt || performance.now()) - t0 - paused + penal - bonus;
    // L'escenari ocupa tota la pantalla, darrere de la partida
    document.body.classList.add("cw-on");
    const mon = h(`<div class="cw-mon" aria-hidden="true">
      <div class="cw-alt"><span>La plaza del pueblo</span><em>Mayoría absoluta a 4.800 m</em></div>
      <div class="cw-avis"></div>
    </div>`);
    document.body.appendChild(mon);
    let g3 = null;
    const avis = (k, b, s) => { const el = $(".cw-avis", mon); el.innerHTML = `<small>${esc(k)}</small><b>${esc(b)}</b>${s ? `<span>${esc(s)}</span>` : ""}`; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); };
    import(new URL("js/nit/campanya.js?v=1", window.PEJ_CDN || document.baseURI).href).then((m) => {
      if (ended && !preview) return;
      g3 = m.mount(mon, {
        onCapa: (nom, k) => { if (k) { avis("Nueva altura", nom); Sfx.play("ok"); } },
        onTroballa: (T) => avis("Hallazgo", T.nom, T.txt),
        onFrame: (alt, capa) => { ctx.setHud("e", `${fm(alt)} m`); const s = $(".cw-alt span", mon); if (s) s.textContent = m.CAPES[capa].nom; const e = $(".cw-alt em", mon); if (e) e.textContent = alt >= m.ALT_MAJORIA ? "¡Mayoría absoluta!" : `Mayoría absoluta a ${fm(m.ALT_MAJORIA)} m`; },
      });
    }).catch(() => {});
    const neteja = () => { document.body.classList.remove("cw-on"); if (g3) g3.destroy(); mon.remove(); };
    const vigila = setInterval(() => { if (!ctx.alive()) { clearInterval(vigila); neteja(); } }, 1000);

    ctx.hud([["q", "Categoría", `1/${N}`], ["t", "Tiempo", "0,0"], ["e", "Altitud", "0 m"]]);
    // El primer cop, una explicació curta abans de començar (mentre es baixen les respostes)
    const dades = carregaDades();
    const comença = () => dades.then(() => { if (ctx.alive()) ctx.countIn(arrenca); });
    if (store.get("pej-cat-intro", false)) comença();
    else {
      ctx.body.innerHTML = "";
      const card = h(`<div class="cw-card cw-intro">
        <div class="cw-cap"><span>Cómo se juega</span><span>4 categorías</span></div>
        <p class="cw-q">Di respuestas que no diría nadie</p>
        <ol class="cw-passos">
          <li><b>Escribe una respuesta</b> para cada categoría. Vale cualquier respuesta correcta, aunque no la digas exacta.</li>
          <li><b>Cuanto más rara, más arriba.</b> Una respuesta poco dicha hace subir el globo de la campaña y resta tiempo al cronómetro.</li>
          <li><b>Si no sabes ninguna,</b> pasa con «No lo sé», pero suma 30 segundos.</li>
          <li><b>Gana quien acaba antes</b>, con el tiempo ya descontado. El objetivo: llegar a la mayoría absoluta, a 4.800 m.</li>
        </ol>
        <button class="cw-bt gran" type="button">Vamos</button>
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
    const tram = () => `<div class="cw-tram">${cats.map((_, k) => `<i style="${k < fets.length ? `background:${COL[fets[k].nivell]}` : ""}" class="${k === i && k >= fets.length ? "ahora" : ""}"></i>`).join("")}</div>`;

    function pregunta() {
      if (pauseAt) { paused += performance.now() - pauseAt; pauseAt = 0; }
      if (i >= N) return cimera();
      const c = cats[i], intents = [];
      tCat = performance.now();
      ctx.setHud("q", `${i + 1}/${N}`);
      ctx.body.innerHTML = "";
      const card = h(`<section class="cw-card">
        ${tram()}
        <header class="cw-cap"><span>Categoría ${i + 1} de ${N}</span><span class="cw-rellotge">${fmtTime(Math.max(0, elapsed()))}</span></header>
        <h2 class="cw-q">${esc(c.q)}</h2>
        <form class="cw-form" autocomplete="off"><input class="cw-in" type="text" placeholder="Escribe tu respuesta" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Tu respuesta"><button class="cw-bt" type="submit">Responde</button></form>
        <p class="cw-pista">Cuanto más rara la respuesta, más sube el globo y menos tiempo cuenta.</p>
        <p class="cw-intents" aria-live="polite"></p>
        <button class="cw-passa" type="button">No lo sé (+30 s)</button>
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
        $(".cw-intents", card).innerHTML = `<span>No la tenemos:</span> ${intents.map((t) => `<s>${esc(t)}</s>`).join(" / ")}. Prueba otra.`;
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
      const seg = (x) => (x / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 });
      const { rs } = respostes(c.id);
      const topics = rs.filter((x) => x.nivell === 1).slice(0, 4).map((x) => x.nom);
      const rarissimes = shuffle(rs.filter((x) => x.nivell === 5 && (!r || x.nom !== r.nom)), Math.random).slice(0, 3).map((x) => x.nom);
      recap.push({ q: c.q, a: r ? `${r.nom} (${ETIQ[n].toLowerCase()})` : "Sin respuesta", note: `Lo dice mucha gente: ${topics.join(", ")}.${rarissimes.length ? ` Raras: ${rarissimes.join(", ")}.` : ""}` });
      card.innerHTML = `${tram()}
        <header class="cw-cap"><span>Categoría ${i + 1} de ${N}</span><span class="cw-rellotge">${fmtTime(Math.max(0, elapsed()))}</span></header>
        <p class="cw-q petita">${esc(c.q)}</p>
        <div class="cw-ver" style="--c:${COL[n]}">
          <div class="cw-ver-et">${esc(ETIQ[n])}${r ? ` · lo diría ${QUANTS[n]}` : ""}</div>
          <div class="cw-ver-r">${r ? esc(r.nom) : "No lo sabías"}</div>
          <div class="cw-ver-n"><span><b>+${fm(METRES[n])}</b> m de altitud</span><span><b>${r ? (estalvi ? `−${seg(estalvi)}` : "0") : "+30"}</b> s</span></div>
        </div>
        <dl class="cw-info"><dt>Lo que dice todo el mundo</dt><dd>${topics.map(esc).join(", ")}</dd>${rarissimes.length ? `<dt>Casi nadie dice</dt><dd>${rarissimes.map(esc).join(", ")}</dd>` : ""}</dl>
        <button class="cw-bt gran cw-seg" type="button" disabled>${r ? "El globo sube…" : "…"}</button>`;
      const bt = $(".cw-seg", card);
      const llest = () => { if (!bt.isConnected) return; bt.disabled = false; bt.textContent = i + 1 < N ? "Siguiente categoría" : "Mira hasta dónde has llegado"; bt.focus({ preventScroll: true }); };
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
        <header class="cw-cap"><span>${arriba ? "Mayoría absoluta" : "Final del viaje"}</span><span>${fets.filter((f) => f.nivell >= 4).length} raras</span></header>
        <div class="cw-fi-n">${fm(metres)}<small> m</small></div>
        <p class="cw-fi-t">${arriba ? "¡Has llegado a la mayoría absoluta!" : `Hasta ${esc(nomCapa(metres))}`}</p>
        <div class="cw-tram gran">${fets.map((f) => `<i style="background:${COL[f.nivell]}" title="${esc(ETIQ[f.nivell])}"></i>`).join("")}</div>
        <button class="cw-bt gran" type="button">Ver el resultado</button>
      </section>`));
      $(".cw-fi .cw-bt", ctx.body).addEventListener("click", end);
    }
    const nomCapa = (m) => [[0, "la plaza del pueblo"], [200, "los tejados"], [900, "las nubes de propaganda"], [1800, "el cielo de las encuestas"], [2800, "la tormenta del debate"], [3800, "la estratosfera del escrutinio"], [4800, "la mayoría absoluta"]].filter(([d]) => m >= d).pop()[1];

    function end() {
      if (ended) return;
      ended = true;
      clearInterval(vigila); neteja();
      const ms = Math.max(3000, Math.round(elapsed()));
      const hits = fets.filter((f) => f.nivell > 0).length, errors = N - hits;
      const grid = fets.map((f) => NIV[f.nivell].e).join("");
      const quadres = `<div class="cw-tram gran">${fets.map((f) => `<i style="background:${COL[f.nivell]}"></i>`).join("")}</div>`;
      const unit = `${hits}/${N} categorías · ${fm(metres)} m de altitud${metres >= 4800 ? " (¡mayoría absoluta!)" : ""}`;
      if (preview) return ctx.finish({ score: hits, noRecord: true, xp: 0, display: fmtTime(ms), ratio: hits / N, unit, verdict: "Vista previa del reto de categorías: esta partida no cuenta para nada.", extraHtml: `<div class="daily-share">${quadres}</div>`, recap });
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
        verdict: !first ? dailyPracticeVerdict(attempt, better, prev) : metres >= 4800 ? "Mayoría absoluta. Compártelo y reta a tus amigos." : hits === N ? "¡Todas las categorías! Ahora prueba a decir respuestas más raras." : "¡Mañana, más! Cuanto más rara la respuesta, más arriba llegas.",
        extraHtml: `<div class="daily-share">
            ${quadres}
            ${first ? `<p class="daily-streak-res"><b>${d.streak} ${d.streak === 1 ? "día" : "días"} de racha</b>${saved ? " · el comodín de esta semana la ha salvado" : ""}</p>` : ""}
            <div class="daily-share-btns"><button class="btn primary" data-share-img>Comparte la imagen</button><button class="btn" data-share-daily>Comparte el texto</button></div>
            <a class="btn ghost" href="#ranking">Ver el ranking</a>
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
