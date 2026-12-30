"""Site model v0 parameters for Cantharellus cibarius (harilik kukeseen).

Expert-knowledge hypotheses only - user's own finds are NOT used here (validation later).
All scores are 0..1, 1 = optimal.
"""

# Host tree suitability by species (metsaregister puuliik_kood).
# Best: pine-dominated mixed forest with scattered spruce and/or birch (more host roots, dappled
# light). Pure pine very good; pure spruce weaker (dark, needle litter, poor ground vegetation).
PUULIIK = {
    "MA": 0.95, "KU": 0.75, "KS": 0.70, "TA": 0.60, "LH": 0.50, "HB": 0.40,
    "NU": 0.50, "TS": 0.50, "SD": 0.60, "PN": 0.30, "SA": 0.20, "VA": 0.20,
    "JA": 0.20, "LV": 0.20, "LM": 0.15, "RE": 0.10, "PP": 0.20,
}
PUULIIK_MUU = 0.20
SEGU_BOONUS = 0.10        # >= 2 host species (score >= 0.6) each >= SEGU_MIN %
SEGU_MIN = 10             # "scattered" admixture is enough
TEINE_RINNE_KAAL = 0.3    # weight of the 2nd storey relative to the 1st

# Forest site type (kasvukoht_kood): (suitability, water regime class)
# Water regime: 1 dry, 2 fresh, 3 moist, 4 wet (paludified / mire), 5 drained peat
KASVUKOHT = {
    # dry, poor - lichen (Cladonia) and heather heaths too dry and sun-exposed; cowberry heath best
    "SM": (0.45, 1), "KN": (0.50, 1), "PH": (1.00, 1), "LL": (0.50, 1),
    # fresh, mesotrophic - optimum
    "MS": (1.00, 2), "JP": (0.95, 2), "JM": (0.80, 2), "KL": (0.45, 2),
    # fresh, fertile - lush herb layer, more nitrogen
    "JK": (0.50, 2), "SL": (0.40, 2), "ND": (0.25, 2), "LU": (0.35, 2), "MP": (0.40, 2),
    # moist mineral
    "KM": (0.60, 3), "SN": (0.30, 3), "KR": (0.35, 3), "SJ": (0.20, 3),
    "OS": (0.15, 3), "TR": (0.15, 3), "AN": (0.15, 3), "TA": (0.10, 3),
    # drained peat
    "MO": (0.45, 5), "JO": (0.30, 5), "TP": (0.20, 5),
    # mires and swamp forests
    "LD": (0.05, 4), "MD": (0.05, 4), "SS": (0.05, 4), "RB": (0.02, 4),
}
KASVUKOHT_PUUDUB = (0.40, 2)

# Stand age (years) -> score. Chanterelles start fruiting in 20-30 y pine stands, but the
# mycelium network needs decades to become productive: full score from 40 y.
VANUS = [(0, 0.0), (15, 0.0), (40, 1.0), (120, 1.0), (180, 0.7), (300, 0.7)]

# Canopy cover (fraction > 5 m in 30 m window), split in two:
#   VALGUS  limiting: no trees (clearcut, open land) -> near zero
#   TIHEDUS preference: medium cover best, very dense somewhat worse
VALGUS = [(0.0, 0.05), (0.15, 0.05), (0.40, 1.0), (1.0, 1.0)]
TIHEDUS = [(0.0, 1.0), (0.80, 1.0), (1.0, 0.75)]

# Topographic wetness index -> score (micro-moisture); very wet hollows are poor
# ridges and slopes are as good as any: 31 % of 242 public finds stand below 6.5, 7 % of the forest
# does (22.12.2026; the first curve took a third off there); hollows and ditch bottoms are poor
TWI = [(0, 1.0), (8.5, 1.0), (10.0, 0.8), (11.0, 0.55), (30, 0.45)]

# Forest continuity: share of land with trees (> 5 m, cover > 0.3) within SIDUSUS_RAADIUS.
# Large continuous forest keeps a stable microclimate; small patches by fields and roads dry out.
SIDUSUS_RAADIUS = 300    # m
SIDUSUS = [(0.0, 0.5), (0.25, 0.5), (0.75, 1.0), (1.0, 1.0)]

