const SCRIPT_ID = "hide";

// Dynamic rule id ranges. Each feature owns its own range, so updating one never removes the other.
const RULE_BASE = 1000; // "Disable on this site" rules: 1000–1999
const MAX_DISABLED = 1000;
const CERT_RULE_BASE = 2000; // CERT Polska warning list rules: 2000–2999
const CERT_MAX_RULES = 1000;
const ALLOW_RULE_BASE = 5000; // "Continue anyway" exceptions (session rules, cleared on browser restart)

const CERT_URL = "https://hole.cert.pl/domains/v2/domains.txt";
const CERT_ALARM = "cert-refresh";
const CERT_REFRESH_MINUTES = 60;
const CERT_CHUNK = 10000; // domains per rule
const CERT_MIN_DOMAINS = 1000; // a shorter list means a broken download: keep the old one
const DOMAIN_RE = /^(?=.{1,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

function range(start, count) {
	return Array.from({ length: count }, (_, i) => start + i);
}

async function getDisabled() {
	const { disabled = [] } = await chrome.storage.local.get("disabled");
	return disabled;
}

async function sync() {
	const disabled = (await getDisabled()).slice(0, MAX_DISABLED);

	await chrome.declarativeNetRequest.updateDynamicRules({
		removeRuleIds: range(RULE_BASE, MAX_DISABLED),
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
		js: ["cookies.js"],
		runAt: "document_start",
		allFrames: true,
		persistAcrossSessions: true,
	};
	if (disabled.length) {
		script.excludeMatches = disabled.map((host) => `*://*.${host}/*`);
	}
	await chrome.scripting.registerContentScripts([script]);
}

// --- CERT Polska warning list -------------------------------------------------
// Pages on listed domains are redirected to warning.html before they load.
// Priority 200 puts this above "Disable on this site" (100): turning ad blocking
// off for a site does not turn off the scam warning.

async function refreshCert() {
	try {
		const res = await fetch(CERT_URL, { cache: "no-cache" });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const text = await res.text();
		const domains = [
			...new Set(
				text
					.split("\n")
					.map((line) => line.trim().toLowerCase())
					.filter((d) => DOMAIN_RE.test(d)),
			),
		];
		if (domains.length < CERT_MIN_DOMAINS) throw new Error(`list too short (${domains.length} domains)`);

		const rules = [];
		for (let i = 0; i < domains.length && rules.length < CERT_MAX_RULES; i += CERT_CHUNK) {
			rules.push({
				id: CERT_RULE_BASE + rules.length,
				priority: 200,
				action: {
					type: "redirect",
					redirect: { regexSubstitution: chrome.runtime.getURL("warning.html") + "#\\1" },
				},
				condition: {
					regexFilter: "^(.+)$",
					requestDomains: domains.slice(i, i + CERT_CHUNK),
					resourceTypes: ["main_frame"],
				},
			});
		}

		await chrome.declarativeNetRequest.updateDynamicRules({
			removeRuleIds: range(CERT_RULE_BASE, CERT_MAX_RULES),
			addRules: rules,
		});
		await chrome.storage.local.set({ cert: { count: domains.length, updated: Date.now(), error: null } });
	} catch (e) {
		const { cert = {} } = await chrome.storage.local.get("cert");
		await chrome.storage.local.set({ cert: { ...cert, error: String(e.message || e), failed: Date.now() } });
	}
}

async function ensureCertAlarm() {
	const alarm = await chrome.alarms.get(CERT_ALARM);
	if (!alarm) chrome.alarms.create(CERT_ALARM, { periodInMinutes: CERT_REFRESH_MINUTES });
}

// "Continue anyway" on the warning page: allow this one host until the browser restarts.
async function allowHost(host) {
	if (!DOMAIN_RE.test(host)) throw new Error("bad host");
	const existing = await chrome.declarativeNetRequest.getSessionRules();
	if (existing.some((r) => r.condition.requestDomains?.includes(host))) return;
	const id = Math.max(ALLOW_RULE_BASE - 1, ...existing.map((r) => r.id)) + 1;
	await chrome.declarativeNetRequest.updateSessionRules({
		addRules: [
			{
				id,
				priority: 300,
				action: { type: "allow" },
				condition: { requestDomains: [host], resourceTypes: ["main_frame"] },
			},
		],
	});
}

// --- Events ---------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(async () => {
	await sync();
	await ensureCertAlarm();
	await refreshCert();
});

chrome.runtime.onStartup.addListener(async () => {
	await sync();
	await ensureCertAlarm();
	await refreshCert();
});

chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === CERT_ALARM) refreshCert();
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
	let task;
	if (msg === "sync") task = sync();
	else if (msg?.type === "cert-allow") task = allowHost(msg.host);
	else if (msg?.type === "cert-refresh") task = refreshCert();
	else return;
	task.then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
	return true;
});
