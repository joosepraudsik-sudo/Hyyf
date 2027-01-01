// Hüüf – browser side.
// "Kus täna otsida": value = sum_c fruiting_index(point, class, day) * S_c(cell)
// "Head metsad":     value = sum_c S_c(cell)  (site suitability in the 100 m neighbourhood)
"use strict";

const MAA = "https://tiles.maaamet.ee/tm/tms/1.0.0";

// Display classes per mode: [label, fill colour, fill opacity, outline colour]. Three classes
// (1.11.2026, the user's choice after a map of protected areas): hüüfiline (best, green), väga hea
// (yellow), hea (reddish). Every area is a clear shape: a see-through fill and a crisp outline of
// its own colour, so the basemap shows through and the edges are easy to follow.
// A class comes from two steps, forest and mushroom time (bounds in meta.astmed, from
// parameetrid.py), so small daily changes do not repaint the map: step sum 0-1 hüüfiline,
// 2 väga hea, 3 hea, more not drawn ("Head metsad": the forest step with the best time step, i.e.
// forest step 0-1 hüüfiline, 2 väga hea, 3 hea).
const VARV = ["#3fbd8c", "#f4c84a", "#f4a26a"];
const JOON_VARV = ["#1d8a5f", "#cfa21f", "#e0733a"];
const ALFA = [0.45, 0.45, 0.45];
const SUMMA_KLASS = [0, 0, 1, 2];
const KIHI_TUGEVUS = ["interpolate", ["linear"], ["zoom"], 11, 1, 16, 0.9];
const KLASSID = {
  tana: ["Hüüfiline", "Väga hea", "Hea"].map((n, c) => [n, VARV[c], ALFA[c], JOON_VARV[c]]),
  koht: ["Hüüfiline mets", "Väga hea mets", "Hea mets"].map((n, c) => [n, VARV[c], ALFA[c], JOON_VARV[c]]),
};
const ASTE_KOHT = ["suurepärane", "väga hea", "hea", "keskmine"];
const ASTE_AEG = ["väga hea", "hea", "keskmine", "vähe"];
// text colour on a class colour: dark or white, whichever has the higher contrast
const heledus = (hex) => [1, 3, 5].reduce((s, k, i) => {
  const c = parseInt(hex.slice(k, k + 2), 16) / 255;
  return s + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}, 0);
const tekstVarv = (hex) => (1.05 / (heledus(hex) + 0.05) > (heledus(hex) + 0.05) / 0.06 ? "#fff" : "#16241c");
const SILE = 5;        // finest drawing resolution per 50 m cell
const SILU_KORDI = 2;  // smoothing passes for the class fields (more = rounder, small spots fade)
const NADALAPAEV = ["P", "E", "T", "K", "N", "R", "L"];
const NADALAPAEV_PIKK = ["pühapäev", "esmaspäev", "teisipäev", "kolmapäev", "neljapäev", "reede", "laupäev"];
const KUU = ["jaan", "veebr", "märts", "apr", "mai", "juuni", "juuli", "aug", "sept", "okt", "nov", "dets"];
const PARIMAID = 3;
const PARIM_VAHE_M = 500;    // best spots at least this far apart
const PARIM_YMBER_M = 300;   // good forest counted within this radius of a spot
const MIN_HA = { yle: 12, leht: 3 };   // a best spot has this much forest of its class around it (if the view has any)

const PUUD = { MA: "mänd", KU: "kuusk", KS: "kask", HB: "haab", LV: "hall lepp", LM: "sanglepp", TA: "tamm",
  LH: "lehis", SA: "saar", VA: "vaher", PN: "pärn", RE: "remmelgas", JA: "jalakas", NU: "nulg", TS: "ebatsuuga",
  SD: "seedermänd", PP: "pappel", TM: "toomingas", PI: "pihlakas" };
// "valgus" asks whether there is a canopy at all (a clearing has no host trees), "tihedus" how much
// light still reaches the ground: two different questions, named so they do not seem to contradict
const TEGUR_NIMI = { puuliik: "Puuliigid", vanus: "Puistu vanus", valgus: "Puud olemas",
  kasvukoht: "Metsatüüp", muld: "Muld", mikroniiskus: "Maastiku niiskus", okotoon: "Soo serv",
  sidusus: "Metsamassiiv", tihedus: "Valgus maapinnal" };

const olek = { reziim: "tana", parimadNahtav: true, paev: 0, markerid: [], kihtNahtav: true, kaardiVaade: "ylevaade" };
try { olek.parimadNahtav = localStorage.getItem("hyyf-parimad") !== "ei"; } catch (e) { /* private mode */ }
try { olek.kaardiVaade = { graafikud: "seened" }[localStorage.getItem("hyyf-kaardivaade")] || localStorage.getItem("hyyf-kaardivaade") || "ylevaade"; } catch (e) { /* private mode */ }
const canvas = document.createElement("canvas");

// ---------- data ----------

const NONE = 65535;          // no weather point: cell not shown
const Z_LEHT = 11;           // from this zoom on the 50 m sheets are drawn (all of Estonia), below it the overview
const LEHTI_MALUS = 60;
const YLE_TUGEVUS = 1.2;     // the overview's colours are this much more opaque (seen from afar)
const EESTI = "andmed/eesti/";     // data of all of Estonia (eksport_eesti.py)

// A grid of cells: one small area, one 10 km sheet with `varu` cells of its neighbours around it
// (only for the smoothed drawing), or the overview of Estonia. The inner part (Wi x Hi) is placed on
// the map by its corners (NW, NE, SE, SW), the overview exactly in Web Mercator (`merc`).
function vork(o) {
  const G = Object.assign({ varu: 0, kiht: null, info: null }, o);
  G.Wi = G.laius - 2 * G.varu;
  G.Hi = G.korgus - 2 * G.varu;
  G.n = G.laius * G.korgus;
  if (G.merc) {
    const { x0, y1, ruut_m: c } = G.merc;
    G.uv = (lng, lat) => { const [x, y] = merc(lng, lat); return [(x - x0) / (c * G.Wi), (y1 - y) / (c * G.Hi)]; };
    G.lngLat = (x, y) => unmerc(x0 + x * c, y1 - y * c);
  } else {
    const [nw, ne, , sw] = G.nurgad;
    const ax = ne[0] - nw[0], ay = ne[1] - nw[1], bx = sw[0] - nw[0], by = sw[1] - nw[1], det = ax * by - ay * bx;
    G.uv = (lng, lat) => { const dx = lng - nw[0], dy = lat - nw[1]; return [(dx * by - dy * bx) / det, (ax * dy - ay * dx) / det]; };
    G.lngLat = (x, y) => { const u = x / G.Wi, v = y / G.Hi; return [nw[0] + u * ax + v * bx, nw[1] + u * ay + v * by]; };
  }
  const xs = G.nurgad.map((c) => c[0]), ys = G.nurgad.map((c) => c[1]);
  G.bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  return G;
}
const R_MAA = 6378137;
const merc = (lng, lat) => [R_MAA * lng * Math.PI / 180, R_MAA * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const unmerc = (x, y) => [x / R_MAA * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R_MAA)) - Math.PI / 2) * 180 / Math.PI];
// distance in metres between two [lng, lat] (short distances)
const kaugus = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110540);

// cell of grid G at a map position: index into its layers, -1 outside the inner part
function rakkG(G, lng, lat) {
  const [u, v] = G.uv(lng, lat);
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return -1;
  return (Math.floor(v * G.Hi) + G.varu) * G.laius + Math.floor(u * G.Wi) + G.varu;
}
// inner cell coordinates (x east, y south) of index i
const xy = (G, i) => [i % G.laius - G.varu, Math.floor(i / G.laius) - G.varu];
// area of one cell in ha: the overview counts only the 50 m cells that have a class on this day
const haRakk = (G, i) => (G.yle ? G.osa[G.osa.length - 1][i] * 0.25 : G.ruut_m ** 2 / 1e4);

const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function jaga(baidid, nimed, n) {
  const kiht = {};
  nimed.forEach((k, i) => (kiht[k] = baidid.subarray(i * n, (i + 1) * n)));
  return kiht;
}

function seaIlm(v, aeg) {
  // "today" is the viewer's date when the data covers it, not the day the data was exported
  const kohalik = new Date().toLocaleDateString("sv-SE");
  if (v.kuupaevad.includes(kohalik)) v.tana = kohalik;
  Object.assign(olek, { vilj: v, aeg });
  naitaVanus(v.laaditud);
}

// the daily update did not run: weather (and so the forecast) is older than 36 h
const VANA_TUNDI = 36;
function naitaVanus(laaditud) {
  const el = document.getElementById("vananenud"), t = Date.parse(laaditud);
  if (!el || !Number.isFinite(t)) return;
  const tundi = (Date.now() - t) / 36e5;
  el.hidden = tundi <= VANA_TUNDI;
  if (el.hidden) return;
  const d = new Date(t);
  el.textContent = `Ilm on uuendatud ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}. – prognoos ei pruugi kehtida.`;
  el.title = `${tundi < 48 ? Math.round(tundi) + " tundi" : Math.round(tundi / 24) + " päeva"} tagasi, kell ${d.toLocaleTimeString("et-EE", { hour: "2-digit", minute: "2-digit" })}`;
}

