# Project memory

## Product intent & audience

- **صياد (SAYYAD)** — Arabic-only, RTL fishing web app (Vite + React) for Sudanese anglers: map with fishing spots, Windy-style horizontal forecast table, 48-hour fish-depth map, regional fish guide, live angler chat.
- Live weather via multi-model average (ECMWF + GFS + ICON parallel fetch, "Best model" like Windy, with Best model/Compare selector), auto-refresh every 5 minutes plus manual refresh and live "last reading" indicator.
- Verified against real readings for Port Sudan (wind ~28, temp 27, pressure 1015–1017, wave 1.07, water 29°).

## Brand personality & voice

- Maritime/angler identity; functional, data-dense, visually rich. All UI copy in Arabic, fully RTL. Cairo font.
- **Logo/icon: a full golden fish on dark navy (كحلي)** — explicitly not the letter ص — used in header, favicon, PWA icons, Manifest.

## Visual design & UX direction

- Dark palette: background `#0d2229`, cards `#152d36`, accent green `#00e676`; gold/blue accents.
- Bottom nav 4 tabs: الخريطة، الجدول، الأعماق، الأسماك; header carries logo + live indicator.
- Chat ("غرفة دردشة الصيادين — sayyad-chat"): **Map tab only**. Green/red connection status; 180px message list, last 50 messages, auto-scroll; sender name gold, timestamp, white text; name in localStorage; offline fallback keeps typed message.
- Map: Leaflet with toggleable base layers (OSM, satellite, terrain) + oceans overlay.
- **Marker scheme:**
  - **Port Sudan: unchanged — colored markers (أخضر شبكة، برتقالي سنارة); user said leave as-is.** Coastal spots: مدخل الميناء، شعب الرومي - سنجانب، خليج فلامنغو.
  - **Khartoum: 5 blue fish-shaped (🐟) markers — user's authoritative coordinates, placed verbatim:**
    - 15.618,32.520 المقرن — وسط الماء حيث يلتقي النيلان (نقطة موية 100%)
    - 15.615,32.535 النيل الأزرق — شرق المقرن
    - 15.620,32.540 النيل الأزرق — أبعد شرق
    - 15.605,32.505 النيل الأبيض — جنوب المقرن
    - 15.650,32.525 النيل الرئيسي — شمال المقرن
  - **Kosti: 5 blue fish markers — user's authoritative coordinates, placed verbatim:**
    - 13.170,32.695 شمال شرق كوستي
    - 13.180,32.700 شمال
    - 13.160,32.690 جنوب
    - 13.190,32.710 أقصى الشمال
    - 13.175,32.705 في النص
  - Popups on click: "نيل - الخرطوم" / "نيل - كوستي" + site name.
  - **No extra markers anywhere** — none in بحري، غابة السنط، or الجزيرة.
- **Water-only rule (user-mandated):** every marker must sit on the map's blue water color — never green/forest, gray/street, or yellow/sand. User checks zoomed placement and reports offenders by popup name; fix = shift marker 0.002° (east/right or north) toward water without altering the base coordinate.
- **Schedule table: horizontal Windy-style — exact same 12 rows, never add/remove rows**, 5 days × 3-hour columns, expandable details.
- Depth map: Windy-style color gradient + contour lines + scale bar, 48-hour estimates.
- Fish guide uses correct Sudanese local names (البلطي، الشعور، الصارقيل); each species has 3 baits with depth and best times.
- Hard constraints: no changes to existing design/colors/buttons/order unless requested; table and promo-blocking CSS are off-limits without instruction. Chat, table, and design are off-limits during marker work — markers only.

## Decisions, constraints & rationale

- Stack: Vite + React, JSX, Tailwind, Lucide icons, Leaflet, `@/` alias — no extra UI/icon packages.
- Weather: parallel multi-model fetch averaged for reliability; marine data only for Port Sudan; river flow for Khartoum/Kosti.
- Chat: Firebase Realtime DB, room `sayyad-chat`, project `sayyad-sudan` (`https://sayyad-sudan-default-rtdb.firebaseio.com`), real-time sync, anonymous use.
- **Coordinate policy (user-mandated after repeated marker misplacement): NEVER invent or adjust coordinates. Use only user-supplied coordinates, verbatim — no rounding, no nudging, not one digit changed.** Only permitted adjustment: 0.002° water-correction after user reports a specific marker on land.
- **No self-verification claim:** assistant cannot visually inspect the zoomed map; the zoom test is the user's step — never claim to have run it. Be transparent about this.
- Promo-blocking enforced two ways: runtime guard removing injected "Made in Bolt"-type badges, plus user-mandated CSS block at end of index.html hiding `[class*="bolt"]`, `[id*="bolt"]`, `made-in`, `powered`, `upgrade`, `pro-badge`, `advert`, `promo`, `banner` with `!important`. User demands 100% clean "صياد only" branding — recheck after dependency/template updates ("لا تلمس الدعاية").

## Open questions & assumptions

- Firebase rules assumed to allow anonymous read/write to `sayyad-chat`.
- User's new marker coordinates are trusted as correct; awaiting user's zoom verification — they will report any marker on land by popup name for 0.002° water-shift only.
- Multi-model averaging approximates but doesn't equal Windy's internal algorithm.
- Fishing-% formula and fish depth estimates are heuristic; species lists may need local curation.