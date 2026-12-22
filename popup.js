const hostEl = document.getElementById("host");
const button = document.getElementById("toggle");
const note = document.getElementById("note");

// "Disable on this site" also covers subdomains: the entries that turn blocking off for this host.
const covering = (disabled, host) => disabled.filter((d) => host === d || host.endsWith(`.${d}`));

function render(host, disabled) {
	const entries = covering(disabled, host);
	const isDisabled = entries.length > 0;
	hostEl.textContent = isDisabled ? entries[0] : host;
	button.disabled = false;
	button.className = isDisabled ? "off" : "";
	button.textContent = t(isDisabled ? "popupEnable" : "popupDisable");
	note.textContent = t(isDisabled ? "popupOff" : "popupOn");
}

document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.getElementById("report").addEventListener("click", () => chrome.tabs.create({ url: "https://incydent.cert.pl/" }));

(async () => {
	const certEl = document.getElementById("cert");
	const { cert, settings = {} } = await chrome.storage.local.get(["cert", "settings"]);
	if (settings.scam === false) {
		certEl.textContent = t("certOff");
	} else if (!cert?.count) {
		certEl.textContent = cert?.error ? t("certError", cert.error) : t("certDownloading");
		certEl.className = cert?.error ? "error" : "";
	} else {
		const stale = cert.error && Date.now() - cert.updated > 24 * 3600 * 1000;
		certEl.textContent = t("certCount", cert.count.toLocaleString(document.documentElement.lang), ago(cert.updated));
		certEl.className = stale ? "error" : "";
	}
})();

(async () => {
	const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
	let host = "";
	try {
		const url = new URL(tab.url);
		if (url.protocol === "http:" || url.protocol === "https:") host = url.hostname.replace(/^www\./, "");
	} catch (e) {}

	if (!host) {
		hostEl.textContent = t("popupUnavailable");
		button.hidden = true;
		return;
	}

	const { disabled = [] } = await chrome.storage.local.get("disabled");
	render(host, disabled);

	button.addEventListener("click", async () => {
		button.disabled = true;
		const { disabled: current = [] } = await chrome.storage.local.get("disabled");
		const entries = covering(current, host);
		const next = entries.length ? current.filter((d) => !entries.includes(d)) : [...current, host];
		await chrome.storage.local.set({ disabled: next });
		await chrome.runtime.sendMessage("sync");
		render(host, next);
		chrome.tabs.reload(tab.id);
	});
})();
