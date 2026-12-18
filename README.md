# Quiet Blocker

A minimal Chrome ad blocker that hides ads without triggering
"please disable your ad blocker" warnings.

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

## Turning it off for a site
Click the toolbar icon and press **Disable on this site**. The page reloads
with the extension fully off for that site; press the button again to re-enable.

## Adding a site
Add its ad-slot selectors to `hide.css`. If it shows an anti-adblock
warning, add its domain to `excludedInitiatorDomains` in `rules.json`.
Then click the reload icon on the extension card.

The extension collects no data and makes no network requests of its own.
