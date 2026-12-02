# ADR 001 — Oddělení půdorysu, elektrické topologie a tras

Stav: #8 implementováno v 0.3.4; logická topologie a migrace #9 implementována v 0.4.0 / JSON v16. Úplný fyzický model #10, integrace #11 a normový návrh ochran #3 zůstávají otevřené. Starší části níže jsou historickým záznamem rozhodnutí.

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


## #9 — rozhodnutí a kontrakt 0.4.0 / JSON v16

### Jedna logická identita, volitelné umístění

Nezavádíme druhý uložený inventář se synchronizačními kopiemi. `prvky` je kanonický seznam identit: elektrické typy `TopologyEngine.types` mají `id`, parametry a vazby, ale `p` je volitelné / null. `rotation` je pouze vlastnost umístění. Architektura (`room`, `wall`, `name`, otvory, kóty, vodítka) a fyzické `route.points` své geometrické požadavky zachovávají. `okruhy` je samostatný logický seznam s `id`, `kind`, `name`, `panelId`, `pointIds`, `applianceIds` a rozpočtovým `cable`; neodvozuje se z kreslených kabelů. Není nutné, aby měl okruh trasu, ani aby jeho členové měli polohu. Číslo ID se při přesunu ani změně typu místnosti nemění. Nové ID přiděluje dosavadní monotónní `seq`; undo nevrací čítač, explicitní import jej obnoví nejméně nad všemi uloženými ID. Historická kolize čísla okruhu a jeho staré trasy je přípustná, protože jde o odlišné druhy entit.

`TopologyEngine.graph(items,circuits)` poskytuje verzi 1: uzly `item:<id>`, `circuit:<id>`, `supply` a placeholder `main:<panelId>`. Vazby mají stabilní odvozená ID `connection:<applianceId>`, `membership:<memberId>`, `feed:<circuitId>`, `supply:<panelId>`, `panel:<panelId>`. Tato ID neobsahují XY ani název; jejich konec lze explicitně změnit bez přejmenování vazby. Jde o virtuální ID nad uloženým odkazem, nikoli druhou sadu uložených hran. Neplatná vazba má `valid:false`, chybějící přívod okruhu `from:null`. Placeholder hlavního vypínače není vybraný výrobek ani ověřené zapojení. Graf není schéma jednotlivých vodičů či ovládání světel.

`TopologyEngine.members` používá stejnou prioritu jako LoadEngine: kompatibilní výslovné připojení spotřebiče do bodu má přednost před jeho starou plánovanou potřebou. Při neshodě zůstává plánovaná vazba uložená a bilance ji diagnostikuje; nesmí se započítat druhý příkon. Nekompatibilní odkaz není připojenou větví. LoadEngine a CircuitEngine přijímají logické objekty bez XY; návrh nových bodů je deterministický podle roomId, typu a ID, nikoli vzdálenosti. Rozšířený návrh může nabídnout novou fyzickou vazbu, ale nadále vyžaduje její výslovné potvrzení.

### Přepočet a kontrola tras

`topologyState:{version:1,reviewed:null|string}` uchovává kanonický podpis posledního výslovně přijatého zadání. Podpis `TopologyEngine.inputs` obsahuje logické typy / parametry / vazby, členství a kabely okruhů, nastavení bilance a účinnost převodu toku světla. Vylučuje XY, natočení, názvy a příslušnost / konflikt místnosti, řadí objekty a klíče. Podpis je přesný JSON, nikoli kolizní hash ani záloha druhého inventáře. Ochranný limit importu je 20 milionů znaků. Změna zadání označí Schéma k přepočtu; hodnoty bilance jsou živým náhledem současných vstupů. Přijetí návrhu je jedna undo operace a nezmění existující ruční vazby, fixace ani kabely. Ani přijatý podpis není odborné schválení projektu.

Každý fyzický kabel `route` s `circuit:true` může mít `topologyReview:{version:1,electrical:string,legacy:boolean}`. Podpis zahrnuje pouze jeho logický okruh, členy a připojené spotřebiče, příslušné ruční fáze, fáznost / napětí přívodu a u osvětlení převod lm/W. Nová trasa získá výchozí kontrolní záznam při vytvoření; stará při migraci dostane `legacy:true`. Nejde o stav odborné revize. Záznam se při běžném renderu, přepočtu ani exportu nepřepisuje. `routeIssues` porovná vazby, panel, kabel a zadání, ověří existenci a polohu koncových bodů a označí původní trasu z importu. Nezávisí na místnostech ani jejich názvech. Původní polyline / waypoints, kabel, svislé délky a ID zůstávají zachovány.

Úprava členství / rozvaděče / kabelu již nevyžaduje mazání fyzické trasy. Validátor v16 dovolí uložit takovou historickou trasu s platným verzovaným kontrolním záznamem, ale neprohlásí ji za aktuální elektrické spojení. Geometrický formát / hranice / pravoúhlé body se nadále kontrolují. Neoznačené nové trasy a importy v1–v15 podléhají původní přísné kontrole spojení. Potvrdit kontrolu lze až po přísné kontrole proti současným obvodům a polohám; pouhý Přepočítat nevymaže varování. Kabel k ověření zůstane ve výkazu s původní délkou a neúplným stavem. Původní editor při vědomém přesunu značky nadále posouvá navázaný koncový bod a zachovává pravoúhlé waypointy; elektrické členství nemění. Úplná rozvětvená fyzická topologie a montážní podmínky jsou #10.

