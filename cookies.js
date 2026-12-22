// Cookie consent pop-ups.
// hide.css already hides the pop-ups of the common consent tools listed below, so nothing flashes.
// This script then tries to answer them with "Reject", so the choice is saved and they stop coming back.
// It also unlocks page scrolling, which many pop-ups turn off while they are open.
(() => {
	if (window.__quietBlockerCookies) return;
	window.__quietBlockerCookies = true;

	// root: the pop-up's container (also hidden in cookies.css). reject: its "Reject" buttons, best first.
	// steps: buttons to click one after another (open the settings, then "Reject"), for pop-ups with no
	//   "Reject" on the first screen. shadow: the buttons live inside the container's shadow root.
	// Pop-ups that answer "Reject" with "pay or accept" (wp.pl, for example) are deliberately not listed.
	const CMPS = [
		{ root: "#onetrust-consent-sdk", reject: ["#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler"] },
		{
			root: "#CybotCookiebotDialog",
			reject: ["#CybotCookiebotDialogBodyButtonDecline", "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll"],
		},
		{ root: "#didomi-host", reject: ["#didomi-notice-disagree-button", ".didomi-continue-without-agreeing"] },
		{ root: "#usercentrics-root", shadow: true, reject: ['[data-testid="uc-deny-all-button"]'] },
		{ root: ".fc-consent-root", reject: [".fc-cta-do-not-consent"] },
		{ root: ".qc-cmp2-container", reject: [] },
		{ root: "#cmpbox", reject: [".cmpboxbtnno"] },
		{ root: "#iubenda-cs-banner", reject: [".iubenda-cs-reject-btn"] },
		{ root: ".cky-consent-container", reject: [".cky-btn-reject"] },
		{ root: "#cmplz-cookiebanner-container", reject: [".cmplz-deny"] },
		{ root: "#cookie-law-info-bar", reject: ["#cookie_action_close_header_reject"] },
		{ root: ".cc-window.cc-banner, .cc-window.cc-floating", reject: [".cc-deny"] },
		// Ringier Axel Springer (onet.pl, businessinsider.com.pl, …): "Ustawienia zaawansowane" → "Nie wyrażam zgody"
		{ root: ".cmp-app_gdpr", steps: [".cmp-intro_rejectAll", ".cmp-details_rejectAll"] },
		// Interia: "Ustawienia prywatności" → "Nie wyrażam zgody"
		{ root: "form.rodo-popup", steps: ["button.rodo-popup-settings", "button.rodo-popup-reject"] },
	];

	// Sourcepoint shows its pop-up in an iframe (this script runs inside it too); its buttons have their own classes.
	const SOURCEPOINT_REJECT = "button.sp_choice_type_13, button.sp_choice_type_REJECT_ALL";

	// Unknown pop-ups: look for a "Reject" button only inside containers that are clearly about cookies.
	const GENERIC_ROOTS = [
		'[id*="cookie" i]',
		'[class*="cookie" i]',
		'[id*="consent" i]',
		'[class*="consent" i]',
		'[id*="gdpr" i]',
		'[class*="gdpr" i]',
		'[id*="rodo" i]',
		'[class*="rodo" i]',
		'[aria-label*="cookie" i]',
	].join(",");

	// Too ambiguous for unknown pop-ups: login, signing and permission screens use these words too.
	const KNOWN_ONLY_TEXT = /^(decline|deny|refuse|disagree|i disagree|odmów|odmawiam)$/i;

	// An unknown pop-up must also talk about cookies: "consent" alone can be an "App X wants access" screen.
	const COOKIE_TEXT = /cookie|ciastecz/i;

	const REJECT_TEXT = new RegExp(
		"^(" +
			[
				// English
				"reject",
				"reject all",
				"reject all cookies",
				"reject cookies",
				"reject optional cookies",
				"reject non-essential cookies",
				"decline",
				"decline all",
				"decline cookies",
				"deny",
				"deny all",
				"refuse",
				"refuse all",
				"disagree",
				"i disagree",
				"do not consent",
				"don't consent",
				"only necessary",
				"only essential",
				"necessary only",
				"essential only",
				"only necessary cookies",
				"only essential cookies",
				"accept only necessary",
				"accept only essential",
				"accept necessary cookies only",
				"use necessary cookies only",
				"allow necessary cookies only",
				"continue without accepting",
				// Polish
				"odrzuć",
				"odrzuć wszystkie",
				"odrzuć wszystko",
				"odrzuć wszystkie pliki cookie",
				"odrzuć pliki cookie",
				"odrzucam",
				"nie zgadzam się",
				"nie wyrażam zgody",
				"odmów",
				"odmawiam",
				"tylko niezbędne",
				"tylko niezbędne pliki cookie",
				"tylko niezbędne cookies",
				"akceptuj tylko niezbędne",
				"akceptuję tylko niezbędne",
				"zaakceptuj tylko niezbędne",
				"zezwól tylko na niezbędne",
				"kontynuuj bez akceptacji",
				"kontynuuj bez zgody",
				// German
				"ablehnen",
				"alle ablehnen",
				"nur notwendige",
				"nur notwendige cookies",
			].join("|") +
			")$",
		"i",
	);

	const BUTTONS = 'button, a, [role="button"], input[type="button"], input[type="submit"]';
	const MAX_CLICKS = 4; // never loop on a pop-up that keeps reappearing
	const WATCH_MS = 30000; // pop-ups that show up later than this are left alone

	const clicked = new WeakSet();
	const stepIndex = new Map(); // CMP -> next step to click
	let clicks = 0;

	function label(el) {
		const text = el.tagName === "INPUT" ? el.value : el.innerText || el.textContent || el.getAttribute("aria-label") || "";
		return text.replace(/\s+/g, " ").trim().replace(/[.!→›»✕×]+$/, "").trim();
	}

	function click(el) {
		if (!el || clicked.has(el) || clicks >= MAX_CLICKS) return false;
		clicked.add(el);
		clicks++;
		el.click();
		return true;
	}

	function byText(scope, known) {
		for (const el of scope.querySelectorAll(BUTTONS)) {
			const text = label(el);
			if (!known && KNOWN_ONLY_TEXT.test(text)) continue;
			if (REJECT_TEXT.test(text) && click(el)) return true;
		}
		return false;
	}

	function visible(el) {
		const style = getComputedStyle(el);
		return style.display !== "none" && style.visibility !== "hidden" && el.getClientRects().length > 0;
	}

	function run() {
		if (clicks >= MAX_CLICKS) return;
		if (click(document.querySelector(SOURCEPOINT_REJECT))) return;
		let found = false;

		for (const cmp of CMPS) {
			const root = document.querySelector(cmp.root);
			if (!root) continue;
			found = true;
			if (cmp.steps) {
				const i = stepIndex.get(cmp) || 0;
				if (i < cmp.steps.length && click(document.querySelector(cmp.steps[i]))) {
					stepIndex.set(cmp, i + 1);
					return;
				}
				continue;
			}
			const scope = cmp.shadow ? root.shadowRoot : root;
			if (!scope) continue;
			for (const selector of cmp.reject) {
				if (click(scope.querySelector(selector))) return;
			}
			if (byText(scope, true)) return;
		}

		// Known pop-ups are hidden by hide.css; give the page its scrolling back.
		if (found) document.documentElement.classList.add("qb-cookie-unlock");

		const scanned = [];
		for (const root of document.querySelectorAll(GENERIC_ROOTS)) {
			// Skip <html>/<body> (some sites put "cookie" in their class), anything not on screen,
			// and containers inside one already searched.
			if (root === document.documentElement || root === document.body || !visible(root)) continue;
			if (scanned.some((outer) => outer.contains(root))) continue;
			scanned.push(root);
			if (COOKIE_TEXT.test(root.innerText) && byText(root, false)) return;
		}
	}

	let timer = 0;
	function schedule() {
		if (timer) return;
		timer = setTimeout(() => {
			timer = 0;
			run();
		}, 400);
	}

	// Start once the page has loaded: pop-up buttons exist in the HTML before the site's script makes them
	// work, and a click that comes too early is lost.
	function start() {
		const observer = new MutationObserver(schedule);
		observer.observe(document.documentElement, { childList: true, subtree: true });
		setTimeout(() => observer.disconnect(), WATCH_MS);
		schedule();
	}
	if (document.readyState === "complete") start();
	else window.addEventListener("load", start, { once: true });
})();
