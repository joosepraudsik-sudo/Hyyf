"""Check the map against the user's own finds and empty trips (validation only - never used to set
parameters).

Reads exactly what the page shows, so the check can not drift from the map: S_c of the 50 m cells
(leht/andmed/eesti/kaart/), the class bounds of indeks.json.gz and the fruiting index of the four
weather nodes around the place, with the local climate mapping (valjund/eesti/viljumine.csv.gz).

Input: andmed/leiud/leiud.csv (id, lat, lon, kuupaev, tulemus 0..3, kirjeldus); kept out of git.
For every trip: Koht, Aeg and class at the point and at the best cell within 200 m (GPS point vs. the
walked area), and Koht as a rank among all forest of Estonia (0.98 = better than 98 % of it).
Output: valjund/kontroll/kontroll_leiud.csv and a table on screen. Coordinates are not printed.

Run after eksport_eesti.py / ilmavork.py viljumine: uv run python -I skriptid/kontroll.py
"""
import gzip
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from pyproj import Transformer

BASE = Path(__file__).resolve().parent.parent
LEIUD = BASE / "andmed" / "leiud" / "leiud.csv"
EESTI = BASE / "leht" / "andmed" / "eesti"
VILJUMINE = BASE / "valjund" / "eesti" / "viljumine.csv.gz"
OUT = BASE / "valjund" / "kontroll"
OTSING = 4                           # cells of 50 m: best value within 200 m of the point
SUMMA_KLASS = ["hüüfiline", "hüüfiline", "väga hea", "hea"]     # forest step + time step (app.js)
TULEMUS = {0: "ei leidnud", 1: "üksikud", 2: "mõned", 3: "väga hea saak"}
SHEET = 10000


def lehe_nr(x, y):
    """1:20 000 sheet number of an L-EST97 point (CLAUDE.md, kaardilehtede numeratsioon)."""
    return f"{int(y // 1e5) - 59}{int(x // 1e5) - 2}{int(y % 1e5 // SHEET)}{int(x % 1e5 // SHEET)}"


def aste(x, piirid):
    return next((i for i, b in enumerate(piirid) if x >= b), -1)


def klass(koht, aeg, astmed):
    k, a = aste(koht, astmed["koht"]), aste(aeg, astmed["aeg"])
    return SUMMA_KLASS[k + a] if k >= 0 and a >= 0 and k + a < len(SUMMA_KLASS) else "ei näidata"


def solmed(lat, lon, olemas):
    """The four weather nodes around a place with bilinear weights, as the page blends them."""
    i, j = int(lat * 10), int(lon * 10)
    fa, fb = lat * 10 - i, lon * 10 - j
    out = [((i + di) * 1000 + j + dj, (fa if di else 1 - fa) * (fb if dj else 1 - fb)) for di in (0, 1) for dj in (0, 1)]
    out = [(n, w) for n, w in out if n in olemas and w > 0]
    s = sum(w for _, w in out)
    return [(n, w / s) for n, w in out]


def main():
    ix = json.loads(gzip.open(EESTI / "indeks.json.gz").read())
    m, astmed = ix["meta"], ix["meta"]["astmed"]
    varu, lai = m["varu"], m["laius"] + 2 * m["varu"]
    klassid = [int(c) for c in m["klassid"]]
    nk = len(klassid)

    def kaart(leht):
        a = np.frombuffer(gzip.open(EESTI / "kaart" / f"{leht}.bin.gz").read(), np.uint8).reshape(nk + 1, lai, lai)
        return a[:nk] / 255, a[nk] != 255

    # Koht of all forest (all sheets) for the ranks
    sees = slice(varu, -varu)
    osad = []
    for e in ix["lehed"]:
        S, on = kaart(e["id"])
        osad.append(S[:, sees, sees].sum(0)[on[sees, sees]])
    mets = np.sort(np.concatenate(osad))

    leiud = pd.read_csv(LEIUD, encoding="utf-8")
    v = pd.read_csv(VILJUMINE, usecols=["kuupaev", "punkt", "klass", "indeks"])
    v = v[v["kuupaev"].isin(set(leiud["kuupaev"]))].set_index(["kuupaev", "punkt", "klass"])["indeks"]
    olemas = set(v.index.get_level_values("punkt"))
    paevad = set(v.index.get_level_values("kuupaev"))
    lehed = {e["id"] for e in ix["lehed"]}
    to3301 = Transformer.from_crs("EPSG:4326", "EPSG:3301", always_xy=True)

    read = []
    for r in leiud.itertuples():
        rida = {"id": r.id, "kuupaev": r.kuupaev, "tulemus": TULEMUS.get(r.tulemus, r.tulemus), "kirjeldus": r.kirjeldus}
        read.append(rida)
        x, y = to3301.transform(r.lon, r.lat)
        leht = lehe_nr(x, y)
        if leht not in lehed or r.kuupaev not in paevad:
            rida["klass"] = "lehte pole" if leht not in lehed else "ilma pole"
            continue
        S, on = kaart(leht)
        cy, cx = int((SHEET - y % SHEET) // 50) + varu, int(x % SHEET // 50) + varu
        idx = np.array([sum(w * v.get((r.kuupaev, n, c), 0) for n, w in solmed(r.lat, r.lon, olemas)) for c in klassid])

        def hinnang(yy, xx):
            koht = S[:, yy, xx].sum()
            return koht, float(S[:, yy, xx] @ idx / koht) if koht > 0 else 0.0
        umber = [hinnang(yy, xx) for yy in range(cy - OTSING, cy + OTSING + 1) for xx in range(cx - OTSING, cx + OTSING + 1)
                 if (yy - cy) ** 2 + (xx - cx) ** 2 <= OTSING ** 2 and 0 <= yy < lai and 0 <= xx < lai and on[yy, xx]]
        if on[cy, cx]:
            koht, aeg = hinnang(cy, cx)
            rida.update(koht=koht, metsa_jark=np.searchsorted(mets, koht) / len(mets), aeg=aeg, klass=klass(koht, aeg, astmed))
        else:
            rida["klass"] = "metsa pole kaardil"
        if umber:
            koht, aeg = max(umber, key=lambda q: q[0] * q[1])
            rida.update(koht_200m=koht, aeg_200m=aeg, klass_200m=klass(koht, aeg, astmed))

    df = pd.DataFrame(read)
    OUT.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT / "kontroll_leiud.csv", index=False, encoding="utf-8")
    pd.set_option("display.width", 220, "display.max_columns", 20)
    print(df.drop(columns="kirjeldus").round(2).to_string(index=False))
    print(f"\n{len(df)} käiku: {'liiga vähe, et mudeli kohta midagi tõestada' if len(df) < 30 else 'vaata klasside kaupa, kui tihti leiti'}."
          "\nvaljund/kontroll/kontroll_leiud.csv")


if __name__ == "__main__":
    sys.exit(main())