// gzip files of andmed/eesti, unpacked here (any static host serves them as they are)
async function laeGz(url, json = false) {
  let b;
  if (location.protocol === "file:") b = await laeSkript(url);
  else {
    // always asked again (a 304 when unchanged): a new export must not mix with cached old files
    const r = await fetch(url, { cache: "no-cache" });
    // some hosts answer a missing file with a web page and status 200: that is no data
    if (!r.ok || (r.headers.get("content-type") || "").includes("text/html")) throw new Error(`${url}: ${r.ok ? "puudub" : r.status}`);
    b = new Uint8Array(await r.arrayBuffer());
  }
  if (b[0] === 0x1f && b[1] === 0x8b) {
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  return json ? JSON.parse(new TextDecoder().decode(b)) : b;
}

// index.html opened straight from disk: file:// blocks fetch but not script tags, so every .gz file
// has a .js copy that hands its bytes to HYYF_FAIL (eksport_eesti.py)
const skriptid = {};
window.HYYF_FAIL = (tee, andmed) => skriptid[tee]?.(b64(andmed));
function laeSkript(url) {
  return new Promise((ok, viga) => {
    const tee = url.slice(EESTI.length), el = document.createElement("script");
    skriptid[tee] = (b) => { delete skriptid[tee]; el.remove(); ok(b); };
    el.onerror = () => { delete skriptid[tee]; el.remove(); viga(new Error(`${url}: puudub (käivita eksport_eesti.py --js)`)); };
    el.src = url.replace(/\.gz$/, ".js");
    document.head.append(el);
  });
}

// ilm.bin.gz lies as [field][node][class][day] (packs a third smaller); in memory [day][node][class][field]
function paevaKaupa(v, a) {
  const D = v.kuupaevad.length, P = v.ilmapunktid.length, K = v.klassid.length, F = v.valjad.length, out = new Uint8Array(a.length);
  let i = 0;
  for (let f = 0; f < F; f++) for (let p = 0; p < P; p++) for (let j = 0; j < K; j++) {
    for (let d = 0, o = (p * K + j) * F + f; d < D; d++, o += P * K * F) out[o] = a[i++];
  }
  return out;
}
// the overview's mean S_c of a cell's good forest, from the means and counts per forest step
function keskmised(kiht, astmed, n, klassid) {
  for (const c of klassid) {
    const m = (kiht["S" + c] = new Uint8Array(n));
    for (let i = 0; i < n; i++) {
      if (!kiht.rakke[i]) continue;
      let s = 0, k = 0;
      for (const L of astmed) { s += L["S" + c][i] * L.rakke[i]; k += L.rakke[i]; }
      m[i] = k ? Math.round(s / k) : 0;
    }
  }
}

// all of Estonia: index, weather and the overview now, the 50 m sheets when the view needs them
async function laeEesti() {
  const [ix, v, aeg, yle] = await Promise.all([laeGz(EESTI + "indeks.json.gz", true), laeGz(EESTI + "ilm.json.gz", true),
                                               laeGz(EESTI + "ilm.bin.gz"), laeGz(EESTI + "ylevaade.bin.gz")]);
  // the rules of the mushroom time come with the weather (same code version), the forest's with the map
  window.HYYF = { juhend: { ...ix.juhend, aeg: v.juhend_aeg || ix.juhend.aeg } };
  seaIlm(v, v.paigutus === "vpkd" ? paevaKaupa(v, aeg) : aeg);
  const Y = ix.ylevaade, n = Y.laius * Y.korgus, u8 = Y.kihid.length - 1;
  const kiht = jaga(yle, Y.kihid.slice(0, u8), n);
  kiht.ilmapunkt = new Uint16Array(yle.slice(u8 * n, (u8 + 2) * n).buffer);
  // the same layers per forest step after them (older files have none)
  const astmed = Y.astmed?.map((nimed, g) => jaga(yle.subarray((u8 + 2 + g * nimed.length) * n), nimed.map((k) => k.replace(/_\d+$/, "")), n));
  if (astmed && !kiht.S1) keskmised(kiht, astmed, n, Object.keys(ix.meta.klassid));
  olek.yle = vork({ id: "yle", yle: true, laius: Y.laius, korgus: Y.korgus, nurgad: Y.nurgad,
                    merc: { x0: Y.x0, y1: Y.y1, ruut_m: Y.ruut_m }, kiht, astmed });
  const m = ix.meta, L = m.laius + 2 * m.varu;
  olek.lehed = ix.lehed.map((e) => vork({ ...e, laius: L, korgus: L, varu: m.varu, ruut_m: m.ruut_m }));
  Object.assign(olek, { meta: { ...m, nimi: ix.nimi, nurgad: Y.nurgad }, klassid: Object.keys(m.klassid).map(Number),
                        solmed: new Map(v.ilmapunktid.map((id, k) => [id, k])) });
}

function laeLeht(G) {
  G.kasutatud = performance.now();
  if (G.kiht) return Promise.resolve(G);
  G.laeb ||= laeGz(`${EESTI}kaart/${G.id}.bin.gz`).then((b) => {
    const kiht = jaga(b, olek.meta.kihid, G.n);
    kiht.ilmapunkt = Uint16Array.from(kiht.ilmapunkt, (p) => (p === 255 ? NONE : G.punktid[p]));
    G.kiht = kiht;
    G.laeb = null;
    unusta();
    return G;
  }, (e) => { G.laeb = null; throw e; });
  return G.laeb;
}

function laeInfo(G) {
  if (G.info) return Promise.resolve(G.info);
  return laeGz(`${EESTI}info/${G.id}.json.gz`, true).then((S) => (G.info = {
    kiht: jaga(b64(S.rakud), S.kihid, G.Wi * G.Hi), eraldised: S.eraldised, mullad: S.mullad }));
}

// drop the sheets used longest ago (not on the map now) when too many are in memory
function unusta() {
  const laetud = olek.lehed.filter((G) => G.kiht);
  if (laetud.length <= LEHTI_MALUS) return;
  const nahtav = new Set(vaateLehed(0.5));
  laetud.filter((G) => !nahtav.has(G)).sort((a, b) => a.kasutatud - b.kasutatud)
    .slice(0, laetud.length - LEHTI_MALUS).forEach((G) => {
      eemaldaPilt(G);
      Object.assign(G, { kiht: null, info: null, kl: null, v: null, voti: null });
    });
}

// sheets overlapping the view, widened by `lisa` x its size on each side
function vaateLehed(lisa = 0) {
  const b = map.getBounds(), dx = (b.getEast() - b.getWest()) * lisa, dy = (b.getNorth() - b.getSouth()) * lisa;
  const [w, s, e, n] = [b.getWest() - dx, b.getSouth() - dy, b.getEast() + dx, b.getNorth() + dy];
  return olek.lehed.filter((G) => G.bbox[2] > w && G.bbox[0] < e && G.bbox[3] > s && G.bbox[1] < n);
}

// grids whose cells are on the map now: counted in the summary and searched for best spots
function nahtavadVorgud() {
  if (map.getZoom() < Z_LEHT) return [olek.yle];
  return vaateLehed().filter((G) => G.kiht && G.kl);
}

// cell of a loaded grid at a map position (no loading), for the cursor
function rakkNahtav(lng, lat) {
  for (const G of map.getZoom() < Z_LEHT ? [olek.yle] : olek.lehed.filter((L) => L.kiht)) {
    const i = rakkG(G, lng, lat);
    if (i >= 0) return G.kiht.ilmapunkt[i] === NONE ? null : { G, i };
  }
  return null;
}

// 50 m cell at a map position with its explanation data, loading the sheet if needed
async function leiaRakk(lng, lat) {
  const G = olek.lehed.find((L) => rakkG(L, lng, lat) >= 0);
  if (!G) return null;
  await Promise.all([laeLeht(G), laeInfo(G)]);
  const i = rakkG(G, lng, lat);
  return i < 0 || G.kiht.ilmapunkt[i] === NONE ? null : { G, i };
}

// time component f (index into valjad) for day d, point p, class position j, 0..1
function T(d, p, j, f) {
  const { vilj, aeg } = olek;
  const P = vilj.ilmapunktid.length, K = vilj.klassid.length, F = vilj.valjad.length;
  return aeg[((d * P + p) * K + j) * F + f] / 255;
}
const F = (nimi) => olek.vilj.valjad.indexOf(nimi);
// the same in its own unit (vihm = rain factor, vihm30 = mm): one byte holds 0..skaala
const TV = (nimi, d, p, j) => T(d, p, j, F(nimi)) * (olek.vilj.skaala?.[nimi] ?? 1);

function kohaSobivus(G, i, L = G.kiht) {
  return olek.klassid.reduce((s, c) => s + L["S" + c][i], 0) / 255;
}
// layers S_c of a cell: in the overview those of the forest step that gave the cell its class
const rakuKihid = (G, i) => (G.ryhm && G.ryhm[i] !== 255 ? G.astmed[G.ryhm[i]] : G.kiht);

// [Koht, Aeg] of a cell: Koht = neighbourhood suitability, Aeg = suitability-weighted fruiting index
function hinnangG(G, i, d = olek.paev) {
  const p = G.kiht.ilmapunkt[i];
  if (p === NONE) return null;
  const L = rakuKihid(G, i), koht = kohaSobivus(G, i, L);
  if (koht <= 0) return [0, 0];
  const fi = F("indeks"), ilm = ilmaKaalud(G, i) || [[p, 1]];
  const kaal = olek.klassid.reduce((s, c, j) => s + ilm.reduce((t, [q, w]) => t + w * T(d, q, j, fi), 0) * L["S" + c][i] / 255, 0);
  return [koht, kaal / koht];
}

// all of Estonia: the fruiting index of a cell is blended bilinearly from the four ERA5-Land nodes
// (0.1 deg grid, node id = round(lat*10)*1000 + round(lon*10)) around it, so the coarse weather grid
// does not cut straight edges into the map. Nodes without forest are left out. [[node, weight], ...]
function ilmaKaalud(G, i) {
  if (!olek.solmed) return null;
  const [x, y] = xy(G, i), [lng, lat] = G.lngLat(x + 0.5, y + 0.5);
  const a = lat * 10, b = lng * 10, i0 = Math.floor(a), j0 = Math.floor(b), fa = a - i0, fb = b - j0;
  const out = [];
  let s = 0;
  for (const [di, dj, w] of [[0, 0, (1 - fa) * (1 - fb)], [0, 1, (1 - fa) * fb], [1, 0, fa * (1 - fb)], [1, 1, fa * fb]]) {
    const q = olek.solmed.get((i0 + di) * 1000 + j0 + dj);
    if (q !== undefined && w > 0) { out.push([q, w]); s += w; }
  }
  return s ? out.map(([q, w]) => [q, w / s]) : null;
}
// the same for a cell {G, i}
const hinnang = (r, d) => hinnangG(r.G, r.i, d);

// classes (G.kl) and values (G.v) of all cells of grid G for the current day and mode: the same
// numbers as hinnangG and klassKA cell by cell, without their per-cell arrays and closures (the
// overview has 1.4 million cells and is drawn again for every day)
function klassidVork(G) {
  const n = G.n, kl = new Int8Array(n).fill(-1), v = new Float32Array(n);
  const ip = G.kiht.ilmapunkt, K = olek.klassid.length, koht = olek.reziim === "koht";
  // layer sets classed on their own: the cell's mean, or in the overview each forest step
  const kihid = (G.astmed || [G.kiht]).map((L) => ({ S: olek.klassid.map((c) => L["S" + c]), arv: L.rakke }));
  const ryhm = G.astmed ? new Uint8Array(n).fill(255) : null;
  // fruiting index of every weather point and class on this day
  let ind = null;
  if (!koht) {
    const { vilj, aeg } = olek, P = vilj.ilmapunktid.length, Kv = vilj.klassid.length, Fn = vilj.valjad.length, fi = F("indeks");
    ind = new Float32Array(P * K);
    for (let p = 0; p < P; p++) for (let j = 0; j < K; j++) ind[p * K + j] = aeg[((olek.paev * P + p) * Kv + j) * Fn + fi] / 255;
  }
  // map position of the cell centres: per column and row in Web Mercator, per cell on a sheet
  let rida = null, veerg = null;
  if (G.merc && !koht) {
    veerg = Float64Array.from({ length: G.laius }, (_, x) => G.lngLat(x - G.varu + 0.5, 0)[0]);
    rida = Float64Array.from({ length: G.korgus }, (_, y) => G.lngLat(0, y - G.varu + 0.5)[1]);
  }
  const solmed = olek.solmed, q = [0, 0, 0, 0], w = [0, 0, 0, 0], t = new Float64Array(K);
  const arvKl = new Float64Array(3);
  // overview: 50 m cells of class c or better in each cell (the map's shapes come from these shares)
  const osa = ryhm ? [0, 1, 2].map(() => new Uint8Array(n)) : null;
  for (let i = 0; i < n; i++) {
    const p = ip[i];
    if (p === NONE) continue;
    // the class's fruiting index at the cell, blended from the four weather nodes around it (ilmaKaalud)
    if (!koht) {
      const x = i % G.laius, y = (i / G.laius) | 0;
      let lng, lat;
      if (veerg) { lng = veerg[x]; lat = rida[y]; }
      else [lng, lat] = G.lngLat(x - G.varu + 0.5, y - G.varu + 0.5);
      let m = 0, ws = 0;
      if (solmed) {
        const a = lat * 10, b = lng * 10, i0 = Math.floor(a), j0 = Math.floor(b), fa = a - i0, fb = b - j0;
        for (let c = 0; c < 4; c++) {
          const di = c >> 1, dj = c & 1, wc = (di ? fa : 1 - fa) * (dj ? fb : 1 - fb);
          const qq = solmed.get((i0 + di) * 1000 + j0 + dj);
          if (qq !== undefined && wc > 0) { q[m] = qq; w[m] = wc; ws += wc; m++; }
        }
      }
      if (ws) for (let c = 0; c < m; c++) w[c] /= ws;
      else { q[0] = p; w[0] = 1; m = 1; }
      for (let j = 0; j < K; j++) {
        let tj = 0;
        for (let c = 0; c < m; c++) tj += w[c] * ind[q[c] * K + j];
        t[j] = tj;
      }
    }
    // class and value of each layer set
    let parimV = -1, kokku = 0;
    arvKl.fill(0);
    for (let g = 0; g < kihid.length; g++) {
      const { S, arv } = kihid[g];
      if (ryhm && !arv[i]) continue;
      let s = 0;
      for (let j = 0; j < K; j++) s += S[j][i];
      const k = s / 255;
      let c, vv;
      if (koht || k <= 0) { c = klassKA(k, 0); vv = k; }
      else {
        let sum = 0;
        for (let j = 0; j < K; j++) sum += t[j] * S[j][i] / 255;
        const aeg = sum / k;
        c = klassKA(k, aeg); vv = k * aeg;
      }
      if (!ryhm) { v[i] = vv; kl[i] = c; break; }
      kokku += arv[i];
      if (c >= 0) arvKl[c] += arv[i];
      if (c >= 0 && vv > parimV) { parimV = vv; v[i] = vv; ryhm[i] = g; }
    }
    // overview: the best class with enough forest in the cell to walk to (best spots)
    if (ryhm && kokku) {
      let kum = 0;
      for (let c = 0; c < 3; c++) {
        osa[c][i] = kum += arvKl[c];
        if (kl[i] < 0 && kum >= YLE_MIN) kl[i] = c;
      }
    }
  }
  Object.assign(G, { kl, v, ryhm, osa });
}

const aste = (x, piirid) => piirid.findIndex((piir) => x >= piir);

// class index 0 hüüfiline, 1 väga hea, 2 hea, -1 not drawn
function klassKA(koht, aeg) {
  const A = olek.meta.astmed;
  const k = aste(koht, A.koht);
  // "Head metsad": the class the forest would have on the best mushroom day (time step 0)
  if (olek.reziim === "koht") return k < 0 ? -1 : SUMMA_KLASS[k] ?? -1;
  const a = aste(aeg, A.aeg);
  return k < 0 || a < 0 ? -1 : SUMMA_KLASS[k + a] ?? -1;
}

// ---------- map drawing ----------

// drawing resolution per cell: finer up close (the outlines are vector lines, crisp anyway)
const sileSuum = () => { const z = map.getZoom(); return z >= 15 ? 8 : z >= 14 ? SILE : z >= 13 ? 4 : z >= 12 ? 3 : 2; };

// a new day or mode: everything is drawn again
function joonista() {
  olek.versioon = (olek.versioon || 0) + 1;
  uuendaKaart();
  kirjutaAadress();
}

// draw what the view needs and is not yet drawn for this day and mode, then the panel and best spots
async function uuendaKaart() {
  const voti = `${olek.reziim}|${olek.paev}|${olek.versioon}`, kord = (olek.kaardiKord || 0) + 1;
  olek.kaardiKord = kord;
  const kehtib = () => voti === `${olek.reziim}|${olek.paev}|${olek.versioon}`;
  // the overview while it is on the map (zooming out draws it then)
  if (map.getZoom() < Z_LEHT) { joonistaVork(olek.yle, 2, voti); naitaYlevaadet(true); laadimine(null); }
  else {
    const lehed = vaateLehed();
    // zoomed in, the overview stays until the view's sheets are drawn, so the colour never vanishes
    // (only when a sheet must come over the network; loaded sheets redraw over their old picture)
    if (lehed.some((G) => !G.kiht)) { joonistaVork(olek.yle, 2, voti); naitaYlevaadet(true); laadimine("Laen metsi…"); }
    const tulemus = await Promise.allSettled(lehed.map(laeLeht));
    if (!kehtib()) return;   // a newer call took over
    // one sheet at a time, the view's centre first, letting the browser breathe in between: the map
    // stays movable and the pictures come in one by one. A newer call (moved again) takes over.
    const sile = sileSuum(), c = map.getCenter();
    const kesk = (G) => Math.hypot((G.bbox[0] + G.bbox[2]) / 2 - c.lng, ((G.bbox[1] + G.bbox[3]) / 2 - c.lat) * 1.9);
    const jarjest = vaateLehed().filter((G) => G.kiht).sort((a, b) => kesk(a) - kesk(b));
    for (const G of jarjest) {
      if (G.voti === voti && G.sile >= sile && G.pilt) continue;
      joonistaVork(G, sile, voti);
      await hinga();
      if (!kehtib() || olek.kaardiKord !== kord) return;
    }
    if (tulemus.some((t) => t.status === "rejected")) laadimine("Osa metsi jäi laadimata.", true);
    else {
      laadimine(null);
      // hide the overview once the sheet pictures are on screen
      map.once("idle", () => { if (kehtib() && map.getZoom() >= Z_LEHT) naitaYlevaadet(false); });
    }
  }
  // sheets far from the view leave the map (their data stays in memory for a while)
  const lahedal = new Set(vaateLehed(1));
  olek.lehed.forEach((G) => { if (G.pilt && !lahedal.has(G)) eemaldaPilt(G); });
  uuendaJooned();
  const kohad = parimadKohad(nahtavadVorgud());
  uuendaPaneel();
  uuendaMarkerid(kohad);
}

// a moment for the browser to draw and take input (setTimeout: requestAnimationFrame stops in a hidden tab)
const hinga = () => new Promise((ok) => setTimeout(ok, 0));

// classes of grid G for this day and mode, then its picture unless already drawn this fine
function joonistaVork(G, sile, voti) {
  if (G.voti !== voti) {
    klassidVork(G);
    Object.assign(G, { voti, sile: 0, koond: 0 });
  }
  if (G.yle) {
    // the overview zoomed far out: k x k cells together, as the map would shrink them below a pixel
    const z = map.getZoom(), k = z < 7.5 ? 4 : z < 8.5 ? 2 : 1;
    if (G.koond === k && G.pilt) return;
    G.koond = k;
    const K = koonda(G, k);
    G.pildiNurgad = [[0, 0], [K.laius * k, 0], [K.laius * k, K.korgus * k], [0, K.korgus * k]].map(([x, y]) => G.lngLat(x, y));
    const { url, jooned, varvitud } = pilt(K, 2, (x, y) => G.lngLat(x * k, y * k));
    Object.assign(G, { jooned, varvitud: (x, y) => varvitud[Math.floor(y / k) * K.laius + Math.floor(x / k)] });
    naitaPilt(G, url);
    olek.jooniUuendada = true;
    return;
  }
  if (G.sile >= sile && G.pilt) return;
  G.sile = sile;
  const { url, jooned, varvitud } = pilt(G, sile);
  Object.assign(G, { jooned, varvitud: (x, y) => varvitud[y * G.laius + x] });
  naitaPilt(G, url);
  olek.jooniUuendada = true;
}

// all outlines of the grids on the map into one line source (the overview's shown only zoomed out,
// the sheets' only up close)
function uuendaJooned() {
  if (!olek.jooniUuendada || !map.getSource("piirid")) return;
  olek.jooniUuendada = false;
  const features = [];
  for (const G of [olek.yle, ...olek.lehed]) {
    if (!G?.pilt || !G.jooned) continue;
    for (const [k, coords] of G.jooned) {
      features.push({ type: "Feature", properties: { k, yle: !!G.yle }, geometry: { type: "LineString", coordinates: coords } });
    }
  }
  map.getSource("piirid").setData({ type: "FeatureCollection", features });
}

function lisaPiirjooneKihid() {
  map.addSource("piirid", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  for (const [id, yle, z] of [["piirid-yle", true, {}], ["piirid", false, { minzoom: Z_LEHT }]]) {
    map.addLayer({ id, type: "line", source: "piirid", filter: ["==", ["get", "yle"], yle], ...z,
                   layout: { "line-join": "round", "line-cap": "round", visibility: olek.kihtNahtav ? "visible" : "none" },
                   paint: { "line-color": ["match", ["get", "k"], 0, JOON_VARV[0], 1, JOON_VARV[1], JOON_VARV[2]], "line-width": 1.6 } },
                 olek.siltideAlt);
  }
}

// The overview for the map, k x k of its cells together. Each class has a field "share of the ground
// that is this class or better"; it is smoothed and cut at the level where the painted area equals
// the real hectares in Estonia (times YLE_LIIALDUS). So the map looks as full from afar as up close:
// dense good forest becomes a patch, single small woods show from zoom 11 on. (Until 1.1.2027 one good
// 50 m cell painted its whole 260 m cell and the neighbours, several times too much.)
const YLE_MIN = 6;                             // 50 m cells (1.5 ha) of a class for a best spot
const YLE_LIIALDUS = { 1: 1, 2: 1.05, 4: 1.15 };  // small patches need a little help far out
// the drawn (cubic B-spline) value of field f at the centre of cell i, not for the outermost cells
const splain = (f, i, W) => (16 * f[i] + 4 * (f[i - 1] + f[i + 1] + f[i - W] + f[i + W])
  + f[i - W - 1] + f[i - W + 1] + f[i + W - 1] + f[i + W + 1]) / 36;
function koonda(G, k) {
  const W = Math.ceil(G.laius / k), H = Math.ceil(G.korgus / k), { y1, ruut_m } = G.merc;
  // 50 m cells of ground in an overview cell of row y (Web Mercator metres shrink with latitude)
  const maa = Float64Array.from({ length: G.korgus }, (_, y) => (ruut_m * Math.cos(unmerc(0, y1 - (y + 0.5) * ruut_m)[1] * Math.PI / 180) / 50) ** 2);
  let parem = null;
  const valjad = G.osa.map((osa) => {
    let f = new Float32Array(W * H), siht = 0;
    for (let y = 0; y < G.korgus; y++) for (let x = 0; x < G.laius; x++) {
      const a = osa[y * G.laius + x];
      if (a) { const q = Math.min(1, a / maa[y]) / (k * k); f[Math.floor(y / k) * W + Math.floor(x / k)] += q; siht += q; }
    }
    f = silu(f, W, H, 1);
    // the level: as many cells above it (as the spline draws them) as there is real area
    const B = 2000, loend = new Uint32Array(B + 1);
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      if (!(f[i] || f[i - 1] || f[i + 1] || f[i - W] || f[i + W])) continue;   // (almost) nothing there
      const v = splain(f, i, W);
      if (v > 0) loend[Math.min(B, Math.floor(v * B))]++;
    }
    let b = B, n = loend[B];
    while (b > 1 && n + loend[b - 1] <= siht * YLE_LIIALDUS[k]) n += loend[--b];
    const lavi = b / B;
    for (let i = 0; i < f.length; i++) f[i] = Math.max(f[i] / (2 * lavi), parem ? parem[i] : 0);
    return (parem = f);
  });
  return { laius: W, korgus: H, Wi: W, Hi: H, varu: 0, valjad, yle: true };
}

// picture of grid G: like contour lines, for each class a field "this class or better" (0/1 per
// cell) is smoothed on the cell grid (margin cells included, so neighbouring sheets meet without
// a seam), sampled with a cubic B-spline on a sile x finer grid (smooth curves, no corners) and cut
// at 0.5 with a soft one-pixel edge. Nested, rounded shapes, darkest inside, class edges blended.
function pilt(G, sile, ll = G.lngLat) {
  const W = G.laius, H = G.korgus, kl = G.kl;
  const varvid = KLASSID[olek.reziim].map(([, c]) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)));
  const kl0 = KLASSID[olek.reziim], nk = kl0.length;
  const valjad = G.valjad || kl0.map((_, k) => {
    const f = new Float32Array(kl.length);
    for (let i = 0; i < kl.length; i++) if (kl[i] >= 0 && kl[i] <= k) f[i] = 1;
    return silu(f, W, H);
  });
  const alad = valjad.map((f) => joonistatav(f, W, H));
  const S = proovija(G, sile), loigud = S.loigud(alad[nk - 1]);
  const read = valjad.map(() => new Float32Array(W));
  canvas.width = S.w;
  canvas.height = S.h;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, canvas.height);
  const tugevus = G.yle ? YLE_TUGEVUS : 1;
  // the fill edge about one fine pixel soft; the crisp outline is a vector line on top (piirjooned)
  const SERV = 0.3 / sile;
  const kate = (f) => Math.max(0, Math.min(1, (f - 0.5) / SERV + 0.25));   // from just under the outline inwards
  for (let py = 0; py < S.h; py++) {
    if (!loigud(py).length) continue;
    valjad.forEach((f, k) => S.rida(f, py, read[k]));
    for (const [algus, lopp] of loigud(py)) for (let px = algus; px < lopp; px++) {
      const valine = kate(S.proov(read[nk - 1], px));
      if (valine <= 0) continue;
      // from the outermost class inwards: each better class covers the previous by its own share
      let [r, g, bl] = varvid[nk - 1], al = kl0[nk - 1][2], eel = valine;
      for (let k = nk - 2; k >= 0; k--) {
        const a = Math.min(eel, kate(S.proov(read[k], px)));
        if (a <= 0) break;
        const t = a / eel;
        r += (varvid[k][0] - r) * t; g += (varvid[k][1] - g) * t; bl += (varvid[k][2] - bl) * t; al += (kl0[k][2] - al) * t;
        eel = a;
      }
      const o = (py * S.w + px) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = bl; img.data[o + 3] = Math.round(Math.min(1, al * tugevus) * valine * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  // the class each cell is painted with (-1 none): best spots must stand on colour
  const varvitud = new Int8Array(W * H).fill(-1);
  for (let k = nk - 1; k >= 0; k--) {
    for (let y = 1; y < H - 1; y++) for (let i = y * W + 1; i < (y + 1) * W - 1; i++) if (valjad[k][i] > 0 && splain(valjad[k], i, W) >= 0.5) varvitud[i] = k;
  }
  return { url: canvas.toDataURL(), varvitud, jooned: piirjooned(G, valjad, alad, G.yle ? sile : Math.max(2, Math.min(4, sile)), ll) };
}

// Cells where field f can reach the drawn level near them. A B-spline sample
// is an average of its 4 x 4 cells, so away from cells >= 0.42 nothing is drawn: most of the map is
// empty and is skipped without changing the picture (3 cells of margin cover the next sample too).
function joonistatav(f, W, H) {
  const rida = new Uint8Array(W * H), mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
    if (f[i] >= 0.42) rida.fill(1, y * W + Math.max(0, x - 3), y * W + Math.min(W, x + 4));
  }
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
    if (!rida[i]) continue;
    for (let j = Math.max(0, y - 3) * W + x, e = Math.min(H - 1, y + 3) * W + x; j <= e; j += W) mask[j] = 1;
  }
  // per row the stretches [from, to) of columns to draw
  return Array.from({ length: H }, (_, y) => {
    const o = y * W, loigud = [];
    for (let x = mask.subarray(o, o + W).indexOf(1); x >= 0 && x < W;) {
      const a = x;
      while (x < W && mask[o + x]) x++;
      loigud.push([a, x]);
      while (x < W && !mask[o + x]) x++;
    }
    return loigud;
  });
}

