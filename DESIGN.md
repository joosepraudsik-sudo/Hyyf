---
name: hüüf
description: Tasuta kaart, mis näitab iga päev, kus Eesti metsas kukeseen kõige tõenäolisemalt kasvab.
colors:
  kuld-ere: "#E3A019"
  kuld: "#C2850E"
  kuld-hover: "#d4940f"
  kuld-tekst: "#1a1408"
  mets: "#1f4d3a"
  klass-hyyfiline: "#3fbd8c"
  klass-vaga-hea: "#f4c84a"
  klass-hea: "#f4a26a"
  taevas: "#e7eef2"
  taevas-2: "#f4f7f3"
  saade-tekst: "#1b2a20"
  saade-tekst-2: "#4a5a50"
  riba-tekst-2: "#b8d2c4"
  tapp-hall: "#a9b8ad"
  pind: "#ffffff"
  pind-2: "#f3f4f1"
  pind-3: "#e4e7e2"
  kaart-taust: "#eef0ea"
  serv: "#dfe3dc"
  tint: "#1d2420"
  tint-2: "#4a554e"
  tint-3: "#7b857e"
  mets-pehme: "#e6efe9"
  rooste: "#a4432a"
typography:
  eetripealkiri:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.1vw, 46px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.025em"
  riba-rida:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(24px, 3vw, 46px)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  paeva-lause:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(26px, 2.4vw, 38px)"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  body-kaart:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.3
  numbrinaidik:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\""
  sonamark:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    letterSpacing: "-0.01em"
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
  xl: "14px"
  paneel: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  serv-avaleht: "clamp(20px, 3.9vw, 56px)"
components:
  nupp-kuldne:
    backgroundColor: "{colors.kuld}"
    textColor: "{colors.kuld-tekst}"
    typography: "{typography.title}"
    rounded: "{rounded.lg}"
    padding: "16px 30px"
  nupp-kuldne-hover:
    backgroundColor: "{colors.kuld-hover}"
  alumine-riba:
    backgroundColor: "{colors.mets}"
    textColor: "{colors.pind}"
    typography: "{typography.riba-rida}"
    padding: "0 clamp(20px, 3.9vw, 56px)"
    height: "clamp(104px, 14vh, 132px)"
  jata-vahele:
    textColor: "{colors.riba-tekst-2}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  tulp-tana:
    backgroundColor: "{colors.mets}"
    textColor: "{colors.pind}"
    rounded: "{rounded.sm}"
    padding: "2px 7px"
  kaardipaneel:
    backgroundColor: "{colors.pind}"
    textColor: "{colors.tint}"
    rounded: "{rounded.paneel}"
    padding: "12px"
  luliti:
    backgroundColor: "{colors.pind-2}"
    textColor: "{colors.tint-2}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 11px 6px 9px"
  luliti-sees:
    backgroundColor: "{colors.mets}"
    textColor: "{colors.pind}"
  paev-valitud:
    backgroundColor: "{colors.mets}"
    textColor: "{colors.pind}"
    rounded: "{rounded.md}"
  nurganupp:
    backgroundColor: "{colors.pind}"
    textColor: "{colors.tint}"
    rounded: "{rounded.lg}"
    size: "44px"
---

# Design System: hüüf

## Overview

**Creative North Star: "Mulda ja matkakaart"**

hüüfil on kaks pinda ja üks bränd, mõlemad päevavalges. Avaleht on läbilõige männimetsa liivamullast (leedemuld): õhk ja sammal, tume kõdu, hele leetunud liiv, all roosteline kiht. Liivas on hüüfi logo ja nõrk niitide võrk (hüüf = seeneniit). Ainus liikumine: sambla pinnale tõusevad väikesed kuldsed kukeseened, igaüks oma niidi otsas – illustratsioon, igal päeval sama. Kaart on matkarakendus: alati hele, läbipaistmatud valged paneelid õhukese serva ja pehme varjuga. Neid seob kukeseenekuld, Figtree ja logo.

Avalehel on üks hetk ja vähe elemente: lugu (u 6,5 s), siis logo, üks lause, nupp ja tänane lause. Kaart on tihe tööriist: 13–14 px kiri, paneelid servades. Avaleht ei kasuta klassivärve ega täppidest Eesti kaarti.

**Key Characteristics:**
- Avaleht on üks ese seene maailmast: mullaläbilõige, mitte kaardid ega veerud.
- Kuld on kukeseen (märk); avalehe tekst ja nupp on kõdutume `#241d16`.
- Ütlused ei ole ümberlükatud väited, vaid materjal, millest hüüf kasvab.
- Figtree kõigeks; avalehel 500 ütlused, 600 andmenumbrid (tabular) väikese `tint-2` sildiga, 700 nupp.

