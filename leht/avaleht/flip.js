// hüüf landing (6.12.2026): forest sayings take turns under the logo. A saying holds still, then its words
// tip away one after another and the next one's words turn in. Runs as a loop; between flips nothing is drawn
// (a timer waits for the next flip). One timeline function of t, so ?kaader=SECONDS freezes any frame.
"use strict";
(() => {
  // picker talk, written for hüüf (not quotes of real people); neighbours sometimes contradict each other on purpose
  const READ = [
    "Pärast äikest tulevad kohe.", "Mul on suvila taga iga aasta olnud.", "Liiga kuiv, seeni pole.",
    "Kukeseen kasvab ainult männiku all.", "Kukeseen tahab kaske, männiga pole tal midagi teha.",
    "Kui jaanipäeval sajab, tuleb hea seeneaasta.", "Nüüd on liiga märg, kõik mädaneb.", "Seenekohtadest ei räägita.",
    "Täiskuu ajal ei kasva midagi.", "Eile oli seal veel täis.", "Võrumaal on juba ammu.", "Sel nädalal on veel vara.",
    "Sõitsin 80 km ja tõin poole ämbri.", "Turul müüvad, järelikult kuskil on.", "Vanaema teadis kohti. Mina enam ei tea.",
  ].map((r) => `„${r}“`);
  const P = 2.6;              // one saying, s
  const SISSE = .34, VALJA = .2, VAHE = .035, LAHKUB = .55;   // word turn-in, turn-out, stagger; out starts P − LAHKUB
  const params = new URLSearchParams(location.search);
  const KAADER = params.has("kaader") ? parseFloat(params.get("kaader")) : null;
  const vaikne = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kast = document.querySelector("[data-flip-kast]");
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const sisse = (u) => 1 - Math.pow(1 - u, 3), valja = (u) => u * u;

  // every saying is a line of word spans, stacked in one grid cell
  kast.textContent = "";
  const read = READ.map((tekst) => {
    const rida = document.createElement("span"); rida.className = "flip-rida";
    const sonad = tekst.split(" ").map((s, k, a) => {
      const el = document.createElement("span"); el.className = "flip-sona"; el.textContent = s;
      rida.appendChild(el); if (k < a.length - 1) rida.appendChild(document.createTextNode(" "));
      return el;
    });
    kast.appendChild(rida);
    return { rida, sonad };
  });

  let naha = -1;
  function joonista(t) {
    const i = Math.floor(t / P) % read.length, u = t - Math.floor(t / P) * P;
    if (naha !== i) { read.forEach((r, j) => { r.rida.style.visibility = j === i ? "visible" : "hidden"; r.rida.setAttribute("aria-hidden", j === i ? "false" : "true"); }); naha = i; }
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

  if (vaikne) { joonista(1.5); return; }
  if (KAADER !== null) { joonista(KAADER); return; }
  const t0 = performance.now();
  const samm = () => {
    const oota = joonista((performance.now() - t0) / 1000);
    if (oota > .02) setTimeout(() => requestAnimationFrame(samm), oota * 1000 - 10); else requestAnimationFrame(samm);
  };
  requestAnimationFrame(samm);
})();