# Ecotone: distance (m) from a mire / peat area. Mineral forest next to a mire keeps air humidity
# (night fog) while roots still get oxygen. Wet areas = mire site types (regime 4) + peat soils.
OKOTOON = [(0, 0.8), (20, 1.0), (200, 1.0), (400, 0.7), (100000, 0.7)]
TWI_MARJEM = 12.5   # above: water regime one class wetter
TWI_KUIVEM = 5.5    # below: one class drier

# Soil texture of the fine earth (mullakaart Lihtloimis): well-drained is best.
# l liiv, sl saviliiv, ls liivsavi, s savi, t turvas
LOIMIS = {"l": 1.00, "pl": 1.00, "sl": 0.90, "plsl": 0.90, "tsl": 0.85, "tpl": 0.95,
          "ls": 0.65, "tls": 0.60, "s": 0.35, "t": 0.30}
LOIMIS_MUU = 0.60
KARBONAATNE_KORES = 0.85   # v, r, k, p, pk, lu, + in texture formula -> less acidic

# Soil name (Sif1) -> wetness and acidity scores
MULD_TURVAS = 0.10         # M, S, R ... peat soils
MULD_GLEI = 0.35           # G* gleimullad
MULD_GLEISTUNUD_G = 0.50   # LG, LkG, LPG ... gley variants
MULD_GLEISTUNUD = 0.75     # ...g
MULD_NORK_GLEI = 0.90      # ...(g)
MULD_HAPE = {"K": 0.60, "KI": 0.85, "L": 1.00, "E": 0.95, "G": 0.85, "D": 0.85, "A": 0.70}
# soil score = wetness^a x texture^b x acidity^c (wetness matters most)
MULD_ASTMED = {"niiskus": 0.45, "loimis": 0.35, "hape": 0.20}

# ================= Mushroom time (Aeg) v2, 22.12.2026 =================
# Learned from public finds, not from expert thresholds: 876 dated chanterelle finds of 2018-2026
# (GBIF: Estonia, southern Finland, northern Latvia) against the days people were out observing.
# The first model (primordia starting after wetting, 170 degree days of ripening, pickable for 14
# days) had no skill on them: 45 % of the Estonian finds fell on days it called empty, and in the
# dry summers most of July-September was empty. Two things did carry over to years and regions left
# out of the fit: the season itself, and rain of the last 30 days against the normal of the place.
# The user's own finds were NOT used; they stay the independent check (kontroll.py).
#   Aeg = AEG_TIPP x season(day of year) x rain factor x frost factor
#   rain factor = exp(VIHM_KORDAJA x sensitivity x (sqrt(mm of 30 days) - sqrt(normal)))

# Season: day of year -> share of the peak. Finds per observation, geometric mean of two effort
# measures (all nature observations; other fungi), because each is biased the other way in autumn.
# The first half of June is tapered by hand (few finds). The end (29.12.2026): the curve used to stop
# at 30 November, by hand, and the map was empty while people still found chanterelles. In mild
# weather finds per observation stay in November and December at about the September level (25 finds
# in December, few but in most years); winter finds are reported more eagerly and are old and
# scattered, so the curve is set clearly lower than that. What ends the season is frost (KYLM_*).
HOOAEG = [(152, 0.0), (166, 0.22), (180, 0.83), (194, 1.0), (208, 0.95), (222, 0.84), (236, 0.78),
          (264, 0.76), (278, 0.70), (292, 0.62), (306, 0.50), (320, 0.45), (334, 0.40), (349, 0.35),
          (365, 0.30), (366, 0.30)]
HOOAEG = [(1, 0.30), (15, 0.15), (31, 0.0)] + HOOAEG      # the tail runs over the new year
# Frost: sum of daily mean temperatures below 0 (degree days). Finds per observation do not change
# up to about 10 in the last 10 days and nearly stop at 20; after a thaw they come back, until the
# whole winter's sum (from 1 June, so spring frost never touches the new season) passes about 50 (none of 25 December finds lay above 30).
KYLM_AKEN = 10
KYLM = [(10, 1.0), (20, 0.1)]
KYLM_TALV = [(35, 1.0), (60, 0.1)]
AEG_TIPP = 0.68           # Aeg of a normal year's peak: "hea"; "väga hea" needs more rain than usual

