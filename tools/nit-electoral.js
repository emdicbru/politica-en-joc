#!/usr/bin/env node
// Nit electoral del 29N: llegeix l'escrutini, l'escriu a data/resultats.json i el publica a GitHub Pages (el desa al
// repositori i GitHub el serveix en menys d'un minut; l'app el llegeix d'allà, vegeu tools/publica.js). Fa servir
// l'accés a GitHub del git d'aquest ordinador.
// S'executa a l'ordinador de l'administrador aquella nit (no té cap cost): node tools/nit-electoral.js --url <font> [--cada 90]
//
// Format que llegeix l'app (js/especial.js):
//   { escrutat: %, participacio: %, actualitzat: ms, provs: [{ code: "B", escrutat: %, vots: { psoe: n, pp: n, ... }, blanc: n }] }
// "code" són els codis de circumscripció de SIM_PROVS (js/sim/sim-data.js) i les claus de "vots", els id de PARTIES.
//
// PENDENT: el Ministeri de l'Interior publica el format de les dades de l'escrutini els dies abans de la votació
// (normalment amb un entorn de proves). Quan el tinguem, cal omplir adapta() i provar-ho amb aquest entorn.
// Opcions: --url (font), --fitxer (un JSON local ja en el format de l'app, per provar), --cada (segons), --sense-publicar
//
// SENSE ACREDITACIÓ DEL MINISTERI (29N): --viquipedia llegeix els totals d'Espanya de la Viquipèdia (API pública, llicència
// CC BY-SA: se'n cita la font a l'app) i publica { nacional: { seats, pct }, participacio, escrutat, font }. L'app ho
// mostra sense detall per circumscripció (espNacional, js/especial.js). Des de la Sala de control es pot corregir a mà.
//   node tools/nit-electoral.js --viquipedia            → en.wikipedia, «2026 Spanish general election», cada 2 minuts
//   --wiki es --pagina "Elecciones generales de España de 2026"   → una altra edició
//   --revisio 2023-07-23T22:00:00Z --pagina "2023 Spanish general election" --sense-publicar → assaig amb la nit del 23J
//
// PARTICIPACIÓ: a cada volta també llegeix la taula «Participación» de la Viquipèdia en castellà (avanços de les 14:00,
// 18:00 i 20:00 del Ministeri, total d'Espanya i Catalunya) i la publica a data/participacio.json si ha canviat.
//   node tools/nit-electoral.js --participacio         → només la participació (durant la jornada), cada 2 minuts
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes("--" + k);
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "data", "resultats.json");
const PART_ONLY = flag("participacio");
const URL_SRC = arg("url"), FILE_SRC = arg("fitxer"), WIKI = flag("viquipedia") || flag("revisio") ? arg("wiki", "totes") : null;
const PAGE = arg("pagina", WIKI === "en" ? "2026 Spanish general election" : "Elecciones generales de España de 2026");
const EVERY = Math.max(30, Number(arg("cada", WIKI ? 120 : 90))) * 1000;
const REPO = "emdicbru/politica-en-joc";
let TOKEN = null;
function token() {
  if (TOKEN) return TOKEN;
  if (process.env.GITHUB_TOKEN) return (TOKEN = process.env.GITHUB_TOKEN); // al núvol (GitHub Actions, .github/workflows/nit.yml)
  const out = execSync("git credential fill", { input: "protocol=https\nhost=github.com\n\n", env: { ...process.env, GCM_INTERACTIVE: "never", GIT_TERMINAL_PROMPT: "0" } }).toString();
  TOKEN = (out.match(/^password=(.*)$/m) || [])[1];
  if (!TOKEN) throw new Error("No hi ha accés a GitHub en aquest ordinador (git credential)");
  return TOKEN;
}
// Desa un fitxer de data/ al repositori (si algú l'ha tocat alhora, ho torna a provar)
async function publica(txt, escrutat, file = "resultats.json") {
  const url = `https://api.github.com/repos/${REPO}/contents/data/${file}`;
  const h = { Authorization: `Bearer ${token()}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" };
  for (let i = 0; i < 4; i++) {
    const cur = await fetch(url + "?ref=main", { headers: h });
    const sha = cur.ok ? (await cur.json()).sha : undefined;
    const r = await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ message: file === "participacio.json" ? "Participació actualitzada" : `${file === "resultats.json" ? "Resultats" : "Historial"}: escrutat ${escrutat} %`, content: Buffer.from(txt).toString("base64"), sha, branch: "main" }) });
    if (r.ok) { await pagina(); return; }
    if (r.status !== 409 && r.status !== 422) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 150)}`);
  }
  throw new Error("GitHub: no s'ha pogut desar després de 4 intents");
}

