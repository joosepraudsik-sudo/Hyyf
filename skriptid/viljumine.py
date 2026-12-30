"""Mushroom time of harilik kukeseen from the season, the rain of the last 30 days and frost.

For every weather point and water regime class: the season curve learned from public finds, the
rain factor (30 days against the normal of the place) and the soil water bucket.
Output: valjund/viljumine_5458.csv (long format, one row per date x point x class).

Run: uv run python -I skriptid/viljumine.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import parameetrid as P  # noqa: E402
from lae_testala import ILMAPUNKTID  # noqa: E402

BASE = Path(__file__).resolve().parent.parent
WX = BASE / "andmed" / "testala_5458" / "ilm"
OUT = BASE / "valjund"
POINTS = list(ILMAPUNKTID)


def interp(x, table):
    xs, ys = zip(*table)
    return np.interp(x, xs, ys)


def load_weather(point, wx_dir=WX, era5_point=None, land_point=None):
    """Daily weather: temperature from ERA5-Land, precipitation and ET0 from ERA5
    (era5_point: name of the coarser ERA5 file, default the same point; land_point: ERA5-Land
    file to use where the point itself is sea in ERA5-Land)."""
    def daily(name, pt):
        d = pd.DataFrame(json.loads((wx_dir / f"{name}_{pt}.json").read_text("utf-8"))["daily"])
        return d.set_index(pd.to_datetime(d.pop("time")))
    land, era5 = daily("era5land", land_point or point), daily("era5", era5_point or point)
    wx = pd.DataFrame({
        "t": land["temperature_2m_mean"],
        "tmin": land["temperature_2m_min"],
        "tmuld": land["soil_temperature_0_to_7cm_mean"],
        "p": era5["precipitation_sum"],
        "et0": era5["et0_fao_evapotranspiration"],
    }).dropna()
    wx["allikas"] = "era5"

    # after the end of ERA5: recent model analysis and the forecast
    fc_path = wx_dir / f"prognoos_{point}.json"
    if fc_path.exists():
        fc = json.loads(fc_path.read_text("utf-8"))
        d = pd.DataFrame(fc["daily"])
        d = d.set_index(pd.to_datetime(d.pop("time")))
        h = pd.DataFrame(fc["hourly"])
        h = h.set_index(pd.to_datetime(h.pop("time")))
        recent = pd.DataFrame({
            "t": d["temperature_2m_mean"],
            "tmin": d["temperature_2m_min"],
            "tmuld": h["soil_temperature_6cm"].resample("D").mean(),
            "p": d["precipitation_sum"],
            "et0": d["et0_fao_evapotranspiration"],
        }).dropna()
        recent["allikas"] = np.where(recent.index.date > pd.Timestamp.today().date(), "prognoos", "analuus")
        wx = pd.concat([wx, recent[recent.index > wx.index.max()]])
    return wx


def kohanda(wx, k):
    """Rain and ET0 of a place scaled into the reference climate (parameetrid.KLIIMA_*).
    k: one node of kliima.json. The real values stay in p and et0."""
    wx = wx.copy()
    wx["p_m"] = wx["p"] * k["kP"]
    wx["et0_m"] = wx["et0"] * k["kE"]
    return wx


def water_balance(wx, regime):
    r = P.VEEREZIIM[regime]
    kp, floor = r["kp"], r["pohi"] * r["kp"]
    s, snow = 0.8 * kp, 0.0
    w = np.empty(len(wx))
    rain, et0s = wx.get("p_m", wx["p"]), wx.get("et0_m", wx["et0"])   # local climate mapped (kohanda)
    for i, (t, p, et0) in enumerate(zip(wx["t"].to_numpy(), rain.to_numpy(), et0s.to_numpy())):
        p_net = p - min(P.VAHETUS * p, P.VAHETUS_MAX)
        if t < 0:
            snow += p_net
            p_net = 0.0
        elif snow > 0:
            melt = min(snow, 3.0 * t)
            snow -= melt
            p_net += melt
        aet = P.KC * et0 * min(1.0, s / kp / P.KC_STRESS)
        s = s + p_net - aet
        if s < floor:
            s += r["tous"] * (floor - s)
        s = min(max(s, 0.0), kp)
        w[i] = s / kp
    return w


def frost(wx):
    """Frost factor 1..0.01 from the real daily mean temperature (parameetrid.KYLM*)."""
    cold = (-wx["t"]).clip(lower=0)
    short = cold.rolling(P.KYLM_AKEN, min_periods=1).sum().to_numpy()
    # the winter's sum starts over every 1 June: last winter must not lower the new season
    winter = cold.groupby(wx.index.year - (wx.index.month < 6)).cumsum().to_numpy()
    return interp(short, P.KYLM) * interp(winter, P.KYLM_TALV)


def simulate(wx, regime):
    """Mushroom time of one weather point and water regime class: season x rain of the last 30 days
    against the normal x frost (parameetrid: Aeg v2). w is the soil water, for the place card only."""
    r = P.VEEREZIIM[regime]
    doy = wx.index.dayofyear.to_numpy()
    season = interp(doy, P.HOOAEG)
    p_m = wx.get("p_m", wx["p"])
    aken = dict(window=P.VIHM_AKEN, min_periods=P.VIHM_AKEN)
    rain_m, rain = p_m.rolling(**aken).sum(), wx["p"].rolling(**aken).sum()
    norm = interp(doy, P.VIHM_NORM)
    # days before a full window: no judgement on the rain
    diff = np.nan_to_num(np.sqrt(rain_m.clip(lower=0).to_numpy()) - norm)
    factor = np.clip(np.exp(P.VIHM_KORDAJA * r["tundlikkus"] * diff), *P.VIHM_PIIRID)
    scale = (p_m.sum() / wx["p"].sum()) if wx["p"].sum() > 0 else 1.0     # local mm -> reference mm
    cold = frost(wx)
    return pd.DataFrame({
        "indeks": np.clip(P.AEG_TIPP * season * factor * cold, 0, 1),
        "hooaeg": season, "vihm": factor, "kylm": cold, "w": water_balance(wx, regime),
        # rain of the window and its normal in the place's own mm, for the place card
        "vihm30": rain.fillna(0).to_numpy(), "vihm30_norm": norm ** 2 / scale,
        "sademed": wx["p"].to_numpy(),
    }, index=wx.index)


def main():
    OUT.mkdir(exist_ok=True)
    rows = []
    for point in POINTS:
        wx = load_weather(point)
        for regime in P.VEEREZIIM:
            d = simulate(wx, regime)
            d["allikas"] = wx["allikas"]
            d.insert(0, "klass", regime)
            d.insert(0, "punkt", point)
            rows.append(d)
    out = pd.concat(rows).rename_axis("kuupaev").reset_index()
    out.to_csv(float_format="%.4f", path_or_buf=OUT / "viljumine_5458.csv", index=False)
    print(f"valjund/viljumine_5458.csv: {len(out)} rida")

    c = out[out["punkt"] == "keskel"]
    summer = c[c["kuupaev"].dt.month.between(6, 10)]
    print("\nKeskpunkt, juuni-oktoober: keskmine / maksimum viljumisindeks ja tippkuupaev")
    for (year, regime), g in summer.groupby([summer["kuupaev"].dt.year, "klass"]):
        top = g.loc[g["indeks"].idxmax()]
        print(f"  {year} klass {regime} {P.VEEREZIIM[regime]['nimi']:18s} "
              f"kesk {g['indeks'].mean():.2f}  max {top['indeks']:.2f}  {top['kuupaev']:%d.%m}  "
              f"w kesk {g['w'].mean():.2f}")


if __name__ == "__main__":
    main()
