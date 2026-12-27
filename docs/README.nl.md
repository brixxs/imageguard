# Brixxs ImageGuard

[Open de studio](https://brixxs.github.io/imageguard/?lang=nl) · [Maak 16 versies](https://brixxs.github.io/imageguard/trace/?lang=nl) · [Bekijk de AI-proef](https://brixxs.github.io/imageguard/experiment/) · [Download de offline versie](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip)

Je publiceert een productfoto op meerdere plekken. Als dezelfde foto later in een nieuwe omgeving verschijnt, kun je dan achterhalen welke versie als voorbeeld diende? ImageGuard onderzoekt die vraag. De studio biedt daarnaast een manier om een belangrijk ontwerpdetail helemaal uit de openbare versie weg te laten.

## Probeer het zelf

1. Open **Trace lab**. Gebruik de radio of kies een eigen foto. Een vierkante, ondoorzichtige PNG is het handigst voor de optionele analyse achteraf.
2. Kies een versienummer. Download de PNG en bewaar de JSON-sleutel apart. De browser bewaart je sleutel niet na verversen. Gebruik één sleutel per foto en leg buiten ImageGuard vast waar je welke versie deelt.
3. Maak een screenshot van de volledige foto, zonder rand. Kies **Herkennen**, laad zo nodig je sleutel en kies het screenshot. Gebruik als controle een screenshot van het origineel.
4. Bij een sterk veranderd beeld kun je het [lokale analyseprogramma](IDENTIFY_COPY.md) gebruiken. Daarvoor heb je ook het origineel nodig. Die analyse is niet ingebouwd in de losse browserdownload.

De studio en Trace lab verwerken foto’s lokaal. De langste zijde wordt zo nodig verkleind tot 2048 pixels. Houd zelf het origineel. Deel alleen wat je echt openbaar wilt maken. Een patroon kan op egale achtergronden zichtbaar zijn. Het is na te maken of te verwijderen.

## Wat werkte?

- Bij **23 van 26** bestanden wees de browser het juiste versienummer aan na een screenshot. Bij drie bestanden kwam er geen uitsluitsel. Dezelfde aantallen bleven over na JPEG-compressie en na verkleining. [Meetgegevens](../tests/EDITION_TESTS.md)
- Bij de vier nieuwe beelden op basis van gemarkeerde screenshots vond de browser **geen** versies terug. Met het origineel herkende het lokale analyseprogramma er **drie**. De schoen bleef onder de grens. Geen van de vier ongemarkeerde tegenproeven kreeg een nummer. [Alle acht beeldparen](../research/editions/README.md)
- De subtiele textuur hield het kopiëren niet tegen. Alleen de zichtbare afscherming hield het geteste sterretje in twee proeven uit beeld. De rest van de radio bleef herkenbaar. [Eerste veertien proeven](../research/RESULTATEN.md)

Wil je een specifiek detail achterhouden, kies dan afscherming in de studio. Plaats de afdekking ruim om het detail en controleer de statische PNG of HTML. De interactieve HTML bevat twee toestanden die iemand kan combineren. [Privacyproef](PRIVACY.md)

Dit is een klein onderzoek met fictieve producten en één beeldgenerator. Er is geen garantie tegen kopiëren. Een match bewijst geen auteursrecht, identiteit of misbruik. [Bronnen en verwante projecten](PRIOR_ART.md) · [Engelse handleiding](../README.md)
