// Match ideològic i Repte diari contra el rellotge.

// ---------- Utilitats comunes ----------
const DAILY_EPOCH = new Date(2026, 9, 1); // 1 d'octubre de 2026 = repte #1
const hashString = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
function dateKeyOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const dailyNumber = (key = todayKey()) => {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d) - DAILY_EPOCH) / 86400000) + 1;
};
// 83400 ms → "1:23,4"
function fmtTime(ms) {
  const t = Math.max(0, ms) / 1000;
  const m = Math.floor(t / 60), s = t - m * 60;
  const ss = s.toFixed(1).replace(".", ",");
  return m ? `${m}:${s < 10 ? "0" : ""}${ss}` : ss;
}
// Temps amb la unitat: «45,2 s» o «1:23,4 min»
const fmtSecs = (ms) => `${fmtTime(ms)} ${ms < 60000 ? "s" : "min"}`;

// Lliscar una targeta a dreta (sí) o esquerra (no)
function attachSwipe(card, zone, onDecide) {
  let x0 = null, dx = 0;
  card.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add("dragging"); });
  card.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    zone.dataset.lean = dx > 40 ? "yes" : dx < -40 ? "no" : "";
  });
  const release = () => {
    if (x0 === null) return;
    x0 = null;
    card.classList.remove("dragging");
    zone.dataset.lean = "";
    if (Math.abs(dx) > 90) onDecide(dx > 0);
    else card.style.transform = "";
  };
  card.addEventListener("pointerup", release);
  card.addEventListener("pointercancel", release);
}

// Avatar d'un actor: foto de Wikimedia Commons (amb crèdit) o inicials
function actorAvatar(a, size = "") {
  if (a.photo?.src) {
    return `<figure class="actor-photo ${size}">
      <img src="${esc(a.photo.src)}" alt="${esc(a.name)}" loading="lazy">
      <figcaption>Foto: <a href="${esc(a.photo.page)}" target="_blank" rel="noopener">${esc(a.photo.author)}</a> · ${esc(a.photo.license)} · Wikimedia Commons</figcaption>
    </figure>`;
  }
  const ini = a.name.length <= 5 ? a.name : a.name.split(/\s+/).filter((w) => /^[A-ZÀ-ÚÒ]/.test(w)).slice(0, 2).map((w) => w[0]).join("");
  return `<span class="actor-ini ${size} ${ini.length >= 4 ? "long" : ""}" style="--ac:${a.color}">${esc(ini)}</span>`;
}