// B-spline sampling of a grid's cell fields on an s x finer grid of its inner part (sample q of a
// row sits at cell coordinate (q + 0.5) / s - 0.5 + varu, 4 cells per sample)
function proovija(G, s) {
  const W = G.laius, H = G.korgus, w = G.Wi * s, h = G.Hi * s;
  const kaalud = (n, N) => {
    const idx = new Int32Array(n * 4), wt = new Float32Array(n * 4);
    for (let q = 0; q < n; q++) {
      const x = (q + 0.5) / s - 0.5 + G.varu, x0 = Math.floor(x), t = x - x0, t2 = t * t, t3 = t2 * t;
      const ww = [(1 - t) ** 3 / 6, (3 * t3 - 6 * t2 + 4) / 6, (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, t3 / 6];
      for (let m = 0; m < 4; m++) { idx[q * 4 + m] = Math.max(0, Math.min(N - 1, x0 - 1 + m)); wt[q * 4 + m] = ww[m]; }
    }
    return [idx, wt];
  };
  const [cx, cwt] = kaalud(w, W), [ry, rwt] = kaalud(h, H);
  // separable: first the column direction of sample row py for every cell column into buf (W)...
  const rida = (f, py, buf) => {
    const o = py * 4, r0 = ry[o] * W, r1 = ry[o + 1] * W, r2 = ry[o + 2] * W, r3 = ry[o + 3] * W;
    const w0 = rwt[o], w1 = rwt[o + 1], w2 = rwt[o + 2], w3 = rwt[o + 3];
    for (let x = 0; x < W; x++) buf[x] = w0 * f[r0 + x] + w1 * f[r1 + x] + w2 * f[r2 + x] + w3 * f[r3 + x];
  };
  // ...then the row direction of sample px from that buffer
  const proov = (buf, px) => {
    const o = px * 4;
    return cwt[o] * buf[cx[o]] + cwt[o + 1] * buf[cx[o + 1]] + cwt[o + 2] * buf[cx[o + 2]] + cwt[o + 3] * buf[cx[o + 3]];
  };
  // the stretches [from, to) of samples to draw on each row, from those of the cells
  const esimene = new Int32Array(W + 1).fill(w);   // first sample of each cell column
  for (let px = w - 1; px >= 0; px--) esimene[cx[px * 4 + 1]] = px;
  for (let x = W - 1; x >= 0; x--) esimene[x] = Math.min(esimene[x], esimene[x + 1]);
  const loigud = (ala) => {
    const read = ala.map((l) => l.map(([a, b]) => [esimene[a], esimene[b]]).filter(([a, b]) => b > a));
    return (py) => read[ry[py * 4 + 1]];
  };
  return { w, h, rida, proov, loigud };
}

// Outlines of the classes as vector lines (crisp at every zoom, drawn by the map): the 0.5 contour
// of each class field, sampled like the picture on an s x finer grid and traced with marching
// squares, the pieces joined into polylines. Returns [[class, [[lng, lat], ...]], ...].
function piirjooned(G, valjad, alad, s, ll) {
  const S = proovija(G, s), w = S.w, h = S.h, out = [], buf = new Float32Array(G.laius);
  valjad.forEach((f, k) => {
    const loigud = S.loigud(alad[k]);
    // field values of sample rows y and y + 1, -0.5 where nothing is drawn
    let v = new Float32Array(w), vAla = new Float32Array(w);
    const loe = (y, rida) => {
      rida.fill(-0.5);
      if (!loigud(y).length) return;
      S.rida(f, y, buf);
      for (const [a, b] of loigud(y)) for (let x = a; x < b; x++) rida[x] = S.proov(buf, x) - 0.5;
    };
    // crossing points, numbered as they are found: place and up to two neighbours (-1 none). The cell
    // edges of one row of squares are enough to find them again: top, bottom and the verticals
    const px = [], py = [], n1 = [], n2 = [];
    let yla = new Int32Array(w).fill(-1), ala = new Int32Array(w).fill(-1);
    const pyst = new Int32Array(w);
    const punkt = (x, y) => { px.push(x); py.push(y); n1.push(-1); n2.push(-1); return px.length - 1; };
    const rohtne = (rida, v, x, y) => {
      if (rida[x] < 0) { const a = v[x]; rida[x] = punkt(x + a / (a - v[x + 1]), y); }
      return rida[x];
    };
    const pystine = (x, y) => {
      if (pyst[x] < 0) { const a = v[x]; pyst[x] = punkt(x, y + a / (a - vAla[x])); }
      return pyst[x];
    };
    const lisa = (e, n) => { if (n1[e] < 0) n1[e] = n; else n2[e] = n; };
    const seo = (e1, e2) => { lisa(e1, e2); lisa(e2, e1); };
    loe(0, vAla);
    for (let y = 0; y < h - 1; y++) {
      [v, vAla] = [vAla, v];
      loe(y + 1, vAla);
      if (!loigud(y).length) { yla.fill(-1); continue; }
      ala.fill(-1); pyst.fill(-1);
      for (const [algus, lopp] of loigud(y)) for (let x = algus; x < Math.min(lopp, w - 1); x++) {
        const a = v[x], b = v[x + 1], c = vAla[x + 1], d = vAla[x];
        const m = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
        if (m === 0 || m === 15) continue;
        const yl = () => rohtne(yla, v, x, y), al = () => rohtne(ala, vAla, x, y + 1), va = () => pystine(x, y), pa = () => pystine(x + 1, y);
        switch (m) {
          case 1: case 14: seo(va(), al()); break;
          case 2: case 13: seo(al(), pa()); break;
          case 3: case 12: seo(va(), pa()); break;
          case 4: case 11: seo(yl(), pa()); break;
          case 6: case 9: seo(yl(), al()); break;
          case 7: case 8: seo(yl(), va()); break;
          case 5: case 10: {   // saddle: decided by the centre
            const kesk = (a + b + c + d) / 4 > 0;
            if ((m === 5) === kesk) { seo(yl(), va()); seo(al(), pa()); } else { seo(yl(), pa()); seo(va(), al()); }
          }
        }
      }
      [yla, ala] = [ala, yla];
    }
    // join the pieces: open lines start at an end, closed rings anywhere
    const kasutatud = new Uint8Array(px.length);
    const kaugusta = (algus) => {
      const rida = [algus];
      kasutatud[algus] = 1;
      for (let eel = -1, praegu = algus; ;) {
        const j = [n1[praegu], n2[praegu]].find((x) => x >= 0 && x !== eel && !kasutatud[x]);
        if (j === undefined) break;
        rida.push(j); kasutatud[j] = 1; eel = praegu; praegu = j;
      }
      const lopp = rida.at(-1);
      if (rida.length > 2 && (n1[lopp] === algus || n2[lopp] === algus)) rida.push(algus);
      return rida.map((e) => { const c = ll((px[e] + 0.5) / s, (py[e] + 0.5) / s); return [Math.round(c[0] * 1e6) / 1e6, Math.round(c[1] * 1e6) / 1e6]; });
    };
    for (let e = 0; e < px.length; e++) if (n2[e] < 0 && !kasutatud[e]) out.push([k, kaugusta(e)]);
    for (let e = 0; e < px.length; e++) if (!kasutatud[e]) out.push([k, kaugusta(e)]);
  });
  return out;
}

// separable binomial smoothing of a cell field, SILU_KORDI passes of [1 2 1] / 4
function silu(f, W, H, kordi = SILU_KORDI) {
  let a = f, b = new Float32Array(f.length);
  // the edge cells repeat themselves (the same sums as clamping the index)
  for (let k = 0; k < kordi; k++) {
    for (let y = 0; y < H; y++) {
      const o = y * W, e = o + W - 1;
      b[o] = (a[o] + 2 * a[o] + a[Math.min(e, o + 1)]) / 4;
      for (let i = o + 1; i < e; i++) b[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4;
      if (e > o) b[e] = (a[e - 1] + 2 * a[e] + a[e]) / 4;
    }
    for (let y = 0; y < H; y++) {
      const o = y * W, yl = Math.max(0, y - 1) * W, ya = Math.min(H - 1, y + 1) * W;
      for (let x = 0; x < W; x++) a[o + x] = (b[yl + x] + 2 * b[o + x] + b[ya + x]) / 4;
    }
  }
  return a;
}

// one image source per grid. With all of Estonia the overview shows only zoomed out, the sheets up close.
function naitaPilt(G, url) {
  const id = "hinnang-" + G.id;
  if (!map.getSource(id)) {
    G.pilt = { laeb: true, ootel: null };
    map.addSource(id, { type: "image", url, coordinates: G.pildiNurgad || G.nurgad });
    map.addLayer({ id, type: "raster", source: id, ...(G.yle ? {} : { minzoom: Z_LEHT }),
                   layout: { visibility: olek.kihtNahtav ? "visible" : "none" },
                   paint: { "raster-opacity": KIHI_TUGEVUS, "raster-resampling": "linear", "raster-fade-duration": 0 } },
                 map.getLayer("piirid-yle") ? "piirid-yle" : olek.siltideAlt);
    if (G.yle) naitaYlevaadet(olek.yleNahtav !== false);
    ootaPilt(G);
    return;
  }
  uuendaPilt(G, url);
}

function eemaldaPilt(G) {
  const id = "hinnang-" + G.id;
  if (G.jooned) olek.jooniUuendada = true;
  // the picture is forgotten first: removing the source fires "sourcedata", and a waiting frame
  // must not be sent to the removed source then
  if (G.pilt) G.pilt.ootel = null;
  Object.assign(G, { jooned: null, pilt: null, sile: 0 });
  if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(id)) map.removeSource(id);
}

// one image load at a time per source: a new updateImage while the previous one is still decoding
// aborts it (AbortError in the console), so keep only the latest pending frame and send it when done
function uuendaPilt(G, url) {
  const P = G.pilt;
  if (!P || !map.getSource("hinnang-" + G.id)) return;
  if (P.laeb) { P.ootel = url; return; }
  P.laeb = true;
  map.getSource("hinnang-" + G.id).updateImage({ url, coordinates: G.pildiNurgad || G.nurgad });
  ootaPilt(G);
}
function ootaPilt(G) {
  const P = G.pilt, id = "hinnang-" + G.id;
  const valmis = () => {
    clearTimeout(P.taimer);
    map.off("sourcedata", kuula);
    P.laeb = false;
    if (P.ootel && G.pilt === P) { const u = P.ootel; P.ootel = null; uuendaPilt(G, u); }
  };
  const kuula = (e) => { if (e.sourceId === id && (!map.getSource(id) || map.isSourceLoaded(id))) valmis(); };
  map.on("sourcedata", kuula);
  P.taimer = setTimeout(valmis, 1500);   // safety net if the event never comes
}

// shown cells of grid G inside the current map view (a sheet is a slightly rotated rectangle: take
// the cell range spanned by the view's corners, clipped to the grid)
// what the column (desktop) or its sheet (phone) covers is not in the view: forest under it must not
// decide the words, the calendar or the best spots
function nahtavAla() {
  const v = document.getElementById("veerg").getBoundingClientRect(), telefon = innerWidth <= 760;
  const { clientWidth: W, clientHeight: H } = map.getContainer();
  // an opened sheet covers nearly everything: keep the map part of the closed one
  const vasak = telefon ? 0 : Math.min(v.right, W - 1), all = telefon ? Math.max(v.top, H * 0.4) : H;
  return new maplibregl.LngLatBounds(map.unproject([vasak, all]), map.unproject([W, 0]));
}
function vaatesRakud(G) {
  const b = nahtavAla();
  const nurgad = [b.getNorthWest(), b.getNorthEast(), b.getSouthEast(), b.getSouthWest()].map((c) => G.uv(c.lng, c.lat));
  const x0 = Math.max(0, Math.floor(Math.min(...nurgad.map((c) => c[0])) * G.Wi)), x1 = Math.min(G.Wi - 1, Math.ceil(Math.max(...nurgad.map((c) => c[0])) * G.Wi));
  const y0 = Math.max(0, Math.floor(Math.min(...nurgad.map((c) => c[1])) * G.Hi)), y1 = Math.min(G.Hi - 1, Math.ceil(Math.max(...nurgad.map((c) => c[1])) * G.Hi));
  const rakud = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = (y + G.varu) * G.laius + x + G.varu;
    if (G.kiht.ilmapunkt[i] !== NONE && (G.merc || b.contains(G.lngLat(x + 0.5, y + 0.5)))) rakud.push(i);
  }
  return rakud;
}

// best spots in the view: the highest cells of class "hea" or better, at least 500 m apart, more
// when zoomed out (an eighth of the view); from the overview at most two per weather point, so they
// spread over the country. Each with the good forest around it (a point to walk to, not one blob).
function parimadKohad(vorgud) {
  const b = map.getBounds();
  const hea = KLASSID[olek.reziim].length - 1;   // every drawn class
  const kaugelt = vorgud.some((G) => G.yle);
  const vahe = Math.max(PARIM_VAHE_M, kaugus(b.getNorthWest().toArray(), b.getNorthEast().toArray()) / 8);
  const kandidaadid = [];
  // the class of a spot is the one painted there, and its own forest must be at least that good
  for (const G of vorgud) for (const i of vaatesRakud(G)) {
    if (G.kl[i] < 0 || G.kl[i] > hea) continue;
    const kl = G.varvitud ? G.varvitud(i % G.laius, Math.floor(i / G.laius)) : G.kl[i];
    if (kl >= G.kl[i]) kandidaadid.push({ G, i, kl });
  }
  kandidaadid.sort((a, c) => a.kl - c.kl || c.G.v[c.i] - a.G.v[a.i]);   // best class first
  const valitud = [], punktis = {}, ala = vabaAla();
  // phones: the zoom and location buttons stand on the map
  const nupud = innerWidth <= 760 ? document.querySelector(".maplibregl-ctrl-bottom-right .maplibregl-ctrl-group")?.getBoundingClientRect() : null;
  // first only spots with enough forest of their class around; a view without such also takes specks
  for (const min of [1, 0]) for (const r of kandidaadid) {
    if (valitud.length === PARIMAID || (!min && valitud.length)) break;
    const [x, y] = xy(r.G, r.i), lnglat = r.G.lngLat(x + 0.5, y + 0.5);
    // a number under the logo or the panel, or cut by the screen edge, is no use
    const pt = map.project(lnglat);
    if (pt.x < ala.vasak || pt.x > ala.parem || pt.y < ala.ylem || pt.y > ala.all) continue;
    if (nupud && pt.x > nupud.left - 20 && pt.y > nupud.top - 20) continue;
    if (valitud.some((k) => kaugus(k.lnglat, lnglat) < vahe)) continue;
    const p = r.G.kiht.ilmapunkt[r.i];
    if (kaugelt && (punktis[p] || 0) >= 2) continue;
    const ha = heaUmber(r.G, x, y, r.kl);
    if (ha < (min ? MIN_HA[r.G.yle ? "yle" : "leht"] : 1)) continue;
    punktis[p] = (punktis[p] || 0) + 1;
    valitud.push({ parim: r.G.v[r.i], h: hinnang(r), kl: r.kl, ha, lnglat });
  }
  return valitud;
}

// forest of class `hea` or better (ha) around an inner cell: within PARIM_YMBER_M on the 50 m grid, the 3 x 3
// neighbouring cells (about 800 m square) in the overview
function heaUmber(G, x, y, hea) {
  const r = G.yle ? 1 : Math.round(PARIM_YMBER_M / G.ruut_m);
  let ha = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const xx = x + dx + G.varu, yy = y + dy + G.varu, j = yy * G.laius + xx;
    if (xx < 0 || xx >= G.laius || yy < 0 || yy >= G.korgus) continue;
    if (G.yle) ha += G.osa[hea][j] * 0.25;
    else if (dx * dx + dy * dy <= r * r && G.kl[j] >= 0 && G.kl[j] <= hea) ha += haRakk(G, j);
  }
  return ha;
}

function uuendaMarkerid(kohad) {
  olek.markerid.forEach((m) => m.remove());
  const A = olek.meta.astmed, tana = olek.reziim === "tana";
  const kirjeldus = (k) => {
    const ms = ASTE_KOHT[aste(k.h[0], A.koht)] || "nõrk", as = ASTE_AEG[aste(k.h[1], A.aeg)] || "seeni pole";
    return tana ? `mets ${ms}, seeneaeg ${as}` : `mets ${ms}`;
  };
  olek.markerid = kohad.map((k, i) => {
    const el = document.createElement("button");
    el.className = "marker";
    el.textContent = i + 1;
    el.title = `${i + 1}. ${KLASSID[olek.reziim][k.kl][0].toLowerCase()} (${kirjeldus(k)})`;
    el.onclick = (e) => { e.stopPropagation(); naitaSelgitust(k.lnglat); };
    el.hidden = !olek.kihtNahtav || !olek.parimadNahtav;
    const m = new maplibregl.Marker({ element: el }).setLngLat(k.lnglat).addTo(map);
    // MapLibre names every marker "Map marker": say which spot it is
    el.setAttribute("aria-label", `Parim koht ${i + 1}: ${KLASSID[olek.reziim][k.kl][0].toLowerCase()}`);
    return m;
  });
  // the same spots as a list in the column: class, what it is made of, where from the view's centre
  const loend = document.getElementById("parimad-loend"), asulad = lahedalAsulad();
  loend.innerHTML = kohad.map((k, i) => {
    const [nimi, varv, , joon] = KLASSID[olek.reziim][k.kl];
    return `<li><button type="button" data-i="${i}" title="${nimi}: ${kirjeldus(k)}"><span class="nr">${i + 1}</span>`
      + `<span class="p-klass"><i class="lapp" style="background:${varv};border-color:${joon}"></i>${nimi}</span>`
      + `<span class="p-kus">${kusKoht(k.lnglat, asulad)}</span></button></li>`;
  }).join("");
  const markerid = olek.markerid;
  loend.closest(".parimad").hidden = !kohad.length;
  // the place names arrive with the basemap tiles: once the map is still, say again where each spot is
  map.once("idle", () => {
    const nimed = lahedalAsulad();
    if (nimed.length && olek.markerid === markerid) loend.querySelectorAll("button").forEach((b) => { if (kohad[+b.dataset.i]) b.querySelector(".p-kus").textContent = kusKoht(kohad[+b.dataset.i].lnglat, nimed); });
  });
  loend.querySelectorAll("button").forEach((b) => {
    const m = olek.markerid[+b.dataset.i];
    b.onclick = () => { veergSuur(false); naitaSelgitust(kohad[+b.dataset.i].lnglat); };
    b.onmouseenter = b.onfocus = () => m.getElement().classList.add("esile");
    b.onmouseleave = b.onblur = () => m.getElement().classList.remove("esile");
  });
}

// towns and well-known places all over Estonia: seen from afar the basemap names only a few big towns
const LINNAD = [
  ["Tallinn", 24.75, 59.44], ["Tartu", 26.73, 58.38], ["Narva", 28.19, 59.38], ["Pärnu", 24.50, 58.39], ["Viljandi", 25.59, 58.36],
  ["Rakvere", 26.36, 59.35], ["Kuressaare", 22.50, 58.25], ["Kärdla", 22.75, 59.00], ["Haapsalu", 23.54, 58.94], ["Paide", 25.56, 58.89],
  ["Võru", 27.02, 57.83], ["Valga", 26.05, 57.78], ["Põlva", 27.07, 58.06], ["Jõgeva", 26.39, 58.75], ["Rapla", 24.79, 59.01],
  ["Jõhvi", 27.42, 59.36], ["Paldiski", 24.05, 59.36], ["Keila", 24.41, 59.30], ["Kohila", 24.76, 59.17], ["Märjamaa", 24.43, 58.90],
  ["Lihula", 23.83, 58.69], ["Virtsu", 23.52, 58.57], ["Orissaare", 23.08, 58.56], ["Kihelkonna", 22.04, 58.36], ["Käina", 22.79, 58.83],
  ["Kõpu", 22.25, 58.92], ["Loksa", 25.72, 59.58], ["Kuusalu", 25.44, 59.45], ["Aegviidu", 25.61, 59.29], ["Tapa", 25.96, 59.26],
  ["Võsu", 25.97, 59.58], ["Kunda", 26.52, 59.50], ["Väike-Maarja", 26.25, 59.13], ["Iisaku", 27.31, 59.10], ["Vasknarva", 27.73, 59.00],
  ["Kauksi", 27.23, 58.99], ["Mustvee", 26.94, 58.85], ["Kallaste", 27.16, 58.66], ["Põltsamaa", 25.97, 58.65], ["Türi", 25.43, 58.81],
  ["Vändra", 25.04, 58.65], ["Suure-Jaani", 25.47, 58.54], ["Kilingi-Nõmme", 24.96, 58.15], ["Häädemeeste", 24.50, 58.08], ["Abja-Paluoja", 25.35, 58.12],
  ["Karksi-Nuia", 25.56, 58.10], ["Tõrva", 25.93, 58.00], ["Otepää", 26.50, 58.06], ["Elva", 26.42, 58.22], ["Antsla", 26.54, 57.83],
  ["Räpina", 27.46, 58.10], ["Värska", 27.64, 57.96], ["Vastseliina", 27.30, 57.73], ["Rõuge", 26.92, 57.73], ["Ruhnu", 23.24, 57.80],
  ["Kihnu", 23.99, 58.13], ["Vormsi", 23.20, 59.00]];

