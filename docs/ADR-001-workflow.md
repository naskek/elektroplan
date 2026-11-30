# ADR 001 — Oddělení půdorysu, elektrické topologie a tras

Stav: geometrická identita #8 implementována v 0.3.4; oddělená topologie a fyzický model #9–11 zůstávají návrhem.

## Kontext a technologické rozhodnutí

ElektroPlan je lokální rozpočtová webová aplikace publikovaná jako statická stránka. Výpočty již mají samostatná jádra load-engine.js, circuit-engine.js a estimate-engine.js; estimate-ui.js je modul prezentační logiky, zatím závislý na globálním stavu. Většina editoru, geometrie, validace, historie a ukládání byla v index.html. Přepis do Pythonu nebo přidání serveru nepřináší v této fázi dostatečný přínos: znamenal by nové nasazení nebo runtime, přenos dat a další integraci. SVG zůstává pro vektorový půdorys, výběr a měření. Případné knihovny pro geometrické průniky a grafy vyhodnotit až na konkrétním případu a jeho testech; nepřidávat druhý kreslicí engine jen kvůli refaktoringu. TypeScript a Vite jsou kandidáty po oddělení datových kontraktů, nikoli podmínkou tohoto kroku.

První krok: přesun stávajícího hlavního klasického skriptu beze změny chování do app.js. Pořadí skriptů, globální lexikální vazby, inicializace, formát v15 i ukládání zůstávají stejné. Testovací server výslovně povoluje nový soubor. Toto je organizační mezikrok, nikoli hotová modularizace.

## Cílové hranice modelu (návrh, ne současné JSON)

