// Converts filter lists (Adblock Plus syntax) into what the extension can use. For each list:
//   filters/<id>/rules.json   static declarativeNetRequest ruleset (network blocking)
//   filters/<id>/generic.css  element hiding that applies on every site
//   filters/<id>/sites.json   element hiding for specific sites (hostname -> CSS)
//   filters/<id>/LICENSE.txt  where the list comes from and its license
// Each list keeps its own files because their licenses differ (see LICENSES below).
//
// Usage: node scripts/build-filters.mjs        (downloads the lists, then writes filters/)
//
// Quiet Blocker's rule: never trigger "please disable your ad blocker" walls. So this keeps
// the parts of the lists that anti-adblock scripts cannot easily notice, and drops the rest:
//   - network rules must name a host (||example.com...) or be limited to specific sites ($domain=).
//     Generic URL patterns like "/ads.js" are exactly what bait scripts test, so they are skipped.
//   - generic hiding rules for well-known bait class names (.adsbox, .pub_300x250, …) are skipped.
//   - nothing is blocked or hidden for requests made by the "stealth" sites below.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "filters");

const EASYLIST_LICENSE = `Source: {url}
Authors: The EasyList authors (https://easylist.to/)
License: dual licensed under CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)
and GNU GPL v3 or later (https://www.gnu.org/licenses/gpl-3.0.html).
The files in this folder are converted from that list by scripts/build-filters.mjs
and are distributed under the same terms.`;
const POLISH_FILTERS_LICENSE = `Source: {url}
Authors: Certyficate IT, Filters Heroes and the Polish Filters contributors
(https://github.com/MajkiIT/polish-ads-filter)
License: CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/).
The files in this folder are converted from that list by scripts/build-filters.mjs
and are distributed under the same terms: free of charge, non-commercial, with attribution.`;

// feature: which switch in Settings turns the list on and off.
const LISTS = [
	{ id: "easylist", feature: "ads", name: "EasyList", url: "https://easylist.to/easylist/easylist.txt", license: EASYLIST_LICENSE },
	{ id: "easylist-polish", feature: "ads", name: "EasyList Polish", url: "https://easylist-downloads.adblockplus.org/easylistpolish.txt", license: EASYLIST_LICENSE },
	{ id: "polish-filters", feature: "ads", name: "Oficjalne Polskie Filtry", url: "https://raw.githubusercontent.com/MajkiIT/polish-ads-filter/master/polish-adblock-filters/adblock.txt", license: POLISH_FILTERS_LICENSE },
	{ id: "polish-cookies", feature: "cookies", name: "Polskie Filtry RODO-Ciasteczkowe", url: "https://raw.githubusercontent.com/MajkiIT/polish-ads-filter/master/cookies_filters/adblock_cookies.txt", license: POLISH_FILTERS_LICENSE },
];

// Sites that show an anti-adblock wall when requests are blocked. Keep in sync with rules.json and background.js.
export const STEALTH = ["tvn24.pl", "tvn.pl", "player.pl"];

// Class/id names that anti-adblock scripts create as bait and then check whether they got hidden.
const BAIT = /(^|[^a-z0-9_-])(adsbox|ad-placement|ad-placeholder|adbanner|adBanner|ad_box|pub_300x250m?|pub_728x90|text-ad|textAd|text_ad|text_ads|text-ads|text-ad-links|banner_ad|ad-banner-top|afs_ads|adsBox|ADBox|ad-slot|AdBox)([^a-z0-9_-]|$)/;

// Hiding rules that need a script (uBlock/AdGuard extensions); plain CSS cannot do them.
const PROCEDURAL = /:(-abp-|has-text|contains|xpath|upward|matches-css|matches-path|matches-attr|matches-prop|style|remove|watch-attr|min-text-length|others|if|if-not|nth-ancestor|matches-media)\b|^\^|^\+js/;

