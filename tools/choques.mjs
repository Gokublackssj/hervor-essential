// Recorre la secuencia y avisa si una jarra atraviesa la taza, el plato o el café.
import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: 320, height: 200 } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.goto(process.env.URL_LAB ?? "http://localhost:4321/laboratorio");
await page.waitForFunction(() => window.__escena);
console.log(await page.evaluate(() => {
  const e = window.__escena, sal = [];
  for (let p = 10; p <= 100; p += 0.5) {
    e.fijar(p / 100);
    for (const [n, j] of Object.entries(e.jarras)) {
      if (!j.grupo.visible) continue;
      let pared = 0, liquido = 0, plato = 0;
      const ySup = e.superficie.getWorldPosition(j.labio.clone()).y;
      j.cuerpo.traverse((o) => {
        const a = o.geometry?.attributes.position;
        if (!a || a.count < 100) return;
        const v = j.labio.clone();
        for (let i = 0; i < a.count; i += 3) {
          v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
          const r = Math.hypot(v.x, v.z);
          if (r > 4.35 && r < 4.85 && v.y < 6.85 && v.y > 1.5) pared = Math.max(pared, 6.85 - v.y);
          if (r <= 4.35 && v.y < ySup) liquido = Math.max(liquido, ySup - v.y);
          if (r < 7.9 && v.y < 1.8) plato = Math.max(plato, 1.8 - v.y);
        }
      });
      if (pared > 0.05 || liquido > 0.05 || plato > 0.05) sal.push(`${p} ${n} pared ${pared.toFixed(2)} líquido ${liquido.toFixed(2)} plato ${plato.toFixed(2)}`);
    }
  }
  return sal.length ? sal.join("\n") : "sin choques";
}));
await b.close();
