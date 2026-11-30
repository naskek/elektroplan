# ADR 001 — Oddělení půdorysu, elektrické topologie a tras

Stav: navržená architektura / první technický krok (issue #7). Nejde o dokončenou implementaci #8–11.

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