// where a best spot is, in words a picker can use: from the picker's own position when it is known
// (location button), else from the nearest town or village on the map; without either, zoomed in,
// from the middle of the view
function kusKoht(koht, asulad) {
  if (olek.asukoht) { const s = suundTekst(olek.asukoht, koht); return s === "keskel" ? "sinu juures" : `sinust ${s}`; }
  let parim = null, m = Infinity;
  for (const a of asulad) { const x = kaugus(a.lnglat, koht); if (x < m) { m = x; parim = a; } }
  for (const [nimi, lng, lat] of LINNAD) { const x = kaugus([lng, lat], koht); if (x < m) { m = x; parim = { nimi, lnglat: [lng, lat] }; } }
  if (parim) { const s = suundTekst(parim.lnglat, koht); return s === "keskel" ? parim.nimi : `${parim.nimi}, ${s}`; }
  return map.getZoom() >= Z_LEHT ? `vaate keskelt ${suundTekst(map.getCenter().toArray(), koht)}` : "";
}
// towns and villages of the vector basemap in the loaded tiles (none on the reserve basemap)
function lahedalAsulad() {
  if (!map.getSource("openmaptiles")) return [];
  const out = new Map();
  for (const f of map.querySourceFeatures("openmaptiles", { sourceLayer: "place" })) {
    const { class: liik } = f.properties, name = f.properties["name:et"] || f.properties["name:latin"] || f.properties.name;
    if (!name || f.geometry.type !== "Point" || !["city", "town", "village"].includes(liik)) continue;
    const [x, y] = f.geometry.coordinates;   // places of Estonia only (inside one of the map's sheets)
    if (!olek.lehed.some(({ bbox: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3])) continue;
    out.set(name, { nimi: name, lnglat: [x, y] });
  }
  return [...out.values()];
}

// "4,2 km kirdes": distance and compass direction from a to b
const ILMAKAAR = ["põhjas", "kirdes", "idas", "kagus", "lõunas", "edelas", "läänes", "loodes"];
function suundTekst(a, b) {
  const m = kaugus(a, b);
  if (m < 300) return "keskel";
  const dx = (b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), dy = b[1] - a[1];
  const k = Math.round(((Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360) / 45) % 8;
  const km = m < 10000 ? (m / 1000).toFixed(1).replace(".", ",") : String(Math.round(m / 1000));
  return `${km} km ${ILMAKAAR[k]}`;
}

// the part of the map not under the logo, the column, the corner buttons or the drawer, in pixels
function vabaAla() {
  const r = (id) => document.getElementById(id)?.getBoundingClientRect();
  const veerg = r("veerg"), s = document.getElementById("sahtel"), telefon = innerWidth <= 760;
  // the corner buttons stand above and the zoom buttons along the right edge
  let vasak = 24, parem = innerWidth - 70, all = innerHeight - 24, ylem = 70;
  if (telefon) { parem = innerWidth - 20; all = veerg.top - 24; ylem = (r("brand")?.bottom ?? 60) + 22; }
  else vasak = veerg.right + 24;
  if (!s.hidden) { const sr = s.getBoundingClientRect(); if (telefon) all = Math.min(all, sr.top - 24); else parem = sr.left - 24; }
  return { vasak, ylem, parem, all };
}

function lulitaKiht(nahtav) {
  olek.kihtNahtav = nahtav;
  for (const l of map.getStyle().layers) {
    if (l.id.startsWith("hinnang-") || l.id.startsWith("piirid")) map.setLayoutProperty(l.id, "visibility", nahtav ? "visible" : "none");
  }
  naitaYlevaadet(olek.yleNahtav !== false);
  naitaReziim();
}

// the overview picture and its outlines: always zoomed out, zoomed in only while sheets load
function naitaYlevaadet(nahtav) {
  olek.yleNahtav = nahtav;
  for (const id of ["hinnang-yle", "piirid-yle"]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", nahtav && olek.kihtNahtav ? "visible" : "none");
  }
}

function lulitaParimad(nahtav) {
  olek.parimadNahtav = nahtav;
  try { localStorage.setItem("hyyf-parimad", nahtav ? "jah" : "ei"); } catch (e) { /* private mode */ }
  naitaReziim();
}

// The column says what the map shows: the mode switch, a heading with the day (or "Head metsad"),
// the summary, the month calendar with the view's mushroom time per day, the legend and the best
// spots. The eye button in the corner hides the mushroom layer.
function naitaReziim() {
  const tana = olek.reziim === "tana";
  document.querySelectorAll("#reziim button").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.reziim === olek.reziim)));
  document.body.dataset.reziim = olek.reziim;
  document.body.classList.toggle("kiht-peidus", !olek.kihtNahtav);
  const silm = document.getElementById("kiht-nupp");
  silm.setAttribute("aria-pressed", String(olek.kihtNahtav));
  silm.title = olek.kihtNahtav ? "Peida seenekaart" : "Näita seenekaarti";
  document.getElementById("parimad-nupp").checked = olek.parimadNahtav;
  olek.markerid.forEach((m) => (m.getElement().hidden = !olek.kihtNahtav || !olek.parimadNahtav));
  const v = olek.vilj;
  if (!v) return;
  const d = v.kuupaevad[olek.paev], x = new Date(d + "T12:00");
  const pealkiri = document.getElementById("vaade-pealkiri"), alam = document.getElementById("vaade-alam");
  if (!tana) {
    pealkiri.textContent = "Head metsad";
    alam.textContent = "Värv näitab ainult metsa – ilm ja päev ei loe.";
    return;
  }
  const nadal = NADALAPAEV_PIKK[x.getDay()];
  pealkiri.textContent = `${nadal[0].toUpperCase()}${nadal.slice(1)}, ${x.getDate()}. ${KUU_PIKK[x.getMonth()]}`;
  const tanaI = v.kuupaevad.indexOf(v.tana), vahe = tanaI >= 0 ? olek.paev - tanaI : null;
  const prog = v.paeva_allikas[olek.paev] === "prognoos";
  alam.textContent = d === v.tana ? "Täna"
    : prog ? `Prognoos${vahe > 0 ? `, ${vahe === 1 ? "homme" : `${vahe} päeva pärast`}` : ""}${ebakindel(olek.paev) ? " – nii kaugele on ilm ebakindel" : ""}`
    : vahe < 0 ? `Möödunud päev${vahe === -1 ? " (eile)" : `, ${-vahe} päeva tagasi`}` : "Mõõdetud ilm";
}

// ---------- column ----------

function uuendaPaneel() {
  naitaReziim();
  uuendaKokkuvote();
  kuuKalender();
}

// day summary and legend for what is on screen. Areas only decide the wording (they change with
// every pan and zoom, so the numbers are not shown); the reason comes from the view's most common
// weather point and forest water class. The view's suitability-weighted mushroom time per weather
// point and class (olek.vaateAeg) feeds the calendar's day bars.
function uuendaKokkuvote() {
  if (!olek.vilj) return;
  const { paev } = olek, tana = olek.reziim === "tana";
  const ha = KLASSID[olek.reziim].map(() => 0);
  // sums in flat arrays (the view of the overview has hundreds of thousands of cells)
  const P = olek.vilj.ilmapunktid.length, K = olek.klassid.length;
  const loend = new Uint32Array(P), klassiS = olek.klassid.map(() => 0), summa = new Float64Array(P * 16);
  for (const G of nahtavadVorgud()) {
    const S = olek.klassid.map((c) => G.kiht["S" + c]), ip = G.kiht.ilmapunkt;
    for (const i of vaatesRakud(G)) {
      if (G.yle) G.osa.forEach((o, c) => (ha[c] += (o[i] - (c ? G.osa[c - 1][i] : 0)) * 0.25));
      else if (G.kl[i] >= 0) ha[G.kl[i]] += haRakk(G, i);
      const p = ip[i];
      loend[p]++;
      for (let j = 0; j < K; j++) {
        const s = S[j][i];
        if (s) { klassiS[j] += s; summa[p * 16 + j] += s; }
      }
    }
  }
  const punktid = {}, kaal = new Map();
  loend.forEach((n, p) => { if (n) punktid[p] = n; });
  summa.forEach((s, voti) => { if (s) kaal.set(voti, s); });
  olek.vaateAeg = kaal;
  const head = ha.reduce((s, x) => s + x, 0), paremad = ha[0] + ha[1];
  const vaba = tana && hooaegVaba(paev);
  const legend = document.getElementById("legend");
  legend.hidden = vaba;
  legend.innerHTML = KLASSID[olek.reziim].map(([nimi, c, , joon]) =>
    `<li><span class="lapp" style="background:${c};border:1.5px solid ${joon}"></span><span>${nimi}</span></li>`).join("");

  const kv = document.getElementById("kokkuvote");
  const p = Object.keys(punktid).length ? +Object.entries(punktid).reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
  const j = klassiS.indexOf(Math.max(...klassiS));
  const pohjus = () => aegPohjus(paev, p, j);
  const hooaegLabi = !hooajaAlgus(paev);
  if (vaba) {
    kv.innerHTML = `<b>${hooaegLabi ? "Kukeseente hooaeg on läbi – külm on need ära võtnud." : "Kukeseente hooaeg pole veel alanud."}</b> Sel päeval pole kaardil ühtegi seenekohta. `
      + `<button type="button" class="tekstinupp" data-reziim="koht">Vaata häid metsi</button> – kus ${hooaegLabi ? "järgmisel suvel" : "hooaja algul"} otsida.`;
  }
  else if (p === null) kv.innerHTML = vaateLehed().some((G) => !G.kiht) && map.getZoom() >= Z_LEHT
    ? "Laen selle vaate metsi…" : "Siin pole hinnatud metsa.";
  else if (!tana) {
    // the heading already says what the colours mean: speak only when there is something to add
    kv.innerHTML = head < 5 ? "<b>Siin häid metsi pole.</b>" : hooaegVaba(paev) ? "Seeneaega praegu pole." : "";
  }
  else {
    // the verdict is the mushroom time of the view; the map says how much good forest there is
    const q = vaateAeg(paev) ?? 0, A = olek.meta.astmed.aeg;
    const sona = q >= A[0] ? "Väga hea aeg – mine metsa." : q >= A[1] ? "Hea aeg – tasub minna." : q >= A[2] ? "Keskmine aeg." : "Seeni on vähe.";
    const lisa = head < 5 ? "Siin häid kohti pole." : paremad < 5 ? "Vaata ainult kõige paremaid metsi." : "";
    kv.innerHTML = [`<b>${sona}</b>`, lisa, pohjus()].filter(Boolean).join(" ");
  }
  kv.querySelectorAll("button[data-reziim]").forEach((b) => (b.onclick = () => valiReziim(b.dataset.reziim)));
}

// the view's mushroom time on day d: suitability-weighted over its weather points and classes
function vaateAeg(d) {
  const W = olek.vaateAeg;
  if (!W?.size) return null;
  const fi = F("indeks");
  let s = 0, n = 0;
  W.forEach((w, voti) => { s += w * T(d, Math.floor(voti / 16), voti % 16, fi); n += w; });
  return s / n;
}

// no forest anywhere in Estonia has mushroom time on day d (Aeg below the lowest drawn step):
// before or after the season. The cell's Aeg is a mix of these indices, so their maximum bounds it.
function hooaegVaba(d) {
  const { vilj, aeg } = olek, piir = olek.meta.astmed.aeg.at(-1);
  const P = vilj.ilmapunktid.length, K = vilj.klassid.length, Fn = vilj.valjad.length, fi = F("indeks");
  for (let p = 0; p < P; p++) for (let j = 0; j < K; j++) if (aeg[((d * P + p) * K + j) * Fn + fi] / 255 >= piir) return false;
  return true;
}

// forecast days more than 5 days after the last measured or analysed day
function ebakindel(d) {
  const v = olek.vilj;
  if (v.paeva_allikas[d] !== "prognoos") return false;
  const esimene = v.paeva_allikas.indexOf("prognoos");
  return d - esimene >= 5;
}

// spring and early summer: the season is still ahead (from August on, over the new year, it is ending)
const hooajaAlgus = (d) => { const kuu = +olek.vilj.kuupaevad[d].slice(5, 7); return kuu >= 3 && kuu <= 7; };
// frost factor of the last weeks, 1 = no effect (data before 29.12.2026 have none)
const kylmaTegur = (d, p, j) => (olek.vilj.valjad.includes("kylm") ? TV("kylm", d, p, j) : 1);

// why is the day poor: too early or late in the year, frost, or drier than usual
function aegPohjus(d, p, j) {
  if (T(d, p, j, F("indeks")) >= 0.5) return "";
  const hooaeg = T(d, p, j, F("hooaeg"));
  if (kylmaTegur(d, p, j) < 0.6) return "Külm on enamiku seeni ära võtnud.";
  if (hooaeg < 0.5) return hooajaAlgus(d) ? "Hooaeg alles algab." : "Hooaeg on lõppemas, leidub veel üksikuid.";
  return TV("vihm", d, p, j) < 0.93 ? "Viimase kuu jooksul on sadanud tavalisest vähem." : "";
}

const hinne = (v) => Math.round(v * 100);

// ---------- explanation ----------

function puud(koosseis) {
  const osad = [...(koosseis || "").matchAll(/(\d+)([A-Z]+)/g)];
  if (!osad.length) return koosseis ? PUUD[koosseis] || koosseis : "puistu andmed puuduvad";
  return osad.map(([, k, s]) => `${PUUD[s] || s} ${k * 10}%`).join(", ");
}

function tegurid(r) {
  // explanation layers cover the inner cells only
  const I = r.G.info, k = I.kiht, [x, y] = xy(r.G, r.i), i = y * r.G.Wi + x;
  const t = (nimi) => k["t_" + nimi][i] / 255;
  const er = I.eraldised[(k.eraldis_hi[i] << 8 | k.eraldis_lo[i]) - 1];
  const mu = I.mullad[(k.muld_hi[i] << 8 | k.muld_lo[i]) - 1];
  const katvus = k.katvus[i], twi = k.twi[i] / 10, mets = k.metsaosa[i], soo = k.soo_10m[i] * 10;
  const vanus = er?.vanus;
  const pohjus = {
    puuliik: puud(er?.koosseis),
    vanus: vanus == null ? "vanus teadmata" : `${vanus} a – ${vanus < 15 ? "liiga noor" : vanus < 40 ? "noor, seeneniidistik alles kujuneb" : vanus <= 120 ? "parim vanus" : "vana puistu"}`,
    okotoon: soo < 20 ? "soo või turvasmulla sees" : soo <= 200 ? `soo/raba ${soo} m kaugusel – õhuniiskus püsib` : soo >= 2550 ? "soid lähedal ei ole" : `lähim soo ${soo} m kaugusel`,
    valgus: `puud katavad ${katvus}% maast${katvus < 15 ? " – lage või raiesmik, peremeespuid pole" : katvus < 40 ? " – hõre puistu" : " – mets on olemas"}`,
    kasvukoht: er?.kasvukoht ? `${er.kasvukoht} kasvukoht` : "kasvukoht teadmata",
    // the soil map's code ("AG · …") means nothing to a picker: keep the words
    muld: mu ? mu.replace(/^\S{1,8} · /, "") : "mullakaardil andmed puuduvad",
    mikroniiskus: twi < 6.5 ? "kõrgem, kuivem koht (seljak)" : twi < 7.3 ? "kergelt kuiv koht" : twi <= 8.5 ? "parasniiske koht" : twi <= 10 ? "veidi niiskem koht" : twi <= 11 ? "niiskem nõlvajalam" : "lohk või kraav, märg",
    sidusus: `${mets}% 300 m ümbrusest on mets${mets < 50 ? " – väike tukk, kuivab kiiresti" : ""}`,
    tihedus: katvus > 80 ? `võra väga tihe (${katvus}%), maapinnale jõuab vähe valgust` : "parajalt valgust",
  };
  // multipliers (0..1, limiting) and forest points (each worth at most its weight x 100)
  const astmed = window.HYYF.juhend.piiravad;
  const kordajad = Object.keys(astmed).map((nimi) => ({ nimi, x: t(nimi) ** astmed[nimi], pohjus: pohjus[nimi] }));
  const punktid = Object.entries(olek.meta.kaalud).map(([nimi, w]) => ({ nimi, p: t(nimi) * w * 100, max: w * 100, pohjus: pohjus[nimi] }));
  return { kordajad, punktid };
}

// mushroom time = the season (day of the year) x rain of the last 30 days against the place's normal
const ILM = (nimi, d, p) => olek.vilj.ilm[nimi][d]?.[p];
const TEGUR_AEG = { hooaeg: "Hooaeg", vihm: "Vihm 30 päevaga", kylm: "Külm" };
const VEE_KIRJELDUS = {
  1: "Kuiv liivamets: vihm ja põud mõjuvad siin kõige tugevamalt.",
  2: "Värske mets: vihm mõjub keskmiselt.",
  3: "Niiske mets, põhjavesi lähedal: põud mõjub vähem kui kuivas metsas.",
  4: "Märg mets, põhjavesi maapinna lähedal: vihma hulk mõjub vähe.",
  5: "Kuivendatud turvas hoiab vett hästi: põud mõjub vähem.",
};
// rain against the normal in words
const vihmaSona = (suhe) => suhe < 0.6 ? "palju tavalisest vähem" : suhe < 0.85 ? "tavalisest vähem" : suhe <= 1.15 ? "umbes nagu tavaliselt"
  : suhe <= 1.5 ? "tavalisest rohkem" : "palju tavalisest rohkem";

function seeneajaTegurid(d, p, j) {
  const A = window.HYYF.juhend.aeg, v = olek.vilj;
  const hooaeg = TV("hooaeg", d, p, j), vihm = TV("vihm", d, p, j), mm = TV("vihm30", d, p, j), norm = TV("vihm30_norm", d, p, j);
  const enne = hooajaAlgus(d), kylm = kylmaTegur(d, p, j);
  const hooaegPohjus = hooaeg < 0.05 ? (enne ? "liiga vara – esimesed kukeseened tulevad juuni teises pooles" : "hooaeg on läbi")
    : hooaeg < 0.6 ? (enne ? "hooaeg algab, seeni on veel vähe" : "hooaeg on lõppemas, seeni jääb vähemaks")
    : "hooaeg käib – sel ajal leitakse kukeseeni kõige rohkem";
  return [
    { nimi: "hooaeg", q: hooaeg, kv: hooaeg >= 0.7 ? "hea" : hooaeg >= 0.4 ? "keskmine" : "nork", pohjus: hooaegPohjus },
    // the bar runs over the factor's whole range; a normal month stands at its middle
    { nimi: "vihm", q: vihmaRiba(vihm), kv: vihm >= 0.93 ? "hea" : vihm >= 0.75 ? "keskmine" : "nork",
      pohjus: `viimase ${A.vihm_aken} päevaga ${Math.round(mm)} mm, siin on tavaline ${Math.round(norm)} mm – ${vihmaSona(mm / Math.max(norm, 1))}` },
    // only when it counts: most of the year there is no frost to speak of
    ...(kylm < 0.995 ? [{ nimi: "kylm", q: kylm, kv: kylm >= 0.8 ? "hea" : kylm >= 0.5 ? "keskmine" : "nork",
      pohjus: kylm >= 0.5 ? "on olnud külma, osa seeni on riknenud" : "pikem külm on seened ära võtnud" }] : []),
  ];
}
// rain factor -> 0..1 for a bar: its lower limit 0, a normal month 0.5, its upper limit 1
function vihmaRiba(x) {
  const [lo, hi] = window.HYYF.juhend.aeg.vihm_piirid;
  return Math.max(0, Math.min(1, x < 1 ? 0.5 * (x - lo) / (1 - lo) : 0.5 + 0.5 * (x - 1) / (hi - 1)));
}

