// Renders store/screenshots.html into PNGs: store/screenshots/<lang>/ with five 1280×800 screenshots
// and the 440×280 promo tile, for English and Polish.
// Usage: CHROME=/path/to/chrome node store/render.mjs   (needs puppeteer-core)
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const shots = [
	["1", "1-ads", 1280, 800],
	["2", "2-scam-sites", 1280, 800],
	["3", "3-cookie-popups", 1280, 800],
	["4", "4-settings", 1280, 800],
	["5", "5-privacy", 1280, 800],
	["promo", "promo-440x280", 440, 280],
];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true });
const page = await browser.newPage();
for (const lang of ["en", "pl"]) {
	const out = join(here, "screenshots", lang);
	mkdirSync(out, { recursive: true });
	for (const [s, name, width, height] of shots) {
		await page.setViewport({ width, height, deviceScaleFactor: 1 });
		await page.goto(`${pathToFileURL(join(here, "screenshots.html"))}?s=${s}&lang=${lang}`, { waitUntil: "load" });
		await page.screenshot({ path: join(out, `${name}.png`), clip: { x: 0, y: 0, width, height } });
		console.log(`${lang}/${name}.png`);
	}
}
await browser.close();
