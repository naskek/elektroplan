# ElektroPlan

Jednoduchý nástroj pro předběžné výkazy elektroinstalačního materiálu a rozpočty bytových elektroinstalací.

## Aktuální verze 0.5.4 – pracovní scénář zakázky

Zakázka podporuje hledání a filtry, zdrojové objekty s přechodem na plán/okruh/přístroj, ruční položky, opravy množství s důvodem a vyloučení z mezisoučtu. Automatická množství zůstávají dohledatelná. Ceny a zdroje KV Elektro se při přepočtu zachovávají; tisk i CSV obsahují celý výkaz bez ohledu na obrazový filtr. Nákupní množství se automaticky nezaokrouhlují na balení.

Vlastnosti bodu oddělují nové, stávající a demontované vybavení. Stávající a demontované body zůstávají v elektrickém modelu a soupisu, ale nejsou automaticky novým nákupem ani novou montáží. Počty krabic, rámečků a pozic lze zadat; společný rámeček má vlastní uživatelské ID a počítá se jednou. Neznámé nebo rozporné provedení se nepřevádí na přesný počet. Bez zadání krabic je původní odhad jedné na mechanismus výslovně neúplný.

Bilance nabízí volbu společného návrhu fází pro plný provoz bez snížení a všechny tři uživatelské scénáře. Respektuje společné okruhy, vícefázové větve a fixace. U malých úloh hledá všechny kombinace, u větších jde o deterministickou heuristiku, nikoli důkaz globálního optima. Koeficienty ani skutečné připojení sama nepotvrzuje. Nové projekty mají neznámý hlavní jistič.