const TYPES = {
	script: "script",
	image: "image",
	stylesheet: "stylesheet",
	object: "object",
	xmlhttprequest: "xmlhttprequest",
	subdocument: "sub_frame",
	ping: "ping",
	media: "media",
	font: "font",
	websocket: "websocket",
	other: "other",
};
const IGNORED_OPTIONS = new Set(["important", "match-case"]);
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const ASCII = /^[\x21-\x7e]+$/;
const CHUNK = 5000; // domains per grouped rule

function parseNetwork(line) {
	let allow = false;
	if (line.startsWith("@@")) {
		allow = true;
		line = line.slice(2);
	}
	if (line.startsWith("/") && line.lastIndexOf("/") > 0 && /\/(\$|$)/.test(line.slice(1))) return null; // regex rule
	const dollar = line.lastIndexOf("$");
	const pattern = dollar >= 0 ? line.slice(0, dollar) : line;
	const options = dollar >= 0 ? line.slice(dollar + 1).split(",") : [];
	if (!pattern || !ASCII.test(pattern) || pattern.startsWith("||*") || /\|/.test(pattern.replace(/^\|\|?|\|$/g, ""))) return null;

	const cond = {};
	const types = [];
	const excludedTypes = [];
	for (const raw of options) {
		const [key, value] = raw.split("=");
		const neg = key.startsWith("~");
		const k = neg ? key.slice(1) : key;
		if (k === "domain") {
			const inc = [];
			const exc = [];
			for (const d of value.split("|")) {
				const name = d.replace(/^~/, "");
				if (!DOMAIN.test(name)) return null;
				(d.startsWith("~") ? exc : inc).push(name);
			}
			if (inc.length) cond.initiatorDomains = inc;
			if (exc.length) cond.excludedInitiatorDomains = exc;
		} else if (k === "third-party" || k === "3p") {
			cond.domainType = neg ? "firstParty" : "thirdParty";
		} else if (k === "first-party" || k === "1p") {
			cond.domainType = neg ? "thirdParty" : "firstParty";
		} else if (k === "match-case") {
			cond.isUrlFilterCaseSensitive = true;
		} else if (TYPES[k]) {
			(neg ? excludedTypes : types).push(TYPES[k]);
		} else if (!IGNORED_OPTIONS.has(k)) {
			return null; // $redirect, $removeparam, $csp, $popup, $document, $elemhide, …
		}
	}
	if (types.length) cond.resourceTypes = types;
	if (excludedTypes.length) cond.excludedResourceTypes = excludedTypes;

	// Quiet rule: a block rule must name a host or be limited to specific sites.
	if (!allow && !pattern.startsWith("||") && !cond.initiatorDomains) return null;

	if (pattern !== "*") cond.urlFilter = pattern;
	return { allow, cond };
}

function addCosmetic(line, generic, sites, exceptions) {
	const sep = line.indexOf("#@#") >= 0 ? "#@#" : "##";
	const at = line.indexOf(sep);
	const domains = line.slice(0, at);
	const selector = line.slice(at + sep.length).trim();
	if (!selector || PROCEDURAL.test(selector) || !/^[\x20-\x7e]+$/.test(selector)) return;
	if (sep === "#@#") {
		exceptions.add(selector);
		return;
	}
	if (!domains) {
		if (!BAIT.test(selector)) generic.add(selector);
		return;
	}
	const list = domains.split(",");
	if (list.some((d) => d.startsWith("~") || !DOMAIN.test(d))) return; // exclusions/wildcards: skip
	for (const d of list) {
		if (!sites.has(d)) sites.set(d, new Set());
		sites.get(d).add(selector);
	}
}

