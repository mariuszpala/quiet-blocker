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

// Sites that show an anti-adblock wall when requests are blocked or generic ad classes get hidden.
// Keep in sync with rules.json and scripts/build-filters.mjs.
const STEALTH = ["tvn24.pl", "tvn.pl", "player.pl"];

// Filter lists built by scripts/build-filters.mjs, grouped by the setting that turns them on.
const LISTS = {
	ads: ["easylist", "easylist-polish", "polish-filters"],
	cookies: ["polish-cookies"],
};
const DEFAULT_SETTINGS = { ads: true, cookies: true, scam: true, badge: true };

function range(start, count) {
	return Array.from({ length: count }, (_, i) => start + i);
}

async function getSettings() {
	const { settings = {} } = await chrome.storage.local.get("settings");
	return { ...DEFAULT_SETTINGS, ...settings };
}

async function getDisabled() {
	const { disabled = [] } = await chrome.storage.local.get("disabled");
	return disabled;
}

// Applies the settings and the "Disable on this site" list to rules and content scripts.
async function sync() {
	const settings = await getSettings();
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

	const adsRulesets = ["ads", ...LISTS.ads];
	const cookieRulesets = LISTS.cookies;
	await chrome.declarativeNetRequest.updateEnabledRulesets({
		enableRulesetIds: [...(settings.ads ? adsRulesets : []), ...(settings.cookies ? cookieRulesets : [])],
		disableRulesetIds: [...(settings.ads ? [] : adsRulesets), ...(settings.cookies ? [] : cookieRulesets)],
	});

	// Content scripts: unregister ours, then register what the settings ask for.
	const registered = await chrome.scripting.getRegisteredContentScripts();
	if (registered.length) await chrome.scripting.unregisterContentScripts({ ids: registered.map((s) => s.id) });

	const excluded = disabled.map((host) => `*://*.${host}/*`);
	const base = { matches: ["<all_urls>"], runAt: "document_start", allFrames: true, persistAcrossSessions: true };
	const scripts = [];
	const withExcludes = (script, extra = []) => {
		const all = [...excluded, ...extra];
		return all.length ? { ...script, excludeMatches: all } : script;
	};
	if (settings.ads) {
		scripts.push(withExcludes({ ...base, id: "ads", css: ["ads.css"] }));
		// Generic hiding from the lists is skipped on stealth sites: their anti-adblock checks would notice it.
		scripts.push(
			withExcludes(
				{ ...base, id: "ads-lists", css: LISTS.ads.map((id) => `filters/${id}/generic.css`) },
				STEALTH.map((host) => `*://*.${host}/*`),
			),
		);
	}
	if (settings.cookies) {
		scripts.push(
			withExcludes({
				...base,
				id: "cookies",
				css: ["cookies.css", ...LISTS.cookies.map((id) => `filters/${id}/generic.css`)],
				js: ["cookies.js"],
			}),
		);
	}
	if (settings.ads || settings.cookies) {
		scripts.push(withExcludes({ ...base, id: "cosmetic", js: ["cosmetic.js"] }));
	}
	if (scripts.length) await chrome.scripting.registerContentScripts(scripts);

	await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: settings.badge });
	await chrome.action.setBadgeBackgroundColor({ color: "#5b6478" });

	if (settings.scam) {
		await ensureCertAlarm();
	} else {
		await chrome.alarms.clear(CERT_ALARM);
		await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: range(CERT_RULE_BASE, CERT_MAX_RULES) });
		await chrome.storage.local.remove("cert");
	}
}

// --- Site-specific hiding rules -------------------------------------------------
// cosmetic.js asks for the rules of the page it runs in; they are injected with insertCSS,
// which the page cannot see or remove.

const siteMaps = new Map();

async function loadSiteMap(id) {
	if (!siteMaps.has(id)) {
		siteMaps.set(
			id,
			fetch(chrome.runtime.getURL(`filters/${id}/sites.json`)).then((r) => r.json()),
		);
	}
	return siteMaps.get(id);
}

async function siteCss(hostname) {
	const settings = await getSettings();
	const ids = [...(settings.ads ? LISTS.ads : []), ...(settings.cookies ? LISTS.cookies : [])];
	const parts = hostname.replace(/^www\./, "").split(".");
	const hosts = [hostname];
	for (let i = 0; i < parts.length - 1; i++) hosts.push(parts.slice(i).join("."));
	const css = [];
	for (const id of ids) {
		const map = await loadSiteMap(id);
		for (const host of new Set(hosts)) if (map[host]) css.push(map[host]);
	}
	return css.join("\n");
}

async function injectSiteCss(sender) {
	if (!sender.tab || !sender.url) return;
	let hostname;
	try {
		hostname = new URL(sender.url).hostname;
	} catch (e) {
		return;
	}
	if (!hostname) return;
	const css = await siteCss(hostname);
	if (!css) return;
	await chrome.scripting.insertCSS({
		target: { tabId: sender.tab.id, frameIds: [sender.frameId] },
		css,
		origin: "USER",
	});
}

// --- CERT Polska warning list -------------------------------------------------
// Pages on listed domains are redirected to warning.html before they load.
// Priority 200 puts this above "Disable on this site" (100): turning ad blocking
// off for a site does not turn off the scam warning.

async function refreshCert() {
	if (!(await getSettings()).scam) return;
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

async function start() {
	await sync();
	await refreshCert();
}

chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);

chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === CERT_ALARM) refreshCert();
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
	let task;
	if (msg === "sync") task = sync();
	else if (msg?.type === "settings") task = sync().then(refreshCert);
	else if (msg?.type === "cosmetic") task = injectSiteCss(sender);
	else if (msg?.type === "cert-allow") task = allowHost(msg.host);
	else if (msg?.type === "cert-refresh") task = refreshCert();
	else return;
	task.then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
	return true;
});
