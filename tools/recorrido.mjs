// Capturas de la página a lo largo del desplazamiento.
// node tools/recorrido.mjs <carpeta> <ancho> <alto> [url] [paradas]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [carpeta, ancho, alto, url = "http://127.0.0.1:4322/", paradas = "12"] = process.argv.slice(2);
mkdirSync(carpeta, { recursive: true });
const navegador = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const movil = Number(ancho) < 700;
const page = await navegador.newPage({ viewport: { width: +ancho, height: +alto }, isMobile: movil, hasTouch: movil });
page.on("pageerror", (e) => console.log("ERROR", e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text()));
await page.goto(url);
await page.waitForTimeout(3500);
const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const n = Number(paradas);
let y = 0;
for (let i = 0; i < n; i++) {
  const meta = (total * i) / (n - 1);
  while (y < meta) {
    y = Math.min(meta, y + 300);
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${carpeta}/${ancho}-${String(i).padStart(2, "0")}.jpg`, type: "jpeg", quality: 82 });
}
console.log("alto", total);
await navegador.close();
