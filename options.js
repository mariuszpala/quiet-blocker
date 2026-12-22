const DEFAULT_SETTINGS = { ads: true, cookies: true, scam: true, badge: true };

async function getSettings() {
	const { settings = {} } = await chrome.storage.local.get("settings");
	return { ...DEFAULT_SETTINGS, ...settings };
}

// --- Switches ---
(async () => {
	const settings = await getSettings();
	for (const input of document.querySelectorAll("[data-setting]")) {
		input.checked = settings[input.dataset.setting];
		input.addEventListener("change", async () => {
			const next = { ...(await getSettings()), [input.dataset.setting]: input.checked };
			await chrome.storage.local.set({ settings: next });
			await chrome.runtime.sendMessage({ type: "settings" });
			renderCert();
		});
	}
})();

// --- CERT list status ---
async function renderCert() {
	const el = document.getElementById("cert-status");
	const settings = await getSettings();
	const { cert } = await chrome.storage.local.get("cert");
	document.getElementById("update").hidden = !settings.scam;
	if (!settings.scam) el.textContent = t("certOff");
	else if (cert?.count) el.textContent = t("certCount", cert.count.toLocaleString(document.documentElement.lang), ago(cert.updated));
	else el.textContent = cert?.error ? t("certError", cert.error) : t("certDownloading");
}
document.getElementById("update").addEventListener("click", async (e) => {
	e.preventDefault();
	e.target.disabled = true;
	await chrome.runtime.sendMessage({ type: "cert-refresh" });
	e.target.disabled = false;
	renderCert();
});
renderCert();

// --- Sites where blocking is off ---
async function renderDisabled() {
	const { disabled = [] } = await chrome.storage.local.get("disabled");
	const list = document.getElementById("disabled");
	list.replaceChildren();
	document.getElementById("disabled-empty").hidden = disabled.length > 0;
	for (const host of [...disabled].sort()) {
		const li = document.createElement("li");
		li.className = "row";
		const name = document.createElement("span");
		name.className = "text";
		name.textContent = host;
		const button = document.createElement("button");
		button.textContent = t("optRemove");
		button.addEventListener("click", async () => {
			const { disabled: current = [] } = await chrome.storage.local.get("disabled");
			await chrome.storage.local.set({ disabled: current.filter((h) => h !== host) });
			await chrome.runtime.sendMessage("sync");
			renderDisabled();
		});
		li.append(name, button);
		list.append(li);
	}
}
renderDisabled();

// --- Filter lists and their licenses ---
(async () => {
	const { lists } = await (await fetch("filters/lists.json")).json();
	const ul = document.getElementById("lists");
	for (const list of lists) {
		const li = document.createElement("li");
		const name = document.createElement("a");
		name.href = list.url;
		name.target = "_blank";
		name.rel = "noopener";
		name.textContent = list.name;
		const license = document.createElement("a");
		license.href = `filters/${list.id}/LICENSE.txt`;
		license.target = "_blank";
		license.textContent = t("optLicense");
		li.append(name, ` · ${t("optVersion", list.version)} · `, license);
		ul.append(li);
	}
})();
