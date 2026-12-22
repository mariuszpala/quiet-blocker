# Quiet Blocker

A minimal Chrome ad blocker that hides ads without triggering
"please disable your ad blocker" warnings. It also rejects cookie pop-ups and
stops you from opening scam sites on the CERT Polska warning list.

## Install (Chrome / Edge / Brave)
1. Unzip the package.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

## How it works
- `hide.css` hides ad slots (cosmetic filtering). Nothing is blocked on the
  network, so sites cannot detect a failed ad request.
- `rules.json` blocks well-known ad networks, except on the "stealth" sites
  (tvn24.pl, tvn.pl, player.pl), which show a warning if requests are blocked.
- Covers x.com promoted posts, tvn24.pl, bielsko.info and bielsko.biala.pl.

### Cookie pop-ups
- `hide.css` hides the pop-ups of common consent tools (OneTrust, Cookiebot,
  Didomi, Usercentrics, Google, Quantcast, Sourcepoint, consentmanager,
  iubenda, CookieYes, Complianz and others) and gives the page its scrolling back.
- `cookies.js` then clicks **Reject** / **Only necessary** where it can, so the
  choice is saved. For other pop-ups it looks for a button such as "Odrzuć
  wszystkie" or "Reject all", but only inside elements named after cookies,
  consent, GDPR or RODO. It never clicks "Accept".
- If a site shows a blank page or won't scroll, use **Disable on this site**.

### Scam sites (CERT Polska warning list)
- Every hour the extension downloads the list from
  `https://hole.cert.pl/domains/v2/domains.txt` (about 130,000 domains).
- Opening a listed site, or any of its subdomains, shows a red warning page
  before anything loads. **Continue anyway** allows that one site until the
  browser restarts.
- **Disable on this site** does not turn off this warning.
- The popup shows how many domains are on the list and when it was last updated.

## Turning it off for a site
Click the toolbar icon and press **Disable on this site**. The page reloads
with the extension fully off for that site; press the button again to re-enable.

## Adding a site
Add its ad-slot selectors to `hide.css`. If it shows an anti-adblock
warning, add its domain to `excludedInitiatorDomains` in `rules.json`.
Then click the reload icon on the extension card.

The extension collects no data. Its only network request is the hourly
download of the CERT Polska list, which sends nothing about you or your browsing.
