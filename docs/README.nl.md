# Brixxs ImageGuard

**ImageGuard is gratis en open source onder de MIT-licentie.** Je foto blijft op je apparaat. Er is geen account nodig. Houd het origineel privé. Alles wat zichtbaar blijft, kan worden gekopieerd.

## Kan de rand een afgedekte pijl verraden?

[**Raad de pijl in vier rondes**](https://brixxs.github.io/imageguard/halo/?play=1&lang=nl) · [Open de editor](https://brixxs.github.io/imageguard/halo/?lang=nl) · [Onderzoek en broncode](../research/halo/README.md) · [JavaScript SDK](../sdk/README.md)

Op vier fictieve productfoto’s herkende een getraind model **2.898 van 3.072** afgedekte pijlen. Na correctie voor de JPEG-rand waren dat er **768**, precies één op vier. In alle 768 groepen leverden de vier richtingen per groep dezelfde pixels op. Het model kende de plek en de mogelijke pijlen. Er is in deze proef geen generatieve AI getest.

### Werkt dit ook met andere tekens?

In een [tweede proef](../research/halo/holdout/README.md) voegden we de cijfers 0 tot en met 9 toe aan zes nieuwe fotografische achtergronden. Een model dat telkens op de andere vijf achtergronden was getraind herkende 11.666 van 17.280 strak afgedekte cijfers (67,5%). Met de JPEG-rand waren dat er 1.728 (10%). Alle tien versies per groep kregen dezelfde pixels. Het ging om bekende vormen en locaties.

### Wat als het vlak ook een belangrijk onderdeel wist?

Met twee varianten op dezelfde positie kun je **Behoud de rand met alle varianten** kiezen. Laat smalle vlakken op een egale ondergrond vanaf de lange zijden invullen. Op de twee testpanelen bleven alle 176 gemeten wijzers boven 98% van hun oorspronkelijke lokale contrast. Bij een harde kleurgrens vervaagde het beeld. Gebruik steeds dezelfde set en publiceer één gezamenlijke PNG. [Proef en tegenvoorbeeld](../research/halo/consensus/BRIDGE.md)

### Probeer de editor

Kies op de voorbeeldradio eerst **Geen bewerking** en daarna **Eén JPEG · raster vanaf linksboven**. Draai de pijl. Bekijk de drie vergrotingen en controleer de PNG. Open je eigen foto en sleep een vlak om het detail. Bij meerdere varianten moet hetzelfde vlak alle mogelijke posities omvatten. Als de bewerkingsgeschiedenis onbekend is, kunnen er sporen achterblijven. Een te ruime rand kan andere onderdelen wissen. [Bekijk de mislukkingen](../research/halo/stress/README.md).

**[Versie 0.9.0](https://github.com/brixxs/imageguard/releases/tag/v0.9.0)** · [Download de editor als één HTML-bestand](https://github.com/brixxs/imageguard/releases/download/v0.9.0/ImageGuard.html) · [Download de onderzoeksset](https://github.com/brixxs/imageguard/releases/download/v0.9.0/ImageGuard-Halo-Lab.zip)

Sla het HTML-bestand op en open het in je browser om offline te werken.

**Acht streepjes, 256 ontwerpen. Zie je welke versie we hebben gepubliceerd?**

[**Doe de blindtest**](https://brixxs.github.io/imageguard/research/ends/match.html?contrast=5&lang=nl) · [**Open de editor**](https://brixxs.github.io/imageguard/ends/?lang=nl) · [**Download de offlineversie**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [**Bekijk de SDK**](../sdk/README.md)

## 0.8 · Welke kant wees het streepje op?

Op een mengpaneel eindigt elke wijzer met een klein streepje omhoog of omlaag. De editor vindt de rechte wijzers in één afbeelding. Hij verdeelt het zwakke streepje gelijk over beide kanten. Wissel in de editor tussen patroon A en B. Vóór de bewerking verschillen **896 pixels**. Daarna verschillen **nul pixels**.

Op twee zelfgetekende panelen hebben we elk van de 256 patronen afzonderlijk getest. Per paneel leverden ze allemaal dezelfde openbare afbeelding op. De rest van het ontwerp bleef herkenbaar en kopieerbaar.

| Probeer het zelf | Wat we hebben gemeten |
|---|---|
| [Verlaag de limiet](https://brixxs.github.io/imageguard/ends/?lang=nl&contrast=24&cap=5) | Bij contrast 24 werkt een limiet van 12 niveaus per kleurkanaal. Bij 11 bleven alle 256 patronen verschillend. |
| [Kies subtielere streepjes](https://brixxs.github.io/imageguard/ends/?lang=nl&contrast=5&cap=3) | Bij een origineel met contrast 5 zijn drie niveaus genoeg. Deze variant is alleen lokaal getest. Of mensen verschil zien is nog niet onderzocht. |
| [Vergelijk de foto’s van Nano Banana 3](https://brixxs.github.io/imageguard/research/ends/?lang=nl&service=gemini&object=console&reader=visual) | Twee geblindeerde AI-beoordelaars herkenden alle 16 richtingen bij hoog contrast. Bij de zwakke originele markeringen waren er al vóór de bewerking maar 4 van de 32 duidelijk. |
| [Bekijk de OpenAI-proef](https://brixxs.github.io/imageguard/research/ends/?lang=nl&service=openai&object=rack&reader=visual) | Beide oorspronkelijke richtingen kwamen op 7 van de 16 posities correct terug. Bij de bewerkte panelen was geen richting eenduidig. Deze proef gebruikte de ingebouwde beeldgenerator. De ChatGPT-website vereiste nog een aanmelding. |

**Deze bewerking is bedoeld voor strakke lijntekeningen.** Op vier productfoto’s vond de nieuwe detector geen geschikte lijnen. Bij vooraf verkleinen of comprimeren bleven alle 22 paren verschillend. Voor gewone contouren is er de [foto-editor](https://brixxs.github.io/imageguard/auto/?lang=nl&mode=spread&object=radio). [Laat een vertrouwelijk detail weg](https://brixxs.github.io/imageguard/prevent/?lang=nl) voordat je publiceert.

[Onderzoeksrapport](../research/ends/REPORT.md) · [Wanneer het fout gaat](../research/ends/ROBUSTNESS.md) · [Download acht screenshots, prompt en meetsoftware](https://github.com/brixxs/imageguard/releases/download/v0.8.0/Brixxs-ImageGuard-Marks.zip) · [JavaScript-voorbeeld met reflectEnds](../sdk/README.md#balance-stroke-ends-in-one-image)

## 0.7 · Wat leert een radio ons over kopiëren?

In de stand **Op vorm** krijgen de gaatjes in het luidsprekerrooster zoveel aandacht dat de selectie de rode wijzer, de gele knop en de messing bevestiging mist. Schakel naar **Spreiding**. Elk extra punt in hetzelfde vak telt nu minder zwaar. De drie details komen in beeld. De ringen helpen bij het controleren en verdwijnen bij de export.

| Proef op vier producten | Resultaat |
|---|---|
| Worden de 16 vooraf gemarkeerde gebieden geraakt? | Op vorm raakt 13 gebieden, Willekeurig 15 en Spreiding 16. Eén gewijzigde pixel in een gebied telt al mee. |
| Wat als de foto een paar pixels verschuift? | Spreiding raakt alle 16 gebieden bij 183 van de 196 verschuivingen. Op vorm lukt dat bij geen enkele verschuiving. |
| Kunnen mensen de bewerking zien? | Spreiding veranderde 1,34% van de pixels op 640 × 640, maximaal 5 van 255 niveaus per kleurkanaal. Er zijn nog geen menselijke meetresultaten. [Doe de blindtest](https://brixxs.github.io/imageguard/perception/?lang=nl&set=spread&task=match). |
| Krijgt AI meer moeite met kopiëren? | Beide AI-beoordelaars herkenden in elke variant alle 16 kenmerken. [Bekijk de radio](https://brixxs.github.io/imageguard/research/auto/?lang=nl&object=radio). |

**Het zichtbare ontwerp blijft kopieerbaar.** Voor bepaalde fijne helderheidsovergangen konden we twee verschillende bronbeelden maken die na bewerking exact hetzelfde screenshot opleveren. De vorm van het product bleef herkenbaar. [Laat een vertrouwelijk detail weg voordat je publiceert](https://brixxs.github.io/imageguard/prevent/?lang=nl).

[Studie 08](../research/auto/REPORT.md) gebruikt de ingebouwde beeldtool van OpenAI. In een [vervolgproef met Nano Banana 3](../research/auto/gemini/REPORT.md) bleven alle acht details in de twee beschikbare productparen herkenbaar. [Vergelijk de koffer en de espressomachine](https://brixxs.github.io/imageguard/research/auto/gemini/?lang=nl). De [eerdere Nano Banana-proef](../research/nanocontour/README.md) gebruikte handmatig gekozen details. [Download het proefpakket van studie 08](https://github.com/brixxs/imageguard/releases/download/v0.7.0/Brixxs-ImageGuard-Contours.zip) met de 16 neutraal benoemde screenshots, dezelfde prompt, een meetformulier en de beoordelingscriteria.

Voor developers werkt [`autoContour`](../sdk/README.md#select-contours-automatically) lokaal met RGBA-pixels. De instellingen van de proef zijn `{ mode: 'spread', count: 256, cap: 5 }`. Zie hieronder voor de installatie.

### Eerdere proef met twee ontwerpen

**Acht kleine gravures. 256 mogelijke ontwerpen. Eén openbare afbeelding.** Als je bij elke keuze exact hetzelfde bestand publiceert, kan iemand uit een screenshot daarvan niet afleiden welke uitvoering je hebt gekozen.

[**Probeer de editor**](https://brixxs.github.io/imageguard/shared/?lang=nl) · [**Download de offlineversie**](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip) · [**Bekijk de SDK**](../sdk/README.md) · [**Vergelijk de AI-foto’s**](https://brixxs.github.io/imageguard/research/shared/?lang=nl&size=fine&knob=2&zoom=mark)

[**Zie je het verschil? Doe de blindtest.**](https://brixxs.github.io/imageguard/perception/?set=shared&task=match&lang=nl) Vergelijk vier keer twee afbeeldingen met een referentie. Je antwoorden blijven lokaal. De vier rondes gebruiken hetzelfde instrument.

## 0.6 · Welke uitvoering houd je privé?

Neem een bedieningspaneel waarvan je nog verschillende uitvoeringen overweegt. Je wilt het apparaat alvast laten zien en de definitieve gravure geheimhouden. Open de [lokale editor](https://brixxs.github.io/imageguard/shared/?lang=nl), laad twee precies uitgelijnde varianten en kies hoeveel elk kleurkanaal maximaal mag afwijken. Vergelijk de drie uitvergrotingen. Exporteer één openbare PNG en gebruik altijd datzelfde bestand. Houd beide bronbestanden privé.

Probeer ook **Hoog contrast**. Bij een limiet van 12 weigert de editor de export. De grote wijzers zouden minstens 113 niveaus verandering vereisen, de fijne 110. Bij de afzonderlijk gemaakte voorbeelden met laag contrast volstaan 12 en 11 niveaus. Die grens geldt vanaf het voorbeeld met laag contrast. We hebben de originele heldere wijzers niet onzichtbaar kunnen laten verdwijnen.

**Wat blijft kopieerbaar?** Het hele zichtbare product. De keuze blijft alleen verborgen als de verzameling varianten, het openbare bestand en de context voor iedere keuze gelijk blijven. Een eerdere publicatie, een bestandsnaam of een andere foto kan de uitvoering verraden. We hebben nog geen proef met menselijke waarnemers uitgevoerd.

| Proef | Uitkomst |
|---|---|
| [Alle 256 standen per formaat](../research/shared/FAMILY.md) | Voor elk van beide formaten was er één identiek openbaar beeld voor alle combinaties. Op 320, 640 en 960 pixels waren de zes paren screenshots bij omgekeerde invoervolgorde byte voor byte gelijk. |
| [Nano Banana 3 met twee producten](../research/nanocontour/README.md) | Alle acht kenmerken van de koffer en de espressomachine bleven herkenbaar in de gewone en de bewerkte kopie. |
| [Wijzers met hoog contrast](https://brixxs.github.io/imageguard/research/twins/?lang=nl&service=gemini&view=copy&scale=fine&zoom=mark) | Alle acht richtingen bleven juist in alle ontvangen beelden. Voor Nano Banana is de vergelijking met bewerking nog onvolledig. [Meetverslag](../research/twins/REPORT.md) |
| [Zes OpenAI-foto’s met laag contrast](https://brixxs.github.io/imageguard/research/shared/?lang=nl&size=fine&knob=2&zoom=mark) | Beide AI-beoordelaars konden bij de twee gedeelde voorbeelden geen richting aanwijzen. Dat gebeurde ook bij een onbewerkte controle. Het apparaat bleef zes keer herkenbaar. |

### Voor developers

De [JavaScript-bibliotheek](../sdk/README.md) werkt lokaal in Node, browsers en Web Workers. TypeScript-definities zijn inbegrepen. Download het [pakket van GitHub](https://github.com/brixxs/imageguard/releases/download/v0.9.0/brixxs-imageguard-0.9.0.tgz) en installeer het lokaal.

```sh
curl -fsSLO https://github.com/brixxs/imageguard/releases/download/v0.9.0/brixxs-imageguard-0.9.0.tgz
npm install --offline --ignore-scripts ./brixxs-imageguard-0.9.0.tgz
```

[Download het testpakket](https://github.com/brixxs/imageguard/releases/download/v0.6.0/Brixxs-ImageGuard-Screenshot-Kit.zip) met veertien screenshots, de oorspronkelijke opdracht, een leeg meetformulier en de lokale Python-meting voor de contrastrijke wijzers. [Handleiding](KIT.md)

Werk je met één foto? Open de [contoureditor](https://brixxs.github.io/imageguard/contour/?lang=nl) of [laat een specifiek detail weg](https://brixxs.github.io/imageguard/prevent/?lang=nl).

## 0.5 · Herken je de zool nog?

De groene zool van de [gele sneaker](https://brixxs.github.io/imageguard/research/contour/?lang=nl&object=trainer&detail=sole) heeft een opvallend trapje. Na bewerking kwam de rand in twee AI-kopieën minder goed overeen met de bron. Twee kopieën van precies hetzelfde onbewerkte screenshot verschilden onderling ongeveer evenveel in hun score. Daarom volgden [zes nieuwe vergelijkingen met willekeurige volgorde](../research/contour/SOLE.md). De gemiddelde daling was 0,0189 op een schaal van 0 tot 1. De vooraf gekozen grens was 0,05. Ook de statistische toets gaf onvoldoende aanwijzingen voor een effect (eenzijdig p = 0,281).

In de hoofdproef herkenden twee AI-beoordelaars alle zestien vooraf gekozen details. De nieuwe versie gebruikte de ingebouwde beeldgenerator van OpenAI. Op de ChatGPT-website moest worden ingelogd. Gemini vroeg om menselijke verificatie. De galerij vermeldt apart welke Nano Banana-beelden uit eerdere onderzoeken komen.

**Probeer het met je eigen werk.** Open de editor, selecteer een foto en trek een rechthoek rond bijvoorbeeld een stiksel, gesp of draaischijf. Begin met de fijnste stand. Bekijk de verschillen met de loep. De editor werkt op je eigen apparaat. Bewaar het origineel apart en publiceer alleen een versie waarvan anderen de zichtbare vorm mogen overnemen. Het is nog onbekend of mensen de verschillen zien.

**Waar blijft de informatie?** In de [proef met één pixel](https://brixxs.github.io/imageguard/research/contour/edge.html?lang=nl) verschuift een helderheidsgrens in de radiofoto. Je browser berekent voor beide versies exact dezelfde uitvoer. In de vier voorbeelden vonden we dit op 1.718 afzonderlijke plekken. Dat bewijst dat specifieke pixelinformatie verdwijnt. Het productontwerp blijft herkenbaar.

[Rapport](../research/contour/REPORT.md) · [Onderliggende literatuur](../research/contour/LITERATURE.md) · [Broncode](../src/contour.js)

## Eerdere proef met 512 gebieden

**Zie jij welke foto precies overeenkomt met het voorbeeld?** [Doe de blindtest](https://brixxs.github.io/imageguard/perception/?lang=nl&set=field&task=match) voordat je de uitvergrotingen bekijkt.

[Open de editor](https://brixxs.github.io/imageguard/field/?lang=nl) · [Twee bronnen, één export](https://brixxs.github.io/imageguard/field/proof.html?lang=nl) · [Bekijk alle 28 AI-foto’s](https://brixxs.github.io/imageguard/research/field/?lang=nl) · [Download de offline versie](https://github.com/brixxs/imageguard/releases/latest/download/Brixxs-ImageGuard-Offline.zip)

## Wat gebeurt er als je 512 plekken tegelijk vervangt?

We gaven Nano Banana 3 en de ingebouwde OpenAI-beeldgenerator in de ChatGPT-omgeving steeds één screenshot van 640 × 640 pixels. De opdracht was om het product zo nauwkeurig mogelijk opnieuw te fotograferen in een showroom. **In alle acht hoofdvergelijkingen bleef het ontwerp herkenbaar, met alle zes de vooraf gekozen kenmerken.** De ChatGPT-website zelf is niet getest.

In totaal kregen we 28 van de 32 geplande beelden. Van vier aanvullende Gemini-resultaten is alleen de schermweergave bewaard. Google vroeg om menselijke verificatie voor de vier resterende vervolgproeven. Alle hoofdproeven zijn compleet. Twee AI-beoordelaars bekeken de resultaten in verschillende volgordes zonder versielabels. Er zijn nog geen metingen met menselijke deelnemers.

[![De nieuwe radio’s naast elkaar met het detail uitvergroot](field.webp)](https://brixxs.github.io/imageguard/research/field/?lang=nl)

## Welke informatie kan wél verdwijnen?

In [de interactieve demonstratie](https://brixxs.github.io/imageguard/field/proof.html?lang=nl) verschillen twee speciaal gemaakte versies van de radio op 25.088 pixels. De editor kiest voor elke versie zelfstandig dezelfde 512 plaatsen. De twee nieuwe PNG’s zijn vervolgens byte voor byte identiek. Dit werkte in de lokale proef bij vier producten op drie schermformaten. De oorspronkelijke pixelverschillen zijn daarin verdwenen. Het gedeelde ontwerp is nog steeds te kopiëren.

Open [de editor](https://brixxs.github.io/imageguard/field/?lang=nl), kies een foto en wissel tussen 128, 256, 512 en 1.024 plekken. Bekijk het origineel, de export en de gemarkeerde verschillen met de loep. De foto blijft op je apparaat. Als je een specifiek ontwerpdetail wilt achterhouden, kies dan [de handmatige editor](https://brixxs.github.io/imageguard/prevent/?lang=nl).

[Volledig rapport](../research/field/REPORT.md) · [Verwante onderzoeken](../research/field/RELATED.md) · [Zelf de broncode bekijken](../src/field.js)

## Eerdere proef met één gekozen detail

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