// rain of the last 30 days against the normal of the place, 4 weeks back and the forecast, with the
// daily rain and the soil water of this forest type under it
function ilmaGraafik(d, p, j) {
  const v = olek.vilj, J = window.HYYF.juhend.aeg, aasta = v.kuupaevad[d].slice(0, 4);
  let a = d, b = d;
  while (a > 0 && d - a < 27 && v.kuupaevad[a - 1].slice(0, 4) === aasta) a--;
  while (b < v.kuupaevad.length - 1 && b - d < 10 && v.kuupaevad[b + 1].slice(0, 4) === aasta) b++;
  const c = olek.klassid[j], R = J.reziim[c];
  const W = 320, H = 226, pad = 6, n = Math.max(1, b - a);
  const S = [16, 92], V = [98, 126], N = [148, 200];   // 30-day sum, daily rain, soil water: [top, bottom] in px
  const xs = (k) => pad + (k - a) / n * (W - 2 * pad);
  const paevad = [];
  for (let k = a; k <= b; k++) paevad.push(k);
  const tee = (f) => paevad.map((k, kk) => `${kk ? "L" : "M"}${xs(k).toFixed(1)},${f(k).toFixed(1)}`).join("");
  const sum = (k) => TV("vihm30", k, p, j), norm = (k) => TV("vihm30_norm", k, p, j);
  const max = Math.max(60, ...paevad.map(sum), ...paevad.map(norm)) * 1.1;
  const yS = (x) => S[1] - x / max * (S[1] - S[0]);
  const wv = (k) => T(k, p, j, F("w")), yN = (w) => N[1] - Math.max(0, Math.min(1, w)) * (N[1] - N[0]);

  const mm = paevad.map((k) => ILM("sademed", k, p) || 0), mmMax = Math.max(10, ...mm);
  const w2 = (W - 2 * pad) / (n + 1);
  const vihmaRibad = mm.map((x, kk) => x < 0.2 ? "" : `<rect x="${(xs(a + kk) - w2 / 2 + 0.5).toFixed(1)}" y="${(V[1] - x / mmMax * (V[1] - V[0])).toFixed(1)}" width="${Math.max(1, w2 - 1).toFixed(1)}" height="${(x / mmMax * (V[1] - V[0])).toFixed(1)}" class="g-vihm${v.paeva_allikas[a + kk] === "prognoos" ? " g-vihm-prog" : ""}"/>`).join("");
  const progI = v.paeva_allikas.indexOf("prognoos", a);
  const progAlgus = progI >= 0 && progI <= b ? xs(progI - 0.5) : null;
  const kp = (k) => `${+v.kuupaevad[k].slice(8)}.${v.kuupaevad[k].slice(5, 7)}`;
  const tx = xs(d);
  // the "tavaline" label on the side of its line where the rain curve is not
  let ylal = 0;
  for (let k = a; k < Math.min(a + 8, b); k++) ylal += sum(k) - norm(k);
  ylal = ylal > 0;
  return `<svg class="g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Viimase ${J.vihm_aken} päeva vihm võrreldes tavalisega: ${Math.round(sum(d))} mm, tavaline ${Math.round(norm(d))} mm">
    ${progAlgus != null ? `<rect x="${progAlgus}" y="2" width="${W - pad - progAlgus}" height="${N[1] - 2}" class="g-prognoosiala"/><text x="${(progAlgus + W - pad) / 2}" y="10" class="g-silt" text-anchor="middle">prognoos</text>` : ""}
    <text x="${pad}" y="${S[0] - 4}" class="g-silt g-tugev">Vihm ${J.vihm_aken} päevaga, mm</text>
    <line x1="${pad}" x2="${W - pad}" y1="${S[1]}" y2="${S[1]}" class="g-joon"/>
    <path d="${tee((k) => yS(norm(k)))}" class="g-ohk" stroke-dasharray="4 3"/>
    <path d="${tee((k) => yS(sum(k)))}" class="g-vesi"/>
    <circle cx="${tx}" cy="${yS(sum(d))}" r="4" class="g-tapp g-tapp-vesi"/>
    <text x="${pad + 2}" y="${yS(norm(a)) + (ylal ? 10 : -4)}" class="g-silt g-halo">tavaline ${Math.round(norm(a))}</text>

    ${vihmaRibad}
    <text x="${pad + 2}" y="${V[0] + 8}" class="g-silt g-halo">vihm päevas, kuni ${Math.round(mmMax)} mm</text>
    <line x1="${pad}" x2="${W - pad}" y1="${V[1]}" y2="${V[1]}" class="g-joon"/>

    <text x="${pad}" y="${N[0] - 4}" class="g-silt g-tugev">Mulla veevaru selles metsas</text>
    <line x1="${pad}" x2="${W - pad}" y1="${N[1]}" y2="${N[1]}" class="g-joon"/>
    <path d="${tee((k) => yN(wv(k)))}" class="g-muld"/>
    <circle cx="${tx}" cy="${yN(wv(d))}" r="4" class="g-tapp g-tapp-muld"/>

    <line x1="${tx}" x2="${tx}" y1="${S[0]}" y2="${N[1]}" class="g-tana"/>
    <text x="${pad}" y="${H - 3}" class="g-silt">${kp(a)}</text>
    <text x="${tx}" y="${H - 3}" class="g-silt g-tugev" text-anchor="middle">${v.kuupaevad[d] === v.tana ? "täna" : kp(d)}</text>
    ${b > d + 2 ? `<text x="${W - pad}" y="${H - 3}" class="g-silt" text-anchor="end">${kp(b)}</text>` : ""}
  </svg>
  <div class="g-legend"><span><i class="g-l-vesi"></i>vihm ${J.vihm_aken} päevaga</span><span><i class="g-l-ohk"></i>tavaline</span><span><i class="g-l-vihm"></i>vihm päevas</span><span><i class="g-l-muld"></i>mulla veevaru ${Math.round(wv(d) * 100)}% (${R.nimi}, ${R.kp} mm)</span></div>
  <p class="vaike g-markus">${VEE_KIRJELDUS[c] || ""} Mulla veevaru on teadmiseks, hinnet see ei muuda.</p>`;
}

const pk = (x) => String(Math.round(x));
const kord = (x) => "×" + x.toFixed(2).replace(".", ",");
const kvaliteet = (q) => (q >= 0.85 ? "hea" : q >= 0.6 ? "keskmine" : "nork");
const IKOON = {
  mets: '<svg viewBox="0 0 24 24"><path d="M12 3l-5 7h3l-4 6h12l-4-6h3z"/><path d="M12 16v5"/></svg>',
  aeg: '<svg viewBox="0 0 24 24"><path d="M7 18a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 18z"/><path d="M9 21l.5-1M13 21l.5-1"/></svg>',
};

// step bar: equal segments (below, then the steps from low to high) in the class colours;
// segments above the current step are faded, the marker sits inside its segment
function astmeAsend(x, piirid) {
  const yles = [...piirid].reverse(), lo = [0, ...yles], hi = [...yles, 1];
  const k = Math.max(0, lo.findLastIndex((a) => x >= a));
  return [(k + Math.min(1, (Math.min(x, 1) - lo[k]) / (hi[k] - lo[k]))) / lo.length, k];
}
const ASTME_VARV = ["#e4e7e2", "#c3d6c9", "#8fb39c", "#4f8064", "#1f4d3a"];
function astmeriba(x, piirid) {
  const varv = ASTME_VARV.slice(-(piirid.length + 1));
  const [asend, k] = astmeAsend(x, piirid);
  const segs = varv.slice(0, piirid.length + 1).map((c, kk) => `<span class="aste-seg${kk > k ? " tuhm" : ""}" style="background:${c}"></span>`).join("");
  return `<div class="astmeriba"><div class="aste-segmendid">${segs}<span class="aste-marker" style="left:${asend * 100}%"></span></div></div>`;
}

// mushroom time: one week back and the forecast ahead
function graafik(r, d, p, j) {
  const v = olek.vilj, aasta = v.kuupaevad[d].slice(0, 4);
  let a = d, b = d;
  while (a > 0 && d - a < 7 && v.kuupaevad[a - 1].slice(0, 4) === aasta) a--;
  while (b < v.kuupaevad.length - 1 && b - d < 10 && v.kuupaevad[b + 1].slice(0, 4) === aasta) b++;
  const W = 320, H = 80, pad = 6, n = Math.max(1, b - a), alus = H - 18;
  const xs = (k) => pad + (k - a) / n * (W - 2 * pad), ys = (val) => alus - val * (alus - 8);
  const pts = [];
  for (let k = a; k <= b; k++) pts.push([xs(k), ys(Math.min(1, hinnang(r, k)[1])), v.paeva_allikas[k] === "prognoos"]);
  const tee = (arr) => arr.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const moot = pts.filter((q) => !q[2]), prog = pts.slice(Math.max(0, moot.length - 1));
  const A = olek.meta.astmed.aeg;
  const jooned = [A[0], A[1]].map((val) =>
    `<line x1="${pad}" x2="${W - pad}" y1="${ys(val)}" y2="${ys(val)}" class="g-joon"/>`).join("");
  const jooneSildid = [[A[0], "väga hea"], [A[1], "hea"]].map(([val, nimi]) =>
    `<text x="${W - pad}" y="${ys(val) + (nimi === "hea" ? 9 : -3)}" class="g-silt g-halo" text-anchor="end">${nimi}</text>`).join("");
  const [tx, ty] = pts[d - a];
  const progAlgus = moot.length < pts.length ? moot.at(-1)[0] : null;
  const kp = (k) => `${+v.kuupaevad[k].slice(8)}.${v.kuupaevad[k].slice(5, 7)}`;
  return `<svg class="g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seeneaeg nädal tagasi ja prognoos">
    ${progAlgus != null ? `<rect x="${progAlgus}" y="2" width="${W - pad - progAlgus}" height="${alus - 2}" class="g-prognoosiala"/><text x="${(progAlgus + W - pad) / 2}" y="12" class="g-silt" text-anchor="middle">prognoos</text>` : ""}
    ${jooned}
    <path d="${tee(moot)}" class="g-tee"/>
    ${prog.length > 1 ? `<path d="${tee(prog)}" class="g-tee g-prognoos"/>` : ""}
    ${jooneSildid}
    <line x1="${tx}" x2="${tx}" y1="2" y2="${alus}" class="g-tana"/>
    <circle cx="${tx}" cy="${ty}" r="4.5" class="g-tapp"/>
    <text x="${pad}" y="${H - 3}" class="g-silt">${kp(a)}</text>
    <text x="${tx}" y="${H - 3}" class="g-silt g-tugev" text-anchor="middle">${v.kuupaevad[d] === v.tana ? "täna" : kp(d)}</text>
    ${b > d + 2 ? `<text x="${W - pad}" y="${H - 3}" class="g-silt" text-anchor="end">${kp(b)}</text>` : ""}
  </svg>
  <div class="g-legend"><span><i class="g-l-joon"></i>seeneaeg selles metsas</span></div>`;
}

// forest waterfall: the forest points build up to 100 category by category (grey = points this
// place does not get), then each multiplier cuts the total down to Koht
const KOSK_NIMI = {};
function kosk(r, koht) {
  const { kordajad, punktid } = tegurid(r);
  const W = 320, L = 112, R = W - 44, rida = 19, sx = (v) => L + v / 100 * (R - L);
  const read = [];
  let kum = 0;
  for (const r of punktid) {
    read.push({ nimi: TEGUR_NIMI[r.nimi], a: kum, b: kum + r.p, c: kum + r.max, tekst: `${pk(r.p)}/${pk(r.max)}`, liik: "p" });
    kum += r.p;
  }
  read.push({ nimi: "Metsa punktid", a: 0, b: kum, tekst: pk(kum), liik: "s" });
  let v = kum;
  for (const r of kordajad) {
    read.push({ nimi: KOSK_NIMI[r.nimi] || TEGUR_NIMI[r.nimi], a: v * r.x, b: v, tekst: kord(r.x), liik: "k" });
    v *= r.x;
  }
  // the map uses the 100 m neighbourhood mean of whole scores, the rows above are neighbourhood
  // means of each factor: the two differ a little
  if (Math.abs(v - koht * 100) >= 1.5) read.push({ nimi: "100 m ümbrus", a: Math.min(v, koht * 100), b: Math.max(v, koht * 100), tekst: (koht * 100 > v ? "+" : "−") + pk(Math.abs(koht * 100 - v)), liik: "u" });
  read.push({ nimi: "Metsa hinne", a: 0, b: koht * 100, tekst: pk(koht * 100), liik: "s", lopp: true });
  const H = read.length * rida + 22;
  const A = olek.meta.astmed.koht;
  const piirid = A.map((t) => `<line x1="${sx(t * 100)}" x2="${sx(t * 100)}" y1="2" y2="${H - 18}" class="k-piir"/>`).join("");
  const ridu = read.map((r, k) => {
    const y = k * rida + 4, h = rida - 7, ym = y + h / 2 + 3.5;
    let bar = "";
    if (r.liik === "p") bar = `<rect x="${sx(r.b)}" y="${y}" width="${Math.max(0, sx(r.c) - sx(r.b))}" height="${h}" class="k-kadu"/><rect x="${sx(r.a)}" y="${y}" width="${Math.max(0, sx(r.b) - sx(r.a))}" height="${h}" class="k-pluss"/>`;
    else if (r.liik === "k" || r.liik === "u") bar = `<rect x="${sx(r.a)}" y="${y}" width="${Math.max(0.5, sx(r.b) - sx(r.a))}" height="${h}" class="k-miinus"/>`;
    else bar = `<rect x="${sx(0)}" y="${y}" width="${sx(r.b) - sx(0)}" height="${h}" class="${r.lopp ? "k-koht" : "k-summa"}"/>`;
    // connector to the next row at the running total
    const jargmine = read[k + 1], ots = r.liik === "k" ? r.a : r.liik === "u" ? koht * 100 : r.b;
    const sild = jargmine
      ? `<line x1="${sx(ots)}" x2="${sx(ots)}" y1="${y + h}" y2="${y + rida}" class="k-sild"/>` : "";
    const eraldus = r.liik === "s" ? `<line x1="0" x2="${W}" y1="${y - 3.5}" y2="${y - 3.5}" class="k-eraldus"/>` : "";
    return `${eraldus}<text x="0" y="${ym}" class="k-nimi${r.liik === "s" ? " g-tugev" : ""}">${r.nimi}</text>${bar}${sild}
      <text x="${W}" y="${ym}" class="k-arv${r.liik === "s" ? " g-tugev" : ""}" text-anchor="end">${r.tekst}</text>`;
  }).join("");
  const telg = [0, 25, 50, 75, 100].map((t) => `<text x="${sx(t)}" y="${H - 4}" class="g-silt" text-anchor="middle">${t}</text>`).join("");
  return `<svg class="g k-kosk" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kuidas metsa hinne kokku tuleb">${piirid}${ridu}${telg}</svg>
  <div class="g-legend"><span><i class="k-l-pluss"></i>saadud punktid</span><span><i class="k-l-kadu"></i>jääb saamata</span><span><i class="k-l-miinus"></i>võtab maha</span><span><i class="k-l-piir"></i>metsa astmete piirid</span></div>`;
}

// mushroom time as a sum: the season's share of a normal year's peak, the rain factor, the result
// with the class bounds
function aegKosk(d, p, j, aegV) {
  const W = 320, L = 112, R = W - 44, rida = 19, sx = (v) => L + v / 100 * (R - L), A = window.HYYF.juhend.aeg;
  const alus = A.tipp * TV("hooaeg", d, p, j), x = TV("vihm", d, p, j), k = kylmaTegur(d, p, j);
  const vihmaga = alus * x, tul = Math.min(100, vihmaga * k);
  const read = [
    { nimi: "Hooaeg", a: 0, b: alus, c: A.tipp, tekst: `${pk(alus)}%` },
    { nimi: TEGUR_AEG.vihm, a: Math.min(alus, vihmaga), b: Math.min(100, Math.max(alus, vihmaga)), tekst: kord(x), cls: x < 1 ? "k-miinus" : "k-pluss" },
    ...(k < 0.995 ? [{ nimi: TEGUR_AEG.kylm, a: tul, b: Math.min(100, vihmaga), tekst: kord(k), cls: "k-miinus" }] : []),
    { nimi: "Seeneaeg", a: 0, b: Math.min(1, aegV) * 100, tekst: `${pk(Math.min(1, aegV) * 100)}%`, lopp: true },
  ];
  const H = read.length * rida + 26;
  const piirid = olek.meta.astmed.aeg.map((t) => `<line x1="${sx(t * 100)}" x2="${sx(t * 100)}" y1="2" y2="${H - 18}" class="k-piir"/>`).join("");
  const ridu = read.map((r, k) => {
    const y = k * rida + 4 + (r.lopp ? 4 : 0), h = rida - 7, ym = y + h / 2 + 3.5;
    const jaak = r.c ? `<rect x="${sx(r.b)}" y="${y}" width="${Math.max(0, sx(r.c) - sx(r.b))}" height="${h}" class="k-kadu"/>` : "";
    return `${r.lopp ? `<line x1="0" x2="${W}" y1="${y - 4}" y2="${y - 4}" class="k-eraldus"/>` : ""}${jaak}<rect x="${sx(r.a)}" y="${y}" width="${Math.max(0.5, sx(r.b) - sx(r.a))}" height="${h}" class="${r.lopp ? "k-koht" : r.cls || "k-pluss"}"/>
      <text x="0" y="${ym}" class="k-nimi${r.lopp ? " g-tugev" : ""}">${r.nimi}</text><text x="${W}" y="${ym}" class="k-arv${r.lopp ? " g-tugev" : ""}" text-anchor="end">${r.tekst}</text>`;
  }).join("");
  const telg = [0, 25, 50, 75, 100].map((t) => `<text x="${sx(t)}" y="${H - 4}" class="g-silt" text-anchor="middle">${t}</text>`).join("");
  return `<svg class="g k-kosk" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kuidas seeneaja hinne kokku tuleb">${piirid}${ridu}${telg}</svg>
  <p class="vaike g-markus">Hooaja tipp tavalise vihmaga annab ${A.tipp}%. Tavalisest rohkem vihma tõstab, vähem langetab. Kaardi hinne segab lähedasi ilmapunkte ja metsatüüpe, seega võib see mõne protsendi erineda.</p>`;
}

