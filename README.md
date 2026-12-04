# Cloudify — frontend

UI pur (HTML + CSS + JavaScript ES modules), fără framework, fără build. Limba interfeței: română.

## Structură
```
index.html        → aplicația principală (prezentare + ecrane logate, rutare pe hash)
admin.html        → panou admin (ascuns: nelogat vezi conectarea, logat fără drept vezi „404”)
404.html          → mută linkurile …/shrid=CODE în aplicație (#/code?shrid=CODE)
assets/js/main.js → pornire, router, ping „live”, notificări
assets/js/api.js  → toate cererile către server (+ DEV_MOCK), SHARE_BASE / shareLink()
assets/js/auth.js → autentificare (așteaptă restaurarea sesiunii înainte de orice cerere)
assets/js/mentions.js → @mențiuni (autocomplete + linkuri)
assets/js/views/  → un fișier pentru fiecare ecran
```

## Publicare pe GitHub Pages
1. Pune conținutul acestui folder la rădăcina repo-ului `cloudify` (inclusiv `404.html`).
2. În `index.html` și `admin.html` setează `cloudify-api-base` (adresa API-ului) și `cloudify-share-base`
   (`https://victorrosca89.github.io/cloudify/`).
3. Pe server, `ALLOWED_ORIGINS=https://victorrosca89.github.io`.

## Link de partajare
`https://victorrosca89.github.io/cloudify/shrid=123456789`
- `404.html` îl mută în `#/code?shrid=123456789`; aplicația completează ShareID-ul.
- Fișier cu PIN: cel care primește linkul pune doar cele 6 cifre (se descarcă automat la a 6-a cifră).
- Fișier „direct” fără PIN: se descarcă imediat după autentificare.

## Test fără server
În `assets/js/api.js`: `export const DEV_MOCK = true;`, apoi `python3 -m http.server` în folder.
Pentru producție lasă `DEV_MOCK = false`.

## Lansare (mod test / BETA)
- Data lansării: **10 decembrie 2026, 15:30** (ora României). Aplicațiile: **din 11 decembrie 2026**.
- Până la lansare: `index.html` arată pagina de așteptare cu cronometru. Se conectează (Google / email) doar administratorii și văd aplicația completă, cu bara „MOD TEST · BETA”.
- Serverul aplică aceeași regulă: oricine nu e admin primește `403 PRELAUNCH` (și nu i se creează cont). Admin = Google cu email verificat.
- La ora lansării totul se schimbă singur (fără repornire, fără modificări de cod): bara BETA dispare, vizitatorii văd aplicația.
- Se schimbă datele din `<meta name="cloudify-launch-at">` / `cloudify-downloads-at` (index, admin, download, 404) și pe server din variabilele `LAUNCH_AT` / `DOWNLOADS_AT`. Serverul are ultimul cuvânt (`/api/launch`).
- `download.html`: aceleași antet și subsol ca aplicația; linkurile reale pentru .apk / .exe se pun în `assets/js/views/download.js` (câmpul `href`).
- `404.html`: pagina modernă cu imaginea liberă pe pagină (fără container).
