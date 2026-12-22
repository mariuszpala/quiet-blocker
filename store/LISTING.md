# Chrome Web Store listing

Everything to paste into the Chrome Web Store Developer Dashboard for version 1.4.
Screenshots: `store/screenshots/en/` (English listing) and `store/screenshots/pl/` (Polish listing),
1280×800 each. Small promo tile: `store/screenshots/<lang>/promo-440x280.png`.

---

## Store listing tab

**Category:** Privacy & Security
**Language:** English (default) + Polish (Polski) as a localized listing

### English

**Summary** (from the manifest, 132 characters max):
> Quiet ad blocker that also rejects cookie pop-ups and warns about scam sites on the CERT Polska list.

**Description:**

```
Quiet Blocker hides ads without triggering "please disable your ad blocker" walls, rejects cookie pop-ups for you, and stops scam sites from the CERT Polska warning list before they load.

ADS, QUIETLY
• Blocks ad servers from EasyList, EasyList Polish and the Official Polish Filters (Oficjalne Polskie Filtry).
• Hides ad slots and promoted posts instead of breaking pages.
• Leaves out the filter rules that anti-adblock scripts look for, so sites don't ask you to turn it off.
• The number on the toolbar icon shows how much was blocked on the current page.

COOKIE POP-UPS, REJECTED
• Clicks "Reject" or "Only necessary" in consent pop-ups. It never clicks "Accept".
• Works with OneTrust, Cookiebot, Didomi, Usercentrics, Google, Quantcast and other consent tools, and with Onet, Interia, Gazeta and thousands of other Polish sites (Polskie Filtry RODO-Ciasteczkowe).
• Gives the page its scrolling back.
• Sites that answer "Reject" with "pay or accept" are left for you to decide.

SCAM SITES, STOPPED
• Uses the public CERT Polska warning list (about 130,000 phishing and fake shop domains), updated every hour.
• Shows a clear warning before the page loads, so nothing from the scam site reaches your browser.
• Works even if you use private DNS (1.1.1.1, 8.8.8.8, Chrome's Secure DNS), which skips your internet provider's blocking.
• "Report a scam to CERT Polska" is one click away in the popup.

YOU'RE IN CONTROL
• One click turns blocking off on a site that misbehaves. Scam warnings keep working there.
• Settings let you switch ads, cookie pop-ups, scam warnings and the icon counter on or off separately.

PRIVATE BY DESIGN
• No data collected, no account, no analytics.
• The only network request is the hourly download of the public CERT Polska list.

Quiet Blocker is not affiliated with CERT Polska or the authors of the filter lists. Thank you to EasyList, the Polish Filters team and CERT Polska for their work.
```

### Polski

**Podsumowanie** (z manifestu):
> Cichy bloker reklam, który odrzuca też okienka cookies i ostrzega przed oszustwami z listy CERT Polska.

**Opis:**

```
Quiet Blocker ukrywa reklamy, nie wywołując komunikatów „wyłącz blokowanie reklam”, odrzuca za Ciebie okienka cookies i zatrzymuje oszukańcze strony z listy ostrzeżeń CERT Polska, zanim się załadują.

REKLAMY, PO CICHU
• Blokuje serwery reklam z list EasyList, EasyList Polish i Oficjalnych Polskich Filtrów.
• Ukrywa miejsca na reklamy i posty sponsorowane, nie psując stron.
• Pomija reguły, których szukają skrypty wykrywające blokery, więc strony nie proszą o jego wyłączenie.
• Liczba na ikonie pokazuje, ile zablokowano na bieżącej stronie.

OKIENKA COOKIES, ODRZUCONE
• Klika „Odrzuć” lub „Tylko niezbędne” w okienkach zgód. Nigdy nie klika „Akceptuj”.
• Działa z OneTrust, Cookiebot, Didomi, Usercentrics, Google, Quantcast i innymi systemami zgód, a także z Onetem, Interią, Gazetą i tysiącami innych polskich stron (Polskie Filtry RODO-Ciasteczkowe).
• Przywraca przewijanie strony.
• Strony, które po „Odrzuć” proponują „zapłać albo zaakceptuj”, zostawia Twojej decyzji.

OSZUSTWA, ZATRZYMANE
• Korzysta z publicznej listy ostrzeżeń CERT Polska (około 130 000 domen wyłudzających dane i fałszywych sklepów), aktualizowanej co godzinę.
• Pokazuje wyraźne ostrzeżenie, zanim strona się załaduje, więc nic z oszukańczej strony nie trafia do przeglądarki.
• Działa także przy prywatnym DNS (1.1.1.1, 8.8.8.8, bezpieczny DNS w Chrome), który omija blokadę u operatora.
• „Zgłoś oszustwo do CERT Polska” jest w okienku rozszerzenia, jedno kliknięcie dalej.

TY DECYDUJESZ
• Jednym kliknięciem wyłączysz blokowanie na stronie, która źle działa. Ostrzeżenia przed oszustwami nadal tam działają.
• W Ustawieniach osobno włączysz lub wyłączysz reklamy, okienka cookies, ostrzeżenia i licznik na ikonie.

PRYWATNOŚĆ PRZEDE WSZYSTKIM
• Żadnych zbieranych danych, kont ani analityki.
• Jedyne połączenie to cogodzinne pobranie publicznej listy CERT Polska.

Quiet Blocker nie jest powiązany z CERT Polska ani z autorami list filtrów. Dziękujemy EasyList, zespołowi Polskich Filtrów i CERT Polska za ich pracę.
```

---

## Privacy practices tab

**Single purpose:**
> Quiet Blocker protects the user while browsing: it blocks and hides ads, rejects cookie consent pop-ups, and warns before opening scam sites listed by CERT Polska.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `declarativeNetRequest` | Blocks requests to ad servers using the bundled filter lists, and redirects pages on the CERT Polska warning list to the extension's warning page before they load. Also shows the number of blocked requests on the toolbar icon. |
| `scripting` | Registers the content scripts and style sheets that hide ads and cookie pop-ups, and injects the site-specific hiding rules from the filter lists. Users can turn each feature off in Settings, which unregisters its scripts. |
| `storage` | Saves the user's settings, the list of sites where the user turned blocking off, and the CERT Polska list status, locally in the browser. |
| `alarms` | Refreshes the CERT Polska warning list once an hour, so newly reported scam sites are blocked quickly. |
| Host permission `<all_urls>` | Ads, cookie pop-ups and scam sites can appear on any website, so the blocking rules and hiding styles must apply on all sites. It is also needed to download the public CERT Polska list from hole.cert.pl. No page content is read or sent anywhere. |

**Remote code:** No, I am not using remote code. (All scripts are in the package. The CERT Polska list is downloaded as data — a plain list of domain names — and turned into blocking rules; it is never executed.)

**Data usage:** tick none of the data types. Certify all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:**
> https://github.com/mariuszpala/quiet-blocker/blob/main/PRIVACY.md

---

## Distribution tab

**Visibility:** Public · **Regions:** All regions (or Poland only, if you prefer)
**Pricing:** Free

The Official Polish Filters and Polskie Filtry RODO-Ciasteczkowe are licensed CC BY-NC-SA 4.0 (non-commercial):
keep the extension free, with no paid features or ads, while it bundles them.
