const hostEl = document.getElementById("host");
const button = document.getElementById("toggle");
const note = document.getElementById("note");

function render(host, isDisabled) {
	hostEl.textContent = host;
	button.disabled = false;
	button.className = isDisabled ? "off" : "";
	button.textContent = isDisabled ? "Enable on this site" : "Disable on this site";
	note.textContent = isDisabled ? "Blocking is OFF for this site." : "Blocking is ON for this site.";
}

(async () => {
	const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
	let host = "";
	try {
		const url = new URL(tab.url);
		if (url.protocol === "http:" || url.protocol === "https:") host = url.hostname.replace(/^www\./, "");
	} catch (e) {}

	if (!host) {
		hostEl.textContent = "Not available on this page";
		return;
	}

	const { disabled = [] } = await chrome.storage.local.get("disabled");
	render(host, disabled.includes(host));

	button.addEventListener("click", async () => {
		button.disabled = true;
		const { disabled: current = [] } = await chrome.storage.local.get("disabled");
		const next = current.includes(host) ? current.filter((h) => h !== host) : [...current, host];
		await chrome.storage.local.set({ disabled: next });
		await chrome.runtime.sendMessage("sync");
		render(host, next.includes(host));
		chrome.tabs.reload(tab.id);
	});
})();
