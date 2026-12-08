// hüüf landing (6.12.2026): forest sayings take turns under the logo. A saying holds still, then its words
// tip away one after another and the next one's words turn in. Between flips nothing is drawn (a timer waits).
// 8.12.2026: the sayings play once; after a short empty beat the page's own line settles in their place as one
// unit (no quotation marks, no word flip, heavier ink) and stays, so it reads as the answer, not the next saying.
// One timeline function of t, so ?kaader=SECONDS freezes any frame.
"use strict";
(() => {
  // picker talk, written for hüüf (not quotes of real people); neighbours sometimes contradict each other on purpose
  const READ = [
    "Pärast äikest tulevad kohe.", "Mul on suvila taga iga aasta olnud.",
    "Kukeseen kasvab ainult männiku all.",
    "Kui jaanipäeval sajab, tuleb hea seeneaasta.", "Seenekohtadest ei räägita.",
    "Täiskuu ajal ei kasva midagi.", "Võrumaal on juba ammu.", "Sel nädalal on veel vara.",
    "Turul müüvad, järelikult kuskil on.",
  ].map((r) => `„${r}“`);
  const LOPP = "Kukeseen ei tea vanarahva tarkust.";
  const P = 2.6;              // one saying, s
  const SISSE = .34, VALJA = .2, VAHE = .035, LAHKUB = .55;   // word turn-in, turn-out, stagger; out starts P − LAHKUB
  const params = new URLSearchParams(location.search);
  const KAADER = params.has("kaader") ? parseFloat(params.get("kaader")) : null;
  const vaikne = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kast = document.querySelector("[data-flip-kast]");
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const sisse = (u) => 1 - Math.pow(1 - u, 3), valja = (u) => u * u;
  const T_LOPP = READ.length * P + .45, LOPP_KESTUS = .9;   // the line starts after the last saying has gone

  // every saying is a line of word spans, stacked in one grid cell
  // the sayings are decoration for screen readers; the closing line is the text they read (opacity only, never hidden)
  kast.textContent = "";
  const read = READ.map((tekst) => {
    const rida = document.createElement("span"); rida.className = "flip-rida"; rida.setAttribute("aria-hidden", "true");
    const sonad = tekst.split(" ").map((s, k, a) => {
      const el = document.createElement("span"); el.className = "flip-sona"; el.textContent = s;
      rida.appendChild(el); if (k < a.length - 1) rida.appendChild(document.createTextNode(" "));
      return el;
    });
    kast.appendChild(rida);
    return { rida, sonad };
  });
  const lopp = document.createElement("span"); lopp.className = "flip-rida flip-lopp"; lopp.textContent = LOPP;
  kast.appendChild(lopp);

  let naha = -1;
  function nahtav(i) {   // which saying is up; read.length = none (the closing line's turn)
    if (naha === i) return;
    read.forEach((r, j) => { r.rida.style.visibility = j === i ? "visible" : "hidden"; }); naha = i;
  }
  function joonista(t) {
    if (t >= READ.length * P) {
      nahtav(read.length);
      const v = clamp((t - T_LOPP) / LOPP_KESTUS), e = sisse(v);
      lopp.style.opacity = e.toFixed(3);
      lopp.style.transform = e < 1 ? `translateY(${((1 - e) * 10).toFixed(2)}px)` : "";
      return v < 1 ? 0 : -1;   // -1 = done, stop drawing
    }
    lopp.style.opacity = 0;
    const i = Math.floor(t / P), u = t - i * P;
    nahtav(i);
    let liigub = false;
    read[i].sonad.forEach((el, k) => {
      const a = clamp((u - k * VAHE) / SISSE), b = clamp((u - (P - LAHKUB) - k * VAHE) / VALJA);
      const nurk = b > 0 ? 90 * valja(b) : -90 * (1 - sisse(a));
      if ((a > 0 && a < 1) || (b > 0 && b < 1) || (u < k * VAHE)) liigub = true;
      el.style.transform = nurk ? `rotateX(${nurk.toFixed(1)}deg)` : "";
      el.style.opacity = Math.abs(nurk) > 89 ? 0 : 1;
    });
    return liigub ? 0 : (u < P - LAHKUB ? P - LAHKUB - u : 0);   // seconds until the next flip (0 = keep drawing)
  }

  if (vaikne) { joonista(T_LOPP + LOPP_KESTUS); return; }
  if (KAADER !== null) { joonista(KAADER); return; }
  const t0 = performance.now();
  const samm = () => {
    const oota = joonista((performance.now() - t0) / 1000);
    if (oota < 0) return;
    if (oota > .02) setTimeout(() => requestAnimationFrame(samm), oota * 1000 - 10); else requestAnimationFrame(samm);
  };
  requestAnimationFrame(samm);
})();