async function naitaSelgitust(lnglat) {
  let r;
  try { r = await leiaRakk(lnglat[0] ?? lnglat.lng, lnglat[1] ?? lnglat.lat); } catch (e) {
    console.warn(e);
    teade("Selle koha andmeid ei saanud laadida. Kontrolli internetiühendust.");
    return;
  }
  // a click always gets an answer: also where the map has nothing to say
  if (!r) { teade("Selle koha metsa kohta andmeid pole."); return; }
  const p = r.G.kiht.ilmapunkt[r.i], d = olek.paev, A = olek.meta.astmed;
  const tana = olek.reziim === "tana";
  // headline: the same numbers the map colour comes from (100 m neighbourhood)
  const [koht, aegV] = hinnang(r);
  const kl = klassKA(koht, aegV);
  // conditions for new mushrooms: the water regime class that dominates this place
  const j = olek.klassid.map((c) => r.G.kiht["S" + c][r.i]).reduce((b, x, jj, a) => (x > a[b] ? jj : b), 0);
  const { kordajad, punktid } = tegurid(r);
  const kAste = aste(koht, A.koht), aAste = aste(aegV, A.aeg);

  // all forest properties as bars: host trees, age and light first, then the rest
  const ribad = [...kordajad.map((r) => ({ nimi: r.nimi, q: r.x, pohjus: r.pohjus })),
                 ...punktid.map((r) => ({ nimi: r.nimi, q: r.p / r.max, pohjus: r.pohjus }))];
  // one line per property (name, bar, reason cut short); a click opens the whole reason
  const omadus = (r) => `<li tabindex="0" title="Näita põhjust"><span class="tegur">${KOSK_NIMI[r.nimi] || TEGUR_NIMI[r.nimi] || r.nimi}</span><span class="riba q-${r.kv || kvaliteet(r.q)}"><span style="width:${Math.round(r.q * 100)}%"></span></span><span class="pohjus">${r.pohjus}</span></li>`;

  // where the forecast is heading
  const v = olek.vilj;
  let lopp = d;
  while (lopp < v.kuupaevad.length - 1 && lopp - d < 10 && v.kuupaevad[lopp + 1].slice(0, 4) === v.kuupaevad[d].slice(0, 4)) lopp++;
  const muutus = hinnang(r, lopp)[1] - aegV;
  // a past day looks ahead at measured weather, not at a forecast
  const ees = v.paeva_allikas[lopp] === "prognoos" ? "Prognoosi järgi" : `Järgmise ${lopp - d} päeva jooksul`;
  const suund = lopp === d ? "" : muutus > 0.08 ? `${ees} läheb seeneaeg paremaks.` : muutus < -0.08 ? `${ees} läheb seeneaeg kehvemaks.` : `${ees} jääb seeneaeg umbes samaks.`;
  const VAATED = { ylevaade: "Ülevaade", seened: "Seened ja ilm", arvutus: "Arvutus" };
  const vaade = VAATED[olek.kaardiVaade] && (tana || olek.kaardiVaade !== "seened") ? olek.kaardiVaade : "ylevaade";
  const valik = `<div class="segment vaade-valik" role="group" aria-label="Selgituse vaade">${Object.entries(VAATED)
    .filter(([k]) => tana || k !== "seened")
    .map(([k, nimi]) => `<button data-vaade="${k}"${k === vaade ? ' class="aktiivne"' : ""}>${nimi}</button>`).join("")}</div>`;
  const kypsebHtml = tana && suund ? `<p class="kypseb">${suund}</p>` : "";

  // overview: the two steps, then every property on one line each (no charts, little scrolling)
  const ylevaadeHtml = `
    <div class="kaksik${tana ? "" : " yks"}">
      <div class="naitaja">
        <div class="n-pea">${IKOON.mets}Mets</div>
        <div class="n-rida"><span class="n-sona">${kAste >= 0 ? ASTE_KOHT[kAste] : "nõrk"}</span><span class="n-arv">${hinne(koht)}</span></div>
        ${astmeriba(koht, A.koht)}
      </div>
      ${tana ? `<div class="naitaja">
        <div class="n-pea">${IKOON.aeg}Seeneaeg</div>
        <div class="n-rida"><span class="n-sona">${aAste >= 0 ? ASTE_AEG[aAste] : "seeni pole"}</span><span class="n-arv">${hinne(Math.min(1, aegV))}%</span></div>
        ${astmeriba(Math.min(1, aegV), A.aeg)}
      </div>` : ""}
    </div>
    ${kypsebHtml}
    <h3 class="sel-h">${IKOON.mets}Mets</h3>
    <ul class="omadused">${ribad.map(omadus).join("")}</ul>
    ${tana ? `<h3 class="sel-h">${IKOON.aeg}Seeneaeg</h3>
    <ul class="omadused">${seeneajaTegurid(d, p, j).map((r) => omadus({ ...r, nimi: TEGUR_AEG[r.nimi] })).join("")}</ul>` : ""}`;

  // mushroom time and rain over time
  const seenedHtml = `
    <h3 class="sel-h sel-h-esimene">${IKOON.aeg}Seeneaeg</h3>
    ${graafik(r, d, p, j)}
    ${kypsebHtml}
    <h3 class="sel-h">Vihm</h3>
    ${ilmaGraafik(d, p, j)}`;

  // how the two scores add up: forest points and multipliers, then the weather effects
  const arvutusHtml = `
    <h3 class="sel-h sel-h-esimene">${IKOON.mets}Metsa hinne</h3>
    ${kosk(r, koht)}
    ${tana ? `<h3 class="sel-h">${IKOON.aeg}Seeneaja hinne</h3>
    ${aegKosk(d, p, j, aegV)}` : ""}`;

  const html = valik + { ylevaade: ylevaadeHtml, seened: seenedHtml, arvutus: arvutusHtml }[vaade];
  // explanation in a side drawer (bottom sheet on phones), the spot marked with a dot
  peidaSelgitus();
  const silt = document.getElementById("sahtel-silt");
  silt.textContent = kl >= 0 ? KLASSID[olek.reziim][kl][0] : "Kaardil ei näidata";
  silt.className = "otsus-silt";
  silt.style.background = kl >= 0 ? KLASSID[olek.reziim][kl][1] : "";
  silt.style.color = kl >= 0 ? tekstVarv(KLASSID[olek.reziim][kl][1]) : "";
  silt.style.boxShadow = kl >= 0 ? `inset 0 0 0 1.5px ${KLASSID[olek.reziim][kl][3]}` : "";
  // the class is the answer; under it the two steps it comes from, and the score (forest x
  // mushroom time) as a small number, so it cannot read as a verdict of its own
  const mSona = kAste >= 0 ? ASTE_KOHT[kAste] : "nõrk", aSona = aAste >= 0 ? ASTE_AEG[aAste] : "seeni pole";
  const suur = (s) => s[0].toUpperCase() + s.slice(1);
  document.getElementById("sahtel-miks").innerHTML = tana
    ? `${suur(mSona)} mets × seeneaeg ${aSona}<span class="miks-hinne">Hinne ${hinne(koht * Math.min(1, aegV))}/100</span>`
    : `${suur(mSona)} mets<span class="miks-hinne">Metsa hinne ${hinne(koht)}/100</span>`;
  const sisu = document.getElementById("selgitus");
  sisu.innerHTML = html;
  sisu.scrollTop = 0;
  sisu.querySelectorAll(".omadused li").forEach((li) => {
    li.onclick = () => li.classList.toggle("lahti");
    li.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); } };
  });
  naitaKoordinaadid(lnglat);
  sisu.querySelectorAll(".vaade-valik button").forEach((nupp) => nupp.onclick = () => {
    olek.kaardiVaade = nupp.dataset.vaade;
    try { localStorage.setItem("hyyf-kaardivaade", olek.kaardiVaade); } catch (e) { /* private mode */ }
    naitaSelgitust(lnglat);
  });
  const sahtel = document.getElementById("sahtel");
  const oliLahti = !sahtel.hidden;
  sahtel.hidden = false;
  document.body.classList.add("sahtel-lahti");
  if (!oliLahti) sahtel.classList.remove("suur");
  const tapp = document.createElement("div");
  tapp.className = "tapp";
  tapp.setAttribute("aria-hidden", "true");
  olek.tapp = new maplibregl.Marker({ element: tapp }).setLngLat(lnglat).addTo(map);
  if (!oliLahti) naitaPunkti(lnglat);
}

// the clicked spot stays in sight: above the sheet on phones, left of the drawer on wide screens
function naitaPunkti(lnglat) {
  const pt = map.project(lnglat), s = document.getElementById("sahtel").getBoundingClientRect();
  const telefon = innerWidth <= 760;
  if (telefon ? pt.y < s.top - 40 : pt.x < s.left - 40) return;
  const sihtX = telefon ? innerWidth / 2 : s.left / 2, sihtY = telefon ? s.top / 2 + 20 : innerHeight / 2;
  map.panBy([pt.x - sihtX, pt.y - sihtY], { duration: 350 });
}

// WGS84 coordinates of the clicked spot, ready to paste into a map app or a phone's navigator
function naitaKoordinaadid(lnglat) {
  const lng = lnglat[0] ?? lnglat.lng, lat = lnglat[1] ?? lnglat.lat;
  const tekst = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const koht = document.getElementById("sahtel-koord");
  // the route opens in the phone's map app (Google Maps' universal link works on Android and iOS)
  const tee = `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lng.toFixed(5)}`;
  koht.innerHTML = `<span>${tekst}</span><button class="kopeeri" title="Kopeeri koordinaadid" aria-label="Kopeeri koordinaadid">
    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg><span>Kopeeri</span></button>
    <a class="kopeeri" href="${tee}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M4 11l16-7-7 16-2-7z"/></svg><span>Teekond</span></a>`;
  const nupp = koht.querySelector("button");
  nupp.onclick = async () => {
    try { await navigator.clipboard.writeText(tekst); }
    catch (e) {   // older browsers, or no clipboard permission: select the text instead
      const r = document.createRange(); r.selectNodeContents(koht.firstChild);
      getSelection().removeAllRanges(); getSelection().addRange(r);
      return;
    }
    nupp.classList.add("tehtud");
    nupp.lastChild.textContent = "Kopeeritud";
    setTimeout(() => { nupp.classList.remove("tehtud"); nupp.lastChild.textContent = "Kopeeri"; }, 1600);
  };
}

function peidaSelgitus() {
  if (olek.tapp) olek.tapp.remove();
  olek.tapp = null;
  document.getElementById("sahtel").hidden = true;
  document.body.classList.remove("sahtel-lahti");
}

// phones: the sheet opens at half height (the spot stays visible); the handle or a swipe makes it
// tall, a swipe down makes it small again or closes it
{
  const sahtel = document.getElementById("sahtel"), sang = document.getElementById("sahtel-sang");
  let y0 = null, lohistati = false;
  sang.onclick = () => { if (!lohistati) sahtel.classList.toggle("suur"); lohistati = false; };
  const pea = sahtel.querySelector(".sahtel-pea");
  for (const el of [sang, pea]) {
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !e.target.closest("button:not(.sahtel-sang)")) y0 = e.clientY; });
  }
  addEventListener("pointerup", (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    y0 = null;
    lohistati = Math.abs(dy) > 40;
    if (dy < -40) sahtel.classList.add("suur");
    else if (dy > 60) { if (sahtel.classList.contains("suur")) sahtel.classList.remove("suur"); else peidaSelgitus(); }
  });
  addEventListener("pointercancel", () => (y0 = null));
}

// ---------- guide (built from the model's own parameters in window.HYYF.juhend) ----------

const nr = (x) => String(x).replace(".", ",");

// piecewise-linear curve [[x, score 0..100], ...] -> readable rows; fy formats the score
function kover(punktid, yhik = "", fy = (y) => `${y}`) {
  const read = [];
  for (let i = 0; i + 1 < punktid.length; i++) {
    const [x0, y0] = punktid[i], [x1, y1] = punktid[i + 1];
    if (x1 === x0) continue;
    const vahemik = i === 0 && x0 <= 0 ? `alla ${nr(x1)}${yhik}` : x1 >= 10000 || i === punktid.length - 2 && y0 === y1 ? `üle ${nr(x0)}${yhik}` : `${nr(x0)}–${nr(x1)}${yhik}`;
    read.push([vahemik, y0 === y1 ? fy(y0) : `${fy(y0)} → ${fy(y1)}`]);
  }
  return read;
}