async function buildList(list) {
	const generic = new Set();
	const sites = new Map();
	const exceptions = new Set();
	const blockDomains = new Set();
	const blockDomains3p = new Set();
	const rules = [];
	const stats = { network: 0, skipped: 0 };

	const res = await fetch(list.url);
	if (!res.ok) throw new Error(`${list.url}: HTTP ${res.status}`);
	const text = await res.text();
	const version = (text.match(/^! Version: (.+)$/m) || [, "?"])[1].trim();

	for (let line of text.split("\n")) {
		line = line.trim();
		if (!line || line.startsWith("!") || line.startsWith("[")) continue;
		if (/#[?$%]#|#@[?$%]#|\$\$/.test(line)) continue; // extended/scriptlet/html rules
		if (line.includes("##") || line.includes("#@#")) {
			addCosmetic(line, generic, sites, exceptions);
			continue;
		}
		stats.network++;
		let m;
		if ((m = line.match(/^\|\|([a-z0-9.-]+)\^$/)) && DOMAIN.test(m[1])) {
			blockDomains.add(m[1]);
			continue;
		}
		if ((m = line.match(/^\|\|([a-z0-9.-]+)\^\$third-party$/)) && DOMAIN.test(m[1])) {
			blockDomains3p.add(m[1]);
			continue;
		}
		const parsed = parseNetwork(line);
		if (parsed) rules.push(parsed);
		else stats.skipped++;
	}

	// --- Network ruleset ---
	const out = [];
	const add = (action, priority, condition) => out.push({ id: out.length + 1, priority, action: { type: action }, condition });
	const stealth = (cond) => ({
		...cond,
		excludedInitiatorDomains: [...new Set([...(cond.excludedInitiatorDomains || []), ...STEALTH])],
	});
	const chunks = (set) => {
		const all = [...set].sort();
		const r = [];
		for (let i = 0; i < all.length; i += CHUNK) r.push(all.slice(i, i + CHUNK));
		return r;
	};
	for (const c of chunks(blockDomains)) add("block", 1, stealth({ requestDomains: c }));
	for (const c of chunks(blockDomains3p)) add("block", 1, stealth({ requestDomains: c, domainType: "thirdParty" }));
	for (const { allow, cond } of rules) {
		if (allow) add("allow", 2, cond);
		else add("block", 1, stealth(cond));
	}

	// --- Cosmetic ---
	for (const sel of exceptions) generic.delete(sel); // a site exception to a generic rule: drop the rule, keep it simple
	const css = (selectors) => [...selectors].map((sel) => `${sel}{display:none!important}`).join("\n");
	const siteMap = {};
	for (const [domain, selectors] of [...sites.entries()].sort()) siteMap[domain] = css(selectors);

	const dir = join(OUT, list.id);
	mkdirSync(dir, { recursive: true });
	const header = `/* ${list.name} ${version}, converted by scripts/build-filters.mjs. Source and license: LICENSE.txt in this folder. */\n`;
	writeFileSync(join(dir, "rules.json"), JSON.stringify(out) + "\n");
	writeFileSync(join(dir, "generic.css"), header + css(generic) + "\n");
	writeFileSync(join(dir, "sites.json"), JSON.stringify(siteMap) + "\n");
	writeFileSync(join(dir, "LICENSE.txt"), `${list.name}, version ${version}\n\n${list.license.replace("{url}", list.url)}\n`);

	console.log(
		`${list.name} ${version}: ${out.length} network rules (${blockDomains.size + blockDomains3p.size} grouped domains + ${rules.length} single; ${stats.skipped} of ${stats.network} skipped), ` +
			`${generic.size} generic hiding rules, hiding rules for ${sites.size} sites`,
	);
	return { id: list.id, feature: list.feature, name: list.name, version, url: list.url, rules: out.length };
}

async function main() {
	const built = [];
	for (const list of LISTS) built.push(await buildList(list));
	writeFileSync(join(OUT, "lists.json"), JSON.stringify({ built: new Date().toISOString().slice(0, 10), lists: built }, null, "\t") + "\n");
	const total = built.reduce((n, l) => n + l.rules, 0);
	console.log(`total static rules: ${total}`);
	if (total > 29000) throw new Error("too many rules: Chrome guarantees 30,000 static rules per extension");
}

await main();
