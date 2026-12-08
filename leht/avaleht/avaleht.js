// hüüf landing page (5.12.2026). A soil profile of a sandy pine forest with the hüüf logo in the bleached sand
// and a faint web of threads (hyphae). Motion: small chanterelles rise on the moss line, each on its own thread
// (an illustration, the same every day; 6.12.2026 the user: the count does not follow the forecast). Under 3 s;
// reduced motion shows the end. ?kaader=SECONDS freezes a frame; window.HYYF_AVALEHT.time().
"use strict";
(() => {
  const KULD = "#C2850E", TINT = "#241d16";
  const MARK_D = "M5 16C8 11.5 13 12 17 14C21 12.5 25.5 13 29.5 14.5C34 13.5 38.5 12.5 43 14C48 12 55.5 11 59 16C56 24 44 32 38 40L37.5 55C37.5 58.5 35 60 32 60C29 60 26.5 58.5 26.5 55L26 40C20 32 8 24 5 17ZM10 18.5C18 22 46 22 54 18.5C46 24.5 18 24.5 10 18.5ZM17 25.5L19.5 25.5L29 42ZM25 26.5L27.5 26.5L31 44ZM47 25.5L44.5 25.5L35 42ZM39 26.5L36.5 26.5L33 44Z";
  const SONA_D = [
    "M0 24V0H3.84V9.19Q4.7 7.85 6 7.15Q7.3 6.45 8.95 6.45Q10.97 6.45 12.45 7.27Q13.92 8.09 14.69 9.82Q15.46 11.55 15.46 14.33V24H11.62V15.22Q11.62 13.17 11.14 12.05Q10.66 10.94 9.82 10.49Q8.98 10.05 7.89 10.05Q5.93 10.01 4.89 11.31Q3.84 12.62 3.84 15.05V24Z",
    "M25.47 24.41Q23.45 24.41 21.99 23.59Q20.54 22.77 19.75 21.02Q18.96 19.27 18.96 16.53V6.86H22.8V15.63Q22.8 17.66 23.28 18.79Q23.76 19.92 24.6 20.37Q25.44 20.81 26.54 20.81Q28.49 20.85 29.55 19.54Q30.62 18.24 30.62 15.81V6.86H34.42V24H30.82L30.65 21.57Q29.83 22.94 28.51 23.67Q27.19 24.41 25.47 24.41ZM31.2 3.29Q30.38 3.29 29.76 2.67Q29.14 2.06 29.14 1.23Q29.14 0.38 29.76 -0.24Q30.38 -0.86 31.2 -0.86Q32.06 -0.86 32.67 -0.24Q33.29 0.38 33.29 1.23Q33.29 2.06 32.67 2.67Q32.06 3.29 31.2 3.29ZM22.49 3.29Q21.67 3.29 21.05 2.67Q20.43 2.06 20.43 1.23Q20.43 0.34 21.05 -0.26Q21.67 -0.86 22.49 -0.86Q23.35 -0.86 23.97 -0.26Q24.58 0.34 24.58 1.23Q24.58 2.06 23.97 2.67Q23.35 3.29 22.49 3.29Z",
    "M44.81 24.41Q42.79 24.41 41.33 23.59Q39.87 22.77 39.09 21.02Q38.3 19.27 38.3 16.53V6.86H42.14V15.63Q42.14 17.66 42.62 18.79Q43.1 19.92 43.94 20.37Q44.78 20.81 45.87 20.81Q47.83 20.85 48.89 19.54Q49.95 18.24 49.95 15.81V6.86H53.76V24H50.16L49.99 21.57Q49.17 22.94 47.85 23.67Q46.53 24.41 44.81 24.41ZM50.54 3.29Q49.71 3.29 49.1 2.67Q48.48 2.06 48.48 1.23Q48.48 0.38 49.1 -0.24Q49.71 -0.86 50.54 -0.86Q51.39 -0.86 52.01 -0.24Q52.63 0.38 52.63 1.23Q52.63 2.06 52.01 2.67Q51.39 3.29 50.54 3.29ZM41.83 3.29Q41.01 3.29 40.39 2.67Q39.77 2.06 39.77 1.23Q39.77 0.34 40.39 -0.26Q41.01 -0.86 41.83 -0.86Q42.69 -0.86 43.3 -0.26Q43.92 0.34 43.92 1.23Q43.92 2.06 43.3 2.67Q42.69 3.29 41.83 3.29Z",
    "M59.73 24V10.01H56.78V6.86H59.73V5.04Q59.73 2.33 61.08 0.87Q62.43 -0.58 65.18 -0.58Q66.07 -0.58 67.08 -0.29Q68.09 0 69.02 0.48L67.61 3.33Q66.96 3.02 66.46 2.88Q65.97 2.74 65.59 2.74Q64.56 2.74 64.06 3.41Q63.57 4.08 63.57 5.59V6.86H68.06V10.01H63.57V24Z",
  ];
  // mushrooms: 4 on a wide screen, 3 on a phone (user 6.12.2026: three or four at most), see seemned()
  const VIHM = 2.4;          // a short light rain first, s; the mushrooms come up as it ends
  const VIIVITUS = window.HYYF_VIIVITUS || 0;
  const params = new URLSearchParams(location.search);
  const KAADER = params.has("kaader") ? parseFloat(params.get("kaader")) : null;
  const vaikne = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rnd(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const oBack = (u) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
  const o3 = (u) => 1 - Math.pow(1 - u, 3);
  const MARK_P = new Path2D(MARK_D), SONA_P = SONA_D.map((d) => new Path2D(d));

  const taust = document.getElementById("taust"), os = document.getElementById("os");
  const tc = taust.getContext("2d"), oc = os.getContext("2d");
  const lopp = document.getElementById("lopp");
  let W, H, kitsas, L, K, seened = [], aeg = 0;

  function suurus() {
    const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; kitsas = W < 700;
    for (const c of [taust, os]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0); }
    K = { maa: H * (kitsas ? .24 : .2), e: H * (kitsas ? .33 : .31), b: H * .9 };
    const S = kitsas ? W * .8 / 3.07 : Math.min(W * .44, 620) / 3.07;
    const cy = H * (kitsas ? .47 : .5), x0 = W / 2 - 1.535 * S, sw = 1.82 * S, sh = sw * 26.5 / 71;
    L = { S, x0, markY: cy - S / 2, sonaX: x0 + 1.25 * S, sonaY: cy - sh / 2 - S * .02, sw, alla: cy + S / 2 };
    lopp.style.top = (L.alla + (kitsas ? 28 : Math.max(40, H * .06))) + "px";
  }

  // a thread: a random walk downward, returned as points
  function niit(r, x, y, samme) {
    const p = [[x, y]]; let nurk = Math.PI / 2 + (r() - .5) * .6;
    for (let i = 0; i < samme; i++) {
      nurk += (r() - .5) * .5; nurk = clamp(nurk * .92 + Math.PI / 2 * .08, .3, Math.PI - .3);
      const s = 9 + r() * 6; x += Math.cos(nurk) * s; y += Math.sin(nurk) * s;
      if (y > K.b + 10) break;
      p.push([x, y]);
    }
    return p;
  }
  function joon(c, p, n = p.length) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < n; i++) c.lineTo(p[i][0], p[i][1]); c.stroke(); }

  // ---------- the still part: ground, the faint web, the logo ----------
  function maapind() {
    const r = rnd(5458);
    tc.fillStyle = "#eef1f1"; tc.fillRect(0, 0, W, K.maa);
    tc.fillStyle = "#2e251b"; tc.fillRect(0, K.maa, W, K.e - K.maa);
    tc.fillStyle = "#d5d2cb"; tc.fillRect(0, K.e, W, K.b - K.e);
    const g = tc.createLinearGradient(0, K.b, 0, H); g.addColorStop(0, "#a85a2e"); g.addColorStop(1, "#8e4723");
    tc.fillStyle = g; tc.fillRect(0, K.b, W, H - K.b);
    tc.fillStyle = "#2e251b"; tc.beginPath(); tc.moveTo(0, K.e - 2);
    for (let x = 0; x <= W; x += 14) tc.lineTo(x, K.e + Math.max(0, Math.sin(x / 90) * 7 + (r() - .4) * 10));
    tc.lineTo(W, K.e - 4); tc.fill();
    tc.fillStyle = "#a85a2e"; tc.beginPath(); tc.moveTo(0, K.b + 4);
    for (let x = 0; x <= W; x += 10) tc.lineTo(x, K.b - Math.max(-4, Math.sin(x / 140 + 1) * 10 + Math.sin(x / 37) * 5 + (r() - .5) * 6));
    tc.lineTo(W, K.b + 4); tc.fill();
    for (let i = 0; i < W * 1.4; i++) {
      const x = r() * W, y = K.maa + 6 + r() * (K.e - K.maa - 4), a = r() * Math.PI, l = 6 + r() * 14;
      tc.strokeStyle = ["#5d4b35", "#7a6243", "#463829", "#8b6f49"][i % 4]; tc.lineWidth = .9 + r() * .7;
      tc.beginPath(); tc.moveTo(x, y); tc.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .35); tc.stroke();
    }
    for (let x = -10; x < W + 10; x += 3) {
      tc.strokeStyle = r() < .5 ? "#59672f" : "#6f7d3a"; tc.lineWidth = 2;
      tc.beginPath(); tc.moveTo(x, K.maa + 4); tc.lineTo(x + (r() - .5) * 4, K.maa - 4 - r() * 9); tc.stroke();
    }
    // the web in the sand: thin, faint, thinner where the logo and the text are
    tc.lineWidth = .7; tc.strokeStyle = "rgba(75,63,51,.13)"; tc.lineJoin = "round";
    const n = Math.round(W / 30);
    for (let i = 0; i < n; i++) {
      const x = (i + r()) * W / n;
      if (Math.abs(x - W / 2) < W * .3 && r() < .8) continue;
      joon(tc, niit(r, x, K.e - 6, 30 + r() * 40));
    }
    // the logo
    tc.save(); tc.fillStyle = KULD; tc.translate(L.x0, L.markY); tc.scale(L.S / 64, L.S / 64); tc.fill(MARK_P, "evenodd"); tc.restore();
    tc.save(); tc.fillStyle = TINT; tc.translate(L.sonaX, L.sonaY); tc.scale(L.sw / 71, L.sw / 71); tc.translate(1, 1); for (const p of SONA_P) tc.fill(p); tc.restore();
  }

  // ---------- the moving part: chanterelles on the moss line ----------
  // Not the logo: each one is drawn from its own parameters, seen a little from above. A grown one is a
  // lopsided funnel: the cap's opening shows as an uneven oval (the hollow inside darker), the rim waves and
  // rolls in, the ridges run down from the rim onto a stem that narrows to the ground. A young one is a domed
  // button barely wider than its stem. They come up in families from one thread, as chanterelles do.
  function seen(r, h, noor) {
    const w = h * (noor ? .86 : .95 + r() * .3), st = w * (noor ? .56 : .34), sb = w * (noor ? .5 : .24);
    const e = w * (noor ? .2 : .15);                                  // half-height of the cap's oval
    const kalle = (r() - .5) * h * (noor ? .06 : .16);                 // one side of the rim higher
    const f1 = r() * 6, f2 = r() * 6, l1 = 2 + Math.floor(r() * 2), l2 = 4 + Math.floor(r() * 3);
    const laine = (x) => (Math.sin(x / w * Math.PI * l1 + f1) * .6 + Math.sin(x / w * Math.PI * l2 + f2) * .4) * h * (noor ? .012 : .03);
    const rim = (x) => -h + (x / w) * kalle * 2 + laine(x);             // rim height along the cap
    const ov = (x) => e * Math.sqrt(Math.max(0, 1 - (2 * x / w) ** 2));
    const N = 24, xs = Array.from({ length: N + 1 }, (_, i) => -w / 2 + w * i / N);
    const ylt = -h * (noor ? .42 : .5);                                // where the stem meets the cap's underside
    // underside and stem, ending in the near edge of the rim
    const alus = new Path2D();
    alus.moveTo(-sb / 2, 0);
    alus.bezierCurveTo(-sb * .55, -h * .18, -st / 2, ylt * .6, -st / 2, ylt);
    alus.bezierCurveTo(-st / 2, ylt - h * .14, -w * .3, rim(-w / 2) + e * 1.2, -w / 2, rim(-w / 2));
    for (const x of xs) alus.lineTo(x, rim(x) + ov(x) * (noor ? .6 : 1));
    alus.bezierCurveTo(w * .3, rim(w / 2) + e * 1.2, st / 2, ylt - h * .14, st / 2, ylt);
    alus.bezierCurveTo(st / 2, ylt * .6, sb * .55, -h * .18, sb / 2, 0);
    alus.quadraticCurveTo(0, h * .05, -sb / 2, 0);
    // the cap's top: an oval for a funnel, a dome for a button
    const pealne = new Path2D();
    pealne.moveTo(xs[0], rim(xs[0]));
    if (noor) {
      for (const x of xs) pealne.lineTo(x, rim(x) - h * .34 * Math.sqrt(Math.max(0, 1 - (2 * x / w) ** 2)) - ov(x) * .3);
    } else {
      for (const x of xs) pealne.lineTo(x, rim(x) - ov(x));
    }
    for (const x of [...xs].reverse()) pealne.lineTo(x, rim(x) + ov(x) * (noor ? .6 : 1));
    pealne.closePath();
    // the hollow of the funnel, nearer the far rim (we look down into it)
    let lohk = null;
    if (!noor) {
      lohk = new Path2D(); const lw = w * .5, le = e * .5, cy = -h + e * .05;
      for (let i = 0; i <= 20; i++) {
        const a = i / 20 * Math.PI * 2, x = Math.cos(a) * lw / 2, y = cy + Math.sin(a) * le + (x / w) * kalle * 2;
        i ? lohk.lineTo(x, y) : lohk.moveTo(x, y);
      }
      lohk.closePath();
    }
    // the rolled near rim, a thin darker line
    const serv = new Path2D(); serv.moveTo(xs[0], rim(xs[0]));
    for (const x of xs) serv.lineTo(x, rim(x) + ov(x) * (noor ? .6 : 1));
    // ridges, forking now and then, from under the rim down onto the stem
    const sooned = new Path2D(), n = noor ? 3 : Math.max(5, Math.round(h / 5));
    for (let i = 0; i < n; i++) {
      const f = (i + .5) / n - .5, x0 = f * w * .92, y0 = rim(x0) + ov(x0) * (noor ? .6 : 1);
      const x1 = f * st * .8, y1 = ylt + h * .1;
      sooned.moveTo(x0, y0); sooned.quadraticCurveTo(x0 * .35, ylt - h * .06, x1, y1);
      if (!noor && r() < .45) { sooned.moveTo(x0 + w * .05 * Math.sign(f || 1), y0); sooned.quadraticCurveTo(x0 * .5, ylt, x1, (y1 + ylt) / 2); }
    }
    return { alus, pealne, lohk, serv, sooned };
  }

  let tilgad = [];
  function seemned() {
    const r = rnd(2040), k = kitsas ? .72 : 1, maa = K.maa + 5;
    seened = [];
    const algus0 = VIIVITUS + VIHM * .55;
    // families: [share of the width, [dx, height, young?, delay] ...]. Each family has one thread from below
    // and a short branch to each of its mushrooms. Kept clear of the logo's middle so the page stays calm.
    const pered = kitsas
      ? [[.24, [[0, 42, 0, 0], [-15, 18, 1, .5], [15, 27, 0, .25]]],
         [.78, [[0, 34, 0, .15], [12, 14, 1, .6]]]]
      : [[.2, [[0, 44, 0, 0], [22, 31, 0, .3], [-17, 16, 1, .65], [36, 11, 1, .9]]],
         [.6, [[0, 24, 0, .45], [-12, 13, 1, .8]]],
         [.81, [[0, 39, 0, .15], [-15, 12, 1, .55], [14, 22, 0, .4]]]];
    for (const [osa, pere] of pered) {
      const kx = W * osa + (r() - .5) * W * .03;
      const juur = niit(r, kx, maa + 14, 14 + r() * 10);
      for (const [dx, h, noor, viide] of pere) {
        const x = kx + dx * k, alus = maa + (r() - .5) * 3;
        seened.push({ x, alus, kuju: seen(r, h * k, noor), kald: dx * .005 + (r() - .5) * .08,
          toon: noor ? "#cf9418" : r() < .5 ? KULD : "#c98c12",
          oks: dx ? [[x, alus], [x + (kx - x) * .5, alus + 7], [kx, maa + 14]] : null, juur, algus: algus0 + viide + r() * .08,
          sammal: Array.from({ length: 4 }, () => [(r() - .5) * h * k * .5, (r() - .5) * 4, 4 + r() * 6]) });
      }
    }
    // rain: thin, sparse, slightly slanted streaks in the air that end on the moss
    const rv = rnd(77); tilgad = [];
    const m = Math.round(W / (kitsas ? 4 : 5));
    for (let i = 0; i < m; i++) tilgad.push({ x: rv() * (W + 60) - 30, algus: VIIVITUS + rv() * VIHM, v: 520 + rv() * 200, l: 14 + rv() * 10 });
  }
  function vihm(t) {
    oc.save(); oc.lineWidth = 1; oc.strokeStyle = "rgba(96,118,128,.36)"; oc.lineCap = "round";
    oc.beginPath();
    for (const d of tilgad) {
      const y = -20 + (t - d.algus) * d.v;
      if (t < d.algus || y - d.l > K.maa) continue;
      const y1 = Math.min(y, K.maa), y0 = Math.max(-20, y - d.l);
      if (y1 <= y0) continue;
      const dx = .12;                                               // a little wind
      oc.moveTo(d.x + y0 * dx, y0); oc.lineTo(d.x + y1 * dx, y1);
    }
    oc.stroke(); oc.restore();
  }
  function kaader(t) {
    oc.clearRect(0, 0, W, H);
    vihm(t);
    oc.lineWidth = .9; oc.strokeStyle = "rgba(196,176,140,.55)"; oc.lineJoin = "round";
    const joonistatud = new Set();
    for (const s of seened) {
      const u = clamp((t - s.algus) / .7);                         // the thread grows up from the sand to the surface
      if (u <= 0) continue;
      if (!joonistatud.has(s.juur)) {                              // a shared thread is drawn once
        joonistatud.add(s.juur);
        const p = [...s.juur].reverse(); joon(oc, p, Math.max(2, Math.ceil(o3(u) * p.length)));
      }
      if (s.oks && u > .5) joon(oc, [...s.oks].reverse(), u > .8 ? 3 : 2);
      const v = clamp((t - s.algus - .55) / .5);                   // then the mushroom rises
      if (v <= 0) continue;
      oc.save(); oc.translate(s.x, s.alus); oc.rotate(s.kald); oc.scale(1, oBack(v));
      const q = s.kuju;
      oc.fillStyle = s.toon; oc.fill(q.alus);
      oc.save(); oc.clip(q.alus); oc.strokeStyle = "rgba(120,72,6,.4)"; oc.lineWidth = .7; oc.stroke(q.sooned); oc.restore();
      oc.fillStyle = "#d9a12a"; oc.fill(q.pealne);                     // the lit top of the cap
      if (q.lohk) { oc.fillStyle = "#b47a0b"; oc.fill(q.lohk); }       // the hollow
      oc.strokeStyle = "rgba(130,80,8,.55)"; oc.lineWidth = .8; oc.stroke(q.serv);
      oc.restore();
      // a few moss blades in front of the foot, so it stands in the moss, not on it
      oc.lineWidth = 2; oc.strokeStyle = "#5d6a31";
      oc.beginPath();
      for (const [dx, dy, l] of s.sammal) { oc.moveTo(s.x + dx, s.alus + 3 + dy); oc.lineTo(s.x + dx + dy * .5, s.alus - l * v); }
      oc.stroke();
      oc.lineWidth = .9; oc.strokeStyle = "rgba(196,176,140,.55)";
    }
    return seened.every((s) => t > s.algus + 1.05) && tilgad.every((d) => t > d.algus + (K.maa + 40) / d.v);
  }

  // ---------- running ----------
  let t0 = 0, kaib = false;
  function samm(nyt) {
    aeg = (nyt - t0) / 1000;
    if (!kaader(aeg)) requestAnimationFrame(samm); else kaib = false;
  }
  window.HYYF_AVALEHT = { time: () => aeg, progress: () => (kaib ? .5 : 1) };
  function joonista(alates) {
    maapind();
    if (vaikne || alates === "lopp") { kaader(99); return; }
    if (KAADER !== null) { aeg = KAADER; kaader(KAADER); return; }
    t0 = performance.now(); kaib = true; requestAnimationFrame(samm);
  }
  suurus(); seemned(); joonista();
  // the fitted line needs the real font's width
  let ootel;
  addEventListener("resize", () => { clearTimeout(ootel); ootel = setTimeout(() => { suurus(); maapind(); seemned(); kaader(99); }, 200); });
})();
