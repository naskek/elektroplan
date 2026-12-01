# ElektroPlan 0.5.4 – stav připojení a původ fází (1. 12. 2026)

Výchozí main: `e525318a13463587bfc7fade589bfe0ab3f68d66` (merge PR #16 po nezávislé kontrole). Na původním HEAD PR #16 prošlo 99 Node testů a 68 browser scénářů včetně obou lokálních soukromých kontrol. GitHub CI a Pages deployment na merge commitu skončily úspěšně. Publikovaná 0.5.3 byla ověřena v Chrome syntetickým projektem: audit, chybějící údaje, konstruktor a tisk, bez chyby JS. Soukromý JSON nebyl použit na veřejné doméně.

## Malý navazující inkrement

- Odvozené řádky auditu uvádějí stav vazby na bod, zdroj příkonu a původ fází: automatický návrh, ruční fixace nebo neurčeno při konfliktu. Stejná data používá UI, export bilance a tisk. Vybraný bod ani fixace nepředstírají ověření instalace nebo ochrany.
- Žádná změna výpočtu proudů, optimalizace, topologie, tras, současnosti nebo vstupních údajů. Projekt zůstává v16; rozšířený audit v1 je odvozený výstup. UI zůstává česky, konstruktor Noark a cenové podklady KV Elektro zachovány.
- Na soukromém projektu lokálně ověřeno zachování importu/exportu, uložených okruhů, vazeb a tras. Chybějící připojení, neznámé příkony a nepotvrzený přívod zůstávají nedoplněné. Provozní omezení nebyla dodána, proto nebyly vymyšleny redukční koeficienty nebo doporučen vyšší jistič.

## Ověření výsledné změny

- `npm test`: 102 passed / 0 failed.
- Úplný Chrome browser běh: 69 passed / 0 skipped / 0 failed, včetně dvou opt-in soukromých scénářů. Samostatně 5 scénářů auditu po změně. CI bez soukromého souboru oba soukromé scénáře přeskočí.
- Nové kontroly pokrývají fixace okruhu, bodu a spotřebiče, automatický návrh, konflikty, odstraněné/nekompatibilní/přeplněné body, export auditu, tisk, úzký viewport a neměnnost projektu.
- Zachovány regresní kontroly v1–v15 migrací, JSON v16, autosave, undo/redo, KV Elektro cen, konstruktoru, PEN/N, pólů, proudů a světelných RCD. Nejde o nové úplné normové ověření ČSN.
- Soukromý PDF po změně má 15 A4 stran; vykresleno Popplerem a prohlédnut přehled stran i detail změněné tabulky. Zalamování bez ořezu. Fyzická tiskárna netestována.
- `git diff --check`: bez chyb. Soukromé soubory a geometrie nejsou sledovány Git a nejsou součástí PR.

---

# ElektroPlan 0.5.3 – rozpis zatížení (1. 12. 2026)

Výchozí main: `ba7869930b92238f2d54437fd2b2cf8a9332864b` (merge PR #15). Přečteny aktuální Issues #1, #3, #9 a #11 včetně komentářů. Vybrán malý navazující inkrement pro kontrolu příčin překročení 3×25 A; Issues zůstávají otevřené. Topologie a konstruktor již existují v main, další samostatný návrh editoru se nevytváří.

## Změna

- Čistý `LoadEngine.audit(items, balance)` odvozuje příspěvky po prvcích i scénáře na jediném rozdělení fází aktuální bilance. Žádné přepojení, redukce faktorů či nové normové konstanty.
- Rozlišeno překročení scénáře a plné obálky; vyšší jistič se při překročení limitu automaticky neprezentuje. Číselný komparátor `assessSupply().candidateA` zůstává zpětně kompatibilní součástí výpočtového kontraktu, nikoli doporučením změny přívodu.
- Volitelný podklad současnosti, identifikace každého chybějícího příkonu/připojení a přechod do vlastností. Shodná diagnostika již neskrývá jednotlivé ID za jedním počtem.
- Stejný rozpis v tisku a exportu bilance; JSON projektu v16, autosave, undo/redo, ruční fáze, topologie, ochrany, ceny a kabely zachovány. Poznámka samotná nezastará přijatou topologii.

## Kontroly

- `npm test`: **99 passed / 0 failed** záznamů Node runneru (dva původní souborové záznamy obsahují 19 a 29 dílčích kontrol). Nově šest kontrol rozpisu a jedna kontrola nezávislosti topologie na poznámce.
- Plný `npm run test:e2e`: **68 passed / 0 skipped / 0 failed**, skutečný Chrome 158 ve Windows. Dva opt-in soukromé scénáře byly zapnuty; CI bez soukromého souboru je přeskočí. Po opravě šířky tabulek a závěrečném upřesnění upozornění zopakovány všechny čtyři nové scénáře a kontrola jističe: **5 passed**.
- Pokryty nerovnoměrné větve 2N a ruční pořadí fází, shoda součtů po prvcích s bilancí, společné fáze všech scénářů, doplnění rezervy právě jednou, růst rezervy při snížení odběru, chybějící fáze/příkony/připojení, kapacita zásuvek, neznámý/nepotvrzený přívod, obálka versus scénář, validace poznámky a atomické odmítnutí chybného JSON.
- Ověřen export/import JSON projektu i export bilance s novým rozpisem, autosave/F5, undo/redo, původní migrace v1–v15, CSV a cenové podklady. Syntetické screenshoty 390/768/1024/1440 px, tabulky mají vlastní vodorovný posuv.
- Skutečný bytový JSON byl obnoven z místního materiálu přijetí PR #15. Zachováno 81 prvků a 16 okruhů; znovu nalezeno 6 spotřebičů bez připojení, 7 svítidel bez příkonu a nepotvrzený přívod. Uložené scénáře jsou všechny na 100 %. Známý příkon a rezerva se ověřily samostatně, zdrojový soubor ani jeho parametry nebyly přepsány. Soukromá geometrie, JSON a PDF jsou pouze v ignorovaných místních výsledcích.
- PDF celého bytu: 14 stran A4, vykresleno Popplerem a vizuálně zkontrolováno; opakované hlavičky tabulek, rozměry otvorů, fáze, neznámé příkony, chybějící připojení a původní výkaz čitelné. Kontrolní syntetický PDF a úzký dialog také vizuálně ověřeny. Fyzická tiskárna netestována.

## Otevřené hranice a další pořadí

1. Potvrdit skutečný přívod, štítkové příkony světel, připojení a doložené provozní scénáře; bez nich nelze uzavřít dostatečnost 3×25 A. Nebyl dosazen fiktivní koeficient, změněn přívod ani automaticky připojen spotřebič.
2. #1 / #9: odborně doložené provozní režimy a jejich posouzení na jednom skutečném rozdělení fází; nyní je porovnání vysvětlitelné, společná optimalizace více scénářů není implementována.
3. #3: pokračovat ověřením úplných normových pravidel, vstupů a podmínek jednotlivých ochran; změna nerozšiřuje dosavadní normové záruky, selektivitu či tepelnou verifikaci. Číselné normové koeficienty nejsou nově tvrzeny.
4. #11: dosavadní inventář a výkaz zůstávají zdrojem množství; plná obousměrná navigace plán–přístroj a všechny původní akceptační požadavky zůstávají otevřené. Nový rozpis není druhým inventářem.

---

# Přijetí PR #15 po nezávislé kontrole (1. 12. 2026)

- `git range-diff` potvrzuje stejné změny všech tří commitů PR #14 ve větvi PR #15 (odlišná SHA po převzetí). Samostatný merge #14 není potřeba.
- Soukromý původní bytový JSON v15 byl dohledán v příloze dřívější konverzace a skutečně načten v Chrome. Import do v16, všechny čtyři kroky, přepočet, zachování původních tras a připojení, undo, autosave a F5 prošly. Zdrojový JSON nebyl změněn; soukromá geometrie ani PDF nejsou součástí repozitáře.
- Délky všech tří zakreslených tras a všech třinácti nezakreslených odhadů byly přepočteny nezávisle z geometrie. Rezerva se uplatní jednou, neznámé svislé části a původní trasy nejsou označeny jako ověřené. Materiál a pokládka zachovávají dílčí množství.
- Na stejném projektu byly samostatně ověřeny tři nezávislé 30mA ochrany světelných okruhů v navržené skupinové variantě a dvě skutečné větve 2N včetně pólů 2P+N. Návrh ochrany byl vyhodnocen bez změny uloženého projektu.
- Při kontrole byly opraveny chybějící kóty dveří a oken, závislost výkonových popisků spotřebičů na skrytých značkách a ořez vzdálené ruční kóty. Nový syntetický browser test před opravou selhal a po opravě prochází. Výkres se měří včetně skutečných SVG textů a kót bez změny editoru. V doplňovaných položkách výkazu jsou české názvy místo interního `fixed`.
- `npm test`: **92 passed / 0 failed**. Chrome: **64 passed / 0 skipped**, včetně soukromého projektu. Ověřen tisk projektu (12 stran) i samostatného výkazu (6 stran) na reálném JSON, navíc syntetické PDF s vynesenou kótou; všechny stránky vyrenderovány a vizuálně zkontrolovány. Fyzická tiskárna netestována.
- Softwarová akceptace nepotvrzuje hotový elektroprojekt. Ve vstupu zůstávají neznámé příkony světel, chybějící připojení, nepotvrzený přívod a překročení zadaného limitu. Aplikace tyto stavy zobrazuje včetně tisku. Úplná kontrola ČSN a montážních podmínek nadále otevřena, širší issues se neuzavírají.

---

# ElektroPlan 0.5.2 — stabilizace #10 / #11 / #12 (1. 12. 2026)

Výchozí main: `53974e1bf15126d7365d3c1ce83bc387b9aea761`. Přečteny otevřené issues #1, #3, #4, #7–#12, posledních deset commitů a otevřený PR #14. Tisk již byl v main; prioritou byly úplnost výkazu a jeho praktický tisk. Samostatná větev `fix/stabilize-routes-print` zahrnuje všechny tři commity PR #14, jeho původní větev nebyla změněna. Windows pracovní složka nepřijímá zápis; použitá kopie je `C:/Users/naskek/AppData/Local/Temp/elektroplan-stabilize-20261201`.

## Výsledné změny

- Částečně zakreslený okruh má výslovný řádek chybějící trasy s neznámou délkou. Známá část materiálu a pokládky se zachová i při neznámém dalším množství stejného kabelu a bez závislosti na pořadí položek. Nulová známá část s neznámou svislou délkou nezmizí.
- Rozlišeny geometrická trasa, společné úseky a součet vodorovných délek kabelů. U souběhu jsou typy a počty kabelů; křížení se neslučuje. Geometrie není potvrzení stavební drážky. Staré trasy zůstávají k ověření.
- **Tisknout projekt / Jen výkaz**: nezávislé SVG pro celý plán a kabely, všechny umístěné značky a rozměry bez filtrů, zoomu, výběru a rozpracovaných bodů. Bez duplicitních ID. Neumístěné prvky a neznámé měřítko mají upozornění. Na každé části je identifikace podle místností a datum, při absenci údajů Nezadáno.
- Opraven prázdný úvodní list; výkresy A4 naležato, soupisy na výšku, opakované hlavičky tabulek a nedělené řádky. Tisk neobsahuje přiřazovací editory, tlačítka ani výchozí prázdné disclosure hlavičky. Dlouhé seznamy se stránkují.
- Tisk obsahuje známý příkon, scénářové / nominální proudy fází, větve 2N, skutečně vybrané přístroje, póly, citlivost a typ chrániče, diagnostiku závad i neověřených údajů. Neznámý jistič není `null A`. Oceněné nevyhovující větve zůstávají vyloučeny stejným PanelEngine jako na obrazovce.
- Materiál má volitelnou evidenci **Cena z KV Elektro**: konkrétní odkaz, datum, cena za jednotku a režim DPH. Volitelné `estimateSettings.priceSources` ve v16 se uloží s cenou; CSV a tisk zachovají zdroj. Přímá změna ceny ruší staré označení zdroje. Není zavedeno automatické stahování cen, převod balení ani dopočet DPH; všechny nové cenové údaje v testech jsou syntetické.
- Čeština v UI, stejné čtyři pracovní kroky, JSON v16, ID, vazby, ruční fáze, historie a autosave.

## Lokální ověření

- Výchozí main: `npm test` 83 úspěšných záznamů, Chrome 57 passed / 1 skipped.
- Výsledek: `npm test` **92 passed / 0 failed**, včetně dvou původních souborových sad s 19 a 29 vnitřními kontrolami (celkem 138 logických kontrol).
- `npm run test:e2e`: **62 passed / 1 skipped**, skutečný Google Chrome 158.0.8127.88, Windows, channel chrome, port 51865, poslední kompletní běh 55,2 s. Skipped je pouze opt-in soukromý projekt; nebyl poskytnut. První běh odhalil staré očekávání úplně neznámé drážky, nahrazené kontrolou známé části s `+ ?` a `complete:false`.
- Nové regrese: 5 m společného souběhu / 15 m kabelů, neúplné a zastaralé trasy, neznámé měřítko, známý mezisoučet při opačném pořadí položek, chybějící připojení spotřebiče; zdroj ceny / validace / undo / přepočet / JSON / F5 / CSV / tisk; filtry a zoom při tisku, 16 okruhů, chybná sdílená ochrana osvětlení, neznámý hlavní jistič, 2N 7,2 kW se dvěma větvemi přibližně 15,65 A, neumístěné prvky a obrazový podklad.
- Dva skutečné PDF z Chrome byly vyrenderovány Popplerem a prohlédnuty po všech stránkách: 16 okruhů **8 stran**, plán s místností / kótami / kabelovou trasou **5 stran**. Po opravách bez prázdné úvodní strany, ustřiženého plánu nebo ovládacích polí. Tiskový dialog v automatických testech je zachycen; nebyla použita fyzická tiskárna.
- Celý původní scénář od prázdného plánu přes spotřebiče, okruhy, trasu, ceny až po CSV a F5 zůstal zelený; včetně importů v1–v16, IndexedDB konfliktů a šířek 390 / 768 / 1024 / 1440 px. `git diff --check` bez chyb.

## Zbývající rozsah

Žádný úplný licencovaný text ČSN ani odborná revize nebyly doplněny. #3 zůstává předběžným výpočtem; pravidla ochrany osvětlení a vícefázových větví jsou zachována s původními zdroji a diagnostikou. #10/#11 nejsou kompletním fyzickým modelem potvrzených tras, větvení, montážních podmínek a svislých souběhů. #12 stále vyžaduje praktickou akceptaci na konkrétním uživatelově projektu / tiskárně. Issues nejsou automaticky uzavírány. CI a stav GitHubu se ověřují samostatně po push; main ani Pages se touto větví nemění.

---

# Ověření 0.4.0 — logická Schéma #9

Datum: 30. 11. 2026. Výchozí main ověřen přes GitHub i následný `git fetch`: `5df9bf3351dd1f74ba9e4d1bb0f6075b39153852` (0.3.4), bez cizích změn. Původní složka Windows je prázdná a nepřijímá zápis; samostatný čistý klon z předchozí ověřené kopie v `C:/Users/naskek/AppData/Local/Temp/elektroplan-issue9`, origin přepnut na naskek/elektroplan. Soukromé soubory z předchozího projektu nebyly kopírovány ani použity.

## Výsledek a datový kontrakt

- JSON v16: jedny kanonické `prvky` / `okruhy`, elektrické objekty bez povinného XY, samostatný TopologyEngine a odvozená stabilní ID uzlů / vazeb. Žádná kopie inventáře. V16 se nepředstírá jako zpětně kompatibilní v15.
- Migrace v1–v15 zachová identity, připojení, ruční fáze, známý i neznámý výkon, větve 2N, staré kabely a jejich geometrii / svislé délky, ceny, opravy a roomState. Vadná vstupní data nenahradí aktuální projekt. Staré nekompatibilní vazby se diagnostikují a zachovají.
- Podpis přijatého zadání nezahrnuje XY, natočení, názvy ani stav místností. Změna elektrických vstupů je viditelná jako požadavek na přepočet; Použít návrh zachová existující ruční rozhodnutí. Nezafixované fáze jsou živý předběžný návrh, nikoli automaticky potvrzené projektové rozhodnutí.
- Změna členství / panelu / kabelu už nevyžaduje odstranění trasy. Původní fyzický kabel zůstává uložen, má verzovanou kontrolní informaci a explicitní stav k ověření. Přepočet ji nemaže; potvrzení vyžaduje soulad trasy se současným schématem a polohami. Metráž a ceny zůstávají, dotčený výkaz je neúplný.
- Schéma: přívod → hlavní vypínač → rozvaděč → okruhy. Žádné předpokládané RCBO na jednotlivých větvích. Jištění zatím neurčeno; nominály / typy ochran / SPD nevymyšleny. Výběr okruhu otevře členství a fáze. V grafu je pouze stav tras, žádná fyzická metráž a žádný samostatný soupis místností.
- Existující automat může být explicitně neznámý (`mainA:null`), nelze jej potvrdit jako nulový nebo dostatečný. Fixace `r:` / `p:` / `a:` a fáze spotřebiče se kontrolují společně; konflikty zůstávají viditelné. Původní 1500 W model rezervy beze změny, přepínač z #1 není součástí #9. Hlavní graf uvádí instalované známé zatížení odděleně.
- Neumístěný bod lze vybrat ze Zakázka a umístit do půdorysu pod stejným ID; před umístěním jeho délka není známá. Čtyři hlavní kroky, kreslení stěn / kót, roomId z #8 a původní pravoúhlé trasy zůstávají.

## Lokální důkazy

- `npm test`: **95 logických kontrol**, **52 položek Node runneru** (původní dvě souborové položky obsahují 19 a 26 interních testů místo jedné). Zahrnuje všech 82 kontrol 0.3.4 a 13 nových kontrol TopologyEngine / fází / neúplného kabelového výkazu. Bez chyby.
- `npm run test:e2e`: **47 prošlo, 1 přeskočen**, skutečný instalovaný **Google Chrome 158.0.8127.88**, channel chrome, Windows. Port závěrečného běhu **51843**. Přeskočen jen původní opt-in soukromý byt, který nebyl poskytnut.
- Sedm nových browser scénářů: logické body / panel / 2N bez XY → Schéma / Zakázka / CSV / JSON / F5 / umístění / undo; posun / změna měřítka / otočení / pořadí / přejmenování / rozdělení místnosti bez změny elektrických vazeb; editace členství u skutečného kabelu a jeho uchování při undo / redo / importu / F5; změna příkonu → řízený přepočet → zachované ruční fáze / kabel → výslovná kontrola trasy; neznámý přívod / jednofázový konflikt / chybné staré připojení bez tichého přepojení; samostatné roundtripy všech v1–v15 včetně tras od v9 a spotřebičů od v14; vadná verze topologie / duplicitní členství / vadné XY / neplatný panel bez nahrazení projektu.
- Zachovány všechny dosavadní #8 roomId, #1 load / připojení / scénáře a celý prázdný projekt → Půdorys → Schéma → Kabelové trasy → Zakázka / ceny / CSV / JSON / IndexedDB. Dva rozvaděče / žádný rozvaděč, neznámé příkony a nedostatek fází z původních scénářů zůstaly zelené.
- Snímky Schéma, konfliktů a soupisu ověřeny na **390 / 768 / 1024 / 1440 px**. Graf má vlastní posuv; stránka nemá vodorovný přetok. Snímky jsou jen ze syntetických projektů v ignorovaném test-results. Soubory JS ověřeny na syntaxi, `git diff --check` čistý.

## Meze přejímky

#9 zůstává otevřený pro praktické potvrzení uživatelem. Nejde o ověření jeho konkrétního bytu nebo elektroinstalace. Neznámé údaje a staré trasy jsou úmyslně viditelné. Schéma nepřidává vlastní normový engine; ochranné přístroje ani jejich ruční výběr / ověření nejsou hotové (#3). Starší prostorový RCBO scénář v rozpočtu se zachovává pouze jako označená varianta. Úplná fyzická rozvětvená topologie, stavební podmínky / společné trasy a neznámé svislé délky jsou #10; další integrace množství a cen #11. Přepínač rezervy je samostatný požadavek #1. Kritéria se mají vyhodnotit podle tohoto rozsahu, ne jako plný projekt podle ČSN.

Před push se main znovu ověřuje a odesílá pouze fast-forward; CI a Pages se kontrolují po zveřejnění. Jejich konkrétní odkazy a stav přejímky jsou v issue #9. Níže zůstává historický záznam předchozích verzí.

---

# Ověření 0.3.4 — trvalé místnosti #8

Datum: 30. 11. 2026. Před prací ověřen main / HEAD `219477824bb459473db4febe97cf26cbf3925ea6` (0.3.3), čistý klon. Původní pracovní složka Windows byla prázdná a test zápisu selhal; implementace a ověření proběhly v `C:/Users/naskek/AppData/Local/Temp/elektroplan-issue8`. Před publikací byl vzdálený main znovu porovnán. Soukromá data nebyla použita.

## Rozsah

- Trvalý registr místností nad původním pravoúhlým detektorem; jméno, plocha, obvod, vlastní / výchozí výška a příslušnost prvků používají roomId. Malé změny stěn a pořadí buněk zachovají identitu i nepřesunuté body na stěnách. Kreslení stěn, kót a tras nebylo nahrazeno.
- Rozdělení / sloučení / odstranění archivuje původní místnost a zachová staré odkazy s konfliktem. Nikdy se automaticky nevybírá dítě nebo sousední prostor. Nové body na společné stěně zůstávají Nezařazeno i při připojeném spotřebiči; vnější stěna s jediným sousedním prostorem je jednoznačná.
- Plochy a kontrola stěn otevře stávající boční zásuvku Půdorysu. Přehled, jméno a výšky jsou dostupné bez elektrických nástrojů. Konfliktní popisky lze přiřadit zde, elektrické prvky v Zakázka nebo jejich vlastnostech. Běžné přiřazení je v soupisu sbalené; Podle typu / Podle čísla zůstává.
- Schéma, návrh, připojovací kapacity, osvětlení, soupis a CSV čtou stejná roomId. Schéma / Zakázka označují koncept geometrie; čtyři kroky zůstávají. Žádné kopie objektů, automatické mazání okruhů, ručních fází, vazeb nebo tras.
- JSON zůstává v15 s volitelným `roomState.version:1`; nový kontrakt je v ADR 001. Import, snapshoty, autosave a IndexedDB používají tentýž registr. Starší aplikace při vlastním exportu nové volitelné údaje ztratí; nový kontrakt vyžaduje pro zachování roomId verzi 0.3.4 nebo novější.

## Ověřeno lokálně

- `npm test`: **82 kontrol**, 39 položek Node runneru (dvě původní souborové položky obsahují dalších 26 a 19 interních kontrol místo jedné). Šest nových testů RoomEngine: pořadí / dělení buněk / nový prostor, malé úpravy a přejmenování, rozdělení, sloučení a odstranění, vnitřní / vnější stěna, připojený spotřebič bez hádání, výslovné nezařazení, přesun, validace, nepřesunutý bod na posunuté stěně.
- `npm run test:e2e`: **40 prošlo, 1 přeskočen**; skutečný instalovaný **Google Chrome 158.0.8127.88**, channel chrome, Windows, port **51837** (4173 je v prostředí nedostupný). Vynechán pouze opt-in soukromý projekt, který nebyl poskytnut.
- Šest nových Chrome scénářů: přejmenování / výška / undo / redo; malý posun stěny, jiné pořadí prvků a buněk / nová místnost; plný průchod čtyřmi kroky a opakovaný návrh; hranice dvou pokojů, vnější stěna a nezařazený bod; ruční volba / výslovné Nezařazeno / obnova; rozdělení, přiřazení popisku a jeho výšky, sloučení a odstranění; import a roundtrip v1–v15 / vadné roomId; dva pokoje s dveřmi bez elektro, výchozí výška a nezamknutý koncept; přesun do jiné místnosti, potvrzení ve vlastnostech, zachovaná vazba, okruh a fáze. Každý scénář zahrnuje více úkonů, nejde o šest samostatných tvrzení.
- Porovnána ID a členství okruhů, ruční fáze, přípojky, nezměněné kabely, ceny, počty jedinečných položek, plochy / obvody a skutečné pořadí řazení. CSV, undo/redo, export/import, F5 a IndexedDB prošly. Dosavadní sada #1 a schema-ui.js zůstala zelená.
- Snímky panelu místností, běžného soupisu i konfliktů vizuálně zkontrolovány. Nové volby v soupisu prověřeny při 390 / 768 / 1024 / 1440 px; tabulka má vlastní posuv, stránka se neroztahuje. Snímky a stopy zůstávají v ignorovaném test-results.

## Omezení a zbývající práce

Překryv větší než 50 % menšího prostoru a jednoznačnost 1:1 řeší běžné úpravy, nikoli libovolnou zásadní přestavbu. Při nejistotě se uchovají původní údaje a vyžádá se volba; místnost odstraněná a znovu nakreslená se automaticky neprohlásí za tutéž. Ruční přiřazení může vyjadřovat logickou příslušnost i mimo aktuální pozici. Obrazové projekty bez rozpoznané geometrie zůstávají nezařazeným konceptem. Testována byla syntetická geometrie, nikoli konkrétní byt ani jiné prohlížeče / fyzická instalace.

#8 se ponechává otevřený pro praktickou přejímku s doloženými kritérii; úspěšné regresní testy nejsou samy uzavřením issue. Nezávislá topologie bez XY a řízená invalidace #9, úplný fyzický model #10 a navazující integrace #11 zůstávají otevřené. CI a Pages se ověřují po push; odkazy a skutečný stav jsou v issue #8. Následují historické záznamy.

---

# Ověření workflow 0.3.3 — mezikrok #7

Datum: 30. 11. 2026. Ověřený výchozí main: `822302104c2dccd08335d2ce608bd4e6764d541f`.

- Čtyři hlavní záložky: **Půdorys / Schéma / Kabelové trasy / Zakázka**. Schéma je odvozený SVG přehled elektrické struktury, nikoli soupis místností. Výpočtové tabulky jsou v rozbalovacích podrobnostech. Původní stěny, rozměry a pravoúhlé trasy se nenahrazují.
- Graf používá existující ID a kompatibilní výslovné vazby; chybné staré připojení nevytváří falešnou větev. Chybějící rozvaděč, nepřiřazené body, neznámé zátěže a nepotvrzený přívod zůstávají viditelné. Přerušované vypínače / RCBO jsou pouze předpoklad; jejich proud a typ se nevymýšlejí.
- Výběr okruhu myší nebo klávesnicí otevírá členy a původní správu okruhů / fází, najde body v Půdorysu nebo Kabelových trasách. Vlastnosti symbolu odkazují zpět do Schéma a do zvýrazněné řádky soupisu Zakázka. Řazení Podle typu / Podle čísla zůstává.
- JSON v15 beze změny; žádná druhá kopie logických objektů. Nové volby grafu nejsou ukládána do projektu. Dokončené okruhy, ruční vazby, fázové fixace, ceny, CSV, undo/redo a IndexedDB používají původní model.

## Ověření

- `npm test`: **76 výpočtových kontrol**; 33 položek Node runneru včetně dvou souborových položek s 26 a 19 interními kontrolami. Bez selhání.
- `npm run test:e2e`: **34 úspěšných scénářů**, 1 opt-in soukromý projekt vynechán, protože nebyl poskytnut. Skutečný instalovaný **Google Chrome 158.0.8127.88**, Playwright channel chrome, Windows. Lokální port 29717 (4173 byl nedostupný).
- Prázdný plán → místnost / dveře / značky → grafický návrh → přijetí → Kabelové trasy / vytvoření trasy → Zakázka / cena → CSV → F5 → import JSON. Návrh i ceny mají undo/redo. Bez automatických fyzických vazeb.
- Nové kontroly: přesně čtyři kroky a jejich další akce; graf ihned bez tabulek; výběr z klávesnice; změna ruční fáze a názvu; přechody po ID schéma ↔ plán ↔ soupis; přesun bodu a opakovaný návrh bez změny členství / fixací; dvě skříně, okruh bez skříně, neznámý příkon, 2N při jednofázovém přívodu a nekompatibilní stará vazba 230 V.
- Zachována sada #1: explicitní připojení, neplatné / roztržené vazby, scénáře a nominální překročení. Import v1–v14 a v15 roundtrip, chybné importy, místní záloha a konflikt revizí, pravoúhlé rohy, vlastní kabely a ceny, změny polohy a vrstvy.
- Snímky Schéma (včetně částečného stavu) vizuálně zkontrolovány; Schéma i Zakázka ověřeny při šířkách 390, 768, 1024, 1440 px. Úzký graf má vlastní vodorovný posuv bez rozšíření stránky.

## Hranice a další práce

#7 zůstává otevřený. Toto je funkční UX nad stávajícím modelem, nikoli dokončení #8–11. Stabilní roomId a explicitní místnost (#8), logické body bez XY, migrace a řízená invalidace (#9), rozvětvené vedení, neznámé délky a zastaralost tras (#10), plná integrace takového modelu do výkazu (#11) zbývají. Dnešní nové návrhy stále používají geometricky odvozené místnosti a výkaz obsahuje označené hrubé odhady délek. Přístroje, jištění, SPD a normový soulad nejsou ověřeny. Ověření se týká syntetických projektů, nikoli konkrétního bytu.

CI a Pages se ověřují po push; jejich stav je uveden v aktualizaci issue #7. Následují historické záznamy předchozích verzí.

---

# Ověření Spotřebiče 0.3.2 — tři dohodnuté body #1

Datum: 30. 11. 2026. Výchozí main: `71461f158ad8933f12cea89ec4c7ca847d50e0ac`.

- Volitelná vazba je ve vlastnostech viditelná bez rozbalování. Blízký bod se jen nabídne, výběr zůstává prázdný. Kontrolují se 230/400 V, zásuvka/vývod a obsazenost. Rozšířený návrh vyžaduje samostatné potvrzení každé vazby nebo dovoluje pouze okruhy bez vazeb. Kabely se nevytvářejí.
- Neplatná stará vazba nesloučí vícefázový spotřebič do jednofázové zásuvkové skupiny. Zátěž zůstává a neobsadí rezervu nesprávné zásuvky. Vazby lze rozpojit; odstranění bodu hlásí roztrženou vazbu. Prázdný návrh samostatné potřeby se při připojení odstraní s přenosem fixace, konfliktní fáze změnu blokují.
- Přívod 1/3 fáze a stávající hlavní jistič jsou viditelné v bilanci. Scénář a nominální zatížení s rezervou se porovnávají zvlášť na stejných fázích. Překročení nominálního zatížení zůstává chybou při snížené současnosti. Kandidát z běžné řady je pouze orientační, nemění přívod a vyžaduje před případným zvýšením ověření sítě/vedení/ochrany a souhlas distributora. Při neúplných či rozporných údajích se neurčuje.
- Zdroj údajů, předpoklad PF=1, rovnoměrné větve a neznámé údaje jsou odlišeny. Štítkové proudy mají přednost i při nesouladu s příkonem; nesoulad však brání výroku o dostatečnosti a kandidátovi. Scénáře Vaření / Praní / Vytápění mají přímou editaci po spotřebičích, 0–100 %. Původní hodnoty 100 % se nemigrují na jiné skryté koeficienty; shodné scénáře se označí. Instalovaný příkon se nemění.

## Provedené kontroly

- `npm test`: **33 úspěšných položek Node runneru**, z toho dvě původní souborové položky obsahují 26 a 19 samostatných interních scénářů (celkem 76 kontrolních scénářů). Nový `tests/spotrebice.test.cjs` má 11 případů včetně matice 1N/2N/2L/3N/3L × zásuvka/pevné připojení × druhy bodů, rezervy, rozporných údajů, fixací a neměnnosti vstupů.
- `npm run test:e2e`: **31 prošlo, 1 přeskočen** v instalovaném **Google Chrome 158.0.8127.88** na Windows, Playwright channel `chrome`. Použit lokální port 51817 (výchozí 4173 nebyl dostupný). Žádný simulovaný DOM.
- Devět nových Chrome scénářů: explicitní nabídka u správné zásuvky, odmítnutí nesprávné 400 V zásuvky pro 1N; jediné započtení a převod fixace; obsazený vývod, rozpojení, odstranění; chybná stará vazba; 1/3fázový přívod a nezakryté nominální přetížení s orientačním 3×32 A; scénáře, JSON v15, autosave, undo/redo a CSV; potvrzení každé vazby rozšířeného návrhu a varianta bez vazeb; pokročilý editor se štítkovými proudy; kontrolní 1N/2N/2L/3N/3L, PF, nerovnoměrné větve a odmítnutí neplatných importů.
- Dosavadní regresní sada zahrnuje import v1–v14, v15 roundtrip, chybný import bez ztráty projektu, obnovu po F5, konflikt revizí, vadnou zálohu, přesun připojené zásuvky, pravoúhlé rohy, ruční kabel, vrstvy, kótování, návrh okruhů, export i Zakázku. Snímky nových vlastností, přívodu a scénářů byly vizuálně zkontrolovány. Šířky 390, 768, 1024 a 1440 px pokrývají nové i původní scénáře.
- Vynechaný případ je výhradně opt-in soukromý projekt: při tomto běhu nebyl poskytnut. Neproběhlo ověření konkrétního bytu, fyzické instalace, jiných prohlížečů ani soulad s plnými ČSN. CI a Pages se kontrolují po push, jejich výsledek není předjímán.

## Zbývající širší rozsah #1

Původní issue není uzavřeno pouze na základě těchto tří úprav. Místnosti se stále odvozují z geometrie (stabilní roomId patří do #8); úplná obousměrná navigace spotřebič–bod–okruh–trasa–přístroj štítu a ověření skutečné rozvětvené topologie nejsou hotové (#9/#10/#3). Fázorové proudy, N, ochrany, připojovací podmínky a normové ověření nejsou tvrzeny. Existující editor půdorysu, pravoúhlé trasy, navigace zakázky, JSON v15, undo/redo a IndexedDB zůstávají zachovány.

---

# Ověření ElektroPlan 0.3.0

Datum: 26. 11. 2026. Výchozí main: `5abac056c213f00b5bd2d7e4a9677db20d039373` (0.2.1). Původní ověřená verze je zachována v historii. Otevřené požadavky #1, #3 a #4 zůstávají širším backlogem; toto je minimální svislý scénář zakázky, nikoli jejich plné dokončení.

## Implementace a UX

- Tři horní kroky: Půdorys, Elektroinstalace, Zakázka. V prvním kroku jsou i elektrické potřeby; není potřeba předem vytvářet okruhy. Dveře neotevírají povinný dialog šířky. Přesné rozměry jsou volitelné, kóty a mezery ve stěnách jsou v novém plánu standardně skryté. Příkony spotřebičů na plánu jsou skryté, dokud nejsou zapnuta označení.
- Počet při kliknutí vloží více samostatných prvků jedním undo krokem; překrytí je označeno ×N. Spotřebiče při vložení ani v hlavním výpočtu nedostávají automatickou fyzickou vazbu k zásuvce.
- Dvě akce od vstupu do výpočtu k uložení návrhu: Orientačně spočítat a Použít návrh. Náhled obsahuje okruhy, fáze, délky a rozvaděč bez potvrzení po jednotlivých okruzích. Ruční okruhy, trasy a fixace se zachovají. Návrh se zastaralým vstupem nelze použít. Pokročilá správa původního prototypu zůstává dostupná.
- Materiál i práce mají jednotkové ceny uživatele, neznámá množství a neúplné délky. Neznámá cena se odlišuje od výslovné nuly. CSV používá stejný model jako UI. Export obsahuje předpoklady a upozornění na neúplný rozsah.
- JSON v15, IndexedDB, ochrana revizí a import v1–v14 zachovány. Rozpočtové nastavení a ceny jsou volitelné pole `estimateSettings`; návrhy, ceny a ruční opravy lze vrátit. Při exportu ve starší aplikaci se nové volitelné rozpočtové údaje ztratí.

## Provedené místní kontroly

- **58 výpočtových kontrol:** původních 45 a 13 nových pro potřebu místnosti bez falešného připojení, oddělení samostatných okruhů, společné trasy 3×10 m, svislé části a rezervu, zachování ručních tras, neznámé měřítko, neověřené světelné zapojení, mechanismy a krabice, prostor v oddělených skříních, neznámé versus nulové ceny a neúplné součty.
- **23 scénářů ve skutečném Chrome:** původních 18 upravených pro novou navigaci a 5 nových. Prázdný plán → místnost / dveře / spotřebiče / zásuvky / spínač / světlo / rozvaděč → společný náhled → uložení → vlastní cena → CSV → F5 → v15 reimport. Bez vynucených nativních potvrzení při rozmisťování a výpočtu. Výběr spotřebiče používá jeden HTML dialog; fyzická vazba není povinná.
- Nové browser regrese: atomické undo návrhu a počtu prvků, ceny s undo/redo a po F5, opakovaný návrh bez duplikace, ruční kabel a fixace fází, odmítnutí zastaralého návrhu, neplatné nastavení odhadu a nezakryté nominální přetížení při 10% současnosti.
- Šířky 390, 768, 1024 a 1440 px: bez vodorovného přetečení celého dokumentu. Tabulky mají vlastní posun. Reálné snímky syntetického plánu, společného náhledu a oceněné části byly vizuálně zkontrolovány. Po kontrole odstraněny opakující se dlouhé popisky cen; podklady a technické detaily jsou sbalené.
- Soukromý projekt nalezený v místní ignorované složce předchozího ověření byl lokálně importován, obnoven po F5 a zpracován novým návrhem. Zachovány prvky, existující trasy a vazby; ověřeno undo návrhu. Jeho JSON, geometrie ani snímky nejsou součástí změn ani CI.
- Konzole běžných scénářů bez chyb; očekávané chyby obnovy a kolize revizí jsou povoleny pouze v odpovídajících původních regresích. Síťové nasazení a CI se ověřují samostatně po push.

## Přijatá zjednodušení a meze

- Bez fyzické trasy jde o součet hrubých vzdáleností značek, ne průchod zdmi / zónami. Sdílená drážka těchto odhadů je neznámá. Souběhy jsou pouze přesně shodné vodorovné a svislé části; svislé souběhy, blízké paralelní a diagonální úseky se neslučují.
- Předpoklad konců 1 m/okruh, montážní rezerva 10 % jednou; svislé vedení standardně neznámé. Příkon z lumenů používá nastavenou účinnost. Šablony nejsou štítkové hodnoty, při chybějícím účiníku se používá 1 a vícefázové větve bez rozpisu jsou symetrické. Úplný výpočet osvětlení zůstává v původním editoru.
- Varianta rozvaděče s jedním RCBO na okruh je prostorový odhad. Neprobíhá hospodářské porovnání variant společných RCD/RCBO, detailní DIN konstruktor ani konečný výběr ochran. Chybějící síť, uložení, seskupení, teplota, zkratové poměry / impedance, úbytek napětí a údaje zařízení brání ověřenému výběru ochrany a průřezů.
- Ovládání světel vyžaduje skutečné zapojení; odhad přívodu nesmí být vydáván za hotovou topologii. Ruční trasy se automaticky nedoplňují ani nepřepisují, neúplné úseky zůstávají chybějící.
- Přístrojové krabice jsou odhad 1 na mechanismus. Rámečky, SPD, rozvaděčové příslušenství, spotřební materiál, typ podkladu a dodatečné práce je třeba doplnit; vlastní řádky rozpočtu a finální nabídka nejsou v tomto minimu implementovány. Ceny jsou vlastní v Kč bez automatického DPH nebo katalogových cen.
- Skupina ×N ukládá jednotlivé kusy na stejném místě jako potřebu místnosti; před přesnou ruční trasou je lze rozmístit. Množství není prostorový návrh montáže.
- Ověření UX provedl autor změny podle reálných snímků a ovládání v Chrome; neproběhl nezávislý test s dalším elektrikářem. Nebyl testován fyzický dotykový telefon, jiné prohlížeče ani chování všech historických souborů.

---

# Ověření ElektroPlan 0.2.1

Datum: 26. 11. 2026. Výchozí main: `8923213b52a22ddad4e0772ed2a1885ef32cb89f`.

## Reprodukované a opravené chyby

- **Nerovnoměrné vícefázové větve:** automatické vyvážení nabízelo jen vzestupné kombinace fází. Pro větve 20/10 A a pevné jednofázové zátěže 20/10/30 A vracelo 40 A na nejzatíženější fázi, přestože prohozením větví vznikne 30/30/30 A. Nyní zvažuje také pořadí nerovnoměrných větví; zadané fixace zůstávají závazné. Ověřen i analogický případ 3N. Výkon ani současnost se za účelem skrytí přetížení nemění.
- **Dřívější spotřebič bez připojení:** opakovaný návrh ignoroval vhodnou zásuvku, pokud již měla vlastní navržený okruh. Spotřebič nyní může být připojen ke kompatibilnímu volnému bodu ve stejné jednoznačně určené místnosti. Nadbytečný prázdný návrh se odstraní, fixace fáze se přenese; odlišné fixace a samostatné spotřebiče na společném okruhu automatické sloučení blokují. Existující trasy se nemění. Pokud připojení nelze doplnit, náhled to sdělí místo hlášení o hotovém přiřazení.
- **Vlastní název kabelu:** návrh trasy neuměl vybrat kabel mimo výchozí seznam. Při dokončení pak vznikl prázdný název, neplatný JSON a selhalo automatické ukládání. Vlastní kabel je nyní zachován ve výběru i v trase.
- **Záporný svislý úsek:** zadání se tiše změnilo na nulu. Nyní se nepřijme; uživatel dostane opravitelnou chybu a rozpracovaná trasa zůstane zachována.
- **Změna nástroje:** rozpracovaná trasa se bez dotazu zahodila, přestože přechod mezi pracovními kroky již ochranu měl. Změna nástroje a klávesové zkratky nyní používají stejnou ochranu. Zrušené potvrzení zachová body i jejich undo/redo.
- **Zdvojené ovládání:** odstraněna druhá totožná sada odkazů na výpočet, bilanci a osvětlení v pracovních obrazovkách; moduly zůstávají dostupné v bočním panelu. Patka již nevyzývá k ručnímu ukládání před každým zavřením, když je místní automatická záloha v pořádku.
- **Konzole:** odstraněn zbytečný požadavek na chybějící favicon. Běžné E2E scénáře nyní vyžadují prázdnou konzoli chyb; očekávané chyby obnovy a konfliktu revizí se povolují jen v příslušných chybových scénářích.

## Provedené kontroly

Výpočtové jádro: původních 41 kontrol a čtyři nové regrese. Samostatné kontrolní příklady používají I=P/U pro 1N, 7200/(2×230) pro 2N a P/(√3×400) pro symetrické 3N. Ověřen neznámý příkon, štítkové proudy, konflikty fixací a rezerva zásuvkových okruhů bez dvojího započtení.

Lokální úplný běh: **45 kontrol jádra a 18 browser scénářů prošlo**. Skutečný Chrome 158 / Playwright, bez mock DOM:

- Prázdný projekt → místnost a dveře s úpravou šířky → zásuvky, spotřebič, rozvaděč a svítidlo → návrh okruhů → navržená trasa → výkaz, export a obnovení po F5.
- Šest pracovních kroků, zachování filtrů vrstev, vlastnosti, zoom, pan myší, přesun připojené zásuvky s aktualizací trasy, změna rohu a undo/redo.
- Ovládací skupina 6–7–6 a atomické undo/redo. Zkratky Ctrl+Z/Y v Chrome a události s ruskými znaky při fyzických kódech KeyZ/KeyY. Ve vstupních polích zůstává nativní undo.
- Délky kabelů včetně svislého vedení a 10% rezervy, přesné souběhy, křížení, pracovní označení a CSV.
- Druh trasy a okruh jsou při nedokončené trase blokovány; po zrušení kresby jsou znovu dostupné. Tato ochrana již existovala a byla ověřena bez rozšiřování funkcí.
- Osvětlení: místnost 20 m², tok 4000 lm, UF 0,7 a MF 0,8 dávají 112 lx. Neznámé svítidlo se nezapočítává jako známá nulová zátěž.
- Nastavení současnosti, přesun fixace fáze při doplnění připojení, v15 export/reimport, staré verze 1–14 včetně obrázkového projektu a elektrické trasy v14.
- Poškozená záloha zůstává v IndexedDB a lze ji stáhnout. Druhá karta nesmí přepsat novější revizi. Export a navigace nezahodí odmítnutý rozpracovaný prvek.
- Šířky 390, 768, 1024 a 1440 px; dostupnost ovládacích tlačítek a absence vodorovného přetečení dokumentu.
- Soukromý projekt byl přečten z otevřené uživatelské karty a exportován pouze do místní ignorované složky. Lokální automatická kontrola ověřila obnovení, připojení spotřebičů, zachování tras i undo návrhu. Jeho JSON, geometrie ani obrázek nejsou součástí repozitáře.

## Hranice ověření

- Výpočet zůstává orientační. Nebyla provedena normová kontrola jištění, průřezů, ochrany, proudu N ani reálné trasy ve stavbě. Automatický návrh trasy vyžaduje kontrolu průchodů a překážek.
- Rozpracované body nejsou součástí v15 ani IndexedDB; chrání je potvrzení před ztrátou, nikoli obnovení po pádu prohlížeče.
- Starší verze byly ověřeny na malých kontrolních projektech, nikoli na všech historicky vzniklých souborech. Nebyl testován Safari, Firefox ani fyzický dotykový telefon. Ruské klávesy byly ověřeny jako browser KeyboardEvent se správným fyzickým kódem, nikoli přepnutím systémového rozložení Windows.
- Chyby zápisu byly prověřeny přes konflikt revizí a poškozenou zálohu, nikoli vyčerpáním skutečné diskové kvóty nebo výpadkem napájení.
- Přímé předání souboru přes rozšíření Chrome vyžadovalo nepovolený přístup k lokálním souborům; soukromý JSON byl proto ověřen pomocí samostatného testovacího Chrome bez změny oprávnění rozšíření.
- Při výchozím běhu se soukromý test přeskočí. Lokální úplný běh vyžaduje cestu k vlastnímu souboru. Konkrétní stav veřejného nasazení se ověřuje samostatně po odeslání commitů.


## 0.5.0 / issue #3 — 30. 11. 2026, ověřený pracovní inkrement

Výchozí čistý main byl `ad22aa8a8275d7b4f51a17ad4fe40868b711f3bb`; opakovaný fetch před commity potvrdil nulové cizí změny. Původní Windows složka nepřijímá zápis, práce probíhá v odděleném `C:/Users/naskek/AppData/Local/Temp/elektroplan-issue3`. Přečten úplný aktualizovaný #3 včetně komentáře a související #1, #7–#11 včetně komentářů; respektována ukončená implementace #8/#9.

Commity: `74752d2` — volitelný rezervní scénář #1; `b8410ea` — skutečný konstruktor, pravidla a integrace #3. Dokumentace popisuje výsledný stav, nikoli úplné dokončení issue.

### Provedené kontroly

- `npm ci`: úspěch. `npm test`: **83 úspěšných záznamů runneru**, z toho dvě souborové položky obsahují 19 a 29 jednotlivých kontrol, tedy **129 logických kontrol**. Nově 30 testů PanelEngine, tři rezervního režimu a jeden oddělení panelu od revize tras.
- `npm run test:e2e`: **54 passed, 1 skipped**, skutečný instalovaný Google Chrome **158.0.8127.88**, Windows, channel chrome. Jediný skip je existující opt-in soukromý projekt, který nebyl poskytnut. Kompletní poslední běh měl port 51844, 41,4 s; nikoli simulovaný DOM.
- Sedm nových scénářů panelu: volitelná rezerva, plný editor → ruční přístroj → strategie → jednopólová schéma → ceny/CSV → JSON/F5, chybné seskupení světla, smíšený N, nesprávné póly/PEN, kolize a fixace poloh, undo/redo, přepočet, dva panely a atomické odmítnutí vadné konfigurace, dvojklik na značku, skutečný drag-and-drop na DIN. Žádné soukromé podklady nejsou publikovány.
- Unit negativní a hraniční případy: 1N/2N/2L/3N/3L, 7,2kW 2N, chybějící Zs/Ikz/Iz a montážní podmínky, přetížení, nedostatečná vypínací schopnost, nesprávný proud/typ/póly RCD, společné odpojení, společný N za různými RCD, světlo na společném RCD, čas a úbytek bez ověřených limitů, chybějící SPD/AFDD, síť TN-C / nerozdělený PEN, dvě rozvodnice, data mimo ověřený den, původní vs. ruční rozhodnutí, fyzická šířka / kolize / rezervní kapacita, odfiltrování závad včetně závislých MCB z výkazu.
- Zachované plné regrese půdorysu, stálých roomId, tras, v1–v16, volitelných poloh, uživatelských připojení, fixací, IndexedDB, autosave konfliktů, CSV/cen a undo/redo. `git diff --check` bez chyb.
- Snímky panelu při **390 / 768 / 1024 / 1440 px** a obraz skutečné přetažené konfigurace vizuálně zkontrolovány. Horizontální schéma a DIN mají vlastní posuv, pole se na telefonu skládají do jednoho sloupce; zavírací hlavička je při posuvu přístupná. Snímky jsou pouze v ignorovaném test-results.

### Co se nesmí vykládat jako dokončené

Žádný úplný licencovaný text ani odborná revize nebyly dostupné. Verze pravidel/registru jsou odděleny od UI; veřejná metadata jsou ověřena k 30. 11. 2026 a dvě podmínky mají odkazy na konkrétní články ve veřejných výkladech expertů TNK 22. Články bez přístupu zůstávají null, ne odhadnutým číslem. Katalogové ověření nikdy neodemyká celkové `pass`.

Neproběhl konečný normový výběr automatů, tabulkový výpočet korekcí Iz/I₂, výpočet poruchové smyčky a doby odpojení, komplexní selektivita/koordinace RCD/SPD, posouzení AFDD/vnějších vlivů či zvláštních instalací, tepelná/konstrukční verifikace nebo revize. Další rozvaděče mají vlastní přístroje/strategie a vazby, ale zatím používají společné vstupní nastavení sítě/přívodu LoadEngine. Přesun přístroje na DIN nemění elektrickou topologii ani revizi kabelu. Neznámá šířka a prázdná zásuvka se nevydávají za známou nulu.

Issue #3 zůstává OPEN. Praktická přejímka na vlastním projektu uživatele, plná evidence normových článků a úplné splnění akceptačních kritérií nejsou potvrzeny. Úplný fyzický model #10 a další integrace #11 nejsou touto změnou dokončeny. Stav CI/Pages se ověřuje až po odeslání výsledného HEAD.
