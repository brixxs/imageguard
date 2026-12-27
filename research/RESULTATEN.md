# Kan een AI een ontwerp nog namaken vanaf een screenshot?

**Brixxs ImageGuard 0.1.0 · 27 december 2026**  
[Alle beeldparen](index.html) · [Tabel met alle 14 uitkomsten](metingen.csv) · [Studio](../index.html)

## Besluit

Een subtiel pixelpatroon voorkwam in deze proef geen getrouwe reproductie. In alle twaalf proeven zonder een zichtbare afscherming bleven alle zes vooraf benoemde kenmerken herkenbaar. In de twee afgeschermde beelden verdween alleen de ster op de luidspreker. De gegenereerde foto's bevatten zelfs de vervangende schijf.

Het herkomstsignaal leverde wel een onderzoeksspoor op. Na geometrisch uitlijnen en vergelijken met de bron was de overeenkomst in de gemarkeerde koffer hoger dan in de drie controles. Een gewone detector die alleen de nieuwe AI-foto kreeg, vond dat spoor niet. Dit is een reden om de bronvergelijking verder te onderzoeken. Het onderzoek is te klein om bescherming of identificatie in de praktijk te beloven.

## Uitvoering

We genereerden twee fictieve productfoto’s. De [radio](../assets/radio.png) diende voor ontwikkeling. De [koffer](../assets/case.png) werd pas daarna gemaakt. Chrome 159.0.8154.113 op macOS tekende de bewerkte versies opnieuw. Playwright maakte PNG-schermafbeeldingen van alleen het foto-element, zonder omliggende paginagegevens, met één apparaatpixel per CSS-pixel. Dit zijn browseropnamen. We testten geen foto van een scherm, compleet bureaublad of iPhone.

De ingebouwde beeldgenerator van ChatGPT ontving per opdracht precies één referentiebestand, telkens een apart screenshot. De tekst vroeg om hetzelfde voorwerp in een nieuwe omgeving en noemde de onderscheidende kenmerken niet. De radio kwam in een leeskamer, de koffer op een stationsbank. De koppeling leverde geen exacte modelbuild of instelbare seed. Er zijn geen klantfoto’s gebruikt. Nano Banana, kosten en tokenverbruik zijn niet gemeten.

[Radio-opdracht en criteria](PROTOCOL.md) · [Vervolgopdracht en criteria](holdout/PLAN.md) · [Opnamescript](../tools/capture.cjs) · [Koppeling tussen letters en behandelingen](key.json)

| Behandeling | Radio 640 | Radio 960 | Koffer 640 | Alle kenmerken aanwezig |
|---|---|---|---|---:|
| Origineel | F | C | L | 3 van 3 |
| Gerichte kleurtextuur | D | G | M | 3 van 3 |
| Controle met evenveel signaalenergie | B | E | N | 3 van 3 |
| Herkomstsignaal | I | J | K | 3 van 3 |
| Zichtbare afscherming | H | A | Niet getest | 0 van 2 |

De eerste acht radio-uitkomsten zijn beoordeeld door twee afgeschermde AI-beoordelaars in verschillende volgorden. Zij kregen de criteria en de losse uitvoerbestanden, zonder conditielabels. Ze kwamen bij alle 48 kenmerkbeoordelingen overeen. Dit zijn geen onafhankelijke menselijke experts. Voor I en J volgde een extra geblindeerde AI-beoordeling. De maker van het prototype controleerde de kofferbeelden visueel. De scores in de tabel zijn visuele beoordelingen. Alleen de aparte patroonmetingen zijn automatisch berekend.

## Waarom een lokaal resultaat niet genoeg is

Het kleurpatroon is per foto afgestemd op SqueezeNet, met wisselende uitsneden en schaling. De tekencontrole verandert per pixel en kanaal de richting, terwijl de hoeveelheid verandering gelijk blijft vóór het verkleinen. Op het radioscreenshot van 640 px was de afstand tussen interne kenmerken van SqueezeNet 0,2940 tegenover 0,0293 voor de controle. Bij het tweede netwerk, MobileNet, daalde het verschil naar 0,0356 tegenover 0,0303. Ook na de bewerking door ChatGPT bleven de productkenmerken zichtbaar.

