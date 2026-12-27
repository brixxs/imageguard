# Lokale meting van de beeldkenmerken

Deze optionele module berekent een licht gewijzigde textuur voor één eigen bronbeeld. Ze toetst of een lokaal netwerk na een schermafbeelding andere kenmerken meet. De beelduitvoer van een commerciële editor is een afzonderlijke onderzoeksvraag. Een verschoven kenmerkvector zegt op zichzelf niets over reproduceerbaarheid, auteursrecht of tokenverbruik.

## Een eigen signaal berekenen

Voer deze opdrachten uit in de projectmap met Python 3.12. De modelgewichten komen de eerste keer uit de officiële TorchVision-collectie. Bronfoto's en berekeningen blijven lokaal. De tests in `test_lab.py` hebben geen modelgewichten nodig.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r research/feature_lab/requirements.txt
python research/feature_lab/test_lab.py -v
python research/feature_lab/lab.py assets/radio.png --out .lab/radio
```

Gebruik een vierkante RGB-afbeelding van 224 t/m 2048 pixels breed, bij voorkeur een sRGB-PNG zonder transparantie of rotatiemetadata. Vervang voor een eigen proef zowel het bronpad als de uitvoernaam. Het gekozen uitvoerpad mag nog geen bestanden bevatten die je wilt bewaren.

- `.lab/radio.rgb` bevat per pixel drie getekende 8-bits verschillen in RGB-volgorde, van linksboven rij voor rij. Tel ze op bij dezelfde gedecodeerde RGB-bron. Het is geen zelfstandig afbeeldingsbestand.
- `.lab/radio.control.rgb` bevat een controle met dezelfde absolute verandering per kleurkanaal en pixel. Een willekeurig teken per blok op een 64 × 64 raster wijzigt de ruimtelijke samenhang. Dit houdt de energie vóór schaling gelijk. De frequenties en zichtbaarheid kunnen wel afwijken.
- `.lab/radio.json` bevat afmetingen, bron- en signaalhashes, parameters, pakketversies en meetwaarden. Controleer de bronhash voor je een signaal hergebruikt. Een signaal past alleen bij de overeenkomstige bron.

## Hypothese en methode

De hypothese is dat een per beeld afgestemd patroon na hertekenen meer verschuiving geeft dan een controle met dezelfde energie. Het patroon heeft maximaal 256 × 256 RGB-waarden. De lokale luminantievariatie bepaalt het bereik. Standaard is dat maximaal 9 niveaus per kanaal en circa 2 op egale vlakken, verder begrensd door het beschikbare kleurbereik. Een begrensd signaal kan nog steeds zichtbaar zijn.

Het lokale netwerk [SqueezeNet 1.1](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.squeezenet1_1.html) blijft vast. Per foto krijgt alleen het patroon 32 Adam-stappen. Elke stap gebruikt twee exact gepaarde uitsneden van het origineel en de kandidaat op 192 en 224 pixels. De meting is 1 min de cosinusgelijkenis van vectoren uit de laatste convolutielaag. De globale gemiddelden en de gemiddelden per kwadrant tellen even zwaar mee. Nul betekent gelijke richting. Deze afstand is geen percentage.

[MobileNet V3 Small](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.mobilenet_v3_small.html) dient uitsluitend als tweede meting. Beide netwerken hebben ImageNet-gewichten (IMAGENET1K_V1). Ze zijn geen representatieve steekproef van commerciële beeldgeneratoren. Het resultaat op SqueezeNet is mede het gevolg van de optimalisatie op datzelfde netwerk.

## Reproductie

```sh
python research/feature_lab/evaluate.py browser research/captures --out .lab/browser.json
python -m pip install --no-deps --target .lab/samples scikit-image==0.26.0
python research/feature_lab/evaluate.py replicate .lab/samples/skimage/data --out .lab/replication.json
```

De browserproef vergelijkt de bestanden `clean`, `subtle` en `control` per afmeting. Na browserweergave zijn de twee signalen qua energie slechts bij benadering gelijk. Beide varianten worden vergeleken met de onbeschermde schermafbeelding op dezelfde grootte. De drie opnamen worden voor deze netwerken teruggebracht tot 224 × 224 pixels. De twee formaten blijven waarnemingen van één radiofoto.

| Opname | SqueezeNet, signaal / controle | MobileNet, signaal / controle | PSNR signaal |
|---|---:|---:|---:|
| 640 px | 0,2940 / 0,0293 | 0,0356 / 0,0303 | 34,41 dB |
| 960 px | 0,2943 / 0,0296 | 0,0361 / 0,0309 | 34,36 dB |

De grote verschuiving bij SqueezeNet blijft na weergave aanwezig. De extra verschuiving bij MobileNet is voor deze radio circa 0,0052 op beide formaten. Door resampling kan de verandering in de schermafbeelding plaatselijk één niveau groter uitvallen dan in de bron. Zie [browsermetingen](browser.json) en [bronmeting](../signal.json).

Voor de aanvullende proef zijn zes openbare foto's uit [scikit-image 0.26.0](https://scikit-image.org/docs/stable/api/skimage.data.html) in het geheugen centraal vierkant uitgesneden. Het gaat om astronaut en Hubble (NASA), camera (Lav Varshney), Chelsea (Stefan van der Walt), koffie (Rachel Michetti) en raketlancering (SpaceX). De module levert de foto's niet mee. De bronhashes staan in [replication.json](replication.json).

Deze zes foto's zijn lokaal getest, zonder browser of commerciële editor. Elke foto kreeg met vaste instellingen een eigen signaal. De vier metingen per foto waren rechtstreekse verkleining, tweemaal schalen met tussentijdse afronding, een verschoven uitsnede en JPEG op kwaliteit 78 na schaling. Per weergave nemen we de mediaan van acht willekeurige tekencontroles. Per foto middelen we vervolgens over de vier weergaven. De onafhankelijke eenheid is de foto.

| Netwerk | Mediaan signaal | Mediaan controle | Mediaan gepaard verschil | Foto's met groter verschil dan controle |
|---|---:|---:|---:|---:|
| SqueezeNet | 0,5518 | 0,0350 | 0,5138 | 6 van 6 |
| MobileNet | 0,1140 | 0,0397 | 0,0538 | 6 van 6 |

De mediaan van gepaarde verschillen kan afwijken van het verschil tussen twee medianen. Deze kleine, gevarieerde verzameling ondersteunt uitsluitend een lokale verschuiving in beeldkenmerken. Er is geen geblindeerde menselijke beoordeling van de zichtbaarheid uitgevoerd. Gebruik de meting daarom alleen naast echte, gepaarde reproductieproeven.

Op de testmachine waren de twee ruwe signaalbestanden bij een onafhankelijke herhaling van de radioproef byte voor byte gelijk. Procesduur en afronding kunnen per platform verschillen. De genoemde rekentijd in het JSON-bestand omvat de lokale optimalisatie, exclusief model laden en de latere audit.
