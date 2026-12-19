# Real-device test checklist (iPhone Safari · Android Chrome · Desktop Chrome)

Automated tests run in headless Chromium with software WebGL (no GPU). They cannot replace a real phone.
Tick each line on each device. Note the device model and browser version.

| # | Check | iPhone Safari | Android Chrome | Desktop Chrome |
|---|---|---|---|---|
| 1 | Home opens; headline and "Sifariş et" visible at once (before 3D) | ☐ | ☐ | ☐ |
| 2 | Hero 3D appears within a few seconds; whole box, board and pieces visible, nothing cut off | ☐ | ☐ | ☐ |
| 3 | Rotate the phone (portrait ↔ landscape): hero re-frames, set stays fully visible | ☐ | ☐ | — |
| 4 | Scroll the whole home page with a finger: no stalls, no jumps when the address bar hides | ☐ | ☐ | ☐ |
| 5 | "Sushi təcrübəsi": ↻ / + / − buttons work; roll chips switch the model | ☐ | ☐ | ☐ |
| 6 | Builder: add 5 rolls, they drop into the box; drag to rotate; total updates | ☐ | ☐ | ☐ |
| 7 | Builder: leave the page idle 10 s — phone does not get warm, battery not drained (no constant rendering) | ☐ | ☐ | ☐ |
| 8 | Switch to another app for 30 s and come back: 3D is still there (or the still image, never a blank box) | ☐ | ☐ | ☐ |
| 9 | Menu: category tabs, search, product details, add to cart respond instantly | ☐ | ☐ | ☐ |
| 10 | Cart: + / − / remove / "Geri qaytar" work; sticky "Sifarişi rəsmiləşdir" bar visible above the bottom nav | ☐ | ☐ | ☐ |
| 11 | Checkout: typing in fields does not zoom the page (iPhone); errors appear next to fields | ☐ | ☐ | ☐ |
| 12 | Back button from menu to home and back: scroll position restored, no reload flash | ☐ | ☐ | ☐ |
| 13 | WhatsApp button opens WhatsApp with the order text | ☐ | ☐ | ☐ |
| 14 | Low Power Mode (iPhone) / Battery saver (Android): site still usable, 3D may be simpler | ☐ | ☐ | — |
| 15 | Admin: log in, open Orders and Products, upload one real product photo, see it on the menu | — | — | ☐ |

## Measuring real Core Web Vitals

1. Open https://pagespeed.web.dev and test `https://sushi-banito.vercel.app/` and `/menu/` (Mobile + Desktop).
2. Record LCP, INP, CLS from the **field data** section once enough visits exist; until then the lab section.
3. Targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.

## If 3D shows only the still image on a device

That is the designed fallback (no WebGL2, or the GPU context was lost). It is not an error. Note the device and
browser; WebGL2 support can be checked at https://get.webgl.org/webgl2/.

## 6.2 — real phone checks to add

These were tested only in emulation (Playwright, Chromium, 4× slower CPU, software GPU). On a real phone:

1. Open the home page and tap **Sifariş et** within 1–2 seconds: the menu should open in under a second.
2. Open the home page, wait about 6–8 seconds (the 3D set starts loading after 4 s of not touching the screen), then tap **Sifariş et**: the menu should open, never an error page.
3. On a phone without WebGL2 (or with it disabled), the hero shows a still image of the set, not a blank space.
4. Turn on *Reduce Motion* (iPhone: Settings → Accessibility → Motion; Android: Remove animations): the cart panel and windows open without sliding.
5. Turn on airplane mode in checkout and press **Sifarişi təsdiqlə**: a connection message appears; the cart and form stay. Turn it off and press again: only one order is created.

## 6.3 — operator verification (to check on a real phone)

1. Place an order on the site: after "Sifarişi təsdiqlə" the tracking page opens at the top with **"WhatsApp ilə qəbzi göndər"**. The button opens WhatsApp to +994 51 975 90 38 with the receipt already written.
2. The order appears in the management program under "Yeni" with the "WhatsApp qəbzini yoxla" tag — it is **not** in the kitchen yet. The site shows "operator təsdiqi gözlənilir".
3. Operator presses "Filiala göndər": within ~15 s the site shows the stages (Filiala göndərildi → Hazırlanır …).
4. Operator presses "Ləğv et" (or deletes the receipt): within ~15–30 s the site shows "Sifariş ləğv edildi" and no tracking; "Sifarişlərim" shows "Ləğv edildi" without a tracking link.
