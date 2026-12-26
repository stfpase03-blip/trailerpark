# Stil-Bibel (Stylized Realism)

Leicht stilisierte Formen, echtes Licht, glaubwürdige Oberflächen, echte Größen (1 Einheit = 1 Meter).

## Aufbau
| Datei | Aufgabe |
| --- | --- |
| `js/tex.js` | 16 kachelbare Oberflächen, beim Start berechnet (keine Fremdbilder) |
| `js/util.js` `MAT` | Material für alles Gebaute: Rauheit, Metall, Relief, Verwitterung, Fenster mit Innenraum |
| `js/ground.js` | Boden mit weichen Übergängen (Wiese, Erde, Kies, Asphalt, Platten) und eingemalten Kontaktschatten |
| `js/atmo.js` | Licht, Himmel, Umgebungsbild, Dunst je Uhrzeit und Wetter |
| `js/post.js` | Leuchten, ACES-Tonwerte, Farbgebung, Vignette |
| `js/inside.js` | Innenlicht: Lampen, Fenster, Sonnenflecken, Eck- und Möbelschatten |

## Farbpalette (Grundtöne)
- Wiese `#86b944` bis `#93c058`, Wald `#6f9f3c`, Feld `#a98f4a`, Erde `#8a6a42`
- Asphalt `#6d6a68`, Gehweg `#a9a59c`, Kies `#b59a68`
- Fassaden: warme, gebrochene Töne (`TINTS` in `js/city.js`), nie reines Weiß oder Schwarz
- Akzente: Markisen `#a8392f` `#2f6a4a` `#2f4a7a` `#c08a2a`, Licht `#ffce84`

## Texel-Dichte
256 Pixel je Kachel. Kantenlänge je nach Stoff 1 bis 4 m (64 bis 256 Pixel je Meter).
Ziegel 25 × 7 cm, Dielen 14 cm, Verkleidungsbretter 20 cm, Wellblech 15 cm, Gehwegplatten 1,2 m.

## Materialwerte (Rauheit / Metall)
Lack 0,60/0 · Holz 0,70/0 · Stein 0,85/0 · Ziegel 0,90/0 · Putz 0,92/0 · Beton 0,88/0 · Stoff 0,95/0 ·
Wellblech 0,45/0,45 · Autolack 0,24/0,2 · Chrom 0,22/1 · Glas 0,07/0,55 · Asphalt 0,55 bis 1,0, nass bis 0,02.
Metall nur dort, wo wirklich Metall ist.

## Lichtstimmungen (Sonnenstand in `atmo.js`)
| Stimmung | Sonne/Mond | Himmel oben / Horizont |
| --- | --- | --- |
| Nacht | `#8aa6f4`, schwach, kühl | `#04091a` / `#121c38` |
| Blaue Stunde | `#8a7ab8` | `#12204a` / `#46507e` |
| Abendsonne | `#ff9038`, stark | `#40649e` / `#f0a46c` |
| Nachmittag | `#ffd29a` | `#3f7cc8` / `#d4d2c4` |
| Mittag | `#ffefd6` | `#2f6cc0` / `#a9c6de` |

Regen und Nebel entsättigen, dämpfen die Sonne und heben das Himmelslicht.
Nachts entstehen warme Inseln durch vier echte Lichtquellen an den nächsten Laternen; Fernes leuchtet nur.

## Budgets (Stufe Mittel)
Zeichenaufrufe ≤ 350 · Dreiecke ≤ 1,2 Mio. · Texturen ≤ 100.
Stufen: Sparsam ohne Nachbearbeitung und Gras; Mittel/Schön mit Kantenglättung, Gras und Schatten.
Die Automatik verringert zuerst die Auflösung, dann die Stufe.

## Komposition
Vordergrund, Mitte, Ferne. Requisiten in Gruppen (groß, mittel, klein), nie gleichmäßig gestreut; freie Fläche ist Absicht.
Wahrzeichen: Wasserturm, Kirchturm, Funkmast, Silos, Hochhäuser.