Konstruktor ukládá volitelný konkrétní výrobek Noark s kódem, odkazem KV Elektro, technickým podkladem a datem. Identifikace výrobku nedoplňuje automaticky jeho elektrické parametry, cenu ani ověření ochrany. Technické podklady: [Noark](https://www.noark.eu/cz/technicka_dokumentace); ceny se zadávají s dokladem z [KV Elektro](https://www.kvelektro.cz/). Plné texty ČSN a odborná verifikace zůstávají nutné pro dokončení normového výběru. Tento inkrement nemění číslo verze ani nevyhlašuje release.

## Stav připojení a původ fází

Rozpis zatížení u každého spotřebiče rozlišuje chybějící či neplatnou vazbu a uživatelem vybraný bod. Uvádí původ příkonu (šablona, odhad nebo uživatelský štítkový údaj) a zda fáze pocházejí z automatického návrhu, ruční fixace okruhu/bodu/spotřebiče, nebo zůstávají neurčené kvůli konfliktu či nedostatku fází. Ruční fixace ani vybraný bod nejsou ověřením skutečné instalace, jištění nebo N/PE.

Stejné údaje jsou v tisku i exportu bilance jako doplňující pole řádků `audit.version:1`: `phaseOrigin`, `connectionState`, `connectionPointId`, `powerSource`. JSON projektu zůstává v16. Jde o odvozenou diagnostiku: nemění připojení, okruhy, trasy, fáze, současnost, příkony ani přívod. Neznámé údaje zůstávají neznámé; automatické koeficienty a doporučení vyššího jističe nejsou přidány. Dosavadní pravidla konstruktoru Noark a cenové podklady KV Elektro jsou zachovány.

## Verze 0.5.3 – rozpis zátěží a doklady současnosti (#1 / #9)

V **Schéma → Parametry přívodu a bilance** je rozpis příspěvků jednotlivých spotřebičů, svítidel a rezerv do L1/L2/L3. Plný provoz bez snížení, zvolený scénář a rezervní minimum okruhu jsou oddělené. Neznámý proud je `?`, nepřípustné fáze se nepředstírají jako známá nula. Seznam chybějících připojení a příkonů má označení prvků a přímé odkazy do vlastností, i když jde o více stejných upozornění.

Čtyři uživatelské scénáře se porovnávají **na stejném rozdělení fází aktuální bilance**; nejde o čtyři nezávislé optimální instalace. Změna vybraného scénáře může nabídnout jiné automatické fáze, skutečné přiřazení je nutné potvrdit nebo ručně fixovat. Všechny scénáře včetně „Vše současně“ používají celkovou současnost; plný sloupec zůstává bez snížení. Při poklesu známé zátěže může vzrůst doplnění zásuvkového minima. Rezerva se počítá jednou na okruh a není instalovaným příkonem.

Pole **Odůvodnění současnosti (provoz, zdroj, omezení)** ukládá podklad uživatele, nejvýše 1000 znaků. Prázdný podklad je výslovně uveden; samotný text neověřuje koeficient ani dostatečnost přívodu. Žádné automatické normové koeficienty nebo snížení příkonu nejsou přidány. UI rozlišuje překročení ve scénáři od překročení obálky plného provozu. Při překročení stávajícího limitu nenabízí automaticky vyšší hlavní jistič. Plná obálka zůstává varováním, snížený scénář se nevydává za potvrzení vhodnosti ochrany.

Stejný odvozený rozpis je v tisku celého projektu a v exportu bilance (`audit.version:1`, řádky, scénáře, ID nedostatků). JSON projektu zůstává **v16**; `loadSettings.scenarioNote` je volitelné pole. Staré soubory se otevřou beze změny nastavených faktorů a rezervy. Nové pole funguje s autosave a undo/redo; jeho samotná změna nezneplatní přijatou topologii ani kabelové trasy. Starší klient poznámku při exportu nemusí zachovat.

Tento inkrement nepřidává normová pravidla ani konečný výběr ochran. Konstruktor nadále vyžaduje ověření vstupů a plných textů ČSN; připojení a neznámé příkony musí potvrdit uživatel. Dosavadní Noark / ruční cenové podklady KV Elektro zůstávají dostupné.

## Verze 0.5.2 – stabilizace tras, výkazu a tisku (#10–#12)

**Zakázka → Tisknout projekt** tiskne celý projekt nebo jen výkaz. Půdorys i trasy zahrnují všechny umístěné značky a rozměry bez závislosti na zoomu a filtrech pracovní plochy. Neumístěné prvky zůstávají v soupisu s upozorněním. Tisk uvádí fáze, známé proudy, zvolené ochrany i jejich závady; neověřené údaje nejsou potvrzením souladu s ČSN. A4 výkresy jsou naležato, soupisy na výšku. Nativní tiskový dialog umožní tisk na tiskárně nebo uložení PDF.

U částečné trasy se známé metry zachovají jako **mezisoučet + ?**, chybějící část nezmizí. Tři kabely na společných 5 m tvoří 15 m kabelu a 5 m geometrické trasy; tato délka není automaticky potvrzenou drážkou. Staré trasy k ověření zůstávají výslovně neúplné.

U materiálu lze rozbalit **Cena z KV Elektro** a zadat odkaz na konkrétní výrobek, datum, jednotkovou cenu za 1 m / ks a režim DPH. Zdroj se uchová při přepočtu, v JSON, autosave, undo/redo, CSV a tisku. Souhrn přístrojů ukazuje počty za všechny rozvaděče podle zadaných technických parametrů a původ každého přístroje. Samostatné ceny a úpravy zůstávají u zdrojových řádků. Cena se nestahuje automaticky a není tvrzena jako aktuální nabídka prodejce. DPH ani balení se nepřepočítávají; pro společný mezisoučet musí mít ceny stejný daňový základ. Přímá změna ceny odstraní původní označení zdroje, aby ruční cena nebyla vydávána za původní nabídku KV Elektro.

JSON zůstává **v16**; `estimateSettings.priceSources` je volitelná mapa podle stálých klíčů položek (`url`, `date`, `vat`, `unit`). Staré projekty ani ručně zadané ceny nejsou doplňovány fiktivním zdrojem. Starší aplikace tato metadata nezná; pro jejich zachování používejte 0.5.2+.

## Konstruktor rozvaděče (od 0.5.0, #3 – první ověřený inkrement)

V **Schéma → Konstruktor rozvaděče** vyberte konkrétní rozvaděč. Otevřít jej lze také dvojím kliknutím na jeho značku nástrojem Výběr. Doplňte vstupní údaje a zvolte **Vytvořit a uložit návrh**. Není třeba znovu zadávat spotřebiče, okruhy ani fáze.

- Strategie: **Kombinované řešení** (výchozí), **Skupinové chrániče a jističe**, **Samostatné jističochrániče**. Zásuvky lze předběžně sdružit, světla mají samostatnou větev. Žádná konstanta pět jističů na chránič. Pevné zátěže zůstávají v automatickém návrhu individuálně; jinou konfiguraci lze zadat ručně s diagnostikou.
- Proudy, charakteristiky, vypínací schopnosti a typy chráničů se nevymýšlejí. Přístroje mají editovatelné parametry, vazbu na okruh a nadřazený chránič. Rozměry návrhu jsou výslovně orientační, skutečnou šířku lze zadat. Řady DIN podporují přetažení a ručně fixované polohy; kolize se neuloží.
- V podrobnostech vedení lze zadat tabulkový Iz a doložené korekce, minimální poruchový proud na konci okruhu, horní mez vypínací křivky, I₂, energii a meze vedení. Maximální zkrat u přístroje slouží ke kontrole vypínací schopnosti. Přípustnou dobu, meze selektivity konkrétní dvojice a údaje ke koordinaci RCCB dodává projektant z použitelného podkladu.
- V přístrojích lze porovnat konkrétní jednofázové a třífázové výrobky Noark před převzetím katalogových hodnot. Pro jiné zapojení, včetně 2N, zůstává ruční volba podle schématu výrobce. Ceny z KV Elektro se zadávají samostatně.
- Tepelné posouzení sčítá ztráty vybraných přístrojů a vodičů při zadaných podmínkách. Doplňte dovolené ztráty konkrétní skříně a teplotu okolí. Chybějící údaje omezují výsledek na známý mezisoučet. Při změně podmínek starší podklady zůstanou v JSON k opětovnému ověření. CSV obsahuje výsledky po okruzích, tisk zahrnuje i osazení řad DIN a jednopólové schéma lze stáhnout v SVG.
- **Vyhovuje / Nevyhovuje / Nelze ověřit** patří ke konkrétní dílčí kontrole. Celek zůstává **Návrh k ověření**; při závadě je označen nevyhovující. Veřejná metadata ČAS a výklady TNK 22 nenahrazují úplné licencované texty ani odbornou revizi. [Ověřené zdroje a hranice](docs/ISSUE-3-NORMS.md).
- Schéma, DIN a Zakázka používají stejná vybraná zařízení. Nevyhovující přístroj a jeho závislé větve nejsou započteny do materiálu; chybějící sestava je neznámý rozsah. Vybraná předběžná zařízení mají vlastní ceny a CSV, ale množství zůstává neúplnou sestavou. Bez uloženého návrhu se žádné RCBO automaticky do výkazu nevloží.
- **Bilance zatížení → Zátěž volných zásuvek**: **Pouze zadané spotřebiče** nepřidává 1500 W na okruh. Volné zásuvky zůstávají neznámou zátěží a nelze potvrdit dostatečnost přívodu. **Včetně rezervy zásuvek** zachovává původní doplnění do nastaveného minima jednou na okruh. Nový projekt začíná bez rezervy; starý projekt bez volby zachová původní výpočet.

JSON zůstává **v16** s volitelným `panel.panelDesign.version:1`. ID, ruční fáze, vazby, kabely, místnosti, autosave a undo/redo se zachovávají. U starého projektu není konfigurace přístrojů domýšlena. Starší aplikace 0.4.0 by při vlastním exportu nové údaje zahodila: pro jejich další úpravy použijte 0.5.0+. Plán a editor tras nebyly přepsány.

Není dokončeno: plný normový výpočet, normové tabulky Iz a korekcí, odvození Zs/časů, selektivita, koordinace SPD/AFDD, tepelná a konstrukční verifikace, samostatné parametry přívodu každého dalšího rozvaděče ani praktická přejímka na projektu uživatele. Přívody stále používají společné nastavení bilance. PDF se nepřidává. Issue #3 zůstává otevřené.

## Historický stav 0.4.0 – Schéma nezávislé na poloze (#9)

Následující záznam popisuje stav před zavedením konstruktoru 0.5.0. Starší prostorový předpoklad RCBO a chybějící přepínač rezervy jsou ve verzi 0.5.0 nahrazeny výše popsaným chováním.



1. **01 Půdorys:** nakreslete a pojmenujte místnosti, rozmístěte značky rozvaděče, zásuvek, svítidel, spínačů a spotřebičů. Původní nástroje stěn a rozměrů zůstávají. Fyzické připojení spotřebiče je volitelné a vyžaduje výslovnou volbu. Počet při kliknutí zachovává samostatná ID.
2. **02 Schéma:** grafický přehled přívod → hlavní vypínač → rozvaděč → elektrické okruhy s fázemi. **Navrhnout schéma / Přepočítat → Použít návrh** doplní nové prvky a výslovně přijme aktualizované zadání; stávající členství, názvy, ruční fáze a připojení zachová. Změna elektrických parametrů označí schéma k přepočtu. Výběr okruhu otevře členy a jednoduché úpravy; podrobný soupis zůstává pouze v Zakázka. **Jištění zatím neurčeno** je záměrný stav do ověřeného návrhu rozvaděče #3, nikoli doporučení jednoho jističochrániče na každý okruh. V grafu nejsou metráže ani počty bodů trasy, pouze její stav. Neznámé údaje jsou oranžové, konflikty červené; nepotvrzené přístroje přerušované. Zátěže a rezerva jsou odděleny v rozbalovacích podrobnostech. Na úzkém displeji má graf vlastní vodorovný posuv.
3. **03 Kabelové trasy:** samostatná hlavní záložka s původním pravoúhlým editorem, výběrem okruhu, ručním kreslením a předběžným návrhem trasy. Ruční kabely, rohy a délky se zachovávají. Světelné zapojení vyžaduje ruční kontrolu.
4. **04 Zakázka:** nahoře **Soupis prvků podle místností**, řazení **Podle typu / Podle čísla**, pod ním materiál, práce a ceny v Kč. Označení najde prvek v plánu; vlastnosti prvku umožňují návrat do soupisu nebo schématu. CSV zahrnuje stejný soupis a výkaz. Neznámá cena zůstává prázdná a oceněná část je mezisoučet. Dvojzásuvky rozlišují mechanismy a zdířky.

Místnosti mají trvalé `roomId`, nezávislé na názvu a pořadí geometrického výpočtu. **Plochy a kontrola stěn** v Půdorysu otevře kompaktní přehled ve stávající boční zásuvce: plocha, obvod, výchozí a vlastní výška, přejmenování. M1 / M2 na plánu odpovídají volbám místností. Běžná malá úprava stěn zachová identitu i příslušnost nepřesunutých bodů, včetně bodů na stěnách. Stávající kreslení, kóty, otvory a pravoúhlé trasy zůstávají.

Rozdělení / sloučení / odstranění místnosti uchová původní záznam i odkazy a označí konflikt. Nové prostory dostanou nové ID; žádný se automaticky neprohlásí za pokračování staré místnosti. V **Zakázka → Nezařazeno** zvolte místnost u prvku; tutéž volbu mají vlastnosti symbolu. Původní název a důvod konfliktu jsou viditelné. Konfliktní popisky lze přiřadit v přehledu místností v Půdorysu, čímž se přenese i jejich výška. U běžně přiřazených prvků je volba v soupisu sbalená. Nový bod na společné stěně se neodhaduje ani podle připojeného spotřebiče; bod na vnější stěně s jediným sousedním prostorem se přiřadí automaticky. Výslovné **Nezařazeno** zůstává zachováno. Přesun automaticky přiřazeného bodu mimo původní místnost vyžaduje potvrzení nové místnosti; jeho okruh, vazba a ruční fáze zůstávají. Ruční volba místnosti je výslovná logická příslušnost a platí i při pozdějším přesunu.

Nedokončený obrys, neznámé měřítko a nevyřešené místnosti se zobrazí jako **Koncept půdorysu**. Přepínání kroků není blokováno, koncept však není potvrzením úplného podkladu rozpočtu. Obrazový projekt bez rozpoznaných místností zůstává použitelný s prvky v Nezařazeno.

Logické objekty nadále existují pouze jednou v `prvky` a `okruhy`. `TopologyEngine` z nich poskytuje samostatný elektrický graf se stálými ID bez závislosti na XY. Souřadnice `p` jsou ve v16 u elektrických objektů volitelné; jejich absence neodstraní příkon, fáze ani položku soupisu. Neumístěný prvek vyberte v Zakázka a ve vlastnostech zvolte **Umístit do půdorysu**. Kliknutí doplní polohu stejného ID; nevytvoří druhý objekt. Pro trasu je nutné umístit její body a rozvaděč. Chybějící vzdálenost se nepovažuje za nulu.

Přesun / otočení značek ani přejmenování / rozdělení místnosti nemění elektrické vazby a ruční fáze. Nové body návrh seskupuje podle stálé příslušnosti k místnosti a ID; původní okruhy se znovu nerozdělují. Ani rozšířený návrh již nevybírá zásuvku podle vzdálenosti. Ruční členství lze změnit i u zakresleného okruhu: původní kabel zůstane jako **Trasa k ověření**. Změna výkonu, fáze, připojení, kabelu nebo rozvaděče ovlivní kontrolní záznam dotčené trasy. Přepočet tento stav nemaže. Ve vlastnostech trasy lze potvrdit její kontrolu pouze tehdy, odpovídá-li aktuálnímu schématu a umístění. Geometrická úprava koncového bodu používá původní pravoúhlý editor; elektrický obvod nepřevádí do jiného okruhu.

Stávající hlavní jistič lze v bilanci ponechat prázdný: **neznámý**, nikoli nula nebo potvrzený výchozí přístroj. Ruční fixace na spotřebiči, bodu i okruhu se kontrolují společně; konflikty se zobrazují bez automatického přepsání. Dvoufázová indukce si zachovává své větve i jejich pořadí. Od 0.5.0 je dostupný přepínač „Pouze zadané spotřebiče / Včetně rezervy zásuvek“ (#1). Hlavní graf uvádí známý instalovaný příkon a nevydává 1500 W rezervy za příkon konkrétní zásuvky.

Nezakreslené kabely používají hrubé pravoúhlé vzdálenosti značek od rozvaděče, bez vytvoření fyzické cesty. Výchozí přídavek na konce je **1 m na okruh**, montážní rezerva **10 %** jednou. Svislé vedení je zpočátku neznámé, lze zadat společně nebo po okruzích. Vlastní svislé úseky existujících kabelů se nepřepisují a další přídavek se na ně nepoužije. Přesné vodorovné a svislé souběhy zakreslených tras uvádějí délku společného úseku a počet kabelů; pro nezakreslené odhady zůstává společná stavební trasa neznámá. Ovládání světel není automaticky ověřenou topologií ani určeným počtem žil.

Zakázka používá skutečně vybrané předběžné přístroje z konstruktoru #3; bez konfigurace zůstávají přístroje neznámé. Nevyhovující větve se do materiálu nezapočtou. Úplné normové ověření zůstává otevřené; žádné pravidlo pěti jističů na chránič není použito.

Nové ukládání používá **JSON v16**, `topologyState.version:1` a u původních okruhových tras `topologyReview.version:1`. Import v1–v15 zachová původní ID, body, kabely, délky, ruční připojení, fáze, nastavení cen i registr místností; staré trasy výslovně označí k ověření. Neplatná stará vazba spotřebiče zůstane uložená s diagnostikou, neznámý příkon není nula. Vadný formát / duplicitní členství nezmění otevřený projekt. JSON, IndexedDB a snapshoty undo/redo používají stejný kontrakt. Historie rozpracovaných úprav zůstává v paměti jako dříve; F5 obnoví poslední dokončený projekt, ne zásobník historie. Aplikace 0.3.x v16 neotevře; pro práci s novými soubory je nutná 0.4.0+. Podrobný kontrakt a migrační tabulka jsou v [ADR 001](docs/ADR-001-workflow.md), testy a hranice v [záznamu stabilizace](STABILIZATION.md).

### Dokončení tří dohodnutých bodů Spotřebiče (#1)

Po vložení u kompatibilního volného bodu se zobrazí **Vybrat připojení**. Bod se nevybere ani nespojí automaticky. Ve vlastnostech je samostatná volitelná vazba, označení konkrétního bodu, uložení a odpojení. Zásuvkové 1N patří k zásuvce 230 V, vícefázové zásuvkové připojení k zásuvce 400 V, pevné připojení k vývodu. Jde o kontrolu druhu bodu, nikoli jeho jištění, počtu pólů nebo dostupnosti N/PE. Obsazené a nekompatibilní body se nenabízejí. V rozšířeném návrhu okruhů je nutné každou fyzickou vazbu zvlášť potvrdit; lze také použít pouze okruhy bez připojení.

Vazba nevytváří kabel. Při převodu samostatné potřeby do existujícího okruhu se odstraní pouze prázdný nepotřebný návrh a přenese jeho fixace. Konflikt ručních fází změnu blokuje. Neplatné vazby starých JSON se zachovají s chybou; spotřebič se nepočítá do nesprávné zásuvkové skupiny ani neobsadí její rezervu. Odstranění bodu zachová zátěž a diagnostiku; odstranění spotřebiče zachová bod. Od 0.3.4 příslušnost používá trvalé roomId; starý geometrický odhad slouží pouze při prvním jednoznačném přiřazení.

**Bilance zatížení** zobrazuje dostupný 1/3fázový přívod a **stávající** hlavní jistič. Odděluje scénářové proudy od nominálního zatížení včetně zásuvkové rezervy. Pro nominální zatížení se použijí stejné přidělené fáze a proudy bez koeficientu současnosti; rezerva se znovu dopočte jednou na okruh jako max(0, minimum − příkon známých zátěží při plném provozu). Případný potvrzený limit spotřebiče se zachová, štítkové proudy mají nadále přednost. Překročení zůstává chybou i při sníženém scénáři.

Výpočtový kandidát je nejbližší vyšší hodnota v uvedené běžné řadě 6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000 A nad maximem scénářových a nominálních proudů. Je jen orientačním porovnáním na aktuálně přidělených fázích, nikoli automatickou volbou ochrany nebo průkazem potřebného zvýšení. Při neúplných či rozporných údajích, neplatných vazbách či fázích se neurčuje. Nezapisuje se do stávajícího přívodu. Zvýšení vyžaduje kontrolu sítě, vedení, ochrany a souhlas distributora; zobrazení např. 3×32 A neopravňuje k instalaci.

**Uživatelské scénáře spotřebičů** umožňují zadat Vaření / Praní / Vytápění v procentech pro každý přístroj. Hodnoty se násobí celkovou současností; 0 % znamená vypnuto. Výchozí a staré hodnoty 100 % zůstávají zachovány a UI upozorní, pokud jsou scénáře shodné. Nejde o skryté normové koeficienty ani dimenzování ochrany jednotlivé linky. Instalovaný příkon se nemění. Zdroj šablona / vlastní odhad / uživatelem potvrzený štítek, PF=1 a rovnoměrné rozdělení jsou výslovně rozlišeny. Neznámé a nepřiřazené zátěže se nevydávají za nulové.

V implementaci #1 (0.3.2) JSON zůstal **v15**; 0.4.0 migruje ukládání do v16 podle kontraktu výše. Scénáře používají dosavadní `factors` a `loadSettings`. Odvozený kontrakt bilance verze 1 doplňuje `breakdown.nominalA` a u zátěží `fullDesignW`, `factor`, `nameplateA`; dosavadní pole zůstávají. `LoadEngine.assessSupply(balance)` vrací status overload / incomplete / estimate / within, proudy a volitelný kandidát. Ani status within není normové ověření. Součet velikostí proudů, bez proudu N a bez fázorového výpočtu, zůstává konzervativní předběžnou metodou. Úplná propojená navigace a ověření skutečné topologie / ochran jsou mimo tyto tři úpravy; původní širší #1 zůstává otevřený.

### Regresní testy

`npm ci` a `npm test` spustí testy výpočtových jader a rozpočtu. `npm run test:e2e` spustí skutečný instalovaný Chrome; alternativně `npx playwright install chromium` a `PLAYWRIGHT_CHANNEL=chromium`. Testovací server zpřístupňuje pouze veřejné soubory aplikace na `127.0.0.1:4173`; pro izolovaný běh lze nastavit `ELEKTROPLAN_TEST_PORT`.

Veřejné projekty mají syntetickou geometrii. Soukromý test se zapne pouze místně přes `ELEKTROPLAN_PRIVATE_PROJECT` s cestou k JSON mimo repo nebo v ignorované `.private/`. Data, screenshots a traces z testů patří do ignorovaných složek. GitHub Actions spouští jádro a veřejné E2E při push; soukromý projekt se do CI neposílá.

## Prototyp 0.1.18

Otevřete [ElektroPlan](https://naskek.github.io/elektroplan/) nebo soubor `index.html` v prohlížeči. Nahrajte obrázek půdorysu, případně jej otočte. Zadejte známý rozměr v milimetrech a klikněte na jeho dva konce. Poté umístěte prvky a nakreslete jednotlivé kabelové trasy. Každá trasa představuje jeden kabel; svislé úseky se zadávají ručně. Výkaz zahrnuje zadanou montážní rezervu. Projekt uložte tlačítkem **Uložit projekt (JSON)**. Tlačítkem **Otevřít projekt** načtete uložený soubor včetně podkladu nebo kresby, měřítka, prvků, kabelových tras, svislých úseků a montážní rezervy. Aplikace ověřuje strukturu a rozměry souboru před nahrazením aktuálního projektu. Rozpracované trasy a nedokončená kalibrace se neukládají. Před zavřením stránky uložte změny ručně.

Aplikace neodesílá podklad na server. Export obsahuje obrázek půdorysu, proto jej nesdílejte bez oprávnění.

## Ruční kreslení půdorysu

1. Aplikace začíná prázdnou pracovní plochou. V části **Rozměry pracovní plochy** lze nastavit její velikost v milimetrech; nejde o rozměry bytu. Pro nový projekt použijte **Nový půdorys**. Měřítko kresby je automatické.
2. Nástrojem **Stěna** klikněte na začátek a pohybujte myší; náhled ukazuje délku v milimetrech. Druhým kliknutím nebo tažením myší stěnu dokončíte. Pro přesnou délku zadejte například 2131 mm, určete směr kurzorem nebo volbou směru a stiskněte Enter. Přesný rozměr není zaokrouhlován na mřížku. Parametry vybraného nástroje jsou v horním panelu.
3. Nástroj **Obdélník** vytvoří obvod ze dvou protilehlých rohů; šířku i výšku lze zadat v celých milimetrech. Zadané rozměry odpovídají skutečným vnitřním rozměrům místnosti. Tloušťka čáry je pouze grafická a nemění plochu, obvod ani délky. Společné stěny kreslete pouze jednou. Dveře a okna vkládejte do existujících stěn. Společnou stěnu nevytvářejte dvakrát.
4. Nástrojem **Název místnosti** vyberte běžný název nebo napište vlastní a přidejte popisky a poté rozmístěte elektroinstalační prvky a kabely.
5. Uložte projekt do JSON. Formát verze 4 ukládá otvory, vázané ruční kóty a nastavení zobrazení. Aplikace načítá také starší soubory verzí 1–3.

## Otvory, kóty a plochy

- **Dveře / Okno:** vyberte šířku dveří nebo okna v dialogu. Přesuňte kurzor na stěnu; náhled ukazuje umístění a orientaci před kliknutím. Dveře se standardně otevírají na stranu kurzoru; závěs i směr lze přehodit tlačítky. Otvor je vázán na konkrétní stěnu; při jejím odstranění se odstraní také otvor. Otvory nesmějí přesahovat stěnu ani se překrývat na stejném úseku.
- **Automatické kóty:** zobrazují čisté vnitřní rozměry uzavřených místností a šířky otvorů v milimetrech. **Ruční kóta** měří vzdálenost mezi dvěma vybranými body. Kóty zatím nelze přesouvat ani měnit jejich text přímo.
- **Plochy místností:** aplikace automaticky vyhledá uzavřené prostory mezi pravoúhlými stěnami a vypočítá jejich čistou geometrickou plochu a obvod podle zakreslených hranic místností bez odečtení grafické tloušťky čar. Dveřní a okenní otvory se pro rozdělení místností považují za uzavřené. Název místnosti je přiřazen podle polohy popisku.
- Šikmé stěny zatím nejsou podporovány automatickým výpočtem ploch. U složitých nebo nezavřených půdorysů se plocha nemusí zobrazit. Výsledek není úřední výměrou podlahové plochy. Otvory umísťujte mimo křížení stěn a neduplikujte společné stěny.

## Další vývoj

- Editace polohy prvků a tras, přiblížení a posun půdorysu.
- Úprava délek již nakreslených stěn, posun kót a otvorů, kontrola křížení stěn.
- Ověřená knihovna značek a topologií ovládání osvětlení.
- Samostatná evidence stavebních tras a kabelů, výkaz drážek a trubek.
- Návrh okruhů, zatížení fází a kontrolní výpočty s doloženými pravidly.
- Výkaz rozvaděče, katalog materiálu a cen (K&V ELEKTRO po potvrzení dostupnosti dat).
- Rozpočet prací, export a případné cloudové úložiště.

## Omezení

Pracovní prototyp není projektovou dokumentací ani nástrojem pro ověřený návrh jištění. Značky a výpočtová pravidla musejí být ověřeny podle platných požadavků ČSN a podmínek konkrétní instalace. Ceny a automatický výběr kabelů zatím nejsou součástí aplikace.


## Výběr a úpravy otvorů (0.1.5)

- Kliknutím na **Dveře** nebo **Okno** otevřete výběr běžných šířek či zadáte vlastní šířku v celých milimetrech. Najeďte kurzorem na stěnu: náhled ukazuje vzdálenost od začátku stěny, šířku otvoru a vzdálenost ke konci stěny. Kliknutím otvor vložíte.
- Po vložení se zobrazí **Vlastnosti prvku** vpravo. Šířku a vzdálenost od obou konců lze upravit a potvrdit tlačítkem **Použít**. U dveří lze také přehodit závěs nebo směr otevření.
- Dříve vložený otvor vyberete nástrojem **Výběr a úpravy**, kliknutím na položku ve výkazu nebo pravým tlačítkem přímo v otvoru. Pravé tlačítko zobrazí místní nabídku s editorem vlastností.
- V části **Zobrazení a nastavení** lze změnit krok kreslení (1, 10, 100, 250, 500 nebo 1000 mm, případně bez přichycení) a přichycení k bodům. Při kreslení stěn se přednostně použijí blízké konce existujících stěn nebo jejich čáry. Přesně zadaný rozměr má přednost.
- Nástroj **Kóta** se přichytí ke koncům stěn a okrajům otvorů; modrý bod ukazuje nalezené přichycení. Navázaná kóta se při změně otvoru přepočítá. U samostatného uzavřeného obdélníku jsou automaticky zobrazeny jen dvě hlavní kóty.
- Projektový formát 4 ukládá body kót a nastavení kroku. Starší formáty 1–3 zůstávají podporovány.

Omezení: vzdálenosti otvorů se měří od konců zakresleného úseku; grafická tloušťka se nezapočítává. Přichycení zatím nenahrazuje úplný uzlový model stěn ani automatické řešení složitých křižovatek. Vlastnosti již nakreslených stěn se zatím neupravují.

## Schematický půdorys (0.1.7)

ElektroPlan pracuje se schématem elektroinstalace, nikoli se stavebním modelem. Každá nakreslená čára stěny představuje hranici vnitřního prostoru. Grafická tloušťka čáry nemá vliv na délku, plochu, obvod, kóty ani umístění otvorů. Obdélník 2000 × 3000 mm má plochu 6 m² a obvod 10 m bez ohledu na tloušťku čar. Dveřní otvor 600 mm ve stěně dlouhé 2000 mm ponechá celkem 1400 mm na obou stranách.

Uzavřené pravoúhlé místnosti se zjišťují podle propojených čar, nikoli podle překrytí jejich grafických tahů. Příčka může rozdělit místnost na dvě samostatné plochy. Neuzavřený obvod nemá vypočtenou plochu. Šikmé stěny lze kreslit a kótovat, ale jejich automatická plocha zatím není podporována.

Starší soubory zůstávají čitelné a jejich souřadnice se nemění. Plochy se však po načtení přepočítají podle nové schematické geometrie. Výsledky nevyjadřují stavební výměru ani tloušťku konstrukcí.

## Historie změn a guma (0.1.8)

- **Zpět** (Ctrl+Z) vrací poslední dokončenou změnu, **Znovu** (Ctrl+Y nebo Ctrl+Shift+Z) ji obnoví. U rozpracované trasy nebo stěny lze vracet a obnovovat jednotlivé body. Historie zahrnuje přidávání, odstraňování, změny otvorů a kalibraci měřítka; uchovává nejvýše 100 dokončených změn v aktuální relaci. Nová dokončená změna po kroku zpět zruší větev opakování.
- **Guma** (E): najeďte na prvek, červený náhled označí cíl, kliknutím jej odstraníte. Lze odstranit stěnu, jednotlivou stranu obdélníku, dveře, okno, popisek, ruční kótu, elektroinstalační prvek nebo kabelovou trasu. Při odstranění stěny se odstraní i její otvory a závislé ruční kóty. Ostatní strany obdélníku včetně jejich otvorů zůstávají zachovány. Celou operaci lze vrátit jedním krokem zpět.
- Vybraný otvor lze odstranit také klávesou Delete. Při zadávání textu či čísla zůstávají zachovány obvyklé zkratky pro editaci textu. Historie není ukládána do projektového JSON; vytvoření nového projektu, otevření jiného projektu nebo výměna či otočení podkladu ji vymaže. Automatické kóty se přepočítávají, nemažou se jednotlivě gumou.

## Pomocná vodítka (0.1.9)

Nástroj **Vodítko** (G) slouží k přesnému vytyčení bodů pro další kreslení; **Kóta** zůstává měřicím nástrojem.

1. Nakreslete například obvod 12 500 × 6 110 mm.
2. Zvolte **Vodítko** a klikněte na horní roh. Zadejte vzdálenost 2550 mm a směr **Dolů**. Potvrďte klávesou Enter nebo tlačítkem **Vložit vodítko**.
3. Zobrazí se vodorovná přerušovaná čára v přesné vzdálenosti 2550 mm od výchozího bodu. Nástrojem **Stěna** najeďte na průsečík vodítka se stávající stěnou. Bod přichycení se zvýrazní a má přednost před běžným krokem mřížky. Nakreslete novou stěnu nebo zadejte její délku.
4. Další vodítka můžete vytvořit vodorovně i svisle v libovolné celočíselné vzdálenosti v milimetrech. Přichycení funguje také v průsečících vodítek.

V části **Zobrazení a nastavení** lze vodítka skrýt (současně vypnout přichycení k nim) nebo hromadně odstranit. Jednotlivá vodítka lze odstranit gumou či ve výkazu. Vložení a odstranění je součástí historie změn. Vodítka nejsou stěny, nevytvářejí místnosti a nezapočítávají se do ploch, obvodů, elektroinstalačních prvků ani kabelů. Formát projektu 5 ukládá vodítka a jejich viditelnost; starší projekty lze nadále otevřít. Vodítka jsou zatím dostupná pouze v ručně kresleném půdorysu. Jejich poloha je pevná, nikoli parametricky závislá na pozdějších úpravách stěn.

## Přesun kót a kontrola uzavření místností (0.1.10)

Nástroj **Přesun kót** umožňuje tažením myší přesunout automatickou nebo ruční kótu kolmo k její měřené vzdálenosti. Hodnota kóty ani souřadnice stěn se nemění. Přesun lze vrátit pomocí Ctrl+Z. V nastavení lze samostatně skrýt kóty otvorů nebo obnovit výchozí polohy všech kót. Projektový formát 6 ukládá vlastní posuny a nastavení zobrazení. Předchozí formáty 1–5 zůstávají podporovány.

Ve výkazu ploch se zobrazí upozornění, pokud dva nebo více názvů patří do stejného uzavřeného prostoru, nebo pokud popisek není v uzavřené místnosti. Kontrola hledá mezery do 100 mm, které lze uzavřít prodloužením konce stěny na jinou stěnu. Podezřelá místa jsou oranžově označena. U jednotlivé stěny lze použít **Uzavřít mezeru**; změna délky vyžaduje potvrzení a lze ji vrátit. Oprava nepřesouvá existující otvory. Kontrola není úplným ověřením geometrie a nezjišťuje všechny typy chyb. Polohy automatických kót jsou navázány na konkrétní měřené úseky; při změně jejich geometrie se mohou vrátit na výchozí pozici.

Před aktualizací stránky uložte rozpracovaný projekt tlačítkem **Uložit projekt (JSON)**. Automatické ukládání zatím není k dispozici.

## Vrstvy, druhy tras a značky (0.1.11)

V panelu **Vrstvy a zobrazení** lze samostatně zobrazit kóty stěn, dveří, oken a ruční kóty. Hlavní přepínač **Zobrazit kóty** skryje všechny kóty bez odstranění jejich dat. Předvolby **Půdorys**, **Elektro** a **Vše** usnadňují přepínání pracovního pohledu. Elektroinstalační prvky a jednotlivé druhy tras mají samostatné filtry; půdorys zůstává viditelný. Filtry neovlivňují výkaz materiálu ani délky kabelů.

Před kreslením kabelu vyberte **Druh trasy**: světelná (plná čára), zásuvková (čárkovaná), datová (tečkovaná) nebo ostatní (čerchovaná). Jde o konvenci tohoto výkresu, nikoli obecně závazné rozlišení podle ČSN. Typ kabelu zůstává nezávislý na druhu trasy; nabízené výchozí kabely nejsou ověřeným návrhem dimenzování. Druh již zakreslené trasy lze změnit ve výkazu. Staré trasy bez druhu jsou označeny jako ostatní / neurčené. Při ručním kreslení lze trasu přichytit k viditelným elektroinstalačním prvkům.

Rozšířená pracovní knihovna zahrnuje zásuvku 230 V, dvojzásuvku, trojnásobnou zásuvku, zásuvku 400 V, datové zásuvky RJ45 (1× a 2×), TV zásuvku, rozvodnou krabici, svítidlo, spínače řazení 1, 5, 6, 7 a rozvaděč. Značky jsou inspirovány veřejným [výběrem grafických značek IEC 60617DB](https://www.agenturacas.gov.cz/wp-content/uploads/Graficke-znacky-na-schematech.pdf), zejména str. 100–101, S00457–S00472. Některá doplňková označení a kresba jsou vlastní pracovní konvencí. Nejde o certifikovanou normovou knihovnu. Legenda je dostupná ve výkazu. Vícenásobná zásuvka zatím představuje jeden zakreslený prvek, nikoli automatický výkaz samostatných zásuvkových mechanismů.

Formát projektu 7 ukládá druhy tras a viditelnost vrstev. Starší soubory lze otevřít. Před aktualizací stránky uložte projekt do JSON.

## Výběr, jednotlivé kóty a poloha prvků (0.1.12)

Nástroj **Výběr a úpravy** (V) nahrazuje samostatný nástroj Přesun kót. Kliknutím vyberte prvek nebo kótu, pravým tlačítkem otevřete nabídku vlastností. Kótu lze táhnout kolmo k měřené vzdálenosti, nastavit její odsazení v mm, obnovit polohu nebo ji skrýt. Ruční kótu lze také odstranit; Delete u automatické kóty ji pouze skryje. V nastavení **Zobrazit skryté kóty** obnoví všechny jednotlivě skryté kóty, nikoli vypnuté vrstvy. Změny podporují historii a ukládají se do formátu projektu 8. Předchozí formáty zůstávají čitelné.

Elektroinstalační prvky lze stále umístit prostým kliknutím. Ve vlastnostech lze volitelně zpřesnit souřadnice X a Y v celých milimetrech a natočení značky. V rozpoznané obdélníkové místnosti se souřadnice měří od levého horního rohu místnosti a lze použít **Doprostřed místnosti**. Jinak se měří od počátku pracovní plochy. U obrázkového podkladu je nutné nastavit měřítko. Přesun prvku zatím nemění již zakreslené kabelové trasy; při přesunu bodu shodného s bodem trasy aplikace upozorní na tuto skutečnost. Výšky prvků a automatický výpočet svislých úseků nejsou součástí této verze. Stěny se automaticky neslučují; nežádoucí jednotlivou kótu lze skrýt.

## Automatické okruhy a příkony (0.1.13)

Nástroj **Kabelová trasa** ve výchozím režimu **Automatický okruh od rozvaděče** začíná kliknutím na rozvaděč. Klikněte na další prvky a podle potřeby přidejte mezilehlé lomové body. První zásuvka nebo světelný prvek určí druh okruhu a styl čáry. Okruh dokončete tlačítkem nebo Enter na připojeném prvku. Pravý panel zobrazuje počet zásuvkových vývodů a zdířek, příkon svítidel, neznámé příkony a délku trasy s rezervou. Jeden prvek nelze v tomto režimu připojit dvakrát ani do dvou různých okruhů (s výjimkou rozvaděče). Zásuvkové a světelné prvky se nemíchají; datové a ostatní trasy se zatím kreslí ručně. Ruční režimy zachovávají dosavadní funkci bez kontroly okruhu.

Pro běžné zásuvkové okruhy je kontrolováno nejvýše 10 vývodů podle veřejných odborných výkladů ČSN 33 2130 ed. 4. Dvojzásuvka s jedním společným strojkem se počítá jako jeden vývod, dva samostatné strojky jako dva, tři samostatné jako tři. Výchozí provedení dvojzásuvky je dvojice samostatných strojků; volbu lze změnit před vložením i ve vlastnostech. Počet zdířek je vykázán samostatně. Zdroje: [ElektroPrůmysl](https://www.elektroprumysl.cz/elektroinstalace/csn-33-2130-ed-4-elektricke-instalace-nizkeho-napeti-vnitrni-elektricke-rozvody-1-cast), [OEZ](https://www.oez.cz/aktuality/hlavni-novinky-v-ochrane-a-jisteni-zasuvkovych-a-svetelnych-obvodu-podle-csn-33-2130-ed4). Kontrola počtu není potvrzením správného jištění, proudové zatížitelnosti ani souladu s normou.

Při vložení svítidla lze zadat příkon ve W; prázdná hodnota zůstane neznámá, nikoli nulová. Příkon lze upravit ve vlastnostech prvku. Výkaz sčítá známé příkony a uvádí počet neznámých. Orientační proud je vypočten pouze při známých příkonech za předpokladu 230 V a účiníku 1. Přidáno řazení 6+6 (dvojitý střídavý přepínač). Značka je pracovní. Okruh je zatím pouze souvislá trasa s odkazy na prvky, nikoli ověřené schéma zapojení spínačů. Světelné okruhy se spínači vyžadují kontrolu zapojení a počtu žil; jeden typ kabelu platí pro celou trasu, výchozí světelný kabel je neurčený. Větvení, skupiny ovládání, samostatné typy kabelů pro úseky, jističe a automatické svislé délky zatím nejsou řešeny.

Přesun připojeného prvku aktualizuje odpovídající body automatického okruhu, ale nepřepočítává celou trasu podle stěn. Před odstraněním připojeného prvku odstraňte jeho okruh. Formát projektu 9 ukládá vazby, provedení dvojzásuvek a příkony; starší projekty zůstávají čitelné, staré ruční trasy se automaticky nepřevádějí.

## Přesun elektroinstalačních prvků (0.1.14)

Nástrojem **Výběr a úpravy** (V) klikněte na značku nebo ji přetáhněte levým tlačítkem myši. Vybraný prvek má modré orámování. V ručně kresleném půdorysu se používá aktuální krok kreslení a přichycení; podržením Alt lze při tažení přichycení dočasně vypnout. Esc zruší rozpracované tažení. Pravé tlačítko nadále otevírá vlastnosti. Přesun je jednou změnou v historii a podporuje Ctrl+Z a Ctrl+Y.

Navázané body automatických okruhů se přesunují současně s prvkem, délky se po dokončení přepočítají. Mezilehlé lomové body zůstávají na svém místě; trasa se automaticky nepřesměrovává kolem stěn. Pokud v původní poloze leží bod ručně kreslené trasy bez vazby, aplikace před přesunem upozorní, že tato trasa nebude změněna. Formát projektu se nemění (verze 9).

## Ovládání osvětlení z více míst (0.1.15)

Kliknutím na řazení 6 otevřete průvodce. Zvolte 1–20 ovládacích míst, předběžný typ propojovacího kabelu a případně samostatnou odbočnou krabici. Pro dvě a více míst průvodce vytvoří dva krajní přepínače řazení 6 a mezi nimi potřebný počet přepínačů řazení 7. Klikněte postupně na jejich polohy a případně na polohu odbočné krabice. Celá skupina se uloží jedním krokem historie. Jedno místo znamená samostatně vložený přepínač 6, nikoli úplné schodišťové zapojení.

Fialové plné propojovací úseky jsou pouze předběžný odhad délky mezi sousedními přepínači. Výchozí volba CYKY-O 3×1,5 je pracovní předpoklad, nikoli doporučení pro každou instalaci. Kabel neobsahuje ochrannou žílu; ověřte skutečné zapojení, potřebu a vedení PE a N, počet pracovních žil a podmínky instalace. Ve vlastnostech propojovacího kabelu lze změnit typ a ručně doplnit svislou délku. Mezi přepínači se automaticky kreslí přímé úseky, nikoli ověřená montážní trasa. Přívod, vývod ke svítidlu, propojení odbočné krabice a skupiny svítidel zatím nejsou automaticky řešeny. Běžný automatický okruh blokuje opakované přímé spojení dvojice již propojených přepínačů; ruční trasy je nutné kontrolovat proti dvojímu započtení. Propojení není samostatným jištěným okruhem. Při přesunu přepínače se navázané propojovací úseky aktualizují.

Výkaz **Krabice a ovládání** počítá jednu přístrojovou krabici pro každý zakreslený spínač či přepínač; skutečný typ a počet pro sestavy je třeba ověřit. Samostatné odbočné krabice se vykazují jen při jejich vložení. Spoje mohou být podle zvoleného řešení v vhodné přístrojové krabici, není nutná samostatná odbočná krabice pro každý přepínač. Svorky, velikost krabic, skupiny řazení 6+6 a úplná schémata zapojení zatím nejsou automaticky dimenzovány.

Formát projektu 10 ukládá propojovací kabely s odkazy na přepínače. Starší projekty zůstávají čitelné. Zdroje k principu řazení: [iElektra](https://www.ielektra.cz/rsc4885511-schodistovy-vypinac-ze-3-mist-a-dalsi-zapojeni), [Tympol Plus](https://www.tympolplus.cz/obsah/zapojeni-vypinacu).

## Aktivní režim a stav tlačítek (0.1.16)

Aktivní nástroj a předvolba zobrazení mají výrazné modré pozadí, odlišné od světle modrého stavu při najetí myší. Režim zobrazení se určuje podle aktuálních filtrů, včetně viditelnosti vodítek. Pokud nastavení neodpovídá žádné předvolbě, zobrazí se stav Vlastní. Předvolby Půdorys a Vše zapnou všechny dílčí kóty; Elektro vypne jejich hlavní přepínač a dočasně zneaktivní dílčí volby. Formát projektu se nemění.

## Pravoúhlé propojení přepínačů (0.1.17)

Průvodce ovládáním z více míst vytváří vodorovné a svislé úseky namísto přímých diagonál. Z dvojice základních tras vybere variantu s menším počtem příčných průchodů zakreslenými stěnami. Jde o orientační pravidlo, nikoli automatický návrh instalačních zón nebo bezpečného průchodu konstrukcí. Pravým tlačítkem na propojovací kabel lze změnit směr vedení, přehodit roh nebo zadat mezilehlou souřadnici X či Y v mm od počátku pracovní plochy (prázdná hodnota = základní roh). Délka se počítá ze všech úseků, svislé délky se zadávají ručně. Při přesunu přepínače se pravoúhlý tvar obnoví při zachování vybrané varianty a případné mezilehlé souřadnice. Ruční kabelové trasy se nemění.

Formát projektu 11 ukládá směr a mezilehlou souřadnici. Při načtení projektu verze 10 se staré automatické diagonální spoje přepínačů převedou na pravoúhlé trasy, což může zvýšit výkaz délky kabelů. Automatické vedení podél všech stěn, výšky prvků, napojení odbočných krabic a ověření zapojení zatím nejsou řešeny.

## Pravoúhlé kabelové trasy (0.1.18)

Všechny nově kreslené trasy, automatické okruhy i ruční světelné, zásuvkové, datové a ostatní trasy, jsou vedeny vodorovně a svisle. Každé kliknutí přidá zvolený bod; mezi dvěma body se podle potřeby vloží pravoúhlý roh. Volba **Směr rohu** určuje směr dalšího úseku: automaticky (méně příčných průchodů stěnami), vodorovně → svisle nebo svisle → vodorovně. Náhled zobrazuje stejný tvar jako výsledná trasa. Dalšími kliknutími lze určit vlastní lomové body. Zpět a znovu pracují s uživatelskými body, nikoli s jednotlivými automaticky vloženými rohy.

Formát projektu 12 ukládá uživatelské body, směry rohů a výslednou geometrii. Při přesunu navázaného prvku automatického okruhu se zachovají ostatní uživatelské body a obnoví pravoúhlý tvar. Délka se počítá z výsledných úseků včetně ručně zadané svislé délky a rezervy. Starší běžné trasy se při otevření nemění; ve vlastnostech trasy lze po potvrzení použít **Převést na pravoúhlou trasu**. Převod zachovává původní uživatelské body a vazby automatického okruhu, může ale zvýšit délku. Předešlý převod automatických propojení přepínačů z formátu 10 zůstává zachován. Algoritmus nenavrhuje úplnou trasu kolem překážek ani instalační zóny; skutečné vedení je třeba ověřit.

## Spotřebiče a bilance zatížení (0.1.20)

V části **Spotřebiče** vyberte šablonu a klikněte do půdorysu. Spotřebič je samostatný prvek; údaje šablon jsou orientační, nikoli štítkové. Vlastnosti obsahují příkon, zapojení 1N/2N/2L/3N/3L, účiník, štítkové proudy, výkony větví, rozběhový proud, omezení příkonu, typ připojení, požadavek samostatného okruhu, pevné fáze a scénáře. Podlahové vytápění lze zadat jako plochu × měrný příkon. Místnost se odvozuje z polohy a rozpoznaného obrysu.

Připojovací bod je existující zásuvka nebo samostatný **Kabelový vývod**. Blízký bod je nabídnut k potvrzení; lze jej vybrat i později ve vlastnostech. Nevzniká další kabel. Vývod se umístí samostatně a připojí nástrojem Kabelová trasa (automatický okruh od rozvaděče); silový vývod / 400 V má vlastní kategorii a samostatný okruh pro každý bod. Typ kabelu se neurčuje automaticky. Trasy používají dosavadní pravoúhlé vedení a lomové body. Odstranění spotřebiče nemění zásuvku ani trasu; odstranění okruhu nebo nepřipojeného bodu ponechává zátěž a diagnostiku. Pro odstranění bodu připojeného k okruhu je nejprve nutné odstranit trasu.

**Bilance zatížení** je výpočtový přehled jednoho společného přívodu. Výchozí 3×25 A, 230/400 V jsou nepotvrzený příklad; upravte a potvrďte parametry. Proud se počítá z příkonu a PF, přednost mají štítkové proudy. PF=1 bez údaje je označený předpoklad. Proudy se sčítají jako velikosti (konzervativní odhad, ne fázorový výpočet); proud N se nepočítá. Neznámé zátěže nejsou nuly: zobrazené součty jsou pouze známé dílčí hodnoty a výsledek je neúplný. Odhad volných zásuvek se přidá jednou za okruh s volnou zdířkou jako max(0, zadané minimum − známý výpočtový příkon). Volná zásuvka 400 V vyžaduje vlastní zadání. Instalovaný příkon se scénářem nemění; koeficienty scénářů 0–1 jsou uživatelské předpoklady, nepoužívají se k dimenzování jištění. Nezařazené body jsou provizorní výpočtové skupiny, nikoli hotové okruhy.

Fáze se přiřazují celému okruhu. Pevné fáze spotřebičů i okruhů mají přednost; konflikt nebo nedostatek fází je chyba. Algoritmus minimalizuje přetížení, maximální proud a rozdíl proudů: úplné hledání pro nejvýše 50 000 kombinací a 100 skupin, jinak deterministická heuristika s lokálním zlepšením. Neprokazuje globální optimum velkých projektů. Po změně údajů proběhne přepočet. Rozběhový proud je vstup pro budoucí posouzení, ne součást výpočtu ustáleného proudu.

**Export podkladů pro rozvaděč (JSON)**: kontrakt verze 1 obsahuje nastavení přívodu, metodu a typ optimalizace, phaseA, reserveA, imbalanceA, installedW, designW, groups a diagnostics. Skupiny obsahují odvozené ID (r:ID trasy, p:ID nezařazeného bodu, a:ID nepřipojeného spotřebiče), routeId, panelId, pointIds, applianceIds, druh, kabel, délku, jednotlivé zátěže, přiřazené fáze, proudy, příkony, neúplnost a diagnostiku. Indexy fází jsou 0–2 (L1–L3). Není to návrh rozvaděče ani doklad souladu s ČSN.

Projektový formát 14 ukládá prvky a loadSettings; staré formáty 1–13 se nadále načítají, osvětlení zůstává zachováno. Výpočty se odvozují ze vstupů a nepřepisují ruční fixace. Automatický návrh instalačních zón, fázorový součet, kontrola N, dimenzování kabelů a jištění, ověření skutečné topologie rozvětvených okruhů a návrh rozvaděče nejsou součástí implementace. Tento popis platil pro formát 14. Současný model navíc podporuje společné rozdělení fází pro scénáře a samostatné parametry přívodu rozvaděče.

Testy: `node tests/load-engine.test.cjs`. Integrační kontrola inicializace, vložení spotřebiče, vazby na vývod, pravoúhlého okruhu, validace projektu a undo proběhla v simulovaném DOM; plnohodnotná zkouška v prohlížeči zbývá.

## Rychlé vložení spotřebičů a automatické ukládání (0.1.21)

Tlačítko **＋ Spotřebič** otevře kompaktní dialog s nejčastějšími šablonami a nabídkou dalších spotřebičů. Stačí název, příkon v kW a jednofázové, dvoufázové nebo třífázové zapojení (1N/2N/3N). Prázdný příkon znamená neznámou hodnotu, nikoli nulu. Hodnoty šablon jsou orientační; 2N/3N bez podrobností předpokládají rovnoměrnou zátěž. Po potvrzení klikněte na místo v půdorysu. Podrobné údaje a připojovací bod jsou ve vlastnostech sbalené v sekci Připojení a pokročilé údaje. Dříve uložené údaje zůstávají zachovány, při změně příkonu nebo zapojení se po potvrzení mohou zrušit neslučitelné štítkové údaje a fixace fází. Výpočet nadále používá watty interně. Formát JSON zůstává 14.

**Automatické ukládání** ukládá poslední dokončený stav projektu do místní databáze IndexedDB pro tento prohlížeč a web. Používá stejná data jako ruční export, včetně obrázkového podkladu, prvků a nastavení. Po obnovení stránky se nejprve načte místní záloha; nový prázdný projekt ji nepřepíše. Stav uložení je v záhlaví. Změny se ukládají průběžně po vykreslení, bez časovače odkládajícího zápis. Při nedokončeném zápisu nebo rozpracovaném prvku se aplikace pokusí vyvolat upozornění před opuštěním stránky. Zápis z jiné karty je kontrolován revizí; při konfliktu se automatické ukládání zastaví a zobrazí se výzva k ručnímu exportu JSON. Poškozená či nedostupná záloha se automaticky nepřepisuje.

Ukládá se jeden aktuální projekt, nikoli historie projektů nebo historie Undo/Redo. Rozpracované (nepotvrzené) prvky, rozepsané formuláře a nedokončené trasy se neukládají. Vytvoření nového projektu nebo otevření jiného projektu po potvrzení nahradí místní pracovní kopii. Data nejsou synchronizována mezi zařízeními, mohou zmizet při vymazání dat webu nebo v soukromém režimu. Ruční export JSON zůstává doporučenou zálohou. Kontrola obnovy, zápisu a konfliktu proběhla v simulovaném DOM a IndexedDB, nikoli v reálném prohlížeči.

## Kontrola připojovacích míst (0.1.22)

Pravý panel **Připojovací místa** automaticky porovnává počet dostupných zdířek a vývodů s počtem vložených spotřebičů, samostatně pro každou rozpoznanou místnost. Rozlišuje zásuvky 230 V, zásuvky 400 V a pevné vývody. Dvojzásuvka má dvě zdířky bez ohledu na počet strojků, trojzásuvka tři. Každý spotřebič vyžaduje jedno odpovídající připojovací místo. Volná kapacita jiné místnosti nenahrazuje chybějící místní zásuvku. Nepřipojené spotřebiče se zahrnují do požadavku podle své polohy; platná explicitní vazba spotřebuje kapacitu konkrétního bodu. Překročení kapacity bodu, neplatná vazba nebo připojení do jiné místnosti vyvolá upozornění. U nejednoznačné polohy na společné stěně se bod vykazuje odděleně; jednoznačná vazba na spotřebič může místnost upřesnit. Bez rozpoznaných místností se zobrazí souhrn celého půdorysu. Výkaz se přepočítá při změně prvků a není omezen viditelností vrstev.

Jde o početní kontrolu, nikoli ověření elektrické bezpečnosti, přístupnosti zásuvek, jištění, zapojení vývodu nebo požadovaného počtu zásuvek podle ČSN. Nezaměňovat počet zdířek s normovým počtem zásuvkových vývodů na okruh. Rezervní zásuvky pro dosud nezadané spotřebiče se nevyžadují automaticky. Formát projektu 14 se nemění; výsledek je odvozený.

## Další spotřebiče a záchrana místní zálohy (0.1.23)

Knihovna obsahuje 36 šablon, nově také televizor, projektor, herní konzoli, audio, set-top box, počítač, notebook, monitor, tiskárnu, stolní lampu, nabíječku, budík, dětskou chůvičku, čističku a zvlhčovač vzduchu, router a nabíjecí stanici robotického vysavače. Příkony jsou editovatelné orientační odhady. Původní šablony a projektový formát 14 zůstávají beze změny.

Při chybě automatického obnovení se zobrazí konkrétní krok a příčina. Pokud byl místní záznam přečten, lze jej stáhnout tlačítkem **Stáhnout místní zálohu**, i když neprošel validací. **Zkusit obnovení** opakuje načtení; před ním exportujte aktuální práci. Neplatná záloha se nepřepisuje. Verze skriptu výpočetního jádra je uvedena v URL, aby se snížilo riziko použití starého souboru z mezipaměti. Ověřeno simulovanými testy; konkrétní příčinu hlášené chyby v uživatelském prohlížeči nelze bez diagnostiky potvrdit.

## Samostatný výpočet osvětlení a označení (0.1.27)

V části **Výpočty a dokumentace** otevřete **Výpočet osvětlení**. Výchozí parametry, výpočty místností, údaje jednotlivých svítidel, návrh počtu a rozmístění světelných bodů jsou v samostatném dialogu. Pravý výkaz už neobsahuje rozbalené výpočty osvětlení. Dialog pracuje se skutečnými prvky půdorysu; změny se ukládají do projektu a přepočítají související bilanci. Metoda světelného toku, předpoklady UF/MF a omezení výpočtu se nemění.

**Označení a kabely** zobrazí seznam prvků a kabelů. Pracovní označení je odvozeno od ID prvku, např. Z-12 (zásuvka), SV-15 (svítidlo), VP-16 (spínač), KR-17 (krabice), R-20 (rozvaděč), V-25 (vývod), SP-30 (spotřebič), D-35 (data), TV-36 (TV zásuvka), K-40 (kabelová trasa). Stávající označení okruhů Z40/S40/V40 zůstává odlišné od označení kabelu K-40. Čísla jsou globální, nikoli souvislá v jednotlivých kategoriích. Přesun nebo úprava trasy nemění ID. Poslední přidělené ID se ukládá, aby se po odstranění, undo nebo znovuotevření projektu nepoužívala již vydaná čísla. U starších projektů lze vycházet pouze z dochovaných ID. Nový projekt začíná s vlastním číslováním.

Volba **Označení prvků a kabelů** ve vrstvách je standardně vypnutá, ukládá se do JSON a místní zálohy. Seznam uvádí označení, okruh, typ kabelu, navázané koncové a průchozí prvky a délku s rezervou; ruční trasy bez vazeb mají neurčené konce. Export CSV je podklad pro budoucí štítky a výkaz, nikoli hotová tisková šablona. Jedna zakreslená trasa nadále představuje jeden evidovaný kabel; samostatná identifikace skutečných kabelových úseků rozvětveného okruhu zatím není řešena. Označení je projektová konvence, nikoli normová klasifikace. Formát JSON zůstává 14, nové položky jsou volitelné. Ověřeno 11 simulovanými integračními kontrolami; skutečná zkouška v prohlížeči zbývá.

## Návrh okruhů před trasami a souběhy (0.1.28)

V modulu **Návrh elektrických okruhů** zvolte **Navrhnout nezařazené okruhy**. Okruh existuje samostatně před zakreslením kabelu. Návrh rozděluje zásuvkové a světelné body podle rozpoznaných místností, vyčleňuje silové vývody a vybrané spotřebiče (např. myčku nebo pračku), kontroluje uvažovaný limit počtu zásuvkových vývodů a orientační výkon skupiny. U zásuvkových a světelných okruhů předvyplňuje běžný pracovní typ kabelu, u silových vývodů ponechává typ neurčený. Jde pouze o pracovní předpoklady, nikoli schválený návrh jištění, průřezu nebo způsobu připojení. Nabízené vazby spotřebičů na volné kompatibilní body ve stejné jednoznačně rozpoznané místnosti se před uložením potvrzují. Je nutné ověřit jejich skutečné umístění a způsob připojení. Nerozpoznané místnosti se mohou seskupit jako nezařazené body; automatická vazba spotřebiče se v takovém případě nenavrhuje.

Návrhy lze přejmenovat, vytvořit ručně, přesouvat body mezi nezakreslenými okruhy, slučovat okruhy stejného druhu, přiřadit rozvaděč, zvolit typ kabelu a fixovat fáze. Bilance zatížení vychází z okruhů již před zakreslením kabelu. Pozdější doplnění chybějícího bodu u jednoho dosud nepřipojeného spotřebiče může zachovat původní ID okruhu. Stávající okruhy se automaticky nepřeskupují. Návrhový limit 10/16 A je informativní rozpočtový předpoklad, nikoli výsledek posouzení ochrany. Chybějící údaje a nedokončené trasy se vykazují odděleně.

**Zakreslit trasu** vybere konkrétní okruh; připojované body jsou zvýrazněné, zeleně po přidání. Trasa musí začít přiřazeným rozvaděčem a připojit všechny body okruhu. Není dovoleno připojit bod jiného okruhu. Ruční trasy bez okruhu zůstávají dostupné. Odstranění trasy zachová okruh i zátěže. Tato první verze podporuje jednu souvislou trasu na okruh, nikoli skutečný rozvětvený graf kabelových úseků. Změny členství již zakreslených bodů vyžadují odstranění trasy.

**Barevné rozlišení a souběhy** ve vrstvách rozděluje přesně překrývající se vodorovné a svislé úseky pouze při vykreslení, bez změny souřadnic a délky kabelů. U souběhu uvádí počet evidovaných tras, pravý výkaz uvádí označení a délku souběhu. Barvy se mohou u většího počtu okruhů opakovat; rozhodující je označení. Unikátní půdorysné úseky jsou geometrické sjednocení tras, nikoli potvrzený výkaz stavebních drážek: blízké, ale nepřekrývající se čáry se neslučují, svislé úseky mimo rovinu, prostupy, způsob uložení a korekce seskupení kabelů zatím nejsou posouzeny.

Projektový formát 15 ukládá samostatné `okruhy`, identifikátor `circuitId` u trasy a nastavení zobrazení souběhů. Projekty 1–14 se migrují z existujících automatických tras, zachovají jejich geometrii, ID a fixace fází. Výstup bilance zachovává klíč r:ID okruhu, doplňuje circuitId, routeIds a remainingPointIds; routeId může být null, délka bez trasy je neznámá. Změny se ukládají stávajícím mechanismem IndexedDB a do historie Undo/Redo. Nový export je určen pro verzi 0.1.28 a novější.

Testy: `node tests/load-engine.test.cjs` (24 scénářů) a `node tests/circuit-engine.test.cjs` (17 scénářů). Ověřeno také simulovanou integrací DOM: návrh, připojování, odmítnutí cizího bodu, undo, zachování zátěže, migrace, obnovení a vykreslení souběhu. Skutečný prohlížeč a fyzické ověření instalace nebyly testovány.

## Přehledná bilance a návrh trasy (0.1.30)

Bilance odděluje instalovaný příkon, odhad současné známé zátěže, rezervu zásuvkových okruhů a celkový odhad. Rezerva 1500 W (editovatelná) se v novém modelu nezapočítává pro každou dosud nezařazenou zásuvku. Takové body se označí jako neúplná bilance. U navrženého zásuvkového okruhu s volnou zdířkou se rezerva doplňuje do nastaveného minima. Současnost známých zátěží je editovatelná 0–100 %, výchozí 100 %. Jde o uživatelský scénář, nikoli normový součinitel nebo podklad k volbě ochrany. Zobrazuje se také plný současný provoz známých zátěží bez zásuvkové rezervy na stejném rozdělení fází. Podrobnosti a opakované diagnostiky jsou sbalené. Staré projekty bez součinitele používají 100 %; formát 15 zůstává.

V Návrhu elektrických okruhů je vedle ručního zakreslení tlačítko **Navrhnout trasu** u dosud nezakresleného zásuvkového nebo silového okruhu s rozvaděčem a body. Návrh je rozpracovaná pravoúhlá trasa od rozvaděče, v pořadí nejbližších bodů podle pravoúhlé vzdálenosti. Volí roh s menším počtem příčných průchodů stěnami. Nejde o úplný algoritmus vedení podél stěn, instalační zóny ani skutečný rozvětvený graf. Uživatel zkontroluje návrh, případně jej upraví a potvrdí Dokončit trasu; po uložení lze překlápět rohy. Světelná trasa se nadále kreslí ručně podle zapojení. Chybějící rozvaděč nebo připojovací bod blokuje návrh. Ověřeno simulovanou integrací, nikoli skutečným prohlížečem.

## Pracovní postup a přehlednější rozhraní (0.2.0)

Horní navigace rozděluje práci do šesti kroků: Půdorys, Elektroinstalace, Výpočet, Kabelové trasy, Rozvaděč a Výkaz a cena. Vlevo jsou nástroje aktuálního kroku. Kreslicí plocha nemá trvale otevřený pravý výkaz; vlastnosti vybraného prvku se zobrazí v zavíratelném panelu. Nastavení vrstev zůstává dostupné a přechod mezi kroky je automaticky nemění. Při opuštění rozpracované trasy nebo prvku je požadováno potvrzení.

Výpočet nabízí přehled výkonu a fází a návrh okruhů přímo na stránce, bez nutnosti otevírat dialog. Použití návrhu vyžaduje potvrzení; stávající okruhy a trasy se automaticky nepřepisují. Podrobná bilance, osvětlení a správa okruhů zůstávají dostupné. Krok Kabelové trasy nabízí přímý výběr připraveného okruhu, předběžný návrh trasy pro zásuvky a silové vývody a ruční kreslení. Světelné trasy se nadále kreslí ručně. Výkaz přesouvá dosavadní údaje do samostatné stránky s rozbalovacími sekcemi. Aktuální konstruktor, návaznost na výkaz a režim cen popisují oddíly výše.

Formát JSON 15, automatické ukládání a výpočetní jádra se nemění. Po otevření existujícího projektu se zobrazí krok odpovídající jeho obsahu. Ověřeno 41 výpočetními testy a 20 simulovanými integračními scénáři navigace a editoru; skutečné vykreslení v prohlížeči nebylo ověřeno.

## Tisk zakázky

V kroku **Zakázka** zvolte **Celý projekt** nebo **Jen výkaz** a klikněte na **Tisknout projekt**. Otevře se standardní dialog prohlížeče: lze tisknout na A4 nebo uložit jako PDF. Výstup používá aktuální půdorys, elektrické okruhy, zakreslené kabely a existující ceny; tisk nemění projekt ani JSON. Výkaz i jištění zůstávají orientační a nenahrazují revizi ani schválenou projektovou dokumentaci.
