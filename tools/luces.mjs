// Compara giros del entorno en un mismo punto de la secuencia.
// node tools/luces.mjs <carpeta> <avance> <giros...>
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
const [carpeta, p, ...giros] = process.argv.slice(2);
mkdirSync(carpeta, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: 800, height: 500 } });
await page.goto(process.env.URL_LAB ?? "http://localhost:4321/laboratorio");
await page.waitForFunction(() => window.__escena);
for (const g of giros) {
  const url = await page.evaluate(([p, g]) => {
    const e = window.__escena;
    e.escena.environmentRotation.y = (g * Math.PI) / 180;
    e.fijar(p / 100);
    const c = document.createElement("canvas"), l = e.renderer.domElement;
    c.width = l.width; c.height = l.height;
    const x = c.getContext("2d");
    x.fillStyle = "#130f0c"; x.fillRect(0, 0, c.width, c.height); x.drawImage(l, 0, 0);
    return c.toDataURL("image/jpeg", 0.9);
  }, [+p, +g]);
  writeFileSync(`${carpeta}/${String(g).padStart(3, "0")}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
await b.close();
