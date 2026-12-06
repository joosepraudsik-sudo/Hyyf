# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JS without a framework or build step, in `leht/`, deployed to Cloudflare Pages (project `hyyf`, https://hyyf-2fg.pages.dev) by the daily GitHub Actions workflow. The map uses MapLibre GL 4.7.1.

## Users

An ordinary Estonian mushroom picker: goes to the forest a few times a season and wants to know where and when to go today or in the next days. Knows the chanterelle, knows nothing about the model behind the map. Reads Estonian.

## Product Purpose

Hüüf ("hüüf" = hypha, a fungal thread) is a free web map of all of Estonia showing where the common chanterelle (*Cantharellus cibarius*) is most likely to be found today and over the next 10 days. Later more mushrooms and berries on the same framework. Success: the visitor understands within seconds what the map tells them, trusts it enough to plan a trip, and opens the map.

## Positioning

The score is two independent parts multiplied together: **the forest** (Koht, 0–1: tree species, age, light, site type, soil, moisture/TWI, ecotone, forest continuity, from the forest register, soil map and lidar heights, on a 10 m grid) and **the mushroom season** (Aeg: how weather over past weeks has worked in *this kind* of forest: season heat sum and moisture, the push from recent rain, how long fruit bodies last). The same rain acts differently on a dry pine heath and a wet spruce forest, so it is not simply "good forest × rain". Weather is updated every night and the forecast reaches 10 days ahead. Built on expert knowledge, not on reported finds.

## Operating Context

Used at home before a trip (desktop or phone) and in the forest on a phone. The map has two modes: "Seeneaeg" (a chosen day) and "Head metsad" (forests as they would be on the best mushroom day). Three classes: hüüfiline (best), väga hea, hea. Clicking a spot explains the score line by line.

## Capabilities and Constraints

- Whole of Estonia; private forests missing from the forest register are not shown.
- Real detail is the forest stand (1–5 ha) and weather ~2.5–11 km; shown as a ~100 m neighbourhood on a 50 m grid.
- Forecast beyond ~5 days is uncertain.
- Free hosting only (Cloudflare Pages free tier).
- Not validated yet against finds; the user's own finds are reserved for later validation.

## Brand Commitments

- Name "hüüf", written lowercase in the wordmark. Logo files in `assets/logo/` (chanterelle mark `#C2850E`, bright gold `#E3A019`, forest green `#1f4d3a`, Figtree SemiBold 600).
- Language: Estonian.
- The landing page must feel refined and smart; it focuses on the purpose and explains briefly and clearly how the forecast works.

## Evidence on Hand

Real: the map itself, its data sources and licences (Metsaregister CC BY 4.0, Maa- ja Ruumiamet soil map and elevation, Copernicus ERA5/ERA5-Land, Open-Meteo, Keskkonnaagentuur), area figures (forest 22 085 km², 556 map sheets). Absent and not to be fabricated: user counts, testimonials, accuracy claims, validation results.

## Product Principles

1. Clarity first: say what the map shows and how to read it before anything else.
2. Honest uncertainty: a likelihood, not a promise; forecast quality falls with distance.
3. Explain the mechanism briefly: forest × mushroom season, so trust comes from understanding.
4. Free and open: no account, open data sources named.
