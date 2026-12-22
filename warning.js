// The blocked address arrives after "#" (see the redirect rule in background.js).
const target = location.hash.slice(1);
let url = null;
try {
	url = new URL(target);
	if (url.protocol !== "http:" && url.protocol !== "https:") url = null;
} catch (e) {}

const continueButton = document.getElementById("continue");
document.getElementById("host").textContent = url ? url.hostname : t("warnUnknownHost");
if (!url) continueButton.hidden = true;

document.getElementById("back").addEventListener("click", async () => {
	if (history.length > 1) {
		history.back();
		return;
	}
	const tab = await chrome.tabs.getCurrent();
	chrome.tabs.update(tab.id, { url: "chrome://newtab/" });
});

continueButton.addEventListener("click", async () => {
	const res = await chrome.runtime.sendMessage({ type: "cert-allow", host: url.hostname });
	if (res?.ok) location.replace(url.href);
});