// Al núvol, el GITHUB_TOKEN no engega el flux de GitHub Pages: se li demana a part (workflow_dispatch), com a molt cada minut
let paginaT = 0;
async function pagina() {
  if (!process.env.GITHUB_ACTIONS || Date.now() - paginaT < 55000) return;
  paginaT = Date.now();
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/pages.yml/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${token()}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main" }) });
  if (!r.ok) console.error("   GitHub Pages no s'ha pogut engegar:", r.status);
}

// Converteix les dades oficials al format de l'app (s'ha d'omplir quan es conegui el format de l'Interior)
function adapta(oficial) {
  if (oficial && (Array.isArray(oficial.provs) || oficial.nacional)) return oficial; // ja és al format de l'app
  throw new Error("Format de dades desconegut: cal completar adapta() a tools/nit-electoral.js");
}

// ---------- Viquipèdia: el quadre de la pàgina de les eleccions (party1, seats1, percentage1…, turnout) ----------
const WIKI_PARTY = [
  [/People's Party|Partido Popular|\bPP\b|UPN|Unión del Pueblo Navarro|Navarrese People/i, "pp"], [/Socialist Workers|Partido Socialista Obrero|Socialistes de Catalunya|\bPSOE\b|\bPSC\b/i, "psoe"], [/\bVox\b/i, "vox"],
  [/Frente Amplio|Broad Front|Sumar|Comuns|Compromís/i, "fa"], [/Podemos/i, "podemos"], [/Se Acabó La Fiesta|SALF/i, "salf"],
  [/Republican Left|Esquerra Republicana|\bERC\b/i, "erc"], [/Together for Catalonia|Junts/i, "junts"], [/Bildu/i, "bildu"],
  [/Basque Nationalist|PNV|EAJ/i, "pnv"], [/Galician Nationalist|BNG|Bloque Nacionalista/i, "bng"], [/Canarian Coalition|Coalición Canaria/i, "cc"],
  [/Alhora/i, "alhora"], [/Democra(cy|cia) (for the )?21|Democracia para el Siglo|\bD21\b/i, "d21"], [/Adelante Andaluc/i, "adelante"],
  [/Frente Obrero|Workers' Front/i, "fo"], [/PACMA|Animalist/i, "pacma"], [/Teruel Existe/i, "te"], [/Soria Ya/i, "sy"],
];
const wikiId = (name) => (WIKI_PARTY.find(([re]) => re.test(name)) || [])[1] || null;
const num = (v) => { const m = String(v || "").replace(/<[^>]*>|\{\{[^}]*\}\}/g, "").replace(/,/g, ".").match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
// Llegeix una edició de la Viquipèdia (es: partidoN / diputadosN / porcentajeN / participación; en: partyN / seatsN /
// percentageN / turnout). Torna null si el quadre encara no té resultats.
async function llegeixEdicio(wiki, page) {
  const rev = arg("revisio");
  const u = `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=revisions&titles=${encodeURIComponent(page)}&rvprop=timestamp|content&rvslots=main&rvlimit=1${rev ? `&rvstart=${rev}` : ""}&format=json&formatversion=2`;
  const r = await fetch(u, { headers: { "User-Agent": "PoliticaEnJoc/1.0 (https://politicaenjoc.cat; resultats de la nit electoral)" } });
  if (!r.ok) throw new Error(`Viquipèdia ${wiki} HTTP ${r.status}`);
  const pg = (await r.json()).query.pages[0];
  if (pg.missing) throw new Error(`No existeix la pàgina «${page}» a ${wiki}.wikipedia`);
  // Només el primer quadre (el del Congrés): de «{{Ficha de elección» / «{{Infobox election» fins a la clau que el tanca
  const rv = pg.revisions[0], c = rv.slots.main.content;
  const st = c.search(/\{\{\s*(Ficha de elección|Infobox election|Infobox legislative election)/i);
  let box = c.slice(0, 60000);
  if (st >= 0) {
    let depth = 0, i = st;
    for (; i < c.length; i++) { if (c.startsWith("{{", i)) { depth++; i++; } else if (c.startsWith("}}", i)) { depth--; i++; if (!depth) break; } }
    box = c.slice(st, i + 1);
  }
  // (un camp buit pot dur el següent a la mateixa línia: «diputados16 = |diputados16_ant = 0»)
  const field = (k) => ((box.match(new RegExp(`^\\|\\s*${k}\\s*=\\s*([^\\n]*)`, "m")) || [])[1] || "").split("|")[0].trim() || undefined; // només camps de números (escons, %, participació)
  const seats = {}, pct = {}, unknown = [], seen = new Set();
  for (const m of box.matchAll(/^\|\s*(?:party|partido)(\d+)\s*=\s*(.+)$/gm)) {
    const i = m[1];
    if (seen.has(i)) continue;
    seen.add(i);
    const name = m[2].replace(/\[\[([^\]|]*\|)?|\]\]/g, "").replace(/<[^>]*>/g, "").trim();
    const n = num(field(`(?:seats|diputados)${i}`)), p = num(field(`(?:percentage|porcentaje)${i}`));
    if (n == null && p == null) continue;
    const id = wikiId(m[2]);
    if (!id) { if (n) unknown.push(`${name.slice(0, 30)} (${n})`); continue; }
    if (n != null) seats[id] = (seats[id] || 0) + n;
    if (p != null) pct[id] = Math.round(((pct[id] || 0) + p) * 100) / 100;
  }
  const total = Object.values(seats).reduce((a, b) => a + b, 0) + unknown.reduce((a, x) => a + Number(x.match(/\((\d+)\)$/)[1]), 0);
  let part = num(field("(?:turnout|participación)"));
  if (part != null && (part < 40 || part > 95)) part = null;
  const esc = num(field("(?:reporting|escrutado)"));
  return { wiki, page, seats, pct, total, unknown, participacio: part, escrutat: esc != null && esc >= 0 && esc <= 100 ? esc : null, ts: Date.parse(rv.timestamp) };
}
// La més completa de les dues edicions (primer la castellana, que posa tots els partits; si no, l'anglesa)
async function llegeixViquipedia() {
  const fonts = WIKI === "en" ? [["en", PAGE]] : WIKI === "es" && arg("pagina") ? [["es", PAGE]] : [["es", arg("pagina-es", "Elecciones generales de España de 2026")], ["en", arg("pagina-en", "2026 Spanish general election")]];
  const got = [];
  for (const [w, p] of fonts) { try { got.push(await llegeixEdicio(w, p)); } catch (e) { console.log("  ", e.message); } }
  // Amb almenys 300 escons ja es publica (els que falten surten com a pendents a l'hemicicle); es prefereix la més completa
  const ok = got.filter((g) => g.total >= 20 && g.total <= 350 && Object.keys(g.seats).length >= 2).sort((a, b) => b.total - a.total || Object.keys(b.seats).length - Object.keys(a.seats).length || b.ts - a.ts);
  const best = ok[0];
  if (!best) throw new Error(`La Viquipèdia encara no té els resultats complets (${got.map((g) => `${g.wiki}: ${g.total} escons`).join(", ") || "sense dades"})`);
  if (best.unknown.length) console.log("   partits que no reconec (no compten):", best.unknown.join(" · "));
  const other = got.find((g) => g !== best);
  return { nacional: { seats: best.seats, pct: best.pct }, participacio: best.participacio ?? other?.participacio ?? null, escrutat: best.escrutat ?? other?.escrutat ?? null, actualitzat: best.ts, font: "Viquipèdia", fontUrl: `https://${best.wiki}.wikipedia.org/wiki/${encodeURIComponent(best.page.replace(/ /g, "_"))}` };
}

async function llegeix() {
  if (WIKI) return llegeixViquipedia();
  if (FILE_SRC) return JSON.parse(fs.readFileSync(FILE_SRC, "utf8"));
  const r = await fetch(URL_SRC, { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Historial per a la moviola de l'app (data/historial.json): una foto de l'escrutini cada 2 punts escrutats (i la del 100 %),
// amb els vots de cada circumscripció. L'app hi recalcula els escons de cada moment.
const HIST = path.join(ROOT, "data", "historial.json");
const hist = fs.existsSync(HIST) ? JSON.parse(fs.readFileSync(HIST, "utf8")) : { steps: [] };
function histAdd(d) {
  if (!d.provs) return false; // amb només els totals d'Espanya no hi ha moviola
  const last = hist.steps[hist.steps.length - 1];
  if (last && d.escrutat < 100 && d.escrutat - last.escrutat < 2) return false;
  if (last && last.escrutat === d.escrutat) return false;
  hist.steps.push({ escrutat: d.escrutat, participacio: d.participacio, actualitzat: d.actualitzat, provs: d.provs.map((p) => ({ code: p.code, escrutat: p.escrutat, vots: p.vots, blanc: p.blanc, ...(p.seats ? { seats: p.seats } : {}) })) });
  fs.writeFileSync(HIST, JSON.stringify(hist));
  return true;
}

// ---------- Participació: la taula de la secció «Participación» (fila Total i fila de Catalunya) ----------
const PART_PAGE = arg("pagina-es", "Elecciones generales de España de 2026");
async function llegeixParticipacio() {
  const u = `https://es.wikipedia.org/w/api.php?action=query&prop=revisions&titles=${encodeURIComponent(PART_PAGE)}&rvprop=timestamp|content&rvslots=main&rvlimit=1&format=json&formatversion=2`;
  const r = await fetch(u, { headers: { "User-Agent": "PoliticaEnJoc/1.0 (https://politicaenjoc.cat; participacio)" } });
  if (!r.ok) throw new Error(`Viquipèdia HTTP ${r.status}`);
  const pg = (await r.json()).query.pages[0];
  if (pg.missing) throw new Error("No hi ha la pàgina de les eleccions");
  const c = pg.revisions[0].slots.main.content, i = c.search(/=+\s*Participación\s*=+/);
  if (i < 0) throw new Error("La pàgina encara no té la secció de participació");
  const t = c.slice(i, c.indexOf("\n|}", i));
  const pc = (x) => { const m = String(x || "").replace(/'/g, "").replace(",", ".").match(/\d+(\.\d+)?/); const v = m ? Number(m[0]) : null; return v != null && v > 0 && v <= 100 ? v : null; };
  const rows = t.split(/\n\|-[^\n]*/).map((x) => x.split("\n").filter((l) => /^\|(?!-|\})/.test(l)).map((l) => l.replace(/^\|\s*/, "")));
  const row = (re) => rows.find((x) => x.length >= 5 && re.test(x[0]));
  const mk = (x) => (x ? ["14:00", "18:00", "20:00"].map((h, j) => ({ h, v: pc(x[2 + j * 2]), ref: pc(x[1 + j * 2]) })) : null);
  const tot = mk(row(/Total/i)), cat = mk(row(/\{\{ESP\|CT\}\}|Catalu/i));
  if (!tot || !tot.some((x) => x.v != null)) throw new Error("La taula de participació encara és buida");
  return { avances: tot, cat, font: "Ministeri de l'Interior (via Viquipèdia)", fontUrl: `https://es.wikipedia.org/wiki/${encodeURIComponent(PART_PAGE.replace(/ /g, "_"))}`, actualitzat: Date.parse(pg.revisions[0].timestamp) };
}
let darrerPart = "";
async function voltaParticipacio() {
  try {
    const p = await llegeixParticipacio();
    const clau = JSON.stringify([p.avances, p.cat]);
    if (clau === darrerPart) return;
    darrerPart = clau;
    console.log(new Date().toLocaleTimeString(), "participació:", p.avances.map((x) => `${x.h} ${x.v ?? "—"} %`).join(" · "), p.cat ? `(Catalunya: ${p.cat.map((x) => x.v ?? "—").join(" / ")})` : "");
    if (!flag("sense-publicar")) { await publica(JSON.stringify(p), "participació", "participacio.json"); console.log("   participació publicada"); }
    if (PART_ONLY && p.avances[2].v != null) { console.log("Ja hi ha l'avanç de les 20:00. Fet."); process.exit(0); }
  } catch (e) { console.error(new Date().toLocaleTimeString(), "participació:", e.message); }
}

let darrer = "";
async function volta() {
  await voltaParticipacio();
  if (PART_ONLY) return;
  try {
    const d = adapta(await llegeix());
    if (!d.nacional) d.actualitzat = Date.now();
    const txt = JSON.stringify(d);
    const clau = JSON.stringify({ ...d, actualitzat: 0 });
    if (clau === darrer) { console.log(new Date().toLocaleTimeString(), "sense canvis"); return; }
    darrer = clau;
    fs.writeFileSync(OUT, txt);
    console.log(new Date().toLocaleTimeString(), d.nacional ? `Viquipèdia (${new Date(d.actualitzat).toLocaleTimeString()}): ${Object.entries(d.nacional.seats).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(" ")}${d.participacio ? ` · participació ${d.participacio} %` : ""}` : `escrutat ${d.escrutat} %`, `(${(txt.length / 1024).toFixed(1)} KB)`);
    // No xafa dades més noves publicades d'una altra font (la premsa, recollida a mà)
    if (d.nacional && !flag("sense-publicar")) { try { const cur = await (await fetch(`https://emdicbru.github.io/politica-en-joc/data/resultats.json?t=${Date.now()}`, { cache: "no-store" })).json(); if (cur?.actualitzat > d.actualitzat && cur.font !== d.font) { console.log("   hi ha dades més noves de", cur.font, "(no es publica)"); return; } } catch { /* encara no n'hi ha */ } }
    if (!flag("sense-publicar")) {
      await publica(txt, d.escrutat ?? "?");
      console.log("   publicat (a la web en menys d'un minut)");
    }
    if (histAdd(d) && !flag("sense-publicar")) { await publica(JSON.stringify(hist), d.escrutat, "historial.json"); console.log(`   historial: ${hist.steps.length} fotos`); }
    if (d.escrutat >= 100) { console.log("Escrutini al 100 %. Fet."); process.exit(0); }
    if (flag("revisio")) process.exit(0); // assaig amb una revisió antiga: una sola lectura
  } catch (e) {
    console.error(new Date().toLocaleTimeString(), "error:", e.message, "(es tornarà a provar)");
    if (flag("revisio")) process.exit(1);
  }
}

if (!URL_SRC && !FILE_SRC && !WIKI && !PART_ONLY) { console.error("Cal --viquipedia, --participacio, --url o --fitxer"); process.exit(1); }
// --fins <data ISO>: s'atura a aquella hora (al núvol, perquè la feina no s'allargui més del compte)
const FINS = arg("fins") ? Date.parse(arg("fins")) : null;
volta();
setInterval(() => { if (FINS && Date.now() > FINS) { console.log("Hora d'acabar. Fet."); process.exit(0); } volta(); }, EVERY);
