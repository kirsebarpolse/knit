# Knit Workshop

[English](#english) · [Magyar](#magyar)

---

<a id="english"></a>

## English

Browser-based, offline-capable knitting pattern designer and toolkit featuring a real-proportion knitted-fabric preview, automatic stitch-count and float validation, hands-free knit mode, garment templates, and multi-page print export.

### Workspace and Visual System

* **Discord + Linear Three-Tier Island Architecture:**
  * **Desktop (`1024px+`):** A soft-graphite canvas backdrop (`#0F1012` dark / `#E9ECF1` light) shows through crisp `6–8px` spacing gaps separating borderless studio islands:
    * **Single Leftmost Outer Icon Rail (`52px`):** Recessed Discord-style vertical rail holding the 5 main views (**Designer**, **Templates**, **Projects**, **Calculators**, **Reference**), 4 contextual Designer categories (**Drawing tools**, **Brush & mirror**, **Fills & motifs**, **Canvas & export**) in the middle, and **My Patterns**, **Theme**, and **HU / EN** at the bottom.
    * **Expandable Left Category List (`232–244px`):** Opens next to the outer rail for the active category in a clean **1-column vertical `[Icon] [Label]` list** with inline controls for tools, brush modes, mirror axes, quick fills/stamps, gauge/export, and canvas resizing.
    * **Single Linear Breadcrumb Top Header (`44px`):** Displays `Knit Workshop / <Pattern Name> · <cols>×<rows> · <cm>` (clickable pattern name opens My Patterns; clickable size opens Canvas & Export) alongside an error/float status badge, Undo/Redo, Zoom/Fit, recessed `Grid | Knitted` switch, `A/B` yarn letters, Zen mode, **Checks**, `Ctrl+K` Command Palette, **Actions** menu, and **Knit Mode**.
    * **Mirror-Symmetric Right Stitch Symbols Island (`52px` rail or `228–240px` expanded):** Collapses to a quick symbol strip or expands into a **1-column vertical list** placing plain-language stitch names on the left and glyph boxes on the right (without `yo`/`kfb` abbreviation clutter).
  * **Tablet (`768px–1023px`):** Shares the leftmost **Outer Icon Rail** and expandable **Left Category List** paired with a `52px` **Right Tablet Rail** (`Undo/Redo`, `Stitches` sheet, `Yarns` sheet, `Checks` modal, `Grid/Knitted`, `Fit`, `Zen`) and slide-over touch sheets.
  * **Phone (`< 768px`):** Full-viewport `dvh` auto-fitting canvas paired with a compact breadcrumb header (**Actions** menu + **Knit Mode**), a floating borderless bottom capsule dock (**MobileBottomDock**) for switching the 5 app views, 5 draggable floating studio islands (**Tools & brush**, **Stitches**, **Yarns**, **View & zoom**, **Checks**), a 1-tap **Undo / Redo** capsule with overlap/edge-margin protection, a **2-column Tools popover** (mini left category rail + vertical `[Icon] [Label]` list), and swipe-down bottom sheets (with a vertical plain-name **Stitches** list).
* **Borderless Surface Depth & Top Edge Light:** Islands, cards, buttons, and inputs avoid harsh borders entirely—relying on subtle graphite/slate tone steps (`#0F1012` → `#16181D` → `#1B1D24` / `#22252F` in dark mode; `#E9ECF1` → `#F7F8FA` → `#FFFFFF` in light mode) and soft top inner edge highlights (`inset 0 1px 0`) for a calm, flat, glass-like hierarchy without pushbutton drop shadows.
* **Subtle 4-Color Functional System + Soft Off-White Ink:** Resting controls stay quiet neutral graphite; restrained functional accents guide attention (`#86BCBD` drawing & stitches, `#A4CE8B` knitting & checks, `#F7E49B` patterns & exports, `#FF746C` clear & stitch errors), paired with optical off-white text (`#EEF0F4`) in dark mode to avoid pure `#FFFFFF` glare.
* **Zen Mode (`Tab`):** Hides the outer rail, category island, stitch symbols island, tablet rail, and mobile islands so the chart occupies the full viewport.

### Key Features

#### 1. Pattern Designer Workspace (`Designer`)
* **Dual View Modes:** Classic symbol **Grid View** (5-stitch and 10-stitch helper lines with odd/even row direction markers) and gauge-accurate **Knitted View**.
* **Color-Vision Accessibility (`A/B`):** Optionally displays yarn letters (`A–L`) directly inside grid cells.
* **Drawing Tools (Left Category Island / Mobile Tools Popover):** Pencil (`P`), Eraser (`E`), No Stitch / Hatched Skip (`N`), Flood Fill (`F`), Line (`L`), Rectangle (`R`), Eyedropper (`I` or hold `Alt`), Selection (`S`), and Hand Pan (`H` or hold `Space`).
* **Brush Modes and Symmetry:** Paint in **Yarn + stitch**, **Yarn only**, or **Stitch only** mode, with horizontal and vertical mirror axes and live guide lines—accessible in the **Brush & mirror** left category, tablet/mobile tools popovers, and the top **Actions** menu.
* **Yarn Palette:** Up to 12 yarns (`A–L`) with circular color pickers, live stitch counts, and percentage/meter/gram usage estimates.
* **Dedicated Stitch Symbols Island (Right Panel / Touch Sheet):** Collapses to a single-click symbol glyph strip with a pinned **Add custom stitch** trigger at the bottom, or expands to a readable 1-column vertical list (`[Plain Name] [Glyph]`) covering all 13 built-in stitches (knit, purl, yarn over, directional decreases, increases, slip, double decreases, and 4-stitch cables that span adjacent cells) plus custom user-defined stitches (`uses` / `makes` stitch counts).
* **Selection and Transforms:** Copy, cut, paste, fill, clear, horizontal and vertical flip (automatically mirroring directional decreases and cables), and Undo/Redo history—rendered in a single-line horizontally scrollable touch action bar on narrow screens.
* **Fill Generators and Motif Stamps (`Fills & motifs` category & drawer):**
  * Built-in houndstooth, horizontal/vertical stripes, checkerboard, zigzag, and diamond generators, accessible inline from the **Fills & motifs** left category or full drawer/sheet.
  * Save any selection as a reusable motif stamp with a live transparent ghost preview on mouse hover or direct tap/cursor placement on touch screens.
* **Command Palette (`Ctrl/Cmd + K`), Ghost HUD, and Touch Loupe:** Searchable quick-action launcher, live row/stitch coordinate HUD beside the mouse cursor, and an elevated fingertip **Touch Loupe** while actively drawing on touch devices.

#### 2. Floating Studio Inspector (`Checks` Modal)
* **Centered Blurred-Backdrop Modal:** Opens cleanly over a soft blurred backdrop from the top header **Checks** button, tablet right rail, mobile **Checks** floating island, or breadcrumb error/float alert badge—keeping the workspace uncluttered while drafting.
* **One-Line Health Summary:** Summarizes stitch-count errors with clickable jump-to-row chips, long float warnings, chart size in stitches and centimeters, and active row instructions.
* **Live Text Tab and Standalone Grid Editor Modal:** Real-time written row instructions synchronized with the chart; click any row to jump, copy or export `.txt`, or open the dedicated **Grid editor** modal from **Actions**, the inspector, or the Command Palette to edit written instructions back onto the grid.
* **Checks Tab:** Per-row stitch balance table (`uses` vs `makes`), configurable float alert limit (`3–20` stitches), and multi-color row warnings.
* **Legend Tab and Spotlight Marker:** Lists yarn usage and used stitch symbols; click any yarn or stitch row to highlight matching cells on the chart while dimming the rest.

#### 3. Hands-Free Knit Mode (`Knit Mode`)
* **Edit Lock:** Prevents accidental chart edits while knitting and hides drafting panels for maximum focus.
* **Progress Tracking and Row Dimming:** Highlights the active row, optionally dims completed rows below it, and displays an overall progress bar.
* **Interactive Step Chunks and Tap-to-Advance:** Breaks the active row into checkable step blocks, and advances to the next row when tapping the instruction bar.
* **Repeat Cycle Counter:** Dedicated secondary counter for tracking shaping or cable repeats every `N` rows.
* **Keep Screen On (`Wake Lock`):** Prevents screen sleep in supported browsers while knitting.

#### 4. Pattern Setup, Image Import, and Export (`Canvas & export` category & drawer)
* **Pattern and Gauge:** Edit pattern name, stitches and rows per `10 cm`, flat vs in-the-round mode, and live `1× / 2× / 3×` knitted repeat preview.
* **4-Direction Grid Expansion & Sizing:** Add or remove rows and columns in all four directions (**Top**, **Bottom**, **Left**, **Right**) via `+/−` controls directly around the canvas, in the **Canvas & export** left category, in the mobile View island, or via the Command Palette; resize between `2–300` stitches and `2–400` rows, clear the pattern in one undoable action (`Actions → Clear all`), shift with wrap-around, and stretch rows.
* **Image Import:** Scales PNG, JPEG, WebP, or GIF images to gauge proportions using Median-Cut color quantization with brightness, contrast, dithering, and transparency-to-no-stitch options.
* **Export Formats:** Color **PNG**, Color or Monochrome **SVG**, printable **PDF** (Color, Monochrome with yarn letters, and tiled multi-page **A4 poster**), plain-text instructions (`.txt`), and portable `.knit` project files. All exports use a clean white-paper print profile even in dark mode.
* **Pattern Library:** Create, duplicate, import, export, and delete locally stored patterns from **My Patterns** (outer rail bottom / mobile Actions menu).

#### 5. Additional Tools
* **Calculators:** Centimeter-to-stitch gauge converter, even increase/decrease spacing distributor, needle size table (`mm / US / UK`), and yarn weight guide.
* **Templates:** Sized garment starters (crewneck sweater, sleeve, beanie, socks, raglan) with checkable step lists and chart repeat fit checking.
* **Projects:** Local project tracker supporting multiple independent counters and free-form notes.
* **Reference:** Beginner-friendly step-by-step quick-start guide, searchable stitch abbreviation glossary, and standalone written-row stitch counter.

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Arrow Keys` | Move cursor across the grid |
| `Shift + Arrows` | Extend selection rectangle |
| `Space` / `Enter` | Paint active stitch or yarn |
| Hold `Space` + Drag | Pan canvas |
| Hold `Alt` + Click | Temporary eyedropper |
| `Ctrl/Cmd + Wheel` | Zoom in / out |
| `Delete` / `Backspace` | Clear cell or selection |
| `Esc` | Clear selection, stamp placement, or open modal |
| `Tab` | Toggle Zen Mode |
| `Ctrl/Cmd + K` | Open Command Palette |
| `Ctrl/Cmd + Z` / `Y` | Undo / Redo (`Shift + Ctrl/Cmd + Z` also Redo) |
| `Ctrl/Cmd + C` / `X` / `V` | Copy / Cut / Paste selection |
| `P`, `E`, `N`, `F`, `L`, `R`, `I`, `S`, `H` | Switch drawing tool |
| `Space` / `↑` / `→` *(Knit Mode)* | Advance to next row |
| `↓` / `←` *(Knit Mode)* | Step back to previous row |

### Touch and Tablet Gestures

| Gesture / Control | Action |
| :--- | :--- |
| One-finger drag | Paint, erase, draw shape, or select active cells |
| Two-finger pinch and move | Smooth zoom and pan (automatically rolls back accidental first-finger dots) |
| Two-finger tap | Undo (`Visszavonás`) |
| Three-finger tap | Redo (`Újra`) |
| **Stylus-only mode** | Finger pans canvas while stylus/pen paints (palm rejection) |
| Drag floating island *(Phone)* | Reposition control freely within safe screen margins |
| Swipe down on sheet handle *(Phone)* | Dismiss open bottom sheet |

### Privacy, Security, and Offline Support

1. **100% Client-Side Processing:** All patterns, projects, and workspace preferences stay locally in your browser's `localStorage`; there is no backend server, user account, or telemetry.
2. **Offline PWA Support:** Installable on desktop and mobile devices and fully operational without an internet connection.
3. **Strict Input Validation and Safe Export:** Imported `.knit` files are verified by `validDoc()`, image uploads enforce MIME type checks, 12-byte magic-byte signature verification, an 8 MB file-size cap, and a 50 MP pixel limit, and SVG exports escape all text via `escXml`.

### Project Structure and Commands

```text
├── public/                        # Application icons and PWA assets
├── src/
│   ├── core.ts                    # Types, EN/HU translations, validation, localStorage
│   ├── knitEngine.ts              # Stitch analysis, canvas renderer, PNG/SVG/PDF export, image import
│   ├── ui.tsx                     # AppOuterRail, LinearTopHeader, MobileBottomDock, borderless primitives, PWA hooks
│   ├── FloatingIslands.tsx        # Mobile draggable islands, 2-col Tools popover, vertical touch sheets
│   ├── DesignerWorkspace.tsx      # Breadcrumb workspace, 1-col category & stitch panels, blurred Checks modal, drawers
│   ├── ToolsViews.tsx             # Calculators, templates, projects, reference views
│   ├── App.tsx                    # Root Discord rail + island stack shell, theme & language sync
│   ├── main.tsx                   # Application entry point and offline registration
│   └── index.css                  # 3-tier graphite/slate tokens, top edge light, 4-color accents, typography
├── LICENSE                        # GNU General Public License v3.0
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

```bash
npm install        # Install dependencies
npm run dev        # Start local development server (http://localhost:3000)
npm run lint       # Run TypeScript type check
npm run build      # Build production PWA bundle into dist/
npm run build:html # Build single standalone HTML file into dist/index.html
```

### License (`GNU General Public License v3.0`)

This program is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License, version 3.0 or (at your option) any later version**. See the **[LICENSE](./LICENSE)** file for the full license text.

This program is distributed in the hope that it will be useful, **but WITHOUT ANY WARRANTY**; without even the implied warranty of **MERCHANTABILITY** or **FITNESS FOR A PARTICULAR PURPOSE**. Patterns created by users remain their own work.

---

<a id="magyar"></a>

## Magyar

Böngészőben futó, offline képes kötésminta-tervező és kötészeti segédalkalmazás valós kötött-szövet előnézettel, automatikus szemszám- és lebegőszál-ellenőrzéssel, kézmentes kötés móddal, ruhadarab-sablonokkal és többoldalas nyomtatási exporttal.

### Kialakítás és munkaterület

* **Discord + Linear háromszintű sziget-architektúra:**
  * **Asztal (`1024px+`):** a lágy grafit főháttér (`#0F1012` sötét / `#E9ECF1` világos módban) `6–8px`-es tiszta réseken át látszik ki, amelyek szegélyek nélkül választják el a szigeteket:
    * **Egyetlen legszélső bal ikonsáv (`52px`):** mélyített Discord-stílusú oszlop, amely felül az 5 fő nézetet (**Tervező**, **Sablonok**, **Projektek**, **Számológép**, **Útmutató**), középen a 4 kontextuális tervezői kategóriát (**Rajzeszközök**, **Ecset és tükör**, **Kitöltések és motívumok**, **Vászon és export**), alul pedig a **Mintáim**, **Téma** és **HU / EN** gombokat egyesíti.
    * **Nyitható bal kategória-lista (`232–244px`):** az ikonsáv mellett nyílik meg az aktív kategóriához tartozó **egyoszlopos függőleges `[Ikon] [Szöveg]` listával** és közvetlen eszköz-, ecset-, tükör-, kitöltés- és exportvezérlőkkel.
    * **Egyetlen letisztult Linear morzsa-fejléc (`44px`):** a `Knit Workshop / <Minta neve> · <oszlop>×<sor> · <cm>` útvonallal (a névre kattintva nyílik a Mintáim, a méretre kattintva a Vászon és export), hiba-/lebegőszál jelvénnyel, Visszavonás/Újra, Nagyítás/Illesztés, mélyített `Rács | Kötött` váltóval, `A/B` fonalbetűkkel, Zen móddal, **Ellenőrzés** gombbal, `Ctrl+K` Parancspalettával, **Műveletek** menüvel és **Kötés móddal**.
    * **Tükörszimmetrikus jobb oldali Szemjelek sziget (`52px` sáv vagy `228–240px` nyitva):** zártan kompakt jelcsík, kinyitva **egyoszlopos függőleges lista**, ahol bal oldalon áll a közérthető szemnév, jobb oldalon pedig a jelkocka (`yo`/`kfb` rövidítéskódok nélkül).
  * **Tablet (`768px–1023px`):** a legszélső bal **ikonsávot** és a nyitható **bal kategória-listát** használja, jobb oldalon pedig egy `52px`-es **tabletes gyors-sávval** (`Visszavonás/Újra`, `Szemjelek` lap, `Fonal` lap, `Ellenőrzés` ablak, `Rács/Kötött`, `Illesztés`, `Zen`) és oldalról/alulról nyíló érintéses panelekkel.
  * **Telefon (`< 768px`):** teljes `dvh` magas, automatikusan képernyőhöz illesztett vászon, kompakt morzsa-fejléc (**Műveletek** menü + **Kötés mód**), alul lebegő szegélymentes kapszulasáv (**MobileBottomDock**) az 5 fő nézet váltásához, **5 áthelyezhető lebegő sziget** (**Eszközök és ecset**, **Szemjelek**, **Fonalak**, **Nézet és nagyítás**, **Ellenőrzés**), közvetlen **1 koppintásos Visszavonás / Újra** kapszula automatikus ütközés- és `16px`-es szélső margóvédelemmel, **kétoszlopos Eszközök felugró** (bal oldali mini kategória-ikonsáv + függőleges `[Ikon] [Szöveg]` lista), valamint lehúzható alsó lapok (köztük a függőleges, tiszta magyar nevű **Szemjelek** listával).
* **Szegélymentes tónuslépcsők és felső élfény:** a szigetek, kártyák, gombok és beviteli mezők körvonalak nélkül különülnek el lágyított grafit és világos palaszürke lépcsőkkel (`#0F1012` → `#16181D` → `#1B1D24` / `#22252F` sötét módban; `#E9ECF1` → `#F7F8FA` → `#FFFFFF` világos módban), valamint finom felső belső élfénnyel (`inset 0 1px 0`), nyomógombszerű alsó árnyékok nélkül.
* **Visszafogott 4 színű funkciórendszer és lágyított törtfehér szöveg:** az alapértelmezett gombok és elemek higgadt semleges tónusban maradnak; a négy funkcionális szín csak a lényegi kijelölést és visszajelzést emeli ki (`#86BCBD` rajzolás és szemek, `#A4CE8B` kötés és ellenőrzés, `#F7E49B` minták és export, `#FF746C` törlés és szemszám-hibák), sötét módban vakításmentes `#EEF0F4` szöveggel.
* **Zen mód (`Tab`):** elrejti a bal ikonsávot, kategória-oszlopot, jobb szemjeleket, tabletes sávot és lebegő szigeteket, így a minta teljes képernyőt kap.

### Főbb funkciók

#### 1. Mintatervező munkaterület (`Tervező`)
* **Kétféle nézet:** klasszikus szimbólumos **Rács nézet** (5-ös és 10-es segédvonalakkal, páratlan/páros haladási irányjelzőkkel) és kötéspróba-arányos **Kötött nézet**.
* **Színvak-barát fonaljelölés (`A/B`):** opcionálisan megjeleníti a fonal betűjelét (`A–L`) közvetlenül a rácscellákban.
* **Rajzeszközök (Bal kategória-oszlop / Mobilos Eszközök felugró):** Ceruza (`P`), Radír (`E`), Kihagyott szem / sraffozás (`N`), Kitöltés (`F`), Vonal (`L`), Téglalap (`R`), Színmintavétel (`I` vagy `Alt` nyomva tartva), Kijelölés (`S`) és Kéz / mozgatás (`H` vagy `Space` nyomva tartva).
* **Ecsetmódok és szimmetria:** festés **Fonal és szem**, **Csak fonal** vagy **Csak szem** módban, vízszintes és függőleges tükörtengelyekkel és élő segédvonalakkal — elérhető az **Ecset és tükör** bal kategóriában, a tabletes/mobilos felugróban és a felső **Műveletek** menüben.
* **Fonalpaletta:** legfeljebb 12 fonal (`A–L`) kör alakú színválasztóval, élő szemszámlálóval és százalékos/méter/gramm becsléssel.
* **Önálló Szemjelek sziget (Jobb panel / Érintéses lap):** zártan kompakt jelrács az alján rögzített **Saját szemjel hozzáadása** gombbal, kinyitva pedig letisztult egyoszlopos listában (`[Szöveg balra] [Jelkocka jobbra]`) kínálja mind a 13 beépített szemjelet (sima, fordított, ráhajtás, dőlésirányú fogyasztások, szaporítások, átemelés, dupla fogyasztás, 4-szemes csavarások), valamint az egyedi felhasználói szemeket (`felhasznál` / `létrehoz` szemszámokkal).
* **Kijelölés és átalakítások:** másolás, kivágás, beillesztés, kitöltés, törlés, vízszintes és függőleges tükrözés (a dőlésirányú fogyasztások és csavarások automatikus cseréjével), valamint Undo/Redo előzmény — keskeny kijelzőn egysoros, vízszintesen görgethető érintésbarát sávban.
* **Kitöltő generátorok és motívum-bélyegzők (`Kitöltések és motívumok` kategória és fiók):**
  * Beépített tyúkláb, vízszintes/függőleges csíkok, sakktábla, cikkcakk és rombusz generátorok közvetlenül a bal kategória-listából vagy fiókból.
  * Tetszőleges kijelölés mentése újrahasználható motívum-bélyegzőként, egérnél élő áttetsző előnézettel, érintőképernyőn közvetlen koppintásos vagy kurzorhoz történő letétellel.
* **Parancspaletta (`Ctrl/Cmd + K`), kurzor-HUD és érintési nagyító:** kereshető gyorsparancs-indító, élő sor/szem koordináta-kijelző egér mellett, valamint az ujjhegy felett megjelenő **érintési nagyító** rajzolás közben érintőeszközökön.

#### 2. Felugró Vizsgálóablak (`Ellenőrzés` modális ablak)
* **Központi, elmosott hátterű felugró ablak:** a felső sáv **Ellenőrzés** gombjáról, a tabletes jobb sávról, a mobilos **Ellenőrzés** lebegő gombjáról vagy a fejléc hiba-/lebegőszál-jelvényéről nyílik meg — rajzolás közben sem foglalja el a vászon melletti helyet.
* **Egysoros állapotösszegző:** egy pillantásra mutatja a szemszám-hibákat (kattintható sor-ugró gombokkal), a hosszú lebegőszál-figyelmeztetéseket, a rács méretét centiméterben is és az aktív sor leírását.
* **Élő szöveg fül és önálló Rácsszerkesztő ablak:** valós idejű szöveges sorleírások a rácshoz szinkronizálva; bármely sorra kattintva odaugrik a kurzor, másolható vagy `.txt` fájlként exportálható, a **Műveletek** menüből, a vizsgálóból vagy a parancspalettából megnyitható külön **Rácsszerkesztő** ablakból pedig szövegből vissza is szerkeszthető a rácsra.
* **Ellenőrzés fül:** soronkénti szemszám-egyensúly táblázat (`felhasznál` és `lesz`), állítható lebegőszál-korlát (`3–20` szem) és többszínű sor figyelmeztetések.
* **Jelmagyarázat fül és Kiemelő jelölő:** listázza a fonalhasználatot és a használt szemjeleket; bármely fonal- vagy szemsorra kattintva kiemeli az érintett cellákat a rácson, a többit pedig elhalványítja.

#### 3. Kézmentes Kötés mód (`Kötés mód`)
* **Szerkesztési zár:** megakadályozza a véletlen belerajzolást kötés közben, és elrejti a tervezőpaneleket a zavartalan kötéshez.
* **Haladáskövetés és sorhalványítás:** kiemeli az aktív sort, opcionálisan elhalványítja az alatta lévő kész sorokat, és teljes haladási sávot mutat.
* **Interaktív lépésblokkok és koppintásos léptetés:** az aktív sort kipipálható lépésekre bontja, a sorleírási sáv megérintésével pedig a következő sorra lép.
* **Ismétlési ciklusszámláló:** külön másodlagos számláló a minden `N.` sorban ismétlődő formázások és csavarások követéséhez.
* **Képernyő ébren tartása (`Wake Lock`):** támogatott böngészőkben megakadályozza a kijelző elalvását kötés közben.

#### 4. Minta beállítás, képimport és export (`Vászon és export` kategória és fiók)
* **Minta és kötéspróba:** minta nevének szerkesztése, `10 cm`-re eső szem- és sorszám, síkban vagy körben kötés mód, valamint élő `1× / 2× / 3×` kötött ismétlés-előnézet.
* **4 irányú vászonbővítés és méretezés:** sorok és oszlopok hozzáadása/elvétele mind a négy irányban (**Felül**, **Alul**, **Balra**, **Jobbra**) közvetlenül a rajzvászon négy szélén lévő `+/−` gombokkal, a **Vászon és export** bal kategóriában, a mobil Nézet gombnál és a parancspalettában; méretezés `2–300` szem és `2–400` sor között, visszavonható minta-törlés (`Műveletek → Üres vászon`), körbeforduló eltolás négy irányba és sornyújtás.
* **Képimportáló:** PNG, JPEG, WebP vagy GIF képek kötéspróba-arányos átméretezése Median-Cut színkvantálással, fényerő-, kontraszt-, dithering- és átlátszóság-kezeléssel.
* **Export formátumok:** színes **PNG**, színes vagy monokróm **SVG**, nyomtatható **PDF** (színes, fonalbetűs monokróm, valamint többoldalas **A4 poszter** bontás), szöveges leírás (`.txt`) és hordozható `.knit` projektfájlok. Minden export sötét módban is tiszta fehér papírprofilt használ.
* **Mintakönyvtár:** helyben tárolt minták létrehozása, duplikálása, importálása, exportálása és törlése a **Mintáim** gombból (bal ikonsáv alja / mobilos Műveletek menü).

#### 5. Kiegészítő eszközök
* **Számítások:** centiméter–szemszám kötéspróba-átváltó, egyenletes szaporítás/fogyasztás-elosztó, kötőtű-méret táblázat (`mm / US / UK`) és fonalvastagsági útmutató.
* **Sablonok:** méretezett ruhadarab-kiindulások (kereknyakú pulóver, ujja, sapka, zokni, raglán) pipálható lépéslistával és a tervezőben lévő minta illeszkedés-ellenőrzésével.
* **Projektek:** több független számlálót és szabad jegyzeteket támogató helyi projektkövető.
* **Útmutató:** teljesen kezdőknek szóló, lépésről lépésre felépített bevezető, kereshető kötésrövidítés-szótár és önálló sor szemszám-ellenőrző.

### Billentyűparancsok

| Billentyű | Művelet |
| :--- | :--- |
| `Nyilak` | Kurzor mozgatása a rácson |
| `Shift + Nyilak` | Kijelölési téglalap bővítése |
| `Space` / `Enter` | Aktív szem vagy fonal festése |
| `Space` nyomva tartása + húzás | Vászon mozgatása |
| `Alt` nyomva tartása + kattintás | Ideiglenes pipetta |
| `Ctrl/Cmd + Görgő` | Nagyítás és kicsinyítés |
| `Delete` / `Backspace` | Cella vagy kijelölés törlése |
| `Esc` | Kijelölés, bélyegző vagy nyitott ablak bezárása |
| `Tab` | Zen mód ki- és bekapcsolása |
| `Ctrl/Cmd + K` | Parancspaletta megnyitása |
| `Ctrl/Cmd + Z` / `Y` | Visszavonás / Újra (`Shift + Ctrl/Cmd + Z` szintén Újra) |
| `Ctrl/Cmd + C` / `X` / `V` | Kijelölés másolása / kivágása / beillesztése |
| `P`, `E`, `N`, `F`, `L`, `R`, `I`, `S`, `H` | Rajzeszköz váltása |
| `Space` / `↑` / `→` *(Kötés módban)* | Ugrás a következő sorra |
| `↓` / `←` *(Kötés módban)* | Visszalépés az előző sorra |

### Érintéses és tabletes gesztusok

| Gesztus / Vezérlő | Művelet |
| :--- | :--- |
| Egyujjas húzás | Aktív cellák festése, radírozása, alakzatrajzolása vagy kijelölése |
| Kétujjas csippentés és mozgatás | Folyamatos nagyítás és görgetés (automatikusan visszavonja az első ujj véletlen pöttyét) |
| Kétujjas koppintás | Visszavonás |
| Háromujjas koppintás | Újra |
| **Csak tollal rajzol mód** | Az ujj csak görgeti a vásznat, rajzolni kizárólag a digitális toll tud (tenyérelutasítás) |
| Lebegő gomb húzása *(Telefon)* | Szabad áthelyezés a képernyő biztonságos margóján belül |
| Alsó lap lehúzása *(Telefon)* | Nyitott panel bezárása a fogantyúnál fogva |

### Adatvédelem, biztonság és offline működés

1. **100%-ban kliensoldali feldolgozás:** minden minta, projekt és munkaterület-beállítás helyben, a böngésző `localStorage` tárhelyén marad; nincs háttérszerver, felhasználói fiók vagy telemetria.
2. **Offline PWA támogatás:** telepíthető asztali és mobil eszközökre, internetkapcsolat nélkül is teljes körűen működik.
3. **Szigorú bemenet-ellenőrzés és biztonságos export:** az importált `.knit` fájlokat a `validDoc()` ellenőrzi, a képfeltöltés MIME-típus ellenőrzést, 12 bájtos magic-byte aláírást, 8 MB méretkorlátot és 50 MP felbontáskorlátot kényszerít ki, az SVG export pedig minden szöveget az `escXml` segítségével véd.

### Projektfelépítés és parancsok

```text
├── public/                        # Alkalmazásikonok és PWA erőforrások
├── src/
│   ├── core.ts                    # Típusok, EN/HU fordítások, validáció, helyi tárolás
│   ├── knitEngine.ts              # Szemelemzés, vászonrajzoló, PNG/SVG/PDF export, képimport
│   ├── ui.tsx                     # AppOuterRail, LinearTopHeader, MobileBottomDock, szegélymentes UI és PWA hookok
│   ├── FloatingIslands.tsx        # Mobilos lebegő szigetek, 2 oszlopos Eszközök felugró, függőleges érintéses fiókok
│   ├── DesignerWorkspace.tsx      # Morzsa-fejléces munkaterület, 1 oszlopos kategória- és szemjel-panelek, felugró Ellenőrzés
│   ├── ToolsViews.tsx             # Számítások, sablonok, projektek, szótár és útmutató nézetek
│   ├── App.tsx                    # Fő Discord ikonsáv + sziget elrendezés, téma- és nyelvszinkron
│   ├── main.tsx                   # Alkalmazás belépési pont és offline regisztráció
│   └── index.css                  # Háromszintű grafit/pala színtokenek, élfény, 4 funkciószín és tipográfia
├── LICENSE                        # GNU General Public License v3.0
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

```bash
npm install        # Függőségek telepítése
npm run dev        # Fejlesztői szerver indítása (http://localhost:3000)
npm run lint       # TypeScript típusellenőrzés
npm run build      # Produkciós PWA csomag fordítása a dist/ mappába
npm run build:html # Önálló egyfájlos HTML fordítása a dist/index.html fájlba
```

### Licenc (`GNU General Public License v3.0`)

Ez a program szabad szoftver: terjesztheted és/vagy módosíthatod a **GNU General Public License 3.0, vagy (választásod szerint) bármely későbbi verziójának** feltételei szerint. A teljes angol nyelvű jogi szöveget a **[LICENSE](./LICENSE)** fájl tartalmazza.

A program abban a reményben kerül közreadásra, hogy hasznos lesz, **azonban MINDENNEMŰ GARANCIA NÉLKÜL**, beleértve az **ELADHATÓSÁGRA** vagy egy **ADOTT CÉLRA VALÓ ALKALMASSÁGRA** vonatkozó hallgatólagos garanciát is. A felhasználók által készített kötésminták továbbra is saját szellemi alkotásuk maradnak.