VIHM_AKEN = 30            # days of rain
VIHM_KORDAJA = 0.15       # per sqrt(mm); the best range in the left-out years was 0.10-0.20
VIHM_PIIRID = (0.4, 1.5)  # the factor stays within this range
# normal sqrt(mm) of VIHM_AKEN days in the reference climate by day of year (ERA5 2018-2026); the
# rain of every place is scaled into that climate first (kohanda), so a dry coast is not always dry
VIHM_NORM = [(1, 7.0), (152, 6.6), (166, 7.1), (180, 8.0), (194, 8.5), (208, 8.7), (236, 8.6), (250, 8.5),
             (264, 8.1), (278, 7.8), (292, 7.7), (306, 7.5), (320, 7.3), (334, 6.9), (366, 7.0)]

# Water regime classes. tundlikkus: how strongly rain changes the mushroom time (expert estimate:
# sand dries fast, sites with groundwater hardly). kp, pohi, tous: soil water bucket, shown on the
# place card only (plant-available water mm, groundwater floor share, daily rise towards the floor).
VEEREZIIM = {
    1: dict(nimi="kuiv", tundlikkus=1.25, kp=45, pohi=0.00, tous=0.00),
    2: dict(nimi="värske", tundlikkus=1.00, kp=80, pohi=0.15, tous=0.02),
    3: dict(nimi="niiske", tundlikkus=0.80, kp=110, pohi=0.40, tous=0.05),
    4: dict(nimi="märg", tundlikkus=0.40, kp=140, pohi=0.70, tous=0.10),
    5: dict(nimi="kuivendatud turvas", tundlikkus=0.70, kp=120, pohi=0.35, tous=0.04),
}
VAHETUS = 0.20          # canopy interception: share of daily rain ...
VAHETUS_MAX = 2.5       # ... up to this many mm/day
KC = 0.85               # forest-floor evapotranspiration = KC * ET0 * stress
KC_STRESS = 0.5         # below this relative storage, evapotranspiration declines linearly

# Suitability = limiting factors (multiplied) x forest points. Forest points are additive: each
# factor gives at most its weight in points (weights sum to 1 = 100 points), easy to explain.
# Limiting: without a host tree of fruiting age under some canopy there are no chanterelles,
# however good the soil. Exponent < 1 softens the host score (spruce 0.75 -> 0.81).
PIIRAVAD = {
    "puuliik": 0.75,
    "vanus": 1.0,
    "valgus": 1.0,
}
KAALUD = {
    "kasvukoht": 0.36,
    "muld": 0.24,
    "mikroniiskus": 0.12,
    "okotoon": 0.10,
    "sidusus": 0.09,
    "tihedus": 0.09,
}

# ================= Map classes =================
# A class needs both a good forest and a good mushroom time, each judged in steps, so a small
# day-to-day change of the fruiting index does not repaint the map. Steps (lower bounds):
KLASS_KOHT = [0.85, 0.80, 0.65, 0.50]   # forest: suurepärane (~3 % of forest), väga hea (~6 %), hea, keskmine
KLASS_AEG = [0.70, 0.50, 0.30, 0.15]    # mushroom time: väga hea (wetter than usual in season), hea, keskmine, vähe
# map class from the step sum forest + time (0-based): 0-1 hüüfiline (best), 2 väga hea, 3 hea,
# more = not drawn. Hüüfiline needs the top step of one and at least the second step of the other.
# "Head metsad" (forest only): forest step 0 hüüfiline, 1 väga hea, 2 hea mets.

# ---------- local climate (all of Estonia) ----------
# "Much rain" depends on the place: rain and ET0 are scaled by the ratio of their May-September
# normals (reference = test sheet, Põlvamaa / local). A normal year anywhere then looks like a normal
# year on the test sheet, a dry one dry. (kliima.json also holds temperature shifts; not used in v2.)
KLIIMA_VIIDE = "5825_2725"          # ERA5 node of the test sheet: its climate is the reference
KLIIMA_VIIDE_MAA = "582271"         # ERA5-Land node of the test sheet (temperature reference)
KLIIMA_AASTAD = (2017, 2026)        # normals from these summers (2026 from the daily download)
KLIIMA_KUUD = (5, 9)                # May..September
KLIIMA_PIIRID = (0.6, 1.6)          # scaling factors kept within this range
