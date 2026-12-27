# Vastgezet meetplan voor de sporenproef

27 december 2026. Deze aanvullende proef is verkennend. De bron, groepen en de visuele indruk dat D en G mogelijk nog een patroon bevatten waren al bekend. Er was nog geen forensische meting op A tot en met J. Dit is geen blinde bevestiging van een vooraf voorspelde uitkomst.

## Eén vaste uitlijning per kandidaat

1. Werk op vierkante sRGB-rasters van 1024 × 1024. Zoek de schone bron in de kandidaat op basis van vervaagde grijswaarden. De referentie voor de geometrie is uitsluitend de schone foto. Voor het testproduct gebruiken we een vast veelhoekig gebied aan de binnenkant van de radiobehuizing en voor andere beelden standaard een centraal kader. Achtergrond, handvat en poten vallen buiten het radiogebied.
2. Schat een globale gelijkvormigheid met SIFT en RANSAC. Vergelijk met een schaal- en verplaatsingsschatting via genormaliseerde kruiscorrelatie. Kies op basis van de overeenkomst van vervaagde grijswaarden met de schone foto. Verfijn lokaal met optische stroom op diezelfde grijswaarden. Gebruik de resulterende geometrie ongewijzigd voor beide patroontests. Geen herpositionering op basis van een patroon.
3. Gebruik voor alle kandidaten dezelfde twee sjablonen. Neem het verschil tussen de beschermde en schone browseropname op 960 pixels. Voor het gerichte signaal gebruiken we twee orthogonale kleurverschillen en een verschil van Gaussfilters met standaardafwijkingen 1,8 en 7 bronpixels. Voor het zegel gebruiken we luminantie en respectievelijk 3,5 en 11 pixels.
4. Trek voor de kandidaat de schone bron af. Begrens het gefilterde verschil op ±6 kleurniveaus. Verwijder per kanaal de lineaire componenten die door de schone band en haar eerste ruimtelijke afgeleiden worden verklaard, zowel uit het gemeten residu als uit het sjabloon. Primaire score is de gezamenlijke genormaliseerde inproductcorrelatie binnen het vaste gebied. Hoger betekent meer overeenkomst in teken en plaats. Er is geen classificatiedrempel.
5. Construeer 4095 vergelijkingsscores door per blok van 64 × 64 bronpixels het teken van de lokale bijdrage te loten. Gebruik dezelfde loting voor alle kandidaten en patronen. Rapporteer hoeveel controlecorrelaties minstens even groot zijn als de geobserveerde waarde. Dit is een beschrijvende ruimtelijke controle. De blokken zijn niet gegarandeerd onafhankelijk of symmetrisch. Dit is geen gekalibreerde p-waarde.

## Uitkomsten

Rapporteer alle letters en de rangorde per patroon. D en G horen bij gerichte bescherming. A en H zijn afgeschermd, C en F zijn schoon, B en E bevatten energie-gematchte tekencontroles. I en J volgen met het luminantiezegel. Verwerk als technische controle ook de browseropnamen voor 640 en 960. De 960-sjablonen zijn daarbij zelfreferenties. De twee resoluties per variant zijn geen onafhankelijke producten. Geen wijziging van de meetregel na inzage van de uitkomsten. De uitkomst toetst overdracht van meetbare textuur, geen preventie van kopiëren en geen bewijs van herkomst.
