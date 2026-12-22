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

// Runs tasks that change rules or scripts one at a time: overlapping runs would register the same script twice.
let queue = Promise.resolve();
function serial(task) {
	const result = queue.then(task);
	queue = result.catch(() => {});
	return result;
}

// Match pattern for a host and its subdomains. IPv6 addresses have none, and "*.[::1]" is an invalid pattern.
function hostPattern(host) {
	return host.startsWith("[") ? `*://${host}/*` : `*://*.${host}/*`;
}

// Does the URL match a pattern made by hostPattern() or listed in filters/*/exceptions.json?
function matches(url, pattern) {
	const [, sub, host, path] = pattern.match(/^\*:\/\/(\*\.)?([^/]+)(\/.*)$/);
	if (url.hostname !== host && !(sub && url.hostname.endsWith(`.${host}`))) return false;
	const glob = path.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
	return new RegExp(`^${glob}$`).test(url.pathname + url.search);
}

// Pages where the lists say not to hide anything ("elemhide") or not to use generic rules ("generichide").
async function hidingExceptions(ids) {
	const lists = await Promise.all(ids.map((id) => loadJson(`filters/${id}/exceptions.json`)));
	const elemhide = lists.flatMap((l) => l.elemhide);
	return { elemhide, generic: [...elemhide, ...lists.flatMap((l) => l.generichide)] };
}

// The style sheets and scripts the settings ask for, and the pages each one skips.
async function contentScripts(settings) {
	const scripts = [];
	if (settings.ads) {
		scripts.push({ id: "ads", css: ["ads.css"], skip: [] });
		// Generic hiding from the lists is skipped on stealth sites and on the lists' own exceptions:
		// their anti-adblock checks would notice it.
		scripts.push({
			id: "ads-lists",
			css: LISTS.ads.map((id) => `filters/${id}/generic.css`),
			skip: [...STEALTH.map(hostPattern), ...(await hidingExceptions(LISTS.ads)).generic],
		});
	}
	if (settings.cookies) {
		scripts.push({
			id: "cookies",
			css: ["cookies.css", ...LISTS.cookies.map((id) => `filters/${id}/generic.css`)],
			js: ["cookies.js"],
			skip: [],
		});
	}
	return scripts;
}

// Applies the settings and the "Disable on this site" list to rules and content scripts.
const sync = () => serial(applySettings);

async function applySettings() {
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

	// Registered scripts run in top frames only. Frames are handled by injectFrame(), because whether to
	// touch a frame depends on the site it is embedded in, which exclude patterns cannot express.
	const excluded = disabled.map(hostPattern);
	const base = { matches: ["<all_urls>"], runAt: "document_start", persistAcrossSessions: true };
	const scripts = (await contentScripts(settings)).map(({ skip, ...script }) => ({
		...base,
		...script,
		excludeMatches: [...excluded, ...skip],
	}));
	if (scripts.length) {
		scripts.push({ ...base, id: "cosmetic", js: ["cosmetic.js"], allFrames: true, excludeMatches: excluded });
	}
	const registered = await chrome.scripting.getRegisteredContentScripts();
	if (registered.length) await chrome.scripting.unregisterContentScripts({ ids: registered.map((s) => s.id) });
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

// --- Hiding rules injected per page ----------------------------------------------
// cosmetic.js asks for the site-specific rules of the page it runs in; they are injected with insertCSS,
// which the page cannot see or remove. Frames also get their generic rules and cookies.js this way.

const jsonFiles = new Map();

function loadJson(path) {
	if (!jsonFiles.has(path)) jsonFiles.set(path, fetch(chrome.runtime.getURL(path)).then((r) => r.json()));
	return jsonFiles.get(path);
}

async function siteCss(url, settings) {
	const ids = [];
	if (settings.ads) {
		const { elemhide } = await hidingExceptions(LISTS.ads);
		if (!elemhide.some((p) => matches(url, p))) ids.push(...LISTS.ads);
	}
	if (settings.cookies) ids.push(...LISTS.cookies);
	const parts = url.hostname.replace(/^www\./, "").split(".");
	const hosts = [url.hostname];
	for (let i = 0; i < parts.length - 1; i++) hosts.push(parts.slice(i).join("."));
	const css = [];
	for (const id of ids) {
		const map = await loadJson(`filters/${id}/sites.json`);
		for (const host of new Set(hosts)) if (map[host]) css.push(map[host]);
	}
	return css.join("\n");
}

// Gives a frame the style sheets and scripts that top frames get by registration.
async function injectFrame(target, url, settings) {
	for (const { css, js, skip } of await contentScripts(settings)) {
		if (skip.some((p) => matches(url, p))) continue;
		await chrome.scripting.insertCSS({ target, files: css });
		if (js) await chrome.scripting.executeScript({ target, files: js });
	}
}

async function injectPage(sender) {
	if (!sender.tab || !sender.url) return;
	const url = new URL(sender.url);
	if (!url.hostname) return;
	const settings = await getSettings();
	const target = { tabId: sender.tab.id, frameIds: [sender.frameId] };
	const tasks = [];
	if (sender.frameId !== 0) {
		// "Disable on this site" covers everything embedded in that site.
		const top = URL.canParse(sender.tab.url) ? new URL(sender.tab.url) : null;
		if (top && (await getDisabled()).some((host) => matches(top, hostPattern(host)))) return;
		tasks.push(injectFrame(target, url, settings));
	}
	const css = await siteCss(url, settings);
	if (css) tasks.push(chrome.scripting.insertCSS({ target, css, origin: "USER" }));
	await Promise.all(tasks);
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

		await serial(async () => {
			if (!(await getSettings()).scam) return; // turned off during the download
			await chrome.declarativeNetRequest.updateDynamicRules({
				removeRuleIds: range(CERT_RULE_BASE, CERT_MAX_RULES),
				addRules: rules,
			});
			await chrome.storage.local.set({ cert: { count: domains.length, updated: Date.now(), error: null } });
		});
	} catch (e) {
		await serial(async () => {
			if (!(await getSettings()).scam) return;
			const { cert = {} } = await chrome.storage.local.get("cert");
			await chrome.storage.local.set({ cert: { ...cert, error: String(e.message || e), failed: Date.now() } });
		});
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
	// A failed sync must not stop the scam list from loading.
	await sync().catch((e) => console.error("sync failed:", e));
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
	else if (msg?.type === "cosmetic") task = injectPage(sender);
	else if (msg?.type === "cert-allow") task = allowHost(msg.host);
	else if (msg?.type === "cert-refresh") task = refreshCert();
	else return;
	task.then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
	return true;
});
