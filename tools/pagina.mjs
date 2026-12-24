// Capturas de la página real, con la GPU del equipo.
// node tools/pagina.mjs <carpeta> <ancho>x<alto> <paradas>
// Parada: un número (avance de la escena, 0 a 100) o #seccion@desfase, con el
// desfase en pantallas (#carta@-0.3 = la sección empieza al 30 % del alto).
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [carpeta, tam, lista] = process.argv.slice(2);
const [w, h] = tam.split("x").map(Number);
mkdirSync(carpeta, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const movil = w < 700;
const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: Number(process.env.DPR ?? 1), reducedMotion: process.env.QUIETO ? "reduce" : "no-preference" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERROR", e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)));
await page.goto(process.env.URL_PAGINA ?? "http://localhost:4321/");
if (!process.env.QUIETO) await page.waitForSelector("[data-escena-lista]", { timeout: 40000 }).catch(() => console.log("sin escena"));
await page.waitForTimeout(2800);
let n = 0;
for (const p of lista.split(",")) {
  await page.evaluate((p) => {
    let y;
    if (/^[#.]/.test(p)) {
      const [id, d = "0"] = p.split("@");
      y = document.querySelector(id).getBoundingClientRect().top + scrollY + Number(d) * innerHeight;
    } else y = (document.querySelector("[data-escena]").offsetHeight - 2 * innerHeight) * (Number(p) / 100);
    scrollTo({ top: y, behavior: "instant" });
  }, p);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${carpeta}/${String(n++).padStart(2, "0")}-${p.replace(/[#.@]/g, "_")}.jpg`, type: "jpeg", quality: 86 });
}
await b.close();
