# Quiet Blocker

A Chrome ad blocker that hides ads without triggering "please disable your ad blocker"
walls. It also rejects cookie pop-ups and stops you from opening scam sites on the
CERT Polska warning list. The interface is in English and Polish.

*Polski: Cichy bloker reklam, który odrzuca też okienka cookies i ostrzega przed
oszukańczymi stronami z listy CERT Polska.*

## Install

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/quiet-blocker/ijhjmnmiobjhclnfhiicedediinfljie).

For development (Chrome, Edge, Brave):
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder. (Chrome refuses folders that contain
   a `_metadata/` folder; delete it if you unpacked a store copy here.)

## Features

### Ads, quietly
- Network blocking from **EasyList**, **EasyList Polish** and the **Official Polish Filters**
  (Oficjalne Polskie Filtry), converted to Chrome rules by `scripts/build-filters.mjs`.
- Element hiding: generic rules from the lists (`filters/*/generic.css`), site-specific rules
  (`filters/*/sites.json`, injected by the background script so the page can't see them), and
  hand-written rules in `ads.css` (x.com promoted posts, tvn24.pl, bielsko.info, bielsko.biala.pl).
- **Staying quiet:** the converter drops the rules anti-adblock scripts test for: generic URL
  patterns such as `/ads.js` and hiding rules for bait classes such as `.adsbox`. On the
  "stealth" sites (tvn24.pl, tvn.pl, player.pl) nothing is blocked and generic hiding is off.
  Sites the lists exempt from hiding (`filters/*/exceptions.json`) are exempt here too.
- The toolbar icon shows how many requests were blocked on the current page.

### Cookie pop-ups
- `cookies.css` and **Polskie Filtry RODO-Ciasteczkowe** hide consent pop-ups and give the
  page its scrolling back.
- `cookies.js` clicks **Reject** / **Only necessary** so the choice is saved: OneTrust,
  Cookiebot, Didomi, Usercentrics, Google, Quantcast, Sourcepoint, consentmanager, iubenda,
  CookieYes, Complianz, Ringier Axel Springer (Onet) and Interia, in two steps where the first
  screen has no reject button. For other pop-ups it looks for buttons such as "Odrzuć
  wszystkie" or "Reject all", only inside elements named after cookies, consent, GDPR or RODO
  whose text mentions cookies.
  It never clicks "Accept".
- Sites that answer "Reject" with "pay or accept" (wp.pl) are left alone.

### Scam sites (CERT Polska warning list)
- Every hour the list is downloaded from `https://hole.cert.pl/domains/v2/domains.txt`
  (about 130,000 domains). Opening a listed site, or any of its subdomains, shows a warning
  page before anything loads. **Continue anyway** allows that one site until the browser restarts.
- The popup links to CERT Polska's report form (incydent.cert.pl).

### Settings
Switch ads, cookie pop-ups, scam warnings and the icon counter on or off separately, and see
or undo the sites where you pressed **Disable on this site**. That button turns ads and cookie
handling off for one site; scam warnings keep working there.

## Development

| Task | Command |
|---|---|
| Update the filter lists | `node scripts/build-filters.mjs` |
| Edit UI text | change `scripts/messages.py`, then `python3 scripts/messages.py` |
| Store screenshots | `CHROME=/path/to/chrome node store/render.mjs` (needs `puppeteer-core`) |
| Build the store zip | `scripts/package.sh` → `dist/quiet-blocker-<version>.zip` |

After changing files, click the reload icon on the extension card in `chrome://extensions`.

**Adding a site:** put its ad-slot selectors in `ads.css`. If it shows an anti-adblock wall,
add its domain to `STEALTH` in `background.js` and `scripts/build-filters.mjs` and to
`excludedInitiatorDomains` in `rules.json`, then rebuild the filters.

Store listing texts, permission justifications and the privacy answers are in
[`store/LISTING.md`](store/LISTING.md).

## Privacy

Quiet Blocker collects no data. Its only network request is the hourly download of the public
CERT Polska list.

Privacy policy (English and Polish):
https://github.com/mariuszpala/quiet-blocker/blob/main/PRIVACY.md

## License

The extension's code is MIT licensed (see [LICENSE](LICENSE)). The converted filter lists in
`filters/` keep their own licenses, described in each folder's `LICENSE.txt`:

- EasyList and EasyList Polish: CC BY-SA 3.0 / GPLv3, © The EasyList authors.
- Oficjalne Polskie Filtry and Polskie Filtry RODO-Ciasteczkowe: CC BY-NC-SA 4.0,
  © Certyficate IT and Filters Heroes. Because of this non-commercial license the extension
  must stay free.

Quiet Blocker is not affiliated with CERT Polska or the authors of the filter lists.