### Migrační tabulka a atomické načtení

| Vstup | Zpracování | Zachované údaje |
| --- | --- | --- |
| v1 | Dosavadní obrázkový projekt a validace kalibrace | PNG, měřítko / neznámé měřítko, prvky a jejich ID |
| v2–v8 | Dosavadní kresba / obrázek; žádné elektrické okruhové trasy před v9 | Stěny, značky, otvory / kóty podle původních validačních pravidel, zobrazení |
| v9–v14 | Dosavadní CircuitEngine.migrate z `route.circuit`, kontrola před migrací | ID okruhu `circuitId ?? route.id`, panel, členové, kabely, geometry a délky; v14 také spotřebiče a ruční vazby |
| v15 | Převzít `okruhy` a případný `roomState` bez nového návrhu | Veškerá logická ID, ruční členství, fáze, výkon / štítkové údaje / větve, připojení, trasy, ceny / opravy délek |
| v16 | Vyžaduje `topologyState.version:1`; volitelné XY elektrických objektů a platné review tras | Stejný kontrakt pro JSON, IndexedDB, export a snapshot |

Po validaci v1–v15 se doplní `topologyState.reviewed:null` a výslovné legacy review starých okruhových tras. Přetrvávající `roomState.version:1` a resolver z #8 se nemění; nejednoznačné místnosti se nehádají. Vadný projekt je odmítnut před nahrazením otevřeného stavu; neplatné staré odkazy spotřebičů, které už v15 podporoval jako diagnostiku, se zachovávají. Budoucí verze topologie ani vadný review objekt se nepřijme. V16 není zpětně čitelná aplikací 0.3.x; žádný nepravdivý export v15 s novými významy.

### Neznámé a ruční rozhodnutí

`loadSettings.mainA:null` je výslovně neznámý existující automat. Výchozí hodnoty starých projektů se nemění. Bilance neporovnává odběr s nulou, vrací neúplný stav a nulové rezervní proudy nenahrazuje odhadem; `reserveA` je pro neznámý limit pole null. Ruční fáze na okruhu (`r:`), bodu (`p:`), spotřebiči (`a:`) i `appliance.phases` se kontrolují společně. Nedostatek fází / rozpor pořadí vícefázových větví zůstává chybou, nic se tiše nepřepojuje.

Schéma nevykresluje předpokládané RCBO; jištění a typ / proud hlavního vypínače jsou neurčené. Normový výběr zařízení, SPD a varianty ochran jsou #3; nutný je ověřený text aktuálních ČSN a odborná validace. Starší prostorový rozpočtový scénář v Zakázka zůstává označenou variantou. #9 nemění globální 1500 W model rezervy; uživatelský přepínač je samostatný sousední požadavek #1. Soupis a ceny zůstávají jednotné; podrobnější společné úseky / neznámé montážní objemy jsou #10/#11.


## #3 — implementovaný inkrement 0.5.0

Konfigurace patří existujícímu prvku `panel` jako volitelný `panelDesign` s `version:1`. Zahrnuje strategii, datum a rozsah, síťové podklady, posouzení SPD/AFDD, parametry vedení klíčované stabilním ID okruhu a seznam přístrojů. Přístroj má stabilní ID, druh, odkazy `circuitIds` a `rcdId`, parametry ochrany, zvolený stav, zdroj šířky, ruční příznak a volitelnou fixovanou polohu. Neobsahuje kopii spotřebičů, členů, jejich výkonů ani fází. Aktuální proudy čte PanelEngine přes LoadEngine. Propojení přístrojů je samostatná volba, přesun na DIN mění jen `position`.

`PanelEngine.propose` doplňuje pouze automatická rozhodnutí; zachovává ruční přístroje a jejich nadřazené chrániče i fixované polohy. Návrh se ukládá explicitním tlačítkem, nikoli renderem. Smazaný nebo přeřazený okruh zachová ruční odkaz a vyvolá diagnostiku. Tři strategie nemění členství, fáze ani kabely. Kombinovaná ponechá světla a pevné zátěže na individuálním RCBO, sdružuje zásuvky podle aktuálních fází. Skupinová přidá pro každý světelný okruh samostatný RCD + MCB; pevné zátěže automaticky nesdružuje. Individuální použije RCBO. Všechny jsou předběžnými variantami, bez automatické přípustnosti.

`norm-registry.js` ukládá jen veřejná metadata a dvě omezená stanoviska TNK 22; `panel-engine.js` je čistý výpočet bez DOM a `panel-ui.js` jeho editor. Výsledek má verzi enginu/registru, každá kontrola ID/verzi, použitelnost, redakci, nullable článek, důkazní úroveň, datum kontroly, vstupy a výsledek. Neznámý článek se nevymýšlí. Souhrn nikdy nevrací `pass` bez plného důkazního pokrytí; nyní vrací pouze unknown/fail. Registr je snapshot 30. 11. 2026, jiná data projektu vyžadují novou kontrolu.