## Colors

Päevavalge, looduslik palett: kuld ja mets bränd, kolm soojenevat klassivärvi andmetele, avalehel taevakahvatu põhi ja metsroheline riba, kaardil rohekas valge.

### Primary
- **Seenevolt** (`kuld`): avalehe märk ja sambla reale tõusvad seened, põhinupp "Ava kaart", hover `kuld-hover`; kaardil logo seen heledal taustal. Metsrohelisel ribal kandub kuld nupu ja punkti kaudu.
- **Kukeseenekuld** (`kuld-ere`): kaardi logo märk ja kasutaja seenekohtade nööpnõelad.

### Secondary
- **Metsaroheline** (`mets`): avalehe alumine riba, eetripealkiri "Seeneteade", tänase päeva tähe silt tulbareas, sõnamärk päises; kaardil ainus aktsent (sisselülitatud lüliti, valitud päev, markerid).

### Tertiary (seeneklassid)
- **Hüüfiline** (`klass-hyyfiline`), **Väga hea** (`klass-vaga-hea`), **Hea** (`klass-hea`): ainult seeneklasside jaoks – kaardi täide (läbipaistvus 0,45) ja piirjoon, avalehe tänased täpid ja tulpade kihid (alt üles hüüfiline, väga hea, hea), legend mõlemal pinnal.

### Neutral
- **Hommikutaevas** (`taevas`) → **Udune valge** (`taevas-2`): avalehe põhi, vertikaalne üleminek 0 → 70 %; `taevas` on ka `theme-color`.
- **Kuusetume** (`saade-tekst`) ja **Samblahall** (`saade-tekst-2`): avalehe põhikiri ja abikiri (kuupäev, kaardi allkiri, tulpade kuupäevad, märkus).
- **Riba helekiri** (`riba-tekst-2`): rohelisel ribal teisene kiri (allikarida "rahvasuu" / ilma laadimise aeg, "Jäta vahele").
- **Hall mets** (`tapp-hall`): avalehe täpid, kus tänast klassi pole; tugevus tiheduse järgi (läbipaistvus 0,4–1).
- **Paber** (`pind`), `pind-2`, `pind-3`, `kaart-taust`, `serv`: kaardi paneelid, sisemised pinnad, ribad, serv.
- **Kuusetint** (`tint`), `tint-2`, `tint-3`: kaardi tekstitasandid; `mets-pehme` aktiivse menüürea ja ikoonialuse taust.
- **Rooste** (`rooste`): kaardi graafikute põhijoon ja "uued seened tekivad" riba.

### Named Rules
**Kuld on seen.** Kuld tähendab kukeseent või põhitegevust (ava kaart). Avalehel on kulda ainult märk ja tõusvad seened – muuks kaunistuseks seda ei kasutata.
**Klassivärvid on andmed.** `klass-*` värve kasutatakse ainult seeneklasside näitamiseks; nupud, paneelid ja olekud võtavad bränditooni.

## Typography

**Display Font:** Figtree (system-ui)
**Body Font:** Figtree (system-ui)

**Character:** Üks sõbralik, ümarakaarne groteskkiri kõigeks; hierarhia tuleb suurusest ja kaalust (400 / 500 / 600 / 700 / 800), mitte teisest kirjast. Avalehe eetrikiri on 800 tiheda tähevahega nagu teleekraani pealkiri; sõnamärk "hüüf" on Figtree 600 väiketähtedega.

### Hierarchy
- **Eetripealkiri** (800, clamp 30–46 px, 1): avalehe saate nimi "Seeneteade" koos kuldse märgiga (1,25 em) ja selle all kuupäev (600, clamp 16–22 px).
- **Riba rida** (800, clamp 24–46 px, 1,05): alumise riba ütlused jutumärkides ja lõpuks tänane kokkuvõte; `text-wrap: balance`, viimane sõna ja kuldne punkt ei lähe lahku.
- **Päeva lause** (800, clamp 26–38 px, 1,12): prognoosiveeru tänane lause metsrohelises.
- **Title** (700, 18 px): avalehe nupp "Ava kaart" (clamp 17–20 px), prognoosi pealkiri (clamp 17–20 px), kaardi dialoogide pealkirjad.
- **Body** (400, 17 px, 1,5, tabelnumbrid): avalehe põhikiri; märkus ja allkiri 15 px, max u 36em.
- **Body-kaart** (400, 14 px, 1,45): kaardi paneelid ja sahtel; abikiri 12–13,5 px.
- **Label** (600, 13 px): lülitid, sildid, legend; kaardi sahtli jaotiste päised suurtähtedes 11–13 px.
- **Numbrinäidik** (750, 30 px, tabular-nums): klõpsu hinne; tulbarea päevatähed 800, 16 px.

