// Fills elements marked data-i18n="key" with the translated message (see _locales/).
const t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;

function ago(ms) {
	const min = Math.round((Date.now() - ms) / 60000);
	if (min < 1) return t("agoNow");
	if (min < 60) return t("agoMinutes", min);
	const h = Math.round(min / 60);
	return h < 48 ? t("agoHours", h) : t("agoDays", Math.round(h / 24));
}

document.documentElement.lang = chrome.i18n.getUILanguage().startsWith("pl") ? "pl" : "en";
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