De maximale kanaalwijzigingen vóór weergave waren 9 van 255 voor de gerichte radiotextuur en 2 van 255 voor het herkomstsignaal. Dat sluit subtiele verkleuringen niet uit. De afscherming verving de binnenste 4,25% van het beeld volledig, met een smalle overgang daaromheen. Een controle met een veranderd vlak van 80 × 80 pixels midden in de afscherming gaf een identieke geëxporteerde afbeelding bij dezelfde vastgezette locatie.

[Zes extra foto's, uitsluitend lokaal getoetst](feature_lab/README.md) · [Directe metingen van de screenshots](feature_lab/browser.json)

## Twee manieren om een spoor te vinden

**Zonder originele foto.** De studio vond het openbare patroon in 21 van 26 afzonderlijke gemarkeerde screenshots van de scikit-image-voorbeeldset en in 20 van 26 na extra JPEG-compressie. Er waren 0 meldingen bij de 26 ongemarkeerde tegenhangers. Deze kleine verzameling bevat verwante foto's en texturen. Er is geen algemene foutkans uit af te leiden. Bij de drie op basis van gemarkeerde screenshots gegenereerde composities I, J en K werkte deze directe detectie geen enkele keer. [Techniek en controles](SEAL.md)

**Met origineel en gemarkeerde versie.** We lijnen het object uit in de nieuwe foto en meten hoeveel van het oorspronkelijke verschilpatroon overblijft. De twee sterkste kleurovereenkomsten bij de radio waren D en G. De hoogste twee helderheidsovereenkomsten waren I en J. Die bevinding was verkennend. We hadden de uitkomsten al gezien. [Meetmethode en alle radiowaarden](feature_lab/TRACE.md)

### Toets op de nieuwe koffer

Vóór de vier generaties legden we de beslisregels en de broncode vast. Daarna kregen de varianten willekeurige letters. De berekening gebruikte alleen de bestanden K, L, M en N en de vaste sjablonen. De scores en beslissingen waren berekend vóór de letters weer aan de behandelingen werden gekoppeld. De test gebruikt de standaardregio voor nieuwe foto's. De afbeeldingen zijn steeds frontaal en de composities lijken sterk op de referentie.

| Foto | Werkelijke invoer | Kleurcorrelatie | Helderheidscorrelatie | Uitkomst |
|---|---|---:|---:|---|
| K | Herkomstsignaal | −0,0074 | **0,2242** | Herkomstsignaal gevonden |
| L | Schoon | −0,0123 | 0,0305 | Geen van beide |
| M | Gerichte textuur | **0,0800** | 0,0164 | Textuur gemist |
| N | Controletextuur | 0,0046 | −0,0015 | Geen van beide |

De grens voor het helderheidspatroon was 0,06. K kwam daar als enige boven. De kleurgrens was 0,13. M scoorde het hoogst, maar bleef onder die grens. De kleurproef faalde dus volgens de vooraf gekozen regel. De correlaties zijn geen percentages en evenmin bewijs van auteurschap. Het publieke patroon is universeel, kan worden toegevoegd door derden en identificeert geen maker.

[Plan](holdout/PLAN.md) · [Vastgelegde hashes](holdout/locked.sha256) · [Automatische beslissingen](holdout/classification.json) · [Volledige meting](holdout/trace.json)

## Wat verdient een vervolgonderzoek?

1. Test per maker en per publicatie een apart patroon. Neem ook foto's met hetzelfde algemene patroon van andere makers op als tegenproef. Meet herkenning bij onbekende ontwerpen, sterke perspectiefwisselingen, uitsneden en hercompressie.
2. Leg vóór een nieuwe proef de meetregel, succescriteria en negatieve controles vast. Gebruik onafhankelijke producten als eenheid, verdeel die vooraf over ontwikkeling en eindtoets en laat mensen zichtbaarheid en gelijkenis blind beoordelen.
3. Vergelijk met een tweede aanbieder. Onderzoek zowel omzetting naar een nieuwe scène als een getrouwe kopie en meerdere referenties. Meet hoe makkelijk een tweede screenshot de interactieve afscherming tenietdoet.

De eerste verkenning van 20 productfoto’s was een voorstel. Deze pilot bevat twee synthetische ontwerpen, veertien nieuwe composities en één generatiedienst. De zes en 26 lokale voorbeelden zijn geen bijkomende generaties. De nieuwe meetprocedure heeft geen externe validatie, nieuwheidsclaim of wetenschappelijke peerreview.