// =========================================================
// MATCH IDEOLÒGIC
// =========================================================
registerGame({
  id: "match",
  cat: "parlament",
  tagline: "Partidos, políticos y entidades: haz match con lo que defienden.",
  kicker: "Desliza y decide",
  title: "Match ideológico",
  level: 2,
  meta: "5 perfiles",
  icon: icon(`<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>`),
  desc: "Te presentamos un partido, un político o una entidad de la sociedad civil y te van saliendo tarjetas. Si encaja, MATCH. Si no, NO MATCH. Desliza a la derecha o a la izquierda.",
  rules: ["5 perfiles · 6 tarjetas", "→ Match · ← No match", "Perfil perfecto: +50", "Teclas ← →"],
  start(ctx) {
    const ROUNDS = 5;
    const actors = sample(MATCH_ACTORS, ROUNDS);
    let r = 0, score = 0, streak = 0, hits = 0, total = 0, decideFn = null;
    const results = [], recap = [];
    ctx.hud([["r", "Perfil", `1/${ROUNDS}`], ["pts", "Puntos", "0"], ["x", "Racha", "0"]]);
    ctx.onKey((e) => {
      if (e.key === "ArrowRight") decideFn?.(true);
      else if (e.key === "ArrowLeft") decideFn?.(false);
    });
    next();

    function deck(a) {
      const yes = sample(a.yes, Math.min(3, a.yes.length)).map((t) => ({ t, ok: true }));
      const no = sample(a.no, Math.min(6 - yes.length, a.no.length)).map((t) => ({ t, ok: false }));
      return shuffle([...yes, ...no]);
    }

    function next() {
      if (r >= ROUNDS) {
        return ctx.finish({ score, ratio: total ? hits / total : 0, unit: `puntos · ${hits}/${total} aciertos`, xp: Math.round(score / 7), recap: recap.slice(0, 10) });
      }
      const actor = actors[r];
      const cards = deck(actor);
      let k = 0, roundOk = 0;
      const marks = [];
      ctx.setHud("r", `${r + 1}/${ROUNDS}`);
      ctx.body.innerHTML = "";
      const wrap = h(`<div class="match-game">
        ${progressDots(ROUNDS, results, r)}
        <div class="actor-card" style="--ac:${actor.color}">
          ${actorAvatar(actor, "lg")}
          <div class="actor-txt"><small>${actor.kind}</small><h3>${esc(actor.name)}</h3></div>
          <span class="actor-count">1/${cards.length}</span>
        </div>
        <div class="swipe-zone match-zone">
          <div class="swipe-hint left">NO MATCH</div>
          <div class="swipe-hint right">MATCH</div>
          <div class="swipe-deck"></div>
        </div>
        <div class="verif-actions">
          <button class="btn verdict-btn no" data-v="0">✕ No match</button>
          <button class="btn verdict-btn yes match-yes" data-v="1">♥ Match</button>
        </div>
        <div class="match-marks"></div>
      </div>`);
      ctx.body.appendChild(wrap);
      const zone = $(".swipe-zone", wrap);
      $$("[data-v]", wrap).forEach((b) => b.addEventListener("click", () => decideFn?.(b.dataset.v === "1")));
      deal();

      function deal() {
        const c = cards[k];
        const deckEl = $(".swipe-deck", wrap);
        deckEl.innerHTML = "";
        const el = h(`<div class="swipe-card match-card"><span class="sc-kicker">${esc(actor.name)} i…</span><p></p></div>`);
        $("p", el).textContent = c.t;
        deckEl.appendChild(el);
        $(".actor-count", wrap).textContent = `${k + 1}/${cards.length}`;
        let busy = false;
        decideFn = (said) => {
          if (busy) return;
          busy = true;
          decideFn = null;
          const ok = said === c.ok;
          total++;
          el.classList.add(said ? "fly-right" : "fly-left", ok ? "is-ok" : "is-ko");
          if (ok) {
            hits++; streak++; roundOk++;
            const pts = 20 + Math.min(streak - 1, 5) * 4;
            score += pts;
            floatPoints(zone, `+${pts}`);
            Sfx.play(streak % 5 === 0 ? "combo" : "ok");
            ctx.setHud("pts", fmt(score), { bump: true });
          } else {
            streak = 0;
            Sfx.play("ko");
            recap.push({ q: `${actor.name} · ${c.t}`, a: c.ok ? "Era MATCH" : "No era match" });
          }
          ctx.setHud("x", streak, { bump: ok && streak >= 3 });
          marks.push(`<span class="mm ${ok ? "ok" : "ko"}"><b>${c.ok ? "♥" : "✕"}</b>${esc(c.t)}</span>`);
          $(".match-marks", wrap).innerHTML = marks.join("");
          k++;
          ctx.after(ok ? 320 : 750, () => (k < cards.length ? deal() : roundEnd()));
        };
        attachSwipe(el, zone, (yes) => decideFn?.(yes));
      }

      function roundEnd() {
        const perfect = roundOk === cards.length;
        results[r] = perfect;
        if (perfect) {
          ctx.achieve("match");
          score += 50;
          ctx.setHud("pts", fmt(score), { bump: true });
          floatPoints(zone, "+50");
        }
        $(".verif-actions", wrap).remove();
        zone.remove();
        const fb = h(`<div></div>`);
        wrap.appendChild(fb);
        explain(fb, perfect, `${roundOk} de ${cards.length} tarjetas acertadas.`, perfect ? "¡Match perfecto! +50" : "Perfil terminado");
        nextButton(fb, r + 1 < ROUNDS ? "Siguiente perfil" : "Ver el resultado").then(() => { r++; next(); });
      }
    }
  },
});