### Named Rules
**Arvud joonduvad.** Iga muutuv arv kasutab `font-variant-numeric: tabular-nums` (avalehel kogu `body`), et päevade sirvimisel kiri ei hüpleks.
**Eetris on 800.** Avalehe ekraanikiri (pealkiri, riba, päeva lause) on Figtree 800 negatiivse tähevahega (−0,025…−0,03 em); abikiri jääb 400–600 peale.

## Layout

Avaleht ("Täna maa peal", 5.12.2026): täisekraan ilma kerimiseta, kaks canvast (maapind, võrk ja logo; tõusvad seened). Kihid: õhk 0–20 % (telefonis 24 %), kõdu kuni 31 % (33 %), leetunud liiv kuni 90 %, roosteline kiht alla. Seened sambla real, logo keskel 50 % kõrgusel (laius kuni 44 % ekraanist, max 620 px; telefonis 80 %), ütlus ja nupp logo all keskel (kuni 620 px), andmenumbrid õhus ühel real (telefonis üks reas, numbrid paremale joondatud), muud teksti ega linke pole (6.12.2026).

Kaart: täisekraanikaart. Vasakul alati lahti valge veerg (316 px, 12 px vahe servast, kogu kõrgus, logo on veeru päis): režiimi lüliti, päev pealkirjana, kokkuvõte, kuukalender päeva seeneaja ribadega, legend, parimad kohad. Paremal üleval ümarad nurganupud (aluskaart, seenekaardi silm, juhend), selgituse sahtel paremal (380 px; avatud sahtliga liiguvad suuminupud vabasse ossa). Telefonis on veerg alumine leht (kinni: režiim, päev, kokkuvõte, valitud nädal; sangaga kuni 88 %), sahtel tuleb selle peale; kaardi nupud lehe kohal (`--paneel`). Sahtli pealkiri on klassi silt (17 px, 700), selle all metsa ja seeneaja aste ja väike hinne – suurt numbrit pole. Puutetundlikul ekraanil nupud ≥ 44 px. Hektareid ekraanil ei näidata.

