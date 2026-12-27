# Brixxs ImageGuard

**Zie jij het verschil?** [Doe eerst de blinde vergelijking](https://brixxs.github.io/imageguard/perception/?lang=nl&set=pinpoint&task=match). Kies bij vier foto's welke versie precies overeenkomt met het voorbeeld. Als je de uitvergrotingen al hebt gezien, weet je waar je moet zoeken.

[Open de editor](https://brixxs.github.io/imageguard/prevent/?lang=nl) · [Bekijk de 20 AI-foto’s](https://brixxs.github.io/imageguard/research/prevention/?lang=nl) · [Download de offline versie](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip)

Je wilt een productfoto laten zien en één ontwerpdetail nog even voor jezelf houden. Met ImageGuard vervang je dat stukje vóór publicatie. De editor gebruikt daarvoor de kleuren en het patroon rond je selectie. Wie een screenshot maakt van de gedeelde PNG krijgt de aangepaste versie.

## Wat lukte met Nano Banana 3?

We gaven Gemini in twintig afzonderlijke privégesprekken telkens één screenshot als referentie. De opdracht was steeds om hetzelfde product zo nauwkeurig mogelijk in een showroom te fotograferen. **Alle twintig producten bleven herkenbaar.** Ook de twee subtiele filters lieten de gekozen kenmerken intact.

| Bewerking van de bronfoto | Detail overgenomen bij de controle | Detail overgenomen na bewerking |
|---|---:|---:|
| Fijne textuur verzachten | 4 van 4 | 4 van 4 |
| Contouren verzachten | 2 van 2 | 2 van 2 |
| Een heel embleem vervangen | 2 van 2 | 0 van 2 |
| Eén klein detail vervangen | 4 van 4 | 0 van 4 |

[![Twee nieuwe afbeeldingen van een koffer, met het embleem uitvergroot](prevention.webp)](https://brixxs.github.io/imageguard/research/prevention/?lang=nl)

Bij de kleine details vervingen we 102 tot 333 pixels op een foto van ruim een miljoen pixels. De eerste drie rijen delen controlefoto’s. We kozen de kleine details na de eerste proef en maakten voor de tweede proef vier nieuwe controlefoto’s. Twee AI-beoordelaars bekeken de uitkomsten zonder te weten welke foto welke bewerking had gekregen.

De openbare foto verandert. Een model kan aanvullen wat ontbreekt. Vier fictieve producten en één opdracht leveren geen algemeen succespercentage op. Er zijn nog geen resultaten van menselijke kijkers. [Onderzoeksopzet, alle bestanden en beperkingen](../research/prevention/README.md)

## Zelf een detail achterhouden

1. Open de [editor](https://brixxs.github.io/imageguard/prevent/?lang=nl). Kies bij de voorbeeldradio **Klein detail** en bekijk de loep. Wissel naar **Groot detail** om de doorlopende textuur te bekijken.
2. Open je foto, zet de cirkel ruim om het detail en verfijn de positie in de loep. Kijk ook naar schaduwen en spiegelingen. De editor accepteert PNG, JPEG en WebP zonder transparantie tot 4.194.304 pixels en 4096 pixels per zijde.
3. De editor keert in een controlekopie alle kleuren in de cirkel om. Alleen als beide bewerkingen pixel voor pixel hetzelfde resultaat geven, kun je de PNG downloaden. [Bij 96 vergelijkingen](../research/prevention/EXCLUSION.md) bleef het resultaat gelijk. De controle begint pas nadat de browser het bestand heeft geopend.
4. Houd het origineel privé en deel alleen de gecontroleerde PNG. Als het detail ook uit de rest van de foto af te leiden is en geheim moet blijven, houd dan de foto zelf privé.

Foto’s en antwoorden blijven in je browser. Pak voor offline gebruik de download uit en open `prevent/index.html`. Je kunt de [twee versies met een voorbeeld vergelijken](https://brixxs.github.io/imageguard/perception/?lang=nl&set=pinpoint&task=match) of [aanwijzen welke versie bewerkt is](https://brixxs.github.io/imageguard/perception/?lang=nl&set=pinpoint). Eén persoonlijke score bewijst geen onzichtbaarheid.

## Eerder onderzoek naar herkomst

[Open de studio](https://brixxs.github.io/imageguard/?lang=nl) · [Maak 16 versies](https://brixxs.github.io/imageguard/trace/?lang=nl) · [Bekijk de eerdere AI-proef](https://brixxs.github.io/imageguard/experiment/)

Je publiceert een productfoto op meerdere plekken. Als dezelfde foto later in een nieuwe omgeving verschijnt, kun je dan achterhalen welke versie als voorbeeld diende? ImageGuard onderzoekt die vraag. De studio biedt daarnaast een manier om een belangrijk ontwerpdetail helemaal uit de openbare versie weg te laten.

### Trace lab proberen

1. Open **Trace lab**. Gebruik de radio of kies een eigen foto. Een vierkante, ondoorzichtige PNG is het handigst voor de optionele analyse achteraf.
2. Kies een versienummer. Download de PNG en bewaar de JSON-sleutel apart. De browser bewaart je sleutel niet na verversen. Gebruik één sleutel per foto en leg buiten ImageGuard vast waar je welke versie deelt.
3. Maak een screenshot van de volledige foto, zonder rand. Kies **Herkennen**, laad zo nodig je sleutel en kies het screenshot. Gebruik als controle een screenshot van het origineel.
4. Bij een sterk veranderd beeld kun je het [lokale analyseprogramma](IDENTIFY_COPY.md) gebruiken. Daarvoor heb je ook het origineel nodig. Die analyse is niet ingebouwd in de losse browserdownload.

De studio en Trace lab verwerken foto’s lokaal. De langste zijde wordt zo nodig verkleind tot 2048 pixels. Houd zelf het origineel. Deel alleen wat je echt openbaar wilt maken. Een patroon kan op egale achtergronden zichtbaar zijn. Het is na te maken of te verwijderen.

### Welke versies werden herkend?

- Bij **23 van 26** bestanden wees de browser het juiste versienummer aan na een screenshot. Bij drie bestanden kwam er geen uitsluitsel. Dezelfde aantallen bleven over na JPEG-compressie en na verkleining. [Meetgegevens](../tests/EDITION_TESTS.md)
- Bij de vier nieuwe beelden op basis van gemarkeerde screenshots vond de browser **geen** versies terug. Met het origineel herkende het lokale analyseprogramma er **drie**. De schoen bleef onder de grens. Geen van de vier ongemarkeerde tegenproeven kreeg een nummer. [Alle acht beeldparen](../research/editions/README.md)
- De subtiele textuur hield het kopiëren niet tegen. Alleen de zichtbare afscherming hield het geteste sterretje in twee proeven uit beeld. De rest van de radio bleef herkenbaar. [Eerste veertien proeven](../research/RESULTATEN.md)

Je kunt ook een groter gebied afschermen in de studio. Plaats de afdekking ruim om het detail en controleer de statische PNG of HTML. De interactieve HTML bevat twee toestanden die iemand kan combineren. [Privacyproef](PRIVACY.md)

Dit is een klein onderzoek met fictieve producten en één beeldgenerator. Er is geen garantie tegen kopiëren. Een match bewijst geen auteursrecht, identiteit of misbruik. [Bronnen en verwante projecten](PRIOR_ART.md) · [Engelse handleiding](../README.md)