// =========================================================
// REPTE DIARI (contra el rellotge)
// =========================================================

// Una pregunta binària (dos botons grans)
const binary = (label, prompt, options, correctIndex, explainText, recapQ) =>
  ({ label, prompt, options, correctIndex, binary: true, explain: explainText, recapQ, recapA: options[correctIndex] });

function tfItem(rng, key = null) {
  let s = makeStatement(rng, key);
  for (let i = 0; i < 30 && dailyNoSeats && NOSEATS_RE.test(`${s.text} ${s.exp}`); i++) s = makeStatement(rng, key);
  return binary("¿Cierto o falso?", `<div class="q-text">${esc(s.text)}</div>`, ["✕ Falso", "✓ Cierto"], s.truth ? 1 : 0, s.exp, s.text);
}
function matchItem(rng, key = null) {
  const pool = key ? MATCH_ACTORS.filter((x) => !x.since || x.since <= key) : MATCH_ACTORS;
  const a = pool[Math.floor(rng() * pool.length)];
  const yes = rng() < 0.5;
  const list = yes ? a.yes : a.no;
  const t = list[Math.floor(rng() * list.length)];
  return binary("Match ideológico",
    `<div class="match-q">${actorAvatar(a, "sm")}<b>${esc(a.name)}</b><span class="mq-plus">+</span><span class="mq-concept">${esc(t)}</span></div>`,
    ["✕ No match", "♥ Match"], yes ? 1 : 0,
    yes ? `${a.name} y «${t}» hacen match.` : `${a.name} y «${t}» no hacen match.`, `${a.name} + ${t}`);
}
function versusItem(rng, key = null) {
  const modes = dailyNoSeats ? ["event"] : ["prov", "party", "event"];
  const mode = modes[Math.floor(rng() * modes.length)];
  const two = (arr, ok) => {
    for (let i = 0; i < 50; i++) {
      const [x, y] = sample(arr, 2, rng);
      if (ok(x, y)) return [x, y];
    }
    return sample(arr, 2, rng);
  };
  if (mode === "event") {
    const [a, b] = two(noSeats(EVENTS.filter((e) => !key || !e.since || e.since <= key), (e) => `${e.t} ${e.d || ""}`), (x, y) => x.y !== y.y);
    return binary("¿Qué pasó antes?", `<div class="q-text small">Toca el hecho más antiguo</div>`,
      [a.t, b.t], a.y < b.y ? 0 : 1, `${a.t}: ${a.y}. ${b.t}: ${b.y}.`, `${a.t} / ${b.t}`);
  }
  if (mode === "party") {
    const [a, b] = two(CONGRESS[2023].parties, (x, y) => x.seats !== y.seats);
    return binary("Congreso del 23-J", `<div class="q-text">¿Qué partido sacó más escaños?</div>`,
      [a.name, b.name], a.seats > b.seats ? 0 : 1, `${a.name}: ${a.seats} · ${b.name}: ${b.seats}.`, `${a.name} / ${b.name}`);
  }
  const [a, b] = two(PROVINCES, (x, y) => x.seats !== y.seats);
  return binary("Diputados por provincia (2026)", `<div class="q-text">¿Qué provincia elige más diputados?</div>`,
    [a.name, b.name], a.seats > b.seats ? 0 : 1, `${a.name}: ${a.seats} · ${b.name}: ${b.seats}.`, `${a.name} / ${b.name}`);
}