### Named Rules
**Seened on illustratsioon.** Kõigepealt sajab 2,4 s tagasihoidlikku vihma (õhukesed hallikassinised kaldjooned, ainult õhus), vihma lõpus tõusevad seened peredena (laual 3 peret / 9 seent, telefonis 2 / 5; iga pere ühest niidist): kergelt pealtvaates viltu lainelise servaga lehter, ovaalne avaus tumedama lohuga (#d9a12a pealt, #b47a0b lohk), voldid jalale, jalg aheneb, ees paar samblavart; noored kumerad nupud; mitte logo märk (8.12.2026). Prognoos seda ei muuda. Nupp on kohe nähtav. Logo all vahelduvad 9 korilaste ütlust (Figtree 500, `--tint-2`, jutumärkides, sõnad pöörduvad ükshaaval) ühe korra; siis tuleb nende kohale ja jääb rida "Kukeseen ei tea vanarahva tarkust." – jutumärkideta, Figtree 700, 1,1×, sõnamärgi värv, tervikuna läbipaistvuse ja väikese tõusuga, et see oleks vastus, mitte järgmine ütlus (8.12.2026); millest kaart tehtud on, ütleb eraldi andmenumbrite rida õhus.

## Elevation & Depth

Mõlemad pinnad on läbipaistmatud ja hõredalt kihitatud. Avaleht on lame: sügavust pole, eraldus tuleb värvialadest (taevas vs metsroheline riba) ja kirjast; varje ei kasutata. Kaardil eraldab valgeid paneele aluskaardist õhuke serv ja pehme, madal vari. Klaasi, hägu ega läbipaistvaid paneele ei kasutata (kaardi stiilifailis on vana "liquid glass" kiht, mis on üle kirjutatud).

### Shadow Vocabulary
- **Kaardipaneel** (`0 2px 10px rgba(20,32,26,.10), 0 1px 2px rgba(20,32,26,.06)`): kõik kaardi hõljuvad paneelid, nupud ja dialoogid. Avalehel varje pole.

## Shapes

Kergelt ümarad nurgad astmestikus 6 / 10 / 12 / 14 / 16 px: väikesed sildid ja tänase päeva märk 6, lülitid, päevad ja "Jäta vahele" 10, nupud ja logo 12, kaardi paneelid ja dialoogid 16. Tulbad on ülevalt 6 px ümarad, all 2 px alusjoon (`mets` 25 %). Telefoni sahtel 26 px ülanurkadega. Servad 1 px (`serv`). Ainsad ringid on andmemärgid: avalehe täpid ja legend, parimate kohtade numbrid, klõpsu täpp. Seen on lainelise äärega lehter (sama kuju märgis ja morfi lõpus).

## Components

### Buttons
- **Põhinupp** "Ava kaart" (avaleht): kõdutume `#241d16`, hele kiri 700, 6 px nurgad, 14 × 34 px; hover `#3c3026`; fookus 2 px kuldne rõngas.
- **Nurganupp** (kaart): 44 px ruut 12 px nurkadega, valge, hover `pind-2`.
- **Fookus:** kaardil ja avalehe taevapõhjal 2 px metsaroheline (avalehel 4 px vahe); avalehe rohelisel ribal 2 px valge, 4 px vahe.

### Chips
- **Lüliti** (kaart): `pind-2`, `tint-2` kiri, ikoon + silt; sees metsaroheline valge kirjaga.
- **Legend** (avaleht): 0,8 em klassivärvi ring + nimi 15 px `saade-tekst-2`; kaardil legendi lapp 12 px, 4 px nurgad.

### Cards / Containers
- **Kaardipaneel:** valge, 16 px nurgad, `serv` serv, kaardipaneeli vari, sisu 12–16 px.
- **Näitaja** (sahtlis): `pind-2`, 12 px nurgad, serv puudub.
- Avalehel konteinereid pole: kaart, prognoos ja riba seisavad otse taustal.

### Navigation
- **Päevarida** (kaart): päevad 10 px nurkadega, nädalapäev väiketähtedega (12 px, telefonis 11,5), valitud päev metsarohelisel; prognoosipäevad kergema kaaluga, alates 6. prognoosipäevast tuhmim number (ebakindel), kuu nimi esimesel päeval ja kuuvahetusel. Ükski kaardi kiri pole alla 11,5 px.
- **Kuukalender** (kaart): kalendrimenüüs oma kuuruudustik esmaspäevast, tänane päev metsrohelise rõngaga, valitud päev metsrohelisel; brauseri kuupäevavälja ei kasutata (näitas võõrast lokaati).
- **Astmeriba** (sahtel): neutraalne metsroheline skaala `#e4e7e2` → `#1f4d3a`; klassivärve astmeribas ei kasutata.
- **Sõnamärk** (avaleht): päise paremas servas metsrohelise "hüüf" link kaardile.

### Seened sambla real (signature, avaleht)
Vasakult paremale, 0,11 s vahega: niit kasvab liivast läbi kõdu pinnale (0,7 s), siis tõuseb kukeseen (logo märk, 24–36 px, kerge kalle, 0,5 s väikese ülehüppega). Kokku alla 3 s, korraga liigub üks asi. Reduced motion: kohe lõpp.

## Do's and Don'ts

### Do:
- **Do** kasuta kulda (`kuld`) ainult märgi, pinnale tõusvate seente ja põhitegevuse jaoks, nupul tumeda kirjaga (`kuld-tekst`).
- **Do** hoia mõlemad pinnad heledana: avaleht taevakahvatu (`taevas` → `taevas-2`) metsrohelise ribaga, kaart valgete läbipaistmatute paneelidega, 1 px serv, pehme vari, aktsent `mets`.
- **Do** näita seeneklasse ainult kolme klassivärviga ja samas järjekorras: hüüfiline, väga hea, hea.
- **Do** kasuta avalehe ekraanikirjaks Figtree 800 ja igal arvul tabelnumbreid.
- **Do** näita reduced motion korral kohe lõpuseisu; "Ava kaart" peab olema klikitav kogu animatsiooni ajal.
- **Do** hoia nurgad astmestikus 6–16 px.

### Don't:
- **Don't** tee kaardile tumedat teemat.
- **Don't** pane avalehele kaardiplokke, varje ega dekoratiivseid kujundeid – kujund on andmed.
- **Don't** kasuta pillikujulisi nuppe ega klaasi/hägu paneele.
- **Don't** kasuta klassivärve nuppude, olekute või kaunistuse jaoks.
- **Don't** kasuta hallkaarti ega Positroni aluskaardina – liiga hall ja steriilne.
