// Fotogramas de la escena en puntos exactos, con la GPU real.
// node tools/fotogramas.mjs <carpeta> <ancho>x<alto> <p1,p2,...> [luz] [js]
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
const [carpeta, tam, lista, luz = "", js = ""] = process.argv.slice(2);
const [w, h] = tam.split("x").map(Number);
mkdirSync(carpeta, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)));
await page.goto(process.env.URL_LAB ?? "http://localhost:4321/laboratorio");
await page.waitForFunction(() => window.__escena, null, { timeout: 60000 });
if (luz) await page.evaluate((l) => window.__escena.iluminar(l), luz);
if (js) await page.evaluate(js);
for (const p of lista.split(",").map(Number)) {
  // Se copia el lienzo en el mismo turno en que se dibuja.
  const url = await page.evaluate((p) => {
    const e = window.__escena;
    e.fijar(p / 100);
    const c = document.createElement("canvas");
    const l = e.renderer.domElement;
    c.width = l.width; c.height = l.height;
    const x = c.getContext("2d");
    x.fillStyle = "#130f0c"; x.fillRect(0, 0, c.width, c.height); x.drawImage(l, 0, 0);
    return c.toDataURL("image/jpeg", 0.9);
  }, p);
  writeFileSync(`${carpeta}/${String(p).padStart(5, "0")}${luz ? "-" + luz : ""}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
console.log(await page.evaluate(() => { const g = window.__escena.renderer.getContext(); const d = g.getExtension("WEBGL_debug_renderer_info"); return [g.getParameter(d.UNMASKED_RENDERER_WEBGL), JSON.stringify(window.__escena.renderer.info.render)].join(" "); }));
await b.close();