- Geometry / místnosti (#8): geometrie, měřítko, stabilní roomId nezávislé na názvu a pořadí detekce, výška; rozdělení/sloučení místnosti vyžaduje explicitní mapování. Obrazové projekty bez rozpoznaných místností potřebují uživatelem potvrzenou oblast nebo nezařazený stav.
- Inventory / schéma (#9): logické body a spotřebiče mají stabilní id, roomId a typ; pozice není povinná. Počty se odvozují z logických identit, ne z počtu vykreslených značek. Okruh odkazuje na ID členů, rozvaděč a fázové fixace; není podmíněn souřadnicemi ani trasou.
- Placement / trasy (#10): umístění odkazuje na logické ID; kabelové segmenty odkazují na koncové body a okruh. Před umístěním délka není známá; předběžný odhad má explicitní zdroj a nejistotu. Úplný rozvětvený graf není součástí dnešního modelu. Posun bodu nemění příslušnost k okruhu; změna členství označuje dotčené trasy k revizi a nemaže je bez potvrzení.
- Zakázka (#11): odvozené množství z logických identit a fyzických segmentů, samostatně délka kabelu a geometrické společné úseky. Ruční ceny a odchylky zůstávají zachovány podle stabilních klíčů. Neznámý objem není nula.

Tok závislostí: půdorys → inventář/schéma → umístění/trasy → výkaz. Bilance může běžet bez umístění. Přesun ovlivní délku a výkaz, nikoli schéma; změna výkonu ovlivní bilanci a případně návrh ochrany; změna příslušnosti označí příslušné trasy jako neaktuální. Ruční fixace a trasy se nepřepisují bez potvrzení.

## Migrace a ověření

V15 zůstává v prvním kroku beze změny. Před zavedením nového formátu navrhnout explicitní migraci existujících prvků/okruhů s uchováním ID, souřadnic, tras, vazeb, nastavení a cen; nikdy nevyvozovat jistou místnost z nejednoznačné polohy. Nový kontrakt musí projít round-trip testy, undo/redo, IndexedDB a reálnými browser scénáři. Nezavádět nekompatibilní strukturu dříve, než ji umí obsloužit editor i výpočtová jádra.

Další práce: #8 stabilní místnosti, #9 logická topologie bez XY, #10 fyzické umístění/segmenty, #11 integrace výkazu. Předběžné výpočty nejsou doklad souladu s ČSN.

## Implementovaný mezikrok 0.3.3 (30. 11. 2026)

Výchozí main byl před úpravou ověřen na `822302104c2dccd08335d2ce608bd4e6764d541f`. Čtyři hlavní záložky nyní odpovídají Půdorys → Schéma → Kabelové trasy → Zakázka. Interní klíč `calc` zůstává pro Schéma, `routes` je samostatný krok. Původní kreslení stěn ani pravoúhlý editor se nenahrazují. Neaktivní historický panel Rozvaděč není další hlavní záložka.

`schema-ui.js` je odvozený SVG pohled nad `items`, `circuits` a výsledkem stávajícího LoadEngine. Členství se čte z `pointIds`, `applianceIds` a výslovných `connectionPointId`; nedochází k duplikaci entit ani k vyvozování spojení z křížení čar. Automatická kompozice sdružuje okruhy podle `panelId`. Přívod a předpokládaná ochrana jsou zřetelně předběžné, chybějící rozvaděč a nezařazené body se neztrácejí. Řetěz na obrázku není podrobné zapojení světelných spínačů. Přepočet používá dosavadní demandOnly návrh s kontrolou zastaralého náhledu; ruční fyzické vazby se automaticky nevytvářejí.

Výběr okruhu otevírá původní správu členství a fází, odkazuje na stejné ID v plánu / trasách. Vlastnosti symbolu odkazují do Schéma a do zvýrazněné řádky Zakázka; soupis zůstává jediný v horní části Zakázka včetně obou řazení. Podrobné výpočty a rozpočtové odhady se pouze přesunuly do rozbalovacích detailů, datové vzorce se nemění.

Projektový kontrakt **v15 se nemění**, migrace do nové logické struktury neproběhla. Výběr v grafu a zvýraznění soupisu jsou pouze dočasný stav UI. Stávající importy, autosave/IndexedDB, historie, ceny a CSV používají původní model. Přesun zachovává již uložené členství a ruční fázové fixace; nové dosud nezařazené prvky se nadále navrhují podle geometricky odvozených místností. Graf nepotřebuje XY pro vlastní kompozici, ale aplikace a validátor v15 je pro elektrické prvky stále vyžadují. To **nesplňuje** akceptaci nezávislé topologie bez souřadnic.

Zůstává otevřeno: #8 stabilní roomId a explicitní přiřazení nejednoznačných místností; #9 nezávislá logická inventura a migrace, řízená invalidace návrhu, úplný kontrakt ochran; #10 vazba umístění a skutečného rozvětveného vedení, neznámé délky a zastaralost tras; #11 integrace této nové struktury s výkazem. Hrubé délkové odhady v nynějším výkazu zůstávají označené jako odhady. #7 proto zůstává otevřený.


## Implementace #8 v 0.3.4 — trvalé místnosti

Původní `roomAreas` nadále hledá pravoúhlé uzavřené prostory, počítá stejné plochy, obvody, hrany a kóty. Pouze přidává obdélníkové buňky prostoru, vodorovně sloučené proti růstu při dodatečném dělení souřadnicové sítě. Interní flood-fill ID zůstává lokální. `projectRooms` a nový `RoomEngine` nad tím udržují oddělené trvalé ID. Detekce se cachuje podle segmentů; změna popisku nebo značky geometrii znovu nepočítá. Kreslicí události ani trasovací algoritmus se nemění.

Překryv se počítá ze skutečných buněk, nikoli z obálky nebo názvu. Kandidát identity musí pokrývat více než 50 % menšího z původního / nového prostoru. Pouze jednoznačný vztah 1:1 zachová ID. Vztah 1:N nebo N:1 založí nové identity a původní záznam archivuje (`active:false`, `reason:split/merge`); chybějící prostor dostane `missing`. Při velké změně bez dostatečného překryvu platí totéž jako pro chybějící prostor. Záměrně konzervativní pravidlo nikdy nevybere největší dítě ani první prostor. Nejde o obecnou identifikaci místností při libovolné přestavbě. Archiv má poslední geometrii, jméno a parametry; nepřepisuje se jménem nového prostoru.

Členství existujícího bodu je uložená příslušnost, nikoli nový odhad při každém zobrazení. Nepřesunutý bod zachová roomId při úpravě hranice přeživší místnosti. Runtime evidence předchozí polohy rozlišuje editaci stěny od skutečného přesunu značky: automaticky přiřazený přesunutý bod mimo původní prostor si zachová starý odkaz s `position` konfliktem; ruční příslušnost zůstává výslovnou volbou. Na společné hranici se nový bod nikdy neodvozuje z připojeného spotřebiče. Jediná sousední místnost na vnější stěně je jednoznačná. Ruční `roomId:null` se automaticky znovu nepřiřadí. Rozdělení / sloučení / odstranění vyžaduje nový výslovný výběr i pro ručně přiřazené body.

### Rozšíření v15 (volitelné, bez destruktivní migrace)

- `roomState: {version:1, nextId, rooms:[...]}` je volitelný registr. Každý záznam obsahuje `id`, `active`, `name`, `rects:[[x,y,X,Y],...]`, `area` (m²), `perimeter` (m), `ceilingHeight` (m nebo null = `lightingSettings.height`), `targetLux` (nebo null), `origins` a případně `reason`. Souřadnice buněk jsou v dosavadních jednotkách kresby. `nextId` není flood-fill index, je monotónní i přes undo/redo; při explicitním importu se obnoví ze souboru.
- Stávající symboly a popisky mají volitelné `roomId` (ID nebo null), `roomMode:'manual'` při výslovné volbě a `roomConflict` (`split`, `merge`, `missing`, `position`, `boundary`, `outside`). Při konfliktu se staré roomId nemaže; resolver vrací null a soupis zobrazí Nezařazeno s původním názvem a důvodem. Volba jiné místnosti je jedna undo operace. Popisky se řeší stejnou volbou v přehledu Půdorysu; jejich jméno a výška se přenesou do zvolené identity.
- Projekty bez registru v1–v15 při prvním zobrazení automaticky získají registr a jednoznačná přiřazení. Značky bez rozpoznané místnosti zůstanou nezařazené. Případná existující elektrická ID, členství, názvy okruhů, připojení, fixace, kabely a ceny se nemigrují ani neodvozují znovu.
- Import validuje verzi registru, ID, buňky, výšku a odkazy před nahrazením projektu. Snapshot, JSON, IndexedDB i obnova používají stejný registr. Starší aplikace 0.3.3 ignoruje nové volitelné údaje a při svém exportu registr zahodí; zpětný roundtrip přes starou aplikaci proto nemůže zachovat nová roomId.
- `estimateResolver().rooms` poskytuje živou geometrii s trvalým `id` a referencí `record` na metadata. Název čte `roomTitle(id)`, efektivní výšku `roomHeight(room)`. Osvětlení, návrh okruhů, kapacity, Schéma a Zakázka sdílejí resolver. Neexistuje druhá kopie inventáře.

Koncept geometrie se indikuje při chybějícím měřítku, nerozpoznaných prostorech, stěně mimo uzavřené obrysy nebo konfliktní příslušnosti. Jde o diagnostiku, nikoli novou povinnou potvrzovací proceduru. Přechod do Schéma zůstává možný. Schéma bez XY, úplná invalidace výsledků a fyzická topologie jsou nadále #9–11; #8 je nerozšiřuje.