// Les 10 proves del repte. La partida 1 és la de tothom (la que compta per al rànquing); la 2a i la 3a del dia tenen
// proves noves: cap no repeteix la pregunta d'una partida anterior d'aquell dia.
function dailyItems(key, attempt = 1) {
  const prev = dailyNoSeats;
  dailyNoSeats = key >= DAILY_NOSEATS_FROM;
  try { return dailyItemsGen(key, attempt); } finally { dailyNoSeats = prev; }
}
function dailyItemsGen(key, attempt = 1) {
  // Vista prèvia del repte nou (Laboratori): el de la primera data en què entra
  if (featPreview("diari4") && key < DAILY_V4_FROM) key = DAILY_V4_FROM;
  const avail = (arr) => arr.filter((x) => !x.since || x.since <= key);
  const Q = noSeats(avail(QUESTIONS).filter((q) => !dailyNoSeats || q.cat !== "sistema"), (q) => `${q.q} ${(q.opts || []).join(" ")}`);
  const EV = noSeats(avail(EVENTS), (e) => `${e.t} ${e.d || ""}`);
  const easy = Q.filter((q) => !q.hard), hard = Q.filter((q) => q.hard);
  // Des de DAILY_V3_FROM: cinc proves clàssiques i cinc d'especials que canvien cada dia (reptes-mec.js)
  const gens = key >= DAILY_V3_FROM || featPreview("diari3") ? [
    (rng) => questionRound(sample(easy, 1, rng)[0], rng),
    (rng) => (rng() < 0.5 ? tfItem(rng, key) : versusItem(rng, key)),
    (rng) => (rng() < 0.5 ? matchItem(rng, key) : quoteRound(pickQuote(rng), rng)),
    (rng) => (rng() < 0.5 ? yearRound(sample(EV, 1, rng)[0], rng) : figureRound(sample(avail(FIGURES), 1, rng)[0], rng, avail(FIGURES))),
    (rng) => questionRound(sample(hard, 1, rng)[0], rng),
    ...dailySpecials(key),
  ]
  // Des de DAILY_V2_FROM (reptes-mec.js): proves d'ordenar, de mapa i de dibuixar un territori al mapa
  : key >= DAILY_V2_FROM || featPreview("diari2") ? [
    (rng) => questionRound(sample(easy, 1, rng)[0], rng),
    (rng) => (rng() < 0.5 ? tfItem(rng, key) : versusItem(rng, key)),
    (rng) => matchItem(rng, key),
    (rng) => quoteRound(pickQuote(rng), rng),
    (rng) => yearRound(sample(EV, 1, rng)[0], rng),
    (rng) => figureRound(sample(avail(FIGURES), 1, rng)[0], rng, avail(FIGURES)),
    (rng) => orderItem(rng),
    (rng) => mapItem(rng),
    (rng) => drawItem(rng),
    (rng) => questionRound(sample(hard, 1, rng)[0], rng),
  ] : [
    (rng) => questionRound(sample(easy, 1, rng)[0], rng),
    (rng) => tfItem(rng, key),
    (rng) => matchItem(rng),
    (rng) => quoteRound(pickQuote(rng), rng),
    (rng) => versusItem(rng, key),
    (rng) => yearRound(sample(EV, 1, rng)[0], rng),
    (rng) => figureRound(sample(avail(FIGURES), 1, rng)[0], rng, avail(FIGURES)),
    (rng) => tfItem(rng, key),
    (rng) => matchItem(rng),
    (rng) => questionRound(sample(hard, 1, rng)[0], rng),
  ];
  const rng = seededRng(hashString(attempt === 1 ? `daily-${key}` : `daily-${key}-${attempt}`));
  if (attempt === 1) return shuffle(gens.map((g) => g(rng)), rng);
  const seen = new Set();
  for (let a = 1; a < attempt; a++) dailyItems(key, a).forEach((it) => seen.add(it.recapQ));
  const items = gens.map((g) => {
    let it = g(rng);
    for (let k = 0; k < 25 && seen.has(it.recapQ); k++) it = g(rng);
    seen.add(it.recapQ);
    return it;
  });
  return shuffle(items, rng);
}

