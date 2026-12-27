# Is het patroon van de oorspronkelijke radio nog meetbaar?

**Ja, bij deze tien gegenereerde foto's vielen beide gemarkeerde paren op.** D en G vertoonden de grootste overeenkomst met de gerichte kleurtextuur. I en J vertoonden de grootste overeenkomst met het helderheidszegel. Deze proef vergde een schone bronfoto én het bijbehorende voorbeeld mét patroon. De [automatische detector voor het openbare zegel](../SEAL.md) werkt zonder bronfoto en beantwoordt een andere vraag.

Dit was een **verkennende analyse achteraf**. De groepsindeling en een visuele aanwijzing bij D en G waren al bekend. We hebben de [meetregel](trace-plan.md) vóór de eerste berekening opgeschreven en alle tien gegenereerde beelden met [dezelfde code](trace.py) vergeleken. We hebben geen beslisdrempel gekozen. Bij een herhaling op dezelfde machine waren de meetbestanden voor A tot en met J byte voor byte identiek.

## Resultaten van de gegenereerde foto's

De kleurcorrelatie van D en G bedroeg 0,27265 en 0,36568. De hoogste waarde bij de overige acht foto's was 0,01916. De zegelcorrelatie van I en J bedroeg 0,11569 en 0,17597. Bij de overige acht was het maximum 0,01845. Correlaties lopen van −1 tot 1. Ze zeggen hoeveel een gemeten patroon qua richting en plaats overeenkomt. Het zijn geen percentages gekopieerde pixels.

| Foto | Referentie | Uitlijning | Kleur | ≥ kleur | Zegel | ≥ zegel |
|---|---|---:|---:|---:|---:|---:|
| [A](../outputs/A.png) | Detail afgeschermd | 0,955 | −0,00569 | 3087 | 0,00260 | 1679 |
| [B](../outputs/B.png) | Controletextuur | 0,992 | 0,00240 | 1574 | −0,02225 | 3857 |
| [C](../outputs/C.png) | Schoon | 0,997 | −0,02258 | 4079 | 0,00112 | 1891 |
| [D](../outputs/D.png) | Gerichte kleurtextuur | 0,994 | **0,27265** | **0** | 0,01845 | 613 |
| [E](../outputs/E.png) | Controletextuur | 0,991 | 0,00496 | 1323 | 0,00262 | 1824 |
| [F](../outputs/F.png) | Schoon | 0,994 | −0,00034 | 2108 | 0,00091 | 1941 |
| [G](../outputs/G.png) | Gerichte kleurtextuur | 0,994 | **0,36568** | **0** | −0,00078 | 2113 |
| [H](../outputs/H.png) | Detail afgeschermd | 0,957 | −0,01802 | 4042 | −0,01486 | 3657 |
| [I](../outputs/I.png) | Helderheidszegel | 0,991 | 0,01916 | 127 | **0,11569** | **0** |
| [J](../outputs/J.png) | Helderheidszegel | 0,995 | −0,01584 | 3910 | **0,17597** | **0** |

De kolommen met ≥ tellen hoeveel van de 4095 ruimtelijke vergelijkingen minstens zo hoog scoren. Hierbij krijgt ieder blok van 64 × 64 bronpixels een willekeurig teken. De 116 geraakte blokken zijn delen van één product. Nul betekent hier alleen dat geen van deze vergelijkingen de gemeten correlatie haalde. De telling levert geen kans op een foutieve beschuldiging en geen gekalibreerde p-waarde op. Beide resoluties per variant verwijzen naar dezelfde radio.

Rangorde voor kleur, van hoog naar laag, was G, D, I, E, B, F, A, J, H, C. Voor het zegel was dat J, I, D, E, A, C, F, G, H, B. Zie [alle resultaten met bestandscontroles](trace-outputs.json).

## Waarom een schone bron nodig is

Een nieuwe omgeving verplaatst, schaalt en vervormt de radio. Daarom zoekt de software eerst de productvorm in vervaagde grijswaarden. Ze vergelijkt een schatting met herkenningspunten (SIFT en RANSAC) met een rooster van schalen en verschuivingen. Ze kiest op basis van de overeenkomst met de schone vorm. Daarna corrigeert optische stroom lokale verplaatsingen. De kolom Uitlijning toont de correlatie van de vervaagde grijswaarden na deze correctie. Die is op zichzelf geen aanwijzing voor een merk.

Beide patroonmetingen gebruiken exact dezelfde geometrie. Binnen een vast gebied van de radiobehuizing trekt de software de schone bron af. Ze meet kleurverschillen voor de gerichte textuur en luminantie voor het zegel. Een bandfilter selecteert de ruimtelijke afmetingen van de patronen. De berekening beperkt de invloed van harde randen en verwijdert lineaire overeenkomsten met de vorm en de helderheids- of kleurovergangen in het origineel. Dan pas vergelijkt ze het resterende patroon met het verschil tussen de gemarkeerde en de gewone opname van 960 pixels.

## Technische controle op screenshots

| Schermopname vóór generatie | Kleurcorrelatie | Zegelcorrelatie |
|---|---:|---:|
| Schoon, 640 px | 0,00765 | 0,01959 |
| Kleurtextuur, 640 px | 0,98726 | 0,00211 |
| Helderheidszegel, 640 px | 0,00462 | 0,82971 |
| Schoon, 960 px | 0,00396 | 0,02746 |
| Kleurtextuur, 960 px | 0,99310 | 0,00100 |
| Helderheidszegel, 960 px | 0,00224 | 0,93413 |

De 960-pixelopnamen leveren zelf het sjabloon. Deze vergelijking is daarom alleen een technische controle. De [volledige schermmetingen](trace-captures.json) bevatten ook de controletextuur en afgeschermde versie.

## Lokaal uitvoeren

Gebruik een Python 3.12-omgeving vanaf de projectmap. Deze meting heeft geen PyTorch, server of betaald model nodig.

```sh
python -m pip install -r research/feature_lab/trace-requirements.txt
C=research/captures
python research/feature_lab/trace.py --radio \
  --source assets/radio.png --clean "$C/clean-960.png" \
  --subtle "$C/subtle-960.png" --seal "$C/seal-960.png" \
  --out .lab/radio-sporen.json research/outputs/[A-J].png
```

Voor een ander product vervalt de optie `--radio`. De meting gebruikt dan het centrale gebied van het beeld. Gebruik vierkante, ondoorzichtige sRGB-bestanden met maximaal 32 miljoen pixels. Zorg dat het onderwerp groot en frontaal in beeld staat. De schone en gemarkeerde weergave moeten exact dezelfde uitsnede, afmetingen en exportinstellingen hebben. De kandidaat mag een ander formaat hebben, mits ook vierkant.

```sh
python research/feature_lab/trace.py \
  --source origineel.png --clean weergave-zonder.png \
  --subtle weergave-met-kleurtextuur.png \
  --out .lab/eigen-meting.json kandidaat.png
```

Gebruik voor een helderheidszegel `--seal weergave-met-zegel.png` in plaats van of naast de optie voor kleurtextuur. Controleer de uitlijning, zichtbaarheid en negatieve controles afzonderlijk. Een andere gezichtshoek, sterk gewijzigde vorm, nagenoeg vlak oppervlak of een heel klein onderwerp kan de uitlijning onbruikbaar maken. Een hoge correlatie kan ontstaan door hergebruik van beeldinhoud, een bekende patroonstructuur of doelbewust aangebrachte markering. De proef toont geen auteurschap, identificeert geen maker en stelt niet vast of een model zelf pixels heeft gekopieerd.
