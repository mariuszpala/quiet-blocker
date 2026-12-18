const SCRIPT_ID = "hide";
const RULE_BASE = 1000;

async function getDisabled() {
	const { disabled = [] } = await chrome.storage.local.get("disabled");
	return disabled;
}

async function sync() {
	const disabled = await getDisabled();

	const existing = await chrome.declarativeNetRequest.getDynamicRules();
	await chrome.declarativeNetRequest.updateDynamicRules({
		removeRuleIds: existing.map((r) => r.id),
		addRules: disabled.map((host, i) => ({
			id: RULE_BASE + i,
			priority: 100,
			action: { type: "allowAllRequests" },
			condition: { requestDomains: [host], resourceTypes: ["main_frame", "sub_frame"] },
		})),
	});

	try {
		await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
	} catch (e) {
		// not registered yet
	}
	const script = {
		id: SCRIPT_ID,
		matches: ["<all_urls>"],
		css: ["hide.css"],
		runAt: "document_start",
		allFrames: true,
		persistAcrossSessions: true,
	};
	if (disabled.length) {
		script.excludeMatches = disabled.map((host) => `*://*.${host}/*`);
	}
	await chrome.scripting.registerContentScripts([script]);
}

chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
	if (msg !== "sync") return;
	sync().then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
	return true;
});
