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
