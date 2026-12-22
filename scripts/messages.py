# Source of _locales/*/messages.json: key -> (English, Polish[, placeholders])
import json, os, sys
M = {
 "extName": ("Quiet Blocker", "Quiet Blocker"),
 "extDescription": ("Quiet ad blocker that also rejects cookie pop-ups and warns about scam sites on the CERT Polska list.",
                    "Cichy bloker reklam, który odrzuca też okienka cookies i ostrzega przed oszustwami z listy CERT Polska."),
 "popupUnavailable": ("Not available on this page", "Niedostępne na tej stronie"),
 "popupDisable": ("Disable on this site", "Wyłącz na tej stronie"),
 "popupEnable": ("Enable on this site", "Włącz na tej stronie"),
 "popupOn": ("Blocking is ON for this site.", "Blokowanie jest WŁĄCZONE na tej stronie."),
 "popupOff": ("Blocking is OFF for this site.", "Blokowanie jest WYŁĄCZONE na tej stronie."),
 "popupReport": ("Report a scam to CERT Polska", "Zgłoś oszustwo do CERT Polska"),
 "popupSettings": ("Settings", "Ustawienia"),
 "certCount": ("Scam sites blocked (CERT Polska): $COUNT$ · updated $AGO$", "Blokowane oszukańcze strony (CERT Polska): $COUNT$ · aktualizacja: $AGO$", {"COUNT": "$1", "AGO": "$2"}),
 "certDownloading": ("Scam site list: downloading…", "Lista oszukańczych stron: pobieranie…"),
 "certError": ("Scam site list could not be downloaded: $ERROR$", "Nie udało się pobrać listy oszukańczych stron: $ERROR$", {"ERROR": "$1"}),
 "certOff": ("Scam site warnings are off.", "Ostrzeżenia przed oszukańczymi stronami są wyłączone."),
 "agoNow": ("just now", "przed chwilą"),
 "agoMinutes": ("$N$ min ago", "$N$ min temu", {"N": "$1"}),
 "agoHours": ("$N$ h ago", "$N$ godz. temu", {"N": "$1"}),
 "agoDays": ("$N$ days ago", "$N$ dni temu", {"N": "$1"}),
 "warnTitle": ("Dangerous site blocked", "Zablokowano niebezpieczną stronę"),
 "warnHeading": ("This site is on the CERT Polska warning list", "Ta strona jest na liście ostrzeżeń CERT Polska"),
 "warnUnknownHost": ("This site", "Ta strona"),
 "warnReported": ("was reported as dangerous: it is likely a phishing or scam site that tries to steal passwords, card details or money.",
                  "została zgłoszona jako niebezpieczna: to najpewniej strona, która próbuje wyłudzić hasła, dane karty lub pieniądze."),
 "warnStopped": ("Quiet Blocker stopped the page before it loaded. Nothing from it reached your browser.",
                 "Quiet Blocker zatrzymał stronę, zanim się załadowała. Nic z niej nie trafiło do Twojej przeglądarki."),
 "warnBack": ("Take me back to safety", "Wróć bezpiecznie"),
 "warnContinue": ("Continue anyway (unsafe)", "Mimo to przejdź (niebezpieczne)"),
 "warnSource": ("Source:", "Źródło:"),
 "warnSourceLink": ("CERT Polska warning list", "lista ostrzeżeń CERT Polska"),
 "warnMistake": ("Think the site is listed by mistake? Report it at", "Uważasz, że strona trafiła na listę przez pomyłkę? Zgłoś to na"),
 "optTitle": ("Quiet Blocker settings", "Ustawienia Quiet Blocker"),
 "optProtection": ("Protection", "Ochrona"),
 "optAds": ("Block and hide ads", "Blokuj i ukrywaj reklamy"),
 "optAdsHelp": ("Hides ads without triggering “disable your ad blocker” walls.", "Ukrywa reklamy, nie wywołując komunikatów „wyłącz blokowanie reklam”."),
 "optCookies": ("Reject cookie pop-ups", "Odrzucaj okienka cookies"),
 "optCookiesHelp": ("Hides consent pop-ups and clicks “Reject” where it can. Never clicks “Accept”.",
                    "Ukrywa okienka zgód i tam, gdzie się da, klika „Odrzuć”. Nigdy nie klika „Akceptuj”."),
 "optScam": ("Warn about scam sites", "Ostrzegaj przed oszukańczymi stronami"),
 "optScamHelp": ("Blocks sites on the CERT Polska warning list. The list is downloaded every hour.",
                 "Blokuje strony z listy ostrzeżeń CERT Polska. Lista jest pobierana co godzinę."),
 "optBadge": ("Show blocked requests on the icon", "Pokazuj liczbę zablokowanych elementów na ikonie"),
 "optBadgeHelp": ("The number on the toolbar icon counts what was blocked on the current page.",
                  "Liczba na ikonie rozszerzenia pokazuje, ile zablokowano na bieżącej stronie."),
 "optUpdateNow": ("Update now", "Aktualizuj teraz"),
 "optDisabled": ("Sites where blocking is off", "Strony z wyłączonym blokowaniem"),
 "optDisabledHelp": ("Ads and cookie pop-ups are left alone on these sites. Scam warnings still work.",
                     "Na tych stronach reklamy i okienka cookies nie są ruszane. Ostrzeżenia przed oszustwami nadal działają."),
 "optDisabledEmpty": ("None. Use “Disable on this site” in the toolbar popup to add one.",
                      "Brak. Aby dodać stronę, użyj przycisku „Wyłącz na tej stronie” w okienku rozszerzenia."),
 "optRemove": ("Turn blocking back on", "Włącz ponownie"),
 "optLists": ("Filter lists", "Listy filtrów"),
 "optListsHelp": ("Built into this version. Thank you to their authors.", "Wbudowane w tę wersję. Dziękujemy ich autorom."),
 "optVersion": ("version $V$", "wersja $V$", {"V": "$1"}),
 "optLicense": ("license", "licencja"),
 "optPrivacy": ("Privacy policy", "Polityka prywatności"),
 "optPrivacyText": ("Quiet Blocker collects no data. Its only network request is the hourly download of the CERT Polska list.",
                    "Quiet Blocker nie zbiera żadnych danych. Jedyne połączenie, jakie wykonuje, to cogodzinne pobranie listy CERT Polska."),
}
for lang, idx in (("en", 0), ("pl", 1)):
    out = {}
    for k, v in M.items():
        e = {"message": v[idx]}
        if len(v) > 2:
            e["placeholders"] = {name.lower(): {"content": c} for name, c in v[2].items()}
        out[k] = e
    root = os.path.join(os.path.dirname(__file__), "..", "_locales", lang)
    with open(os.path.join(root, "messages.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent="\t"); f.write("\n")
    print(lang, "description length:", len(out["extDescription"]["message"]))
