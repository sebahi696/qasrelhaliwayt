# Customer app (PWA) — parked

The customer PWA that used to live at qasralhalaweyat.com/app/ was taken off the website on 23 Dec 2026.
Customers now order on the website itself (cart, checkout with map pin, DHL, card payment).

This folder keeps the app's source so it can be turned into a real mobile application later ("App" project):
- `index.html` — the whole customer app (screens, cart, checkout, payment, tracking, account, rewards).
- `manifest.json` — the PWA manifest.
- `sw.js` — the service worker as it was (the live copy in /app/sw.js now serves only the staff panel).

It still uses the shared files in /app/: `data.js` (menu, prices, settings, Supabase), `config.js`, `img/`.
Nothing in this folder is deployed (build.sh only copies /app/).