// ---------- Partides del dia ----------
// Es compten en aquest dispositiu. Amb el límit actiu (Centre de control › Anuncis): 2 partides i una 3a si es mira
// un vídeo d'un anunciant. Sense límit, es pot jugar sempre (cada partida, amb proves noves).
const DAILY_TRIES_KEY = "r29n-diari-intents";
const DAILY_FREE = 2, DAILY_MAX = 3;
function dailyTries(key = todayKey()) {
  const t = store.get(DAILY_TRIES_KEY, {});
  return t.key === key ? t.n : dailyResult(key) ? 1 : 0;
}
function dailyTryAdd(key = todayKey()) {
  const t = store.get(DAILY_TRIES_KEY, {}), n = dailyTries(key) + 1;
  store.set(DAILY_TRIES_KEY, { key, n, ad: t.key === key && !!t.ad });
  return n;
}
function dailyIntroNote(r) {
  if (!r) return "";
  const n = dailyTries(), left = DAILY_FREE - n;
  const best = `Tu mejor tiempo de hoy: <b>${fmtSecs(r.ms)}</b>.`;
  if (n >= DAILY_MAX) return `<p class="intro-note">${best} Ya has jugado las ${DAILY_MAX} partidas que cuentan.</p>`;
  if (window.Ads?.limit() && left <= 0) return `<p class="intro-note">${best}</p>`;
  return `<p class="intro-note">${best} Puedes volver a jugar con pruebas nuevas: en el ranking cuenta la mejor de las ${DAILY_MAX} partidas${window.Ads?.limit() ? ` (te ${left === 1 ? "queda 1 partida" : `quedan ${left} partidas`} y una 3.ª con vídeo)` : ""}.</p>`;
}
function dailyPracticeVerdict(attempt, better, prev) {
  const lim = window.Ads?.limit();
  if (attempt > DAILY_MAX) return `Partida de práctica: en el ranking cuenta la mejor de las ${DAILY_MAX} primeras partidas del día.`;
  const more = attempt < DAILY_MAX ? (lim && attempt >= DAILY_FREE ? " Todavía puedes jugar otra viendo un vídeo." : " Todavía puedes jugar otra.") : " ¡Mañana, reto nuevo!";
  return better ? `Has mejorado tu tiempo de hoy (antes: ${fmtSecs(prev.ms)}). ¡Ahora cuenta este para el ranking!${more}` : `No has superado tu mejor tiempo de hoy (${fmtSecs(prev.ms)}), que es el que cuenta.${more}`;
}
const dailyAdUnlocked = (key = todayKey()) => { const t = store.get(DAILY_TRIES_KEY, {}); return t.key === key && !!t.ad; };
function dailyAdUnlock(key = todayKey()) { store.set(DAILY_TRIES_KEY, { key, n: dailyTries(key), ad: true }); }

// Què pot fer ara: "free" (jugar), "ad" (cal mirar el vídeo), "out" (ja no queden partides avui)
function dailyAccess(key = todayKey()) {
  const n = dailyTries(key);
  if (!window.Ads?.limit()) return "free";
  if (n < DAILY_FREE) return "free";
  if (n < DAILY_MAX) return dailyAdUnlocked(key) ? "free" : window.Ads.ready() ? "ad" : "out";
  return "out";
}
// Pantalla d'inici del repte quan no es pot jugar directament (core.js › showIntro)
function dailyGate() {
  // La configuració dels anuncis pot haver canviat des de la darrera visita: si és així, es torna a pintar
  const before = JSON.stringify(window.Ads?.cfg?.() || {});
  window.Ads?.refresh?.().then(() => { if (JSON.stringify(window.Ads.cfg()) !== before && location.hash === "#joc/diari" && $(".card.intro")) showIntro(gameById("diari")); });
  const access = dailyAccess();
  if (access === "free") return null;
  if (access === "ad") return {
    html: `<div class="daily-ad">
      <p><b>Ya has jugado las ${DAILY_FREE} partidas de hoy.</b> Mira un vídeo corto de un anunciante y juega una tercera, con pruebas nuevas.</p>
      <button class="btn primary lg" type="button" data-ad-go>▶ Mira el vídeo y juega</button>
      <p class="muted" data-ad-msg>Si mejoras el tiempo, también cuenta para el ranking. El vídeo lo sirve Google, que te puede pedir permiso para las cookies.</p>
    </div>`,
    bind(el, start) {
      const btn = $("[data-ad-go]", el), msg = $("[data-ad-msg]", el);
      btn.addEventListener("click", async () => {
        btn.disabled = true; btn.textContent = "Cargando el vídeo…";
        const r = await window.Ads.reward("repte-tercera");
        if (r.ok) { dailyAdUnlock(); toast("¡Gracias! Ya puedes jugar la 3.ª partida"); start(); return; }
        btn.disabled = false; btn.textContent = "▶ Vuelve a intentarlo";
        msg.textContent = r.why === "blocked" ? "No se ha podido cargar el vídeo: quizá tienes un bloqueador de anuncios. Desactívalo para esta web y vuelve a intentarlo."
          : r.why === "dismissed" ? "El vídeo se ha cerrado antes de acabar. Para jugar la 3.ª partida hay que verlo entero."
          : "Ahora mismo no hay ningún vídeo disponible. Vuelve a intentarlo dentro de un rato.";
      });
    },
  };
  return {
    html: `<div class="daily-ad out"><p><b>Ya has jugado todas las partidas de hoy.</b> ¡Mañana habrá un reto nuevo!</p>
      <div class="row center"><a class="btn primary" href="#ranking">Ver el ranking</a><a class="btn" href="#jocs">Otros juegos</a></div></div>`,
    bind() {},
  };
}

