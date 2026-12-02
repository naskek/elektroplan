# Rozvaděč 0.5.0: důkazní základ a otevřené podmínky

Veřejná metadata ČAS a dvě níže uvedená stanoviska TNK 22 byla zkontrolována 30. 11. a 2. 12. 2026. Plný licencovaný text žádné uvedené normy nebyl k dispozici; odborná validace pravidel nebyla provedena. Do repozitáře nejsou kopírovány placené texty, tabulky ani soukromá data. Veřejný katalog potvrzuje metadata, nikoli správnost návrhu podle normy.

## Registr redakcí

| Oblast | Katalog ČAS / změny | Ověřené veřejné údaje |
| --- | --- | --- |
| Vnitřní rozvody | [ČSN 33 2130 ed. 4:2024](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=520530) | Účinnost 1. 1. 2025, Opr.1 (521266) |
| Ochrana před úrazem | [ČSN 33 2000-4-41 ed. 3:2018](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=503882) | Z1 (509167), Z2 (509166) |
| Nadproudy | [ČSN 33 2000-4-43 ed. 3:2024](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=519213) | [Ed. 2 ukončena 23. 8. 2026](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=86830) |
| Vedení | [ČSN 33 2000-5-52 ed. 2:2012](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=89336) | Z1–Z4; [Z4 vydána 1. 8. 2026, účinnost 1. 9. 2026](https://csnonline.agentura-cas.cz/DetailZmeny.aspx?k=523843) |
| Přístroje | [ČSN 33 2000-5-53 ed. 3:2022](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=515910) | Opr.1 (522254); nahrazuje samostatné 5-534 ed. 2 a 5-537 ed. 2 |
| Bytová rozvodnice | [ČSN EN IEC 61439-3 ed. 2:2025](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=522032) | [Starší 61439-3:2012 platí souběžně do 30. 11. 2027](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=91466) |
| Obecná ustanovení rozvaděčů | [ČSN EN IEC 61439-1 ed. 3:2022](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=514341) | Opr.1 (515944), použitelnost společně s příslušnou částí |
| Revize | [ČSN 33 2000-6 ed. 2:2017](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=501748) | A11, Z1, Z2, Opr.1 |
| Uzemnění | [ČSN 33 2000-5-54 ed. 3:2012](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=90331) | Z1, Z2, Opr.1 |
| Přepětí | [ČSN 33 2000-4-443 ed. 3:2016](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=501145) | Použitelnost, nutnost a koordinace SPD neodvozeny z metadat |
| Účinky tepla / AFDD | [ČSN 33 2000-4-42 ed. 2:2012](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=89952) | Z1, Z2; bez univerzálního tvrzení o povinnosti AFDD |
| Koupelny | [ČSN 33 2000-7-701 ed. 3:2025](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=521575) | Z1, Opr.1 (účinnost 1. 8. 2026); [ed. 2 souběžně do 6. 12. 2027](https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=79175) |

`norm-registry.js` je verzovaný snapshot. Datum projektu mimo uvedené dny ověření vyvolá požadavek nové kontroly; statická aplikace neslibuje živé sledování změn ani historicky úplné soubory. Ani přechodná souběžnost sama neurčuje, kterou redakci smí konkrétní projekt použít.

## Dvě omezené podmínky z veřejných výkladů TNK 22

- [Světelné koncové obvody, čl. 5.2.9](https://dap.agenturacas.gov.cz/PPV/Detail?guid=0be2e8ce-4493-4405-a2b2-fbc0735c544b), zveřejněno 18. 7. 2025: samostatný RCD nejvýše 30 mA, bez připojení dalšího světelného nebo zásuvkového obvodu. Kontrola může potvrdit pouze tuto popsanou topologickou podmínku.
- [Zásuvkové obvody, čl. 5.3.12](https://dap.agenturacas.gov.cz/PPV/Detail?guid=8b279581-2945-4d7c-b43d-bb4385d28a73), zveřejněno 7. 5. 2026: několik zásuvkových obvodů může sdílet RCD. To neověřuje proud, typ, citlivost, unikající proudy, selektivitu ani ostatní podmínky. Počet jističů na RCD nemá pevnou hodnotu v algoritmu.

Jde o vyjádření vybraných expertů TNK 22 zveřejněná Agenturou. Nejsou obecně závazným stanoviskem Agentury. Zelené dílčí hodnocení neznamená ověření celého článku ani instalace.

## Co skutečně počítá engine

Čisté funkce čtou živé okruhy a výsledky LoadEngine. Podklady uchovávají podpis posuzovaných vstupů. Změna přístroje, vedení nebo relevantních podmínek vyžaduje jejich nové ověření. 2N 7,2 kW je dvě větve při L–N, nikoli 7,2 kW mezi dvěma vodiči L–L. Proud ochrany se nesnižuje scénářem současnosti.

Inženýrské porovnání uživatelských údajů zahrnuje pořadí Ib/In/Iz, zadanou vypínací schopnost proti proudu zkratu, zadaný čas a úbytek proti zadanému limitu, počet živých vodičů, společné odpojení, příslušnost N a součet zadaných unikajících proudů. Nejde o implementaci úplných normových vztahů. Koeficienty Iz, I₂, přípustné doby, maximální úbytek ani poměr unikajících proudů nejsou dosazeny jako normové konstanty. Uživatel musí doložit Iz po korekcích i projektové limity; samotné vyplnění hodnot neprovede odbornou validaci.

Celkový výsledek je vždy **Nelze ověřit**, případně **Nevyhovuje** při nalezené závadě. Neexistuje cesta k celkovému zelenému potvrzení. Neznámé Zs / Ikz, síť, vnější vlivy, kabely, ochrana RCCB před nadproudy, koordinace SPD a případná AFDD, výchozí revize, PE/N svorky, tepelné ztráty a kompatibilita sestavy zůstávají explicitními podmínkami. Přepěťová ochrana v budově automaticky neznamená, že další ochrana není potřeba.

Další rozšíření vyžaduje legální přístup k úplným aktuálním textům, záznam použitelného článku a podmínek, odbornou revizi a negativní/boundary testy. Katalogové náhledy Noark dokládají vlastnosti uvedeného objednacího kódu. Výběr konkrétní dvojice vyžaduje její tabulku koordinace pro posuzované napětí a předpokládaný zkrat. Pro ověření oteplení sestavy je nutný podklad pro konkrétní skříň, vybavení a podmínky montáže.