// value of a curve at x (same linear interpolation as the model)
function kohal(punktid, x) {
  if (x <= punktid[0][0]) return punktid[0][1];
  for (let i = 1; i < punktid.length; i++) {
    const [x0, y0] = punktid[i - 1], [x1, y1] = punktid[i];
    if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return punktid.at(-1)[1];
}

const tabel = (read, pais = ["", "punkte"]) =>
  `<table><thead><tr>${pais.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${read.map((r) => `<tr>${r.map((t) => `<td>${t}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

// day of the year -> "15. juuni"; rain factor for q x the normal (mm), as in viljumine.py
const LEIDE = 876;
const aastaPaev = (n) => { const x = new Date(2026, 0, n); return `${x.getDate()}. ${KUU[x.getMonth()]}`; };
function vihmaKordaja(norm, q, klass) {
  const A = window.HYYF.juhend.aeg, [lo, hi] = A.vihm_piirid;
  return Math.max(lo, Math.min(hi, Math.exp(A.vihm_kordaja * A.reziim[klass].tundlikkus * (Math.sqrt(norm * q) - Math.sqrt(norm)))));
}

const osa = (pealkiri, sisu, lahti = false) => `<details${lahti ? " open" : ""}><summary>${pealkiri}</summary>${sisu}</details>`;

function giidHtml() {
  const J = window.HYYF.juhend, A = J.aeg, AST = olek.meta.astmed;
  const lahter = (ki, ai) => {
    const c = SUMMA_KLASS[ki + ai] ?? -1;
    return c >= 0 ? `<td style="background:${KLASSID.tana[c][1]};box-shadow:inset 0 0 0 1.5px ${KLASSID.tana[c][3]};color:${tekstVarv(KLASSID.tana[c][1])}">${KLASSID.tana[c][0]}</td>` : `<td class="tyhi">–</td>`;
  };
  const maatriks = `<table class="maatriks"><thead><tr><th>Mets ↓ · Seeneaeg →</th>${ASTE_AEG.map((n, ai) => `<th>${n}<br><small>${Math.round(AST.aeg[ai] * 100)}%+</small></th>`).join("")}</tr></thead>
    <tbody>${ASTE_KOHT.map((n, ki) => `<tr><th>${n}<br><small>${Math.round(AST.koht[ki] * 100)}+</small></th>${ASTE_AEG.map((_, ai) => lahter(ki, ai)).join("")}</tr>`).join("")}</tbody></table>`;
  const max = Object.fromEntries(Object.entries(J.kaalud).map(([n, w]) => [n, Math.round(w * 100)]));
  const p = (n) => (y) => pk(y / 100 * max[n]);            // score 0..100 -> points of category n
  const x = (y) => kord(y / 100);                          // score 0..100 -> multiplier
  const ylevaade = Object.entries(max).map(([n, m]) =>
    `<li><span>${TEGUR_NIMI[n]}</span><span class="riba"><span style="width:${m / 36 * 100}%"></span></span><span class="arv">${m} p</span></li>`).join("");

  // worked example, computed with the same rules
  const M = J.muld_astmed;
  const mullaP = (loimis, niiskus, hape) => max.muld * (loimis / 100) ** M.loimis * (niiskus / 100) ** M.niiskus * (hape / 100) ** M.hape;
  const puuMA = J.puuliik.find((r) => r[0] === "mänd")[1], puuKU = J.puuliik.find((r) => r[0] === "kuusk")[1];
  const n2 = {
    kasvukoht: max.kasvukoht * J.kasvukoht.find((r) => r[0] === "pohla")[1] / 100,
    muld: mullaP(J.loimis.find((r) => r[0] === "saviliiv")[1], J.muld_niiskus.find((r) => r[0] === "nõrgalt gleistunud")[1], 100),
    mikroniiskus: max.mikroniiskus * kohal(J.twi, 8) / 100,
    okotoon: max.okotoon * kohal(J.okotoon, 300) / 100,
    sidusus: max.sidusus * kohal(J.sidusus, 90) / 100,
    tihedus: max.tihedus * kohal(J.tihedus, 95) / 100,
  };
  const nSumma = Object.values(n2).reduce((a, b) => a + b, 0);
  const nPuu = Math.min(1, (0.6 * puuMA + 0.4 * puuKU) / 100 + J.segu_boonus / 100) ** J.piiravad.puuliik;
  const nKord = nPuu * kohal(J.vanus, 55) / 100 * kohal(J.valgus, 95) / 100;
  const nKoht = nSumma / 100 * nKord, nAeg = 0.6;

  return `
  <ul class="giid-loend giid-esimene">
    <li>Värvilised alad on metsad, kus kukeseeni tasub otsida: <b>hüüfiline</b> (roheline) on parim, siis <b>väga hea</b> (kollane) ja <b>hea</b> (oranž).</li>
    <li>Numbrid kaardil on nähtava ala parimad kohad. Vajuta metsale või numbrile – selgitus ütleb, miks see koht on hea.</li>
    <li>Vali kalendrist päev: täna, kümme päeva prognoosi või mõni möödunud päev. „Head metsad“ näitab metsa ilma ilmata.</li>
  </ul>
  <h3>Kuidas hinne tekib</h3>
  <div class="valemikast">
    <div><span class="vk">Metsa punktid</span> <small>0–100</small> × <span class="vk">Kordajad</span> <small>0–1</small> = <span class="vk">Metsa hinne</span></div>
    <div><span class="vk">Metsa hinne</span> × <span class="vk">Seeneaeg</span> <small>0–100%</small> = <span class="vk hinne">Hinne</span></div>
  </div>
  <p><b>Kaardi värv</b> tuleb kahest astmest: kui hea on mets ja kui hea on seeneaeg. Nii ei muuda väike päevane kõikumine värvi – värv jääb samaks, kuni seeneaeg päriselt muutub. Klasse on kolm: <b>hea</b> (oranž), <b>väga hea</b> (kollane) ja parim, <b>hüüfiline</b> (roheline) – see vajab ühes neist ülimat ja teises vähemalt järgmist astet.</p>
  ${maatriks}
  <p class="vaike">„Head metsad“ režiimis on värv ainult metsa järgi: see klass, mis metsal oleks parima seeneajaga – hüüfiline mets (metsa aste suurepärane või väga hea), väga hea mets (hea) ja hea mets (keskmine).</p>
  ${osa("Mille järgi läved on valitud", laved())}

  <h3>1. Metsa punktid – kokku 100</h3>
  <p>Iga kategooria annab kuni oma maksimumi. Punktid liidetakse.</p>
  <ul class="giid-kaalud">${ylevaade}</ul>
  ${osa(`Metsatüüp – kuni ${max.kasvukoht} p`, `${tabel(J.kasvukoht.map(([n, y]) => [n, p("kasvukoht")(y)]), ["kasvukohatüüp", "punkte"])}<p class="vaike">Kõige parem üksiknäitaja: võtab kokku mulla niiskuse, viljakuse ja alustaimestiku. Liiga viljakas (naadi, angervaksa) – lopsakas rohustu; liiga kuiv (sambliku) – porosamblik ja kõrvetav päike.</p>`)}
  ${osa(`Muld – kuni ${max.muld} p`, `${tabel([
      ["liiv, kuiv, happeline", pk(mullaP(100, 100, 100))],
      ["saviliiv, nõrgalt gleistunud", pk(mullaP(90, 90, 100))],
      ["saviliiv, gleistunud", pk(mullaP(90, 75, 100))],
      ["liivsavi, gleimuld (märg)", pk(mullaP(65, 35, 85))],
      ["savi, lubjarikas", pk(mullaP(35, 100, 60))],
      ["turvasmuld", pk(mullaP(30, 10, 100))]], ["muld (näited)", "punkte"])}
    <p class="vaike">Mulla punktid tulevad kolmest omadusest: liigniiskus (kaalub kõige rohkem), lõimis (liiv parim, savi halvim) ja happesus (happeline parim, lubjarikas ja paekivine halvem). Allikas: Maa- ja Ruumiameti mullakaart.</p>`)}
  ${osa(`Maastiku niiskus – kuni ${max.mikroniiskus} p`, `${tabel(kover(J.twi, "", p("mikroniiskus")), ["märgumisindeks (TWI)", "punkte"])}<p class="vaike">TWI näitab kõrgusmudeli järgi, kuhu vesi koguneb: väike = seljak või nõlv; suur = lohk või kraav, seisev vesi lämmatab seeneniidistiku. Kukeseeni leitakse rohkem seljakutelt ja nõlvadelt kui lohkudest.</p>`)}
  ${osa(`Soo serv (ökotoon) – kuni ${max.okotoon} p`, `${tabel(kover(J.okotoon, " m", p("okotoon")), ["kaugus soost/rabast", "punkte"])}<p class="vaike">Mineraalmullal mets soo või raba lähedal: puu juured saavad hapnikku, soo hoiab öise udu ja õhuniiskuse – seened ei kuiva.</p>`)}
  ${osa(`Metsamassiiv – kuni ${max.sidusus} p`, `${tabel(kover(J.sidusus, "%", p("sidusus")), [`metsa osakaal ${J.sidusus_raadius} m ümbruses`, "punkte"])}<p class="vaike">Suur katkematu mets hoiab mikrokliimat; väike tukk põllu või tee ääres kuivab kiiresti.</p>`)}
  ${osa(`Valgus maapinnal – kuni ${max.tihedus} p`, `${tabel(kover(J.tihedus, "%", p("tihedus")), ["võrastiku katvus", "punkte"])}<p class="vaike">Kõige parem on täpiline valgus. Kottpime kuusik saab vähem.</p>`)}

  <h3>2. Kordajad – korrutavad metsa punkte</h3>
  <p>Kukeseen elab ainult koos elava puuga. Kordaja ×1,00 ei muuda midagi, ×0,50 poolitab, ×0 nullib – olgu muld kui tahes hea.</p>
  ${osa("Puuliigid", `${tabel(J.puuliik.map(([n, y]) => [`puhas ${n}`, x(100 * (y / 100) ** J.piiravad.puuliik)]), ["puistu", "kordaja"])}
    <p class="vaike"><b>Parim on männi enamusega segamets</b>, kus kasvab hajusalt kuuske või kaske (×1,00): kui kaks sobivat liiki on kumbki vähemalt ${J.segu_min}%, tuleb boonus. Liigid kaalutakse osakaaluga; alumine rinne läheb arvesse ${Math.round(J.teine_rinne * 100)}% kaaluga.</p>`)}
  ${osa("Puistu vanus", `${tabel(kover(J.vanus, " a", x), ["vanus", "kordaja"])}<p class="vaike">Noored puud kulutavad süsiniku oma kasvule; seeneniidistik vajab aastakümneid, et muutuda viljakaks.</p>`)}
  ${osa("Puud olemas", `${tabel(kover(J.valgus, "%", x), ["võrastiku katvus", "kordaja"])}<p class="vaike">Katvus = kui suur osa maast on üle 5 m kõrguste puude all (lidar). Raiesmik ja lage maa ≈ 0.</p>`)}

  <h3>3. Seeneaeg – kas praegu on hea aeg minna</h3>
  <p>Seeneaeg (0–100%) = <b>hooaeg × vihm × külm</b>. See on õpitud ${LEIDE} kuupäevaga kukeseeneleiust aastatel 2018–2026 (Eesti, Lõuna-Soome ja Põhja-Läti avalikud vaatlused), võrreldes päevadega, mil inimesed looduses vaatlemas käisid.</p>
  ${osa("Hooaeg", `${tabel(A.hooaeg.filter(([n, y]) => y > 0 && n < 366).sort((a, b) => (a[0] + 213) % 365 - (b[0] + 213) % 365).map(([paev, y]) => [aastaPaev(paev), `${y}%`]), ["kuupäev", "osa hooaja tipust"])}<p class="vaike">Kukeseeni leitakse juuni teisest poolest novembrini, pehmel talvel üksikuid ka detsembris ja jaanuari algul. Tavalise vihmaga annab hooaja tipp seeneajaks ${A.tipp}%.</p>`, true)}
  ${osa("Vihm", `<p>Loeb viimase ${A.vihm_aken} päeva vihm võrreldes sellega, mis selles kohas samal ajal tavaline on. Kuivas liivametsas on mõju suurem, märjas väiksem.</p>${tabel([0.25, 0.5, 1, 1.5, 2].map((q) => [`${q === 1 ? "tavaline" : `${nr(q)} × tavaline`} (${Math.round(75 * q)} mm)`, kord(vihmaKordaja(75, q, 1)), kord(vihmaKordaja(75, q, 2)), kord(vihmaKordaja(75, q, 4))]), ["vihma", "kuiv mets", "värske mets", "märg mets"])}<p class="vaike">Näide kohast, kus ${A.vihm_aken} päevaga sajab tavaliselt 75 mm.</p>`)}
  ${A.kylm ? osa("Külm", `<p>Hooaja lõpetab külm, mitte kuupäev. Loeb viimase ${A.kylm_aken} päeva külmasumma: iga päev annab nii mitu kraadi, kui palju selle keskmine jäi alla nulli.</p>${tabel(A.kylm.map(([n, y], i) => [i ? `${n} või rohkem` : `kuni ${n}`, kord(y / 100)]), ["külmasumma", "kordaja"])}<p class="vaike">Lühike külm seeni ei hävita ja pärast sula leitakse neid jälle. Kui talve külmasumma läheb üle ${A.kylm_talv[0][0]}, kaob hooaeg ka sulaga. Hiliseid leide on vähe, seega on see osa ligikaudne.</p>`) : ""}
  ${osa("Kui kindel see on", `<p>Kontrollisime aastatel, mida õppimisel ei kasutatud: hooaeg ja vihm koos ennustasid leiupäevi paremini kui ainult hooaeg. Mõju on siiski väike – hea ilm tõstab võimalust, aga ei luba saaki. Leid näitab ainult, et keegi seent nägi, mitte kui palju neid oli.</p><p class="vaike">Vaatluste allikas: GBIF.org (Eesti Loodusuurijate Selts, iNaturalist, Soome seeneatlas, Observation.org jt).</p>`)}

  <h3>Näide</h3>
  <div class="naide">
    <p>Pohla kasvukoht, saviliiv, männik 6 osa mändi + 4 osa kuuske, 55 a, 300 m soost, suur mets:</p>
    <table><tbody>
      ${Object.entries(n2).map(([nn, v]) => `<tr><td>${TEGUR_NIMI[nn]}</td><td>${pk(v)}/${max[nn]}</td></tr>`).join("")}
      <tr class="summa"><td>Metsa punktid</td><td>${pk(nSumma)}/100</td></tr>
      <tr><td>Kordajad: puud ${kord(nPuu)} · vanus ×1,00 · valgus ×1,00</td><td>${kord(nKord)}</td></tr>
      <tr class="summa"><td>Metsa hinne = ${pk(nSumma)} × ${kord(nKord).slice(1)}</td><td>${hinne(nKoht)}</td></tr>
      <tr><td>Seeneaeg (hea)</td><td>${hinne(nAeg)}%</td></tr>
      <tr class="summa"><td>Hinne = ${hinne(nKoht)} × ${nr(nAeg)}</td><td>${hinne(nKoht * nAeg)}</td></tr>
    </tbody></table>
  </div>

  <p class="markus">Metsa hinne põhineb ekspertteadmistel. Kontrollisime seda 273 avaliku kukeseeneleiuga Eestist: kaardil olevatest leididest ligi pool on parimas kümnendikus metsast. Osalt tuleb see ka sellest, et seenelised käivadki heades metsades.</p>`;
}

// how the class bounds were chosen, with shares computed from the data on the page
function laved() {
  const A = olek.meta.astmed, v = olek.vilj;
  let mets = A.koht.map(() => 0), rakke = 0;
  // counted at export for every sheet
  for (const G of olek.lehed) { rakke += G.rakke; mets = mets.map((m, j) => m + G.koht_astmed[j]); }
  // mushroom time: fresh forest at the middle weather point, July-September
  const p = Math.floor(v.ilmapunktid.length / 2), j2 = olek.klassid.indexOf(2), fi = F("indeks");
  const aeg = A.aeg.map(() => 0), aastad = new Set();
  let paevi = 0;
  v.kuupaevad.forEach((d, di) => {
    const kuu = +d.slice(5, 7);
    if (kuu < 7 || kuu > 9) return;
    paevi++;
    aastad.add(d.slice(0, 4));
    const x = T(di, p, j2, fi);
    A.aeg.forEach((b, jj) => { if (x >= b) aeg[jj]++; });
  });
  const pr = (a, b) => `${Math.round(a / b * 100)}%`;
  const ay = [...aastad].sort();
  return `<p><b>Läved ei ole mõõdetud tõenäosused.</b> Avalikud leiud näitavad, et kaart juhatab õigesse suunda, aga neist ei saa veel öelda „hüüfiline = nii mitu protsenti tõenäosusega seeni“. Läved on valitud nii, et kaart saadaks inimesed vähestesse, tõeliselt headesse kohtadesse.</p>
    ${tabel(ASTE_KOHT.map((n, j) => [`Mets ${n} (metsa hinne ${Math.round(A.koht[j] * 100)}+)`, `parim ${pr(mets[j], rakke)}`]), ["metsa aste", "osa kaardi metsast"])}
    <p class="vaike">Metsa astmed on seatud testala metsa jaotuse järgi, siin kogu Eesti metsa kohta: „${ASTE_KOHT[0]}“ on ainult parim ${pr(mets[0], rakke)}, „${ASTE_KOHT[1]}“ parim ${pr(mets[1], rakke)}.</p>
    ${paevi ? tabel(ASTE_AEG.map((n, jj) => [`Seeneaeg ${n} (${Math.round(A.aeg[jj] * 100)}%+)`, pr(aeg[jj], paevi)]), ["seeneaja aste", `osa juuli–septembri päevadest ${ay.length > 1 ? `${ay[0]}–${ay.at(-1)}` : ay[0]}`]) : ""}
    <p class="vaike">Seeneaeg on skaleeritud nii, et tavalise suve tipp on umbes ${window.HYYF.juhend.aeg.tipp}% ehk „hea“. „Väga hea“ (70%+) tähendab hooaega, kus on sadanud tavalisest rohkem.</p>
    <p class="vaike">Päris tõenäosuseks saab hinde muuta alles siis, kui leide ja tühje käike on palju – siis saab kontrollida, kui tihti tumedal alal tegelikult seeni leitakse.</p>`;
}

// the data the map is made of: one row per dataset, what is taken from it and what it is used for
const ANDMED = [
  { nimi: "Metsaregister", allikas: "Keskkonnaagentuur", link: "https://www.keskkonnaagentuur.ee/metsaregister", litsents: "CC BY 4.0", seis: "seis 10.2026",
    andmed: "Metsaeraldiste piirid; puuliigid ja nende osakaal rinde kaupa; puistu vanus; kasvukohatüüp; kuivendatus",
    milleks: "Puuliigid (peremeespuu), puistu vanus, metsatüüp, metsa veerežiim (kuiv … märg) ja soode asukoht (soo serv). Mets, mille kohta registris andmeid pole, jääb kaardilt välja." },
  { nimi: "Mullakaart 1 : 10 000", allikas: "Maa- ja Ruumiamet", link: "https://geoportaal.maaruum.ee", litsents: "avaandmed",
    andmed: "Mullaliik ja selle osakaal mullakompleksis; lõimis (liiv … savi, turvas); karbonaatsus ja kivisus",
    milleks: "Muld: kui hästi vesi ära voolab ja kui happeline muld on. Turvasmullad annavad soo serva." },
  { nimi: "Maapinna kõrgusmudel", allikas: "Maa- ja Ruumiamet", link: "https://geoportaal.maaruum.ee", litsents: "avaandmed", seis: "5 m (testalal 1 m)",
    andmed: "Maapinna kõrgus",
    milleks: "Maastiku niiskus: kas koht on seljak, nõlv või lohk, kuhu vesi koguneb." },
  { nimi: "Võrastiku kõrgusmudel (lidar)", allikas: "Maa- ja Ruumiamet", link: "https://geoportaal.maaruum.ee", litsents: "avaandmed", seis: "lennud 2020–2023",
    andmed: "Puude ja põõsaste kõrgus maapinnast",
    milleks: "Valgus (kas võrastik on olemas), võra tihedus ja metsamassiiv (kui suur osa 300 m ümbrusest on mets)." },
  { nimi: "ERA5-Land", allikas: "Copernicus / ECMWF (Open-Meteo kaudu)", link: "https://open-meteo.com", litsents: "CC BY 4.0", seis: "u 11 × 6 km, ~5 p viivitusega",
    andmed: "Õhu keskmine ja miinimumtemperatuur; pinnase temperatuur",
    milleks: "Mulla veevaru arvutus: lumi ja sulamine." },
  { nimi: "ERA5", allikas: "Copernicus / ECMWF (Open-Meteo kaudu)", link: "https://open-meteo.com", litsents: "CC BY 4.0", seis: "u 28 × 15 km",
    andmed: "Sademed; potentsiaalne aurumine (ET0); suvede 2017–2026 keskmised",
    milleks: "Seeneaeg: viimase 30 päeva vihm. Kümne suve keskmise järgi arvestatakse, mis on igas kohas tavaline – kuivema kliimaga paik ei jää kaardilt välja." },
  { nimi: "Ilmaprognoos", allikas: "Open-Meteo (riiklike ilmateenistuste mudelid)", link: "https://open-meteo.com", litsents: "CC BY 4.0", seis: "viimased 14 p ja 10 p ette",
    andmed: "Sama mis ERA5 ja ERA5-Land: temperatuur, sademed, aurumine, mulla temperatuur",
    milleks: "Viimaste päevade ilm (ERA5 jõuab kohale ~5 päevaga) ja prognoos ajateljel." },
  { nimi: "Kukeseeneleiud", allikas: "GBIF.org", link: "https://www.gbif.org/species/5249504", litsents: "vaatluste litsentsid CC0, CC BY, CC BY-NC", seis: "2018–2026, laetud 22.12.2026",
    andmed: "876 kuupäevaga leidu Eestist, Lõuna-Soomest ja Põhja-Lätist; samade aastate loodus- ja seenevaatluste arv päevas",
    milleks: "Seeneaja hooaeg ja vihma mõju. Üksikuid leiukohti kaardil ei näidata." },
  { nimi: "Aluskaardid", allikas: "OpenStreetMap / OpenFreeMap, OpenTopoMap, Maa- ja Ruumiamet", link: "https://www.openstreetmap.org/copyright", litsents: "ODbL, CC BY-SA, avaandmed",
    andmed: "Teed, rajad, asulad, kõrgusjooned, ortofoto",
    milleks: "Ainult taust orienteerumiseks – hinnet ei mõjuta." },
];

function andmedHtml() {
  const v = olek.vilj, kp = (d) => d ? `${+d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "–";
  const moot = v.kuupaevad[v.paeva_allikas.lastIndexOf("era5")], lopp = v.kuupaevad.at(-1);
  return `<p>Kaart on arvutatud avalikest andmetest. Iga andmestiku kohta: mida sealt võtame ja milleks.</p>
    <table class="andmed-tabel"><thead><tr><th>Andmestik</th><th>Mida võtame</th><th>Milleks</th></tr></thead><tbody>
    ${ANDMED.map((a) => `<tr><td><b>${a.nimi}</b><small><a href="${a.link}" target="_blank" rel="noopener">${a.allikas}</a> · ${a.litsents}${a.seis ? ` · ${a.seis}` : ""}</small></td><td>${a.andmed}</td><td>${a.milleks}</td></tr>`).join("")}
    </tbody></table>
    <p class="vaike">Ilm: mõõdetud (ERA5) kuni <b>${kp(moot)}</b>, edasi mudelianalüüs ja prognoos kuni <b>${kp(lopp)}</b>. Metsa andmed uuenevad 1–2 korda aastas.</p>
    <p class="vaike">Hinne on mudeli hinnang, mitte lubadus: kaart ei tea raietest pärast registri viimast uuendust ega seda, kas mets on era- või kaitseala. Metsas liikudes kehtivad igaüheõigus ja kaitsealade reeglid.</p>
    <p class="vaike">Sisaldab muudetud Copernicuse kliimamuutuste teenistuse teavet (ERA5, ERA5-Land). Ilm: <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0). Metsaregister © Keskkonnaagentuur (CC BY 4.0). Mullakaart ja kõrgusandmed © Maa- ja Ruumiamet.</p>`;
}

// the guide has two pages: how the score is made, and the data it is made of
const GIID_LEHED = { hinne: "Kuidas kaarti lugeda", andmed: "Andmed ja allikad" };
function avaGiid(leht = olek.giidLeht || "hinne") {
  olek.giidLeht = GIID_LEHED[leht] ? leht : "hinne";
  const sisu = document.getElementById("giid-sisu");
  document.getElementById("giid-pealkiri").textContent = GIID_LEHED[olek.giidLeht];
  if (window.HYYF) {
    const valik = `<div class="segment vaade-valik giid-valik" role="group" aria-label="Juhendi leht">${Object.entries(GIID_LEHED)
      .map(([k, nimi]) => `<button data-leht="${k}"${k === olek.giidLeht ? ' class="aktiivne"' : ""}>${k === "andmed" ? "Andmed" : nimi}</button>`).join("")}</div>`;
    sisu.innerHTML = valik + (olek.giidLeht === "andmed" ? andmedHtml() : giidHtml());
    sisu.querySelectorAll(".giid-valik button").forEach((b) => b.onclick = () => { avaGiid(b.dataset.leht); document.getElementById("giid").scrollTop = 0; });
  }
  if (!document.getElementById("giid").open) document.getElementById("giid").showModal();
}

// ---------- what a chanterelle needs (logo click) ----------
const SEEN_IKOON = {
  puu: '<svg viewBox="0 0 24 24"><path d="M12 3l-5 7h3l-4 6h12l-4-6h3z"/><path d="M12 16v5"/></svg>',
  muld: '<svg viewBox="0 0 24 24"><path d="M3 14h18M3 18h18"/><path d="M7 14c0-3 2-5 5-5s5 2 5 5"/><path d="M12 9V5"/></svg>',
  vihm: '<svg viewBox="0 0 24 24"><path d="M7 15a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 15z"/><path d="M9 19l-1 2M13 19l-1 2M17 19l-1 2"/></svg>',
  paike: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>',
  kalender: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
};
const KUUD_HOOAEG = [["mai", 0], ["juuni", 1], ["juuli", 3], ["aug", 3], ["sept", 3], ["okt", 2], ["nov", 1]];

// short text, one paragraph per need; the season as bars by month
function avaSeeninfo() {
  const kuud = `<div class="si-kuud">${KUUD_HOOAEG.map(([k, t]) => `<div><span class="si-tulp t${t}"></span><small>${k}</small></div>`).join("")}</div>`;
  document.getElementById("seeninfo-sisu").innerHTML = `
    <p class="si-sissejuhatus">Kukeseen ei kasva üksi: tema seeneniidistik elab koos puu juurtega ja vahetab puuga toitaineid. Seen saab puult suhkrut, puu seenelt vett ja mineraale. Seepärast leiab kukeseeni ainult elavate puude alt.</p>
    <ul class="si-read">
      <li>${SEEN_IKOON.puu}<div><b>Puu</b><span>Kõige sagedamini mänd, ka kuusk ja kask. Parim on keskealine või vanem mets – noorel metsal pole seeneniidistik veel välja kujunenud.</span></div></li>
      <li>${SEEN_IKOON.muld}<div><b>Muld</b><span>Vaene, happeline ja hästi kuivendatud: liiv või saviliiv, sammal maas. Lopsakas rohi, väetatud või lubjarikas maa ja seisev vesi ei sobi.</span></div></li>
      <li>${SEEN_IKOON.paike}<div><b>Valgus</b><span>Hõre või keskmine mets, kus päike paistab laiguti maani. Kottpimedas kuusikus ja lagedal raiesmikul on seeni vähe.</span></div></li>
      <li>${SEEN_IKOON.vihm}<div><b>Soe suvi ja vihm</b><span>Seeneniidistik vajab sooja suve ja niisket mulda. Vihmase kuu järel leitakse kukeseeni rohkem, kuiva kuu järel vähem.</span></div></li>
      <li>${SEEN_IKOON.kalender}<div><b>Hooaeg</b><span>Juuni teisest poolest novembrini, kõige rohkem juulist septembrini. Pehmel talvel leiab üksikuid ka detsembris. Seened kasvavad aeglaselt ja püsivad metsas nädalaid.</span>${kuud}</div></li>
    </ul>`;
  document.getElementById("seeninfo").showModal();
}

// ---------- map ----------

// Basemaps: OpenFreeMap "Liberty" (natural vector map, OpenStreetMap data) by default; OpenTopoMap
// (contours and forest tracks), Maa- ja Ruumiamet orthophoto and Estonian map as rasters. Raster
// basemaps and the mushroom layer sit under the vector labels, so place names stay readable.
const ALUS_STIIL = "https://tiles.openfreemap.org/styles/liberty";
const RASTRID = {
  topo: { tiles: ["https://tile.opentopomap.org/{z}/{x}/{y}.png"], maxzoom: 17,
          attribution: '© <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)', omad_sildid: true },
  foto: { tiles: [`${MAA}/foto@GMC/{z}/{x}/{y}.jpg`], scheme: "tms", maxzoom: 18,
          attribution: '© <a href="https://maaruum.ee">Maa- ja Ruumiamet</a>', omad_sildid: false },
  kaart: { tiles: [`${MAA}/kaart@GMC/{z}/{x}/{y}.png`], scheme: "tms", maxzoom: 18,
           attribution: '© <a href="https://maaruum.ee">Maa- ja Ruumiamet</a>', omad_sildid: true },
};

function lisaAluskaardid() {
  olek.siltideAlt = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
  for (const [id, r] of Object.entries(RASTRID)) {
    map.addSource(id, { type: "raster", tileSize: 256, tiles: r.tiles, maxzoom: r.maxzoom, attribution: r.attribution,
                        ...(r.scheme ? { scheme: r.scheme } : {}) });
    map.addLayer({ id, type: "raster", source: id, layout: { visibility: "none" } }, olek.siltideAlt);
  }
}

function valiAluskaart(id) {
  for (const r of Object.keys(RASTRID)) map.setLayoutProperty(r, "visibility", r === id ? "visible" : "none");
  // rasters with their own labels (topo, Estonian map): hide the vector ones to avoid doubles
  const peida = RASTRID[id]?.omad_sildid;
  for (const l of map.getStyle().layers) {
    if (l.type === "symbol") map.setLayoutProperty(l.id, "visibility", peida ? "none" : "visible");
  }
}

function valiKuupaev(i) {
  olek.paev = Math.max(0, Math.min(olek.vilj.kuupaevad.length - 1, i));
  olek.kalendriKuu = null;   // the calendar follows the chosen day
  joonista();
}

// "tana" (mushroom time on a day) or "koht" (good forests): the column's switch, the summary's links
function valiReziim(r) {
  const muutus = r !== olek.reziim;
  olek.reziim = r;
  lulitaKiht(true);
  if (muutus) { peidaSelgitus(); if (olek.vilj) joonista(); }
}

const map = looKaart({ container: "kaart", style: ALUS_STIIL, center: [25.0, 58.6], zoom: 6.5, maxZoom: 17,
  attributionControl: { compact: true },
  // MapLibre's own buttons speak Estonian too
  locale: { "NavigationControl.ZoomIn": "Suumi sisse", "NavigationControl.ZoomOut": "Suumi välja",
    "NavigationControl.ResetBearing": "Põhi üles", "GeolocateControl.FindMyLocation": "Näita minu asukohta",
    "GeolocateControl.LocationNotAvailable": "Asukoht pole saadaval", "AttributionControl.ToggleAttribution": "Andmete allikad",
    "AttributionControl.MapFeedback": "Tagasiside kaardi kohta", "Map.Title": "Kaart", "Marker.Title": "Kaardimärk",
    "Popup.Close": "Sulge", "ScaleControl.Meters": "m", "ScaleControl.Kilometers": "km",
    "FullscreenControl.Enter": "Täisekraan", "FullscreenControl.Exit": "Välju täisekraanist" } });
// the map needs WebGL: say so when the browser has none, instead of an empty page
function looKaart(valikud) {
  try { return new maplibregl.Map(valikud); }
  catch (e) {
    document.getElementById("kokkuvote").innerHTML = "<b>Kaarti ei saa selles brauseris näidata.</b> Uuenda brauserit või lülita sisse graafikakiirendus (WebGL).";
    throw e;
  }
}
// OpenFreeMap does not answer: an empty style with the Estonian map (raster) under the mushroom
// layer, so a fault of the basemap never hides the forecast
let stiilKaes = false;
function varuAluskaart() {
  if (stiilKaes || olek.varuAlus) return;
  olek.varuAlus = true;
  map.setStyle({ version: 8, sources: {}, layers: [{ id: "taust", type: "background", paint: { "background-color": "#eef0e6" } }] }, { diff: false });
}
map.on("error", varuAluskaart);
setTimeout(varuAluskaart, 8000);
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
const asukohaNupp = new maplibregl.GeolocateControl({ trackUserLocation: false, fitBoundsOptions: { maxZoom: 13 } });
asukohaNupp.on("geolocate", (e) => { olek.asukoht = [e.coords.longitude, e.coords.latitude]; });
map.addControl(asukohaNupp, "bottom-right");
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
// attribution starts collapsed to its (i) button, so it does not cover the map on phones
const kitsasAllikad = () => document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
map.once("style.load", kitsasAllikad);
map.once("load", kitsasAllikad);

// phones: the map's own buttons and the scale sit just above the column's sheet, whatever its height
new ResizeObserver(([e]) => document.documentElement.style.setProperty("--paneel", `${Math.round(e.target.getBoundingClientRect().height)}px`))
  .observe(document.getElementById("veerg"));

// keep Estonia clear of the column and the corner buttons
function vaba() {
  const telefon = innerWidth <= 760;
  const veerg = document.getElementById("veerg").getBoundingClientRect();
  return telefon ? { top: 70, right: 20, bottom: veerg.height + 20, left: 20 } : { top: 70, right: 70, bottom: 40, left: veerg.right + 40 };
}

// the view, the day and the mode live in the address (#zoom/lat/lon/date/mode): a reload, a shared
// link or switching apps in the forest keeps the place
function loeAadress() {
  const [z, lat, lon, kp, r] = location.hash.slice(1).split("/");
  if (!(+z > 0 && +lat && +lon)) return null;
  return { z: +z, lat: +lat, lon: +lon, kp, reziim: r === "metsad" ? "koht" : r === "seeneaeg" ? "tana" : null };
}
let aadressiTaimer;
function kirjutaAadress() {
  clearTimeout(aadressiTaimer);
  aadressiTaimer = setTimeout(() => {
    if (!olek.vilj) return;
    const c = map.getCenter();
    const h = `#${map.getZoom().toFixed(2)}/${c.lat.toFixed(5)}/${c.lng.toFixed(5)}/${olek.vilj.kuupaevad[olek.paev]}/${olek.reziim === "koht" ? "metsad" : "seeneaeg"}`;
    if (h !== location.hash) history.replaceState(null, "", h);
  }, 300);
}

// data of all of Estonia from andmed/eesti (from disk as their .js copies); only wait for the
// style, not for all basemap tiles ("load")
async function alusta() {
  const kv = document.getElementById("kokkuvote");
  kv.textContent = "Laen andmeid…";
  laadimine("Laen kaarti…");
  try {
    await laeEesti();
  } catch (e) {
    console.warn(e);
    laadimine(null);
    kv.innerHTML = `<b>Kaardi andmeid ei saanud laadida.</b> Kontrolli internetiühendust. <button type="button" class="tekstinupp">Proovi uuesti</button>`;
    kv.querySelector("button").onclick = alusta;
    return;
  }
  laadimine(null);
  const v = olek.vilj, aadress = loeAadress();
  const tana = v.kuupaevad.indexOf(v.tana);
  const viimaneMoot = v.paeva_allikas.lastIndexOf("analuus");
  // open on today if the data covers it, otherwise on the last measured day (or the day in the address)
  let paev = tana >= 0 ? tana : Math.max(viimaneMoot, v.kuupaevad.length - 4);
  if (aadress?.kp && v.kuupaevad.includes(aadress.kp)) paev = v.kuupaevad.indexOf(aadress.kp);
  if (aadress) map.jumpTo({ center: [aadress.lon, aadress.lat], zoom: aadress.z });
  else map.fitBounds([olek.meta.nurgad[3], olek.meta.nurgad[1]], { padding: vaba(), duration: 0 });
  // out of season an empty map helps no one: open on the good forests instead (said in the summary)
  olek.reziim = aadress?.reziim || (hooaegVaba(paev) ? "koht" : "tana");
  valiKuupaev(paev);
}
// place names of the basemap in Estonian where OpenStreetMap has them ("Peipsi järv", "Pihkva"),
// otherwise the local name in Latin letters
function eestiNimed() {
  const nimi = ["coalesce", ["get", "name:et"], ["get", "name:latin"], ["get", "name_en"], ["get", "name"]];
  for (const l of map.getStyle().layers) {
    if (l.type === "symbol" && JSON.stringify(l.layout?.["text-field"] ?? "").includes("name:latin")) map.setLayoutProperty(l.id, "text-field", nimi);
  }
}
map.once("style.load", () => {
  stiilKaes = true;
  eestiNimed();
  lisaAluskaardid();
  if (olek.varuAlus) {
    valiAluskaart("kaart");
    document.querySelectorAll("#aluskaart button[data-kiht]").forEach((b) => {
      b.classList.toggle("aktiivne", b.dataset.kiht === "kaart");
      if (b.dataset.kiht === "loodus") b.hidden = true;
    });
  }
  lisaPiirjooneKihid();
  alusta();
});

// small note over the map while data loads (null hides it)
// a short message that goes away by itself
let teateTaimer;
function teade(tekst) {
  laadimine(tekst);
  clearTimeout(teateTaimer);
  const el = document.getElementById("laadimine");
  teateTaimer = setTimeout(() => { if (el.textContent === tekst) laadimine(null); }, 3500);
}
function laadimine(tekst, uuesti = false) {
  const el = document.getElementById("laadimine");
  el.hidden = !tekst;
  el.classList.toggle("viga", uuesti);
  if (!tekst) return;
  el.textContent = tekst;
  if (uuesti) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "tekstinupp"; b.textContent = "Proovi uuesti";
    b.onclick = () => { laadimine("Laen metsi…"); uuendaKaart(); };
    el.append(" ", b);
  }
}

// the view decides the sheets, the summary and the best spots
map.on("moveend", () => { if (olek.versioon) { uuendaKaart(); kirjutaAadress(); } });
map.on("mousemove", (e) => {
  if (!olek.vilj) return;
  map.getCanvas().style.cursor = rakkNahtav(e.lngLat.lng, e.lngLat.lat) ? "pointer" : "";
});
map.on("click", (e) => olek.vilj && naitaSelgitust(e.lngLat));

// the month calendar, always in the column (Monday first): the days the data covers, today ringed,
// forecast days lighter. A bar under each day shows the view's mushroom time in the neutral step
// scale (the class colours stay on the map). A day click always means mushroom time on that day.
const KUU_PIKK = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];
function kuuKalender(kuu = olek.kalendriKuu) {
  const v = olek.vilj, kp = v.kuupaevad, tana = olek.reziim === "tana";
  const kuud = [...new Set(kp.map((d) => d.slice(0, 7)))];
  kuu = kuud.includes(kuu) ? kuu : kp[olek.paev].slice(0, 7);
  const k = kuud.indexOf(kuu), [a, m] = kuu.split("-").map(Number);
  const esimene = (new Date(a, m - 1, 1).getDay() + 6) % 7, paevi = new Date(a, m, 0).getDate();
  const A = olek.meta.astmed.aeg;
  const valitudNadal = kp[olek.paev].slice(0, 7) === kuu ? Math.floor((esimene + +kp[olek.paev].slice(8) - 1) / 7) : -1;
  const lahtrid = [];
  // whole weeks, with the days of the neighbouring months: at the turn of a month the forecast (and
  // on phones, which show one week, the coming days) would otherwise be out of sight
  const lopp = Math.ceil((esimene + paevi) / 7) * 7 - esimene;
  for (let n = 1 - esimene; n <= lopp; n++) {
    const kuupaev = new Date(a, m - 1, n), p = kuupaev.getDate(), muu = kuupaev.getMonth() !== m - 1;
    const d = `${kuupaev.getFullYear()}-${String(kuupaev.getMonth() + 1).padStart(2, "0")}-${String(p).padStart(2, "0")}`, i = kp.indexOf(d);
    const nadal = Math.floor((esimene + n - 1) / 7) === valitudNadal ? "see-nadal" : "";
    if (i < 0) { lahtrid.push(`<span class="tuhi ${nadal}">${p}</span>`); continue; }
    const x = vaateAeg(i), s = x == null ? -1 : aste(x, A), tase = s < 0 ? 0 : A.length - s;
    const prog = v.paeva_allikas[i] === "prognoos";
    const cls = [i === olek.paev && tana ? "aktiivne" : "", d === v.tana ? "tana" : "", prog ? "prognoos" : "", ebakindel(i) ? "ebakindel" : "", muu ? "muu-kuu" : "", nadal].filter(Boolean).join(" ");
    const sona = s < 0 ? "seeni vähe või pole" : `seeneaeg ${ASTE_AEG[s]}`;
    lahtrid.push(`<button type="button" data-i="${i}" class="${cls}" aria-pressed="${i === olek.paev && tana}" `
      + `aria-label="${p}. ${KUU_PIKK[kuupaev.getMonth()]}${d === v.tana ? ", täna" : prog ? ", prognoos" : ""}: ${sona}">${p}<i class="tase t${tase}"></i></button>`);
  }
  const el = document.getElementById("kuukalender");
  el.innerHTML = `<div class="kk-pea"><button type="button" class="ring-vaike" data-kuu="${kuud[k - 1] || ""}" aria-label="Eelmine kuu"${k > 0 ? "" : " disabled"}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
    <span>${KUU_PIKK[m - 1]} ${a}</span>
    <button type="button" class="ring-vaike" data-kuu="${kuud[k + 1] || ""}" aria-label="Järgmine kuu"${k < kuud.length - 1 ? "" : " disabled"}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <div class="kk-nadal">${["E", "T", "K", "N", "R", "L", "P"].map((n) => `<span>${n}</span>`).join("")}</div>
    <div class="kk-paevad">${lahtrid.join("")}</div>`;
  el.querySelectorAll("[data-kuu]").forEach((b) => (b.onclick = () => { olek.kalendriKuu = b.dataset.kuu; kuuKalender(); }));
  el.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => {
    if (olek.reziim !== "tana") { olek.reziim = "tana"; peidaSelgitus(); }
    valiKuupaev(+b.dataset.i);
  }));
  // the bar key, or in "Head metsad" what a day click does
  const vihje = document.getElementById("kalender-vihje");
  const skaala = ASTME_VARV.slice(1).map((c) => `<i style="background:${c}"></i>`).join("");
  vihje.innerHTML = `${tana ? "" : "<b>Vali päev, et näha selle päeva seeneaega.</b><br>"}Seeneaeg vaates `
    + `<span class="skaala"><small>vähe</small>${skaala}<small>väga hea</small></span>`;
}

