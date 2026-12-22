"""Small daily data for the landing page (leht/index.html): Estonia as dots of good forest and the
map's three classes per dot for every day of the season, plus hectares per class per day.

Reads only the site's own files in leht/andmed/eesti/ (indeks.json.gz, ylevaade.bin.gz, ilm.json.gz,
ilm.bin.gz), so it runs in the daily workflow right after `eksport_eesti.py --ainult-ilm`.

  avaleht.json.gz   dates, grid geometry, hectares per day and class (hüüfiline, väga hea, hea)
  avaleht.bin.gz    uint8 forest density per dot (W*H), then per day 2 bits per dot: 0..2 class, 3 none

The class of an overview cell follows the map (app.js): Koht = sum of S_c, Aeg = suitability-weighted
fruiting index of the cell's weather node (nearest node, not the map's bilinear blend), class =
SUMMA_KLASS[step(Koht) + step(Aeg)]. A dot is a K x K block of overview cells and takes the best class
any of its cells has: on a 2 km dot the map's share rule (KOOND_OSA in app.js) would hide most of a
modest day.

Run: uv run python -I skriptid/avaleht.py
"""
import gzip
import json
import sys
from pathlib import Path

import numpy as np

EESTI = Path(__file__).resolve().parent.parent / "leht" / "andmed" / "eesti"
K = 8                                   # overview cells (500 m Web Mercator) per dot: ~2 km on the ground
SUMMA_KLASS = [0, 0, 1, 2]              # as in app.js
KOOND_OSA = [0, 0, 0]                  # a dot shows the best class anywhere in its ~2 km square


def lae(nimi):
    return gzip.open(EESTI / nimi).read()


def aste(x, piirid):
    """index of the first step x reaches, -1 below all (app.js aste)"""
    out = np.full(x.shape, -1, np.int8)
    for i in reversed(range(len(piirid))):
        out[x >= piirid[i]] = i
    return out


def main():
    ix = json.loads(lae("indeks.json.gz"))
    v = json.loads(lae("ilm.json.gz"))
    Y, A = ix["ylevaade"], ix["meta"]["astmed"]
    W, H, n = Y["laius"], Y["korgus"], Y["laius"] * Y["korgus"]
    nk = len(v["klassid"])
    yle = np.frombuffer(lae("ylevaade.bin.gz"), np.uint8)
    rakke = yle[:n].astype(np.float32)
    solm = np.frombuffer(yle[n:3 * n].tobytes(), "<u2")
    astmed = yle[3 * n:].reshape(-1, nk + 1, n).astype(np.float32)          # per forest step: S_c ..., count
    S = (astmed[:, :nk] * astmed[:, nk:]).sum(0) / np.maximum(astmed[:, nk].sum(0), 1) / 255

    on = (rakke > 0) & (solm != 65535)
    cells = np.nonzero(on)[0]
    Sc, koht, nd = S[:, cells], S[:, cells].sum(0), solm[cells].astype(np.int64)
    k_aste = aste(koht, A["koht"])

    D, P, F = len(v["kuupaevad"]), len(v["ilmapunktid"]), len(v["valjad"])
    aeg = np.frombuffer(lae("ilm.bin.gz"), np.uint8).reshape(F, P, nk, D).transpose(3, 1, 2, 0)
    fi = v["valjad"].index("indeks")

    Wd, Hd = -(-W // K), -(-H // K)
    by, bx = divmod(cells, W)
    blk = (by // K) * Wd + bx // K
    tihedus = np.bincount(blk, weights=rakke[cells], minlength=Wd * Hd)
    tihedus = np.round(255 * np.sqrt(tihedus / tihedus.max())).astype(np.uint8)

    ha, tasandid = [], []
    for d in range(D):
        ind = aeg[d, nd, :, fi].T.astype(np.float32) / 255          # (classes, cells)
        a = np.where(koht > 0, (Sc * ind).sum(0) / np.maximum(koht, 1e-9), 0)
        s = k_aste.astype(np.int16) + aste(a, A["aeg"])
        kl = np.where((k_aste < 0) | (aste(a, A["aeg"]) < 0) | (s >= len(SUMMA_KLASS)), -1,
                      np.take(SUMMA_KLASS, np.clip(s, 0, len(SUMMA_KLASS) - 1)))
        ha.append([round(float(rakke[cells][kl == q].sum()) * 0.25) for q in range(3)])
        # block class: best q with enough cells of class q or better
        tase = np.full(Wd * Hd, 3, np.uint8)
        for q in reversed(range(3)):
            arv = np.bincount(blk[(kl >= 0) & (kl <= q)], minlength=Wd * Hd)
            tase[(arv > 0) & (arv >= KOOND_OSA[q] * K * K)] = q
        tasandid.append(tase)

    t = np.stack(tasandid)                                         # (D, Wd*Hd), values 0..3
    pad = (-t.shape[1]) % 4
    t = np.pad(t, ((0, 0), (0, pad)), constant_values=3).reshape(D, -1, 4)
    packed = (t[..., 0] | t[..., 1] << 2 | t[..., 2] << 4 | t[..., 3] << 6).astype(np.uint8)

    with gzip.open(EESTI / "avaleht.bin.gz", "wb", 9) as f:
        f.write(tihedus.tobytes() + packed.tobytes())
    meta = {
        "laaditud": v["laaditud"], "tana": v["tana"], "kuupaevad": v["kuupaevad"],
        "paeva_allikas": v["paeva_allikas"],
        "laius": Wd, "korgus": Hd, "baite_paevas": packed.shape[1],
        "merc": {"x0": Y["x0"], "y1": Y["y1"], "ruut_m": Y["ruut_m"] * K},
        "ha": ha,
        "markus": "ha = hektarid klassides huufiline, vaga hea, hea; bin: tihedus W*H, siis paevad 2 bitti punkti kohta (3 = pole)",
    }
    with gzip.open(EESTI / "avaleht.json.gz", "wb", 9) as f:
        f.write(json.dumps(meta, separators=(",", ":")).encode())
    tipp = max(range(D), key=lambda d: sum(ha[d]))
    print(f"avaleht: {Wd} x {Hd} punkti, {D} päeva, {(EESTI / 'avaleht.bin.gz').stat().st_size // 1024} KB; "
          f"tipp {v['kuupaevad'][tipp]} {sum(ha[tipp])} ha")


if __name__ == "__main__":
    sys.exit(main())
