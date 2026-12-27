# Herkomstsignaal bij een screenshot

**De detector herkende het patroon in de schermafbeelding van de radio op 640 × 640 pixels.** Voor die proef was alleen de afbeelding zichtbaar. Bij een uitsnede waarbij 25% van zowel de breedte als de hoogte verdween, ging het signaal verloren. De proef gaat over het terugvinden van een patroon in een gekopieerd bestand. Een nieuw gegenereerd beeld kan er sterk op lijken en het patroon toch missen.

## Wat de detector meet

[De JavaScript-module](../src/seal.js) past een vast, openbaar patroon met 72 × 72 punten toe op de gehele afbeelding. De posities zijn relatief aan de beeldmaten. Het patroon varieert soepel tussen de punten. Bij sterkte 1,0 veranderde op het ondoorzichtige radiobeeld elk RGB-kanaal maximaal twee niveaus op een schaal van 0 tot 255. De gemeten PSNR bedroeg 43,76 dB. Zichtbaarheid hangt ook af van het onderwerp en de weergave.

De detector heeft geen bronbestand nodig. Hij schaalt de invoer naar 360 × 360 pixels en schat de lokale helderheid uit acht naburige punten. Hij begrenst de afwijking van die schatting tot ±1,35. Dat beperkt de invloed van sterke randen. Vervolgens zoekt hij de beste uitlijning op de ene helft van het rooster. De andere helft dient als afzonderlijke controle van die ene gekozen uitlijning. Dit beperkt de vertekening door het kiezen van de beste uit duizenden uitlijningen. Naburige beeldpunten kunnen onderling samenhangen.

De score is de som van de lokale afwijkingen maal de verwachte tekens, gedeeld door de wortel uit de som van de gekwadrateerde afwijkingen. **Beide deelscores moeten minstens 7 zijn.** Die experimentele grens is geen gekalibreerde kans. De auteurs van de software hebben het patroon openbaar gemaakt. Iedereen kan het aanbrengen. Het identificeert geen maker en bewijst geen eigendom.

## Pilot op 27 december 2026

[Het testscript](../tests/seal.cjs) vergelijkt steeds een gemarkeerde en een ongemarkeerde versie na dezelfde transformatie. De tabel toont de controlescore na uitlijning. De volledige metingen bevatten ook de uitlijnscore en sterkte 0,5.

| Proef op de radio | Zonder signaal | Sterkte 1,0 | Herkend bij sterkte 1,0 |
|---|---:|---:|---|
| PNG, 1024 px | −0,61 | 12,99 | Ja |
| Chrome-screenshot van de foto, 640 px | −0,78 | 13,05 | Ja |
| Verkleind naar 320 px | −1,14 | 12,68 | Ja |
| JPEG, kwaliteit 85 | −0,41 | 12,67 | Ja |
| Verkleind naar 640 px, daarna JPEG 71 | 0,09 | 12,78 | Ja |
| 640 px, verschoven over +8 en −9 pixels | −0,67 | 12,94 | Ja |
| Circa 10% van elke as weggesneden, gecentreerd | 0,71 | 8,82 | Ja |
| Circa 25% van elke as weggesneden, gecentreerd | 1,01 | 0,41 | Nee |

De bewerkingen van één foto vormen geen onafhankelijke steekproef. We hebben de begrenzing en zoekruimte tijdens ontwikkeling op deze voorbeelden bijgesteld. De resultaten kunnen optimistisch zijn.

| Extra synthetische reeks | Valse meldingen op originelen | Herkend na markering |
|---|---:|---:|
| Gekleurde rechthoeken | 0 van 12 | 12 van 12 |
| Typografie | 0 van 12 | 10 van 12 |
| Willekeurige grijsruis | 0 van 12 | 0 van 12 |

Vooral bij sterke textuur kan de natuurlijke variatie het patroon overstemmen. Een negatieve uitslag sluit hergebruik daarom niet uit. Ook rotaties, schermfoto’s met omringende website, doorzichtige pixels en andere browsers verdienen aparte tests.

## Controle met andere beelden na vastzetten van de detector

We hielden de detector en de grens van 7 ongewijzigd en gebruikten daarna alle 26 PNG- en JPEG-bestanden uit de lokale voorbeeldmap van scikit-image 0.26.0. De browser toonde zowel het origineel als de op sterkte 1,0 gemarkeerde tegenhanger op 640 pixels breed, met behoud van de verhoudingen. Playwright maakte van elk van die 52 weergaven een schermafbeelding van alleen de foto. Per schermafbeelding beoordeelden we ook een opnieuw opgeslagen JPEG.

| Test | Signaal aangetroffen bij 26 gemarkeerde beelden | Valse meldingen op 26 originelen |
|---|---:|---:|
| Chrome-screenshot | 21 (80,8%) | 0 |
| Hetzelfde screenshot na JPEG 71 | 20 (76,9%) | 0 |

De detector miste bij beide proeven gras, grind, het microscopische weefselbeeld en beide stereo-opnamen van een motor. Na JPEG miste hij ook de kattenfoto. Dit is een kleine gemengde voorbeeldset met verwante beelden. De aantallen geven geen betrouwbare schatting voor een willekeurige fotocollectie. De test meet uitsluitend signaaldetectie.

Zie [testscript](../tests/seal.holdout.cjs) en [meetgegevens per bronbeeld](../tests/seal.holdout.results.json).

## Lokaal herhalen

Met Node.js, Playwright en lokaal geïnstalleerde Chrome vanaf de projectmap

```sh
node tests/seal.cjs
node tests/seal.holdout.cjs /pad/naar/skimage/data
```

Voeg desgewenst een uitvoerpad voor een nieuw JSON-bestand toe. Het script opent Chrome in een leeg tijdelijk profiel, rendert de eigen radiodemo, maakt een schermafbeelding via Playwright en leest de resulterende PNG opnieuw in. JPEG-kwaliteit verwijst naar de Chrome-canvasencoder. Zie [meetgegevens met browserversie](../tests/seal.results.json). Systeemlettertypen en de gebruikte beeldschaler kunnen de scores beïnvloeden.