DIN používá šířky přístrojů, first-fit po půlmodulu a přednost ručních pozic. Kapacita musí být alespoň `ceil(modules/(1-reserveFraction))`, navíc respektovat geometrii řad. Výchozích 25 % je projektový podíl volné kapacity. Neznámá šířka se nesčítá jako nula: výsledek obsahuje počet neznámých šířek. Předběžné šířky se neskrývají jako skutečné. UI odmítne kolizi při přetažení či ruční poloze; neplatná importovaná poloha zůstane s diagnostikou. Tepelná a konstrukční verifikace zůstává neprovedena.

`EstimateEngine.panels` používá stejný vyhodnocený model. Bez uloženého návrhu jsou přístroje neznámým rozsahem; žádná implicitní řada RCBO. Známá závada vyřadí přístroj i závislé MCB za vadným RCD. Závada společné sítě/PEN či hlavní komutace vyřadí celou sestavu. Chybějící podmínky vytvoří předběžné, neúplné položky. Stabilní cenové klíče `panel:<panelId>:<deviceId>` se nemění při přepočtu, staré ceny se nemažou. PDF se nepřidává.

JSON zůstává v16, původní v1–v16 bez `panelDesign` nevyžadují nové vstupy a nevytvářejí fiktivní aparáty. Nová konfigurace se validuje před výměnou projektu. Stejný objekt již automaticky zahrnují dosavadní snapshot, undo/redo, JSON a IndexedDB. Starší 0.4.0 konfiguraci nezná a vlastním exportem by ji odstranila. `TopologyEngine.electric` výslovně ignoruje `panelDesign`: volba/rozložení přístrojů nepřepíše původní revizi členství ani kabelové trasy. Ochrany se kontrolují vždy z aktuálních dat.

`loadSettings.socketReserveMode` je volitelné `known` / `reserve`. Absence v původním souboru znamená původní rezervní model; nové prázdné projekty používají `known`. V `known` nejsou přidány fiktivní watty, volné zdířky ale vytvoří missing diagnostiku a zablokují potvrzení dostatečnosti přívodu/kandidáta. Přepnutí nemění okruhy ani fixace. Existující `freeSocketW` zůstává pro volitelný rezervní scénář, který se počítá jednou na okruh.

Rozsah zdrojů, zbývající odborné podmínky a licence: [ISSUE-3-NORMS.md](ISSUE-3-NORMS.md). Úplné #3, #10 a #11 nejsou tímto uzavřeny.


## Dokončení návazností pracovního scénáře (1. 12. 2026)

Projekt zůstává v16. Volitelná pole jsou validována před importem a automaticky sdílena JSON / IndexedDB / undo/redo:

- `loadSettings.phaseOptimization`: `selected` (dosavadní chování při absenci) nebo `shared`. Společný optimalizační vektor obsahuje plný provoz bez současnostního snížení a tři zadané scénáře. Výstupní proudy zůstávají proudy zvoleného scénáře; automatický návrh není skutečné zapojení.
- `estimateSettings.manualRows`: pole stabilních ID, kategorií Materiál/Práce, názvů, jednotek, nullable množství a poznámek. Ceny mají klíč `manual:<id>` v původním slovníku cen. `adjustments` jsou samostatné opravy `qty`, `excluded` a `note` podle stálého klíče položky. Výchozí množství se nepoškodí; osiřelé opravy zůstanou viditelné pro kontrolu.
- Montážní bod může mít `procurementState` new/existing/remove a `fitting` s počty boxes/frames/posts a frameId. Bez polí zůstává původní nové vybavení a odhad krabic; neznámé rámečky jsou neznámý rozsah. Shodné frameId tvoří jeden rámeček; rozporný počet je neznámý. Údaje o nákupu nemění elektrickou revizi ani trasy. Demontážní práce se přidávají ručně.
- Přístroj může mít `product`: manufacturer=Noark, model, code, url (KV Elektro), technicalUrl (Noark/KV Elektro), date. Odkaz a identita samy nepřepisují technické parametry ani nepotvrzují jejich soulad.

Odvozená položka výkazu obsahuje zdroje podle stabilních ID, autoQty, konečné qty a příznaky manual/adjusted/excluded. UI, CSV a tisk čtou stejný výsledek; filtry neomezují tisk/CSV. Starší aplikace tato volitelná pole neznají a mohou je při opětovném uložení odstranit.

Volitelný `panelDesign.supply` ukládá dostupné fázové vodiče (jednu z L1/L2/L3 nebo všechny tři), nullable limit hlavního jističe linky, síť a uživatelské potvrzení. PanelEngine porovnává živé členství a známé plné proudy s touto linkou, ne s limitem jiného rozvaděče. Kabel, Zs/Ik a nadřazená ochrana zůstávají v dosavadní samostatné `network`. Napětí jsou ze společného modelu; odlišná napětí / nezávislé sítě vyžadují samostatný odborný výpočet. Bez pole není samostatný přívod potvrzen.