const DAILY_PENALTY = 10000; // +10 s per error

// Resultat del repte d'avui (o null). Accepta el format antic, que era només una puntuació.
function dailyResult(key = todayKey()) {
  const r = Progress.data.daily.scores[key];
  return r && typeof r === "object" ? r : null;
}

function dailyShareText(key, r) {
  const streak = dailyStreakNow().streak;
  return `Política en Joc · Reto #${dailyNumber(key)}\n⏱ ${fmtSecs(r.ms)} · ${r.hits}/${r.tot || dailyTot(key)}${streak > 1 ? ` · 🔥 ${streak}` : ""}\n${r.grid}\n${location.origin}${location.pathname}`;
}

async function shareDaily(key) {
  const r = dailyResult(key);
  if (!r) return;
  // Amb imatge (la mateixa del final del repte), que és el que més es comparteix a WhatsApp i Instagram
  if (typeof shareDailyImage === "function") return shareDailyImage(key);
  const text = dailyShareText(key, r);
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast("Resultado copiado"); }
  } catch { /* cancel·lat */ }
}

registerGame({
  id: "diari",
  cat: "daily",
  tagline: "Cada día, un reto nuevo. Contra el reloj.",
  kicker: "Cada día, uno nuevo",
  title: "Reto diario",
  level: 2,
  get meta() { return dailyFormat() === "cat" ? "4 categorías" : "10 retos"; },
  icon: icon(`<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>`),
  get desc() {
    return dailyFormat() === "cat"
      ? "Hoy toca el reto de categorías: 4 categorías de respuesta abierta («Di un presidente de la Generalitat»…), iguales para todos. Vale cualquier respuesta correcta, pero si es rara solo cuenta una parte del tiempo que has tardado (una rarísima, el 30 %). Si no sabes ninguna, «No lo sé» suma 30 segundos. Puedes jugar hasta 3 partidas al día, cada una con categorías nuevas: en el ranking cuenta la mejor."
      : "10 pruebas variadas (preguntas, verdadero o falso, ordenar, el mapa, dibujar territorios…), iguales para todos y nuevas cada día. No hay límite de tiempo: el cronómetro corre y gana quien lo resuelve más rápido. Cada error suma 10 segundos. Puedes jugar hasta 3 partidas al día, cada una con pruebas nuevas: en el ranking cuenta la mejor. Un día sí y un día no, el reto es de categorías de respuesta abierta.";
  },
  get rules() { return dailyFormat() === "cat" ? ["4 categorías", "Respuesta rara: el tiempo cuenta menos", "No lo sé: +30 s", "Cuenta la mejor de 3 partidas"] : ["10 retos", "Cronómetro en marcha", "Error: +10 s", "Cuenta la mejor de 3 partidas"]; },
  gate: () => dailyGate(),
  quick: () => !dailyResult() && !dailyGate(),
  status() {
    const r = dailyResult();
    return r ? `<span class="gc-status done">Hecho · ${fmtSecs(r.ms)}</span>` : `<span class="gc-status new">Nuevo reto</span>`;
  },
  introExtra() {
    const r = dailyResult();
    return `<div class="daily-box">
      <div><small>Reto</small><strong>#${dailyNumber()}</strong></div>
      <div><small>Hoy</small><strong>${r ? fmtSecs(r.ms) : "—"}</strong></div>
    </div>${dailyStreakHtml()}${dailyIntroNote(r)}<details class="dcal-wrap"><summary>📅 Tu calendario del reto</summary>${dailyCalendar(0)}</details>`;
  },
  start(ctx) {
    const key = todayKey();
    // Vista prèvia del repte nou (Laboratori del Centre de control): no compta ni com a partida, ni per a la ratxa ni per al rànquing
    const preview = (featPreview("diari2") && key < DAILY_V2_FROM) || (featPreview("diari3") && key < DAILY_V3_FROM) || (featPreview("diari4") && key < DAILY_V4_FROM) || (featPreview("diaricat") && key < DAILY_CAT_FROM);
    const attempt = preview ? 1 : dailyTryAdd(key);
    if (!preview) window.Stats?.add("ad", 1, `partida${Math.min(attempt, 4)}`);
    // Els dies del repte de categories (reptes-cat.js), 4 categories de resposta oberta en lloc de les 10 proves
    if (dailyFormat(key) === "cat") return CatRepte.start(ctx, key, dailyResult(key) && !preview ? attempt : 1, preview);
    // Mentre no s'hagi acabat la partida que compta, és la de tothom (encara que se n'hagi deixat una a mitges)
    const items = dailyItems(key, dailyResult(key) && !preview ? attempt : 1);
    const N = items.length;
    let i = 0, errors = 0, hits = 0, penalty = 0, t0 = 0, ended = false;
    const results = [], recap = [];
    // Des de DAILY_V2_FROM el rellotge s'atura mentre es veu la correcció de cada prova
    const pauseFix = key >= DAILY_V2_FROM || preview;
    let paused = 0, pauseAt = 0;
    const elapsed = () => (pauseAt || performance.now()) - t0 - paused + penalty;

    ctx.hud([["q", "Reto", `1/${N}`], ["t", "Tiempo", "0,0"], ["e", "Errores", "0"]]);
    ctx.countIn(() => {
      t0 = performance.now();
      ctx.every(100, () => {
        if (ended) return;
        const t = fmtTime(elapsed());
        ctx.setHud("t", t);
        const big = $(".daily-clock", ctx.body);
        if (big) big.textContent = t;
      });
      render();
    });

    function render() {
      if (pauseAt) { paused += performance.now() - pauseAt; pauseAt = 0; }
      if (i >= N) return end();
      const it = items[i];
      ctx.setHud("q", `${i + 1}/${N}`);
      ctx.body.innerHTML = "";
      const card = h(`<div class="card qcard daily-card">
        ${progressDots(N, results, i)}
        <div class="q-head"><div class="q-label">${it.label}</div><span class="daily-clock">${fmtTime(elapsed())}</span></div>
        ${it.prompt}
      </div>`);
      ctx.body.appendChild(card);
      // Les proves amb interacció pròpia (ordena, mapa, número, dibuixa-ho) pinten la seva interfície
      let answer;
      if (it.kind) answer = it.play(ctx, card);
      else {
        const box = choiceBox(ctx, card, { options: it.options, correctIndex: it.correctIndex, columns: it.binary ? 2 : (it.columns || 1) });
        if (it.binary) $(".choices", card).classList.add("binary");
        answer = box.promise;
      }
      answer.then(({ correct }) => {
        if (ended) return;
        if (pauseFix) pauseAt = performance.now();
        results[i] = correct;
        if (correct) {
          hits++;
          floatPoints(card, "✓");
        } else {
          errors++;
          penalty += DAILY_PENALTY;
          floatPoints(card, "+10 s", true);
          ctx.setHud("e", errors, { warn: true });
          recap.push({ q: it.recapQ, a: it.recapA, note: it.explain });
        }
        i++;
        ctx.after(correct ? (it.kind ? 700 : 380) : (it.waitKo || 1300), render);
      });
    }

    function end() {
      if (ended) return;
      ended = true;
      const ms = Math.round(elapsed());
      const grid = results.map((ok) => (ok ? "🟩" : "🟥")).join("");
      if (preview) {
        return ctx.finish({ score: hits, noRecord: true, xp: 0, display: fmtTime(ms), ratio: hits / N,
          unit: `${hits}/${N} aciertos · ${errors} ${errors === 1 ? "error" : "errores"} (+${errors * 10} s)`,
          verdict: "Vista previa del reto nuevo: esta partida no cuenta para nada.",
          extraHtml: `<div class="daily-share"><div class="share-grid">${grid}</div></div>`, recap });
      }
      const d = Progress.data.daily;
      const prev = dailyResult(key), first = !prev;
      // Al rànquing compta el millor temps de les 3 primeres partides del dia (cadascuna amb proves diferents)
      const counts = attempt <= DAILY_MAX, better = counts && (!prev || ms < prev.ms);
      let xp = 0, sub = null;
      // Proves fallades de la partida de tothom (per a l'estadística de la prova més difícil del dia)
      const f1 = first ? results.map((ok, k) => (ok ? -1 : k)).filter((k) => k >= 0) : null;
      let saved = null;
      if (first) {
        const st = dailyStreakAfter(d, key);
        d.streak = st.streak;
        d.last = key;
        if (st.frozen) { d.frozen = [...(d.frozen || []), st.frozen].slice(-60); saved = st.frozen; }
        DAILY_MILESTONES.forEach(([n, id]) => { if (d.streak >= n) ctx.achieve(id); });
        if (key === DAILY_VOTE_DAY && d.streak >= 7) ctx.achieve("diari29n");
        xp = 40 + hits * 10 + Math.max(0, 90 - Math.round(ms / 1000));
      } else xp = hits * 4; // les partides següents donen una mica d'experiència
      if (better) {
        const keep = f1 || prev?.f1;
        d.scores[key] = { ms, hits, errors, grid, n: attempt, ...(keep ? { f1: keep } : {}) };
        sub = window.Online?.submitDaily?.(key, { ms, hits, errors, n: attempt, f: f1 });
      }
      Progress.save();
      Progress.record("diari", hits, xp);
      ctx.finish({
        score: hits, noRecord: true, xp,
        display: fmtTime(ms),
        ratio: hits / N,
        unit: `${hits}/${N} aciertos · ${errors} ${errors === 1 ? "error" : "errores"} (+${errors * 10} s)`,
        verdict: !first ? dailyPracticeVerdict(attempt, better, prev)
          : errors === 0 ? "Pleno perfecto. A ver quién te supera hoy." : hits >= 7 ? "Muy buen tiempo. Compártelo y reta a tus amigos." : "¡Mañana más! El reloj no perdona.",
        extraHtml: `<div class="daily-share">
            <div class="share-grid">${grid}</div>
            ${first ? `<p class="daily-streak-res">🔥 <b>${d.streak} ${d.streak === 1 ? "día" : "días"} de racha</b>${saved ? " · el comodín 🧊 de esta semana la ha salvado" : ""}</p>` : ""}
            <div class="daily-share-btns"><button class="btn primary" data-share-img>Comparte la imagen</button><button class="btn" data-share-daily>Comparte el texto</button></div>
            <a class="btn ghost" href="#ranking">Ver el ranking</a>
          </div>
          <div id="daily-rank"></div>
          ${dailyCalendar(0)}`,
        onShown(body) {
          $("[data-share-daily]", body)?.addEventListener("click", () => shareDaily(key));
          $("[data-share-img]", body)?.addEventListener("click", () => shareDailyImage(key));
          // El rànquing es pinta quan ja s'ha desat el temps (si ha millorat)
          if (window.Online?.renderDailyMini) Promise.resolve(sub).then(() => window.Online.renderDailyMini($("#daily-rank", body), key));
        },
        recap,
      });
    }
  },
});
