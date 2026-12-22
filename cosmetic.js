// Asks the background script to inject this site's hiding rules from the filter lists
// (and, in frames, the generic rules and cookies.js).
// The background injects them with insertCSS, which the page can neither see nor remove.
if (location.protocol === "http:" || location.protocol === "https:") {
	chrome.runtime.sendMessage({ type: "cosmetic" }).catch(() => {});
}