document.querySelectorAll("#reziim button").forEach((b) => (b.onclick = () => valiReziim(b.dataset.reziim)));
document.getElementById("kiht-nupp").onclick = () => lulitaKiht(!olek.kihtNahtav);
document.getElementById("parimad-nupp").onchange = (e) => lulitaParimad(e.target.checked);
// phones: the column is a bottom sheet; its handle shows the whole month and the best spots
function veergSuur(lahti) {
  document.getElementById("veerg").classList.toggle("suur", lahti);
  document.body.classList.toggle("veerg-suur", lahti);
  document.getElementById("veerg-sang").setAttribute("aria-expanded", String(lahti));
}
{
  const veerg = document.getElementById("veerg"), sang = document.getElementById("veerg-sang"), lyliti = veergSuur;
  let y0 = null, lohistati = false;
  sang.onclick = () => { if (!lohistati) lyliti(!veerg.classList.contains("suur")); lohistati = false; };
  sang.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") y0 = e.clientY; });
  addEventListener("pointerup", (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    y0 = null;
    lohistati = Math.abs(dy) > 30;
    if (dy < -30) lyliti(true); else if (dy > 30) lyliti(false);
  });
  addEventListener("pointercancel", () => (y0 = null));
}
document.querySelectorAll("#aluskaart button[data-kiht]").forEach((b) => b.onclick = () => {
  document.querySelectorAll("#aluskaart button[data-kiht]").forEach((x) => x.classList.toggle("aktiivne", x === b));
  valiAluskaart(b.dataset.kiht);
});
// basemap menu: opens under its round button, closes on choice or outside click
const aluskaartNupp = document.getElementById("aluskaart-nupp"), aluskaartMenyy = document.getElementById("aluskaart");
aluskaartNupp.onclick = (e) => {
  e.stopPropagation();
  aluskaartMenyy.hidden = !aluskaartMenyy.hidden;
  aluskaartNupp.setAttribute("aria-expanded", String(!aluskaartMenyy.hidden));
};
aluskaartMenyy.addEventListener("click", () => { aluskaartMenyy.hidden = true; aluskaartNupp.setAttribute("aria-expanded", "false"); });
document.addEventListener("click", (e) => {
  if (!aluskaartMenyy.hidden && !e.target.closest(".menyy-hoidja")) { aluskaartMenyy.hidden = true; aluskaartNupp.setAttribute("aria-expanded", "false"); }
});
document.getElementById("giid-nupp").onclick = () => avaGiid();
document.getElementById("brand").onclick = () => avaSeeninfo();
document.getElementById("seeninfo-sulge").onclick = () => document.getElementById("seeninfo").close();
document.getElementById("seeninfo").addEventListener("click", (e) => {
  if (e.target.id === "seeninfo") e.target.close();   // click on the backdrop
});
document.getElementById("giid-sulge").onclick = () => document.getElementById("giid").close();
document.getElementById("giid").addEventListener("click", (e) => {
  if (e.target.id === "giid") e.target.close();   // click on the backdrop
});
document.getElementById("sahtel-sulge").onclick = peidaSelgitus;
document.addEventListener("keydown", (e) => {
  const dialoog = document.getElementById("giid").open || document.getElementById("seeninfo").open;
  if (e.key === "Escape" && !dialoog) peidaSelgitus();
  // arrow keys step through the days (not while typing or inside a menu, the drawer or the calendar)
  if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !dialoog && olek.vilj && olek.reziim === "tana"
      && !e.target.closest("input, #sahtel, .menyy, .kuukalender, .maplibregl-canvas-container")) {
    const i = olek.paev + (e.key === "ArrowRight" ? 1 : -1);
    if (i >= 0 && i < olek.vilj.kuupaevad.length) { e.preventDefault(); valiKuupaev(i); }
  }
});

// offline: what has been opened once also opens in a forest without signal (sw.js)
if ("serviceWorker" in navigator && location.protocol !== "file:") addEventListener("load", async () => {
  try {
    await navigator.serviceWorker.register("sw.js");
    const sw = (await navigator.serviceWorker.ready).active;
    // the files of this first visit were loaded before the worker was there: let it fetch them too
    if (!navigator.serviceWorker.controller) setTimeout(() => sw.postMessage({ salvesta: [location.pathname, ...performance.getEntriesByType("resource").map((e) => e.name)] }), 4000);
  } catch (e) { console.warn(e); }
});
