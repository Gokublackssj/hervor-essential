// Mide la fluidez de la página compilada, con la GPU del equipo: recorre la
// portada y el resto con el scroll y cuenta los fotogramas reales.
// npm run build && npm run preview -- --port 4322
// node tools/fps.mjs 1440x900 [1920x1080@1.25 ...]   (VENTANA=1: con ventana)
import { chromium } from "@playwright/test";
const URL_PAGINA = process.env.URL_PAGINA ?? "http://127.0.0.1:4322/";
const b = await chromium.launch({ channel: "chrome", headless: !process.env.VENTANA, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const caso of process.argv.slice(2)) {
  const [tam, dpr = "1"] = caso.split("@");
  const [width, height] = tam.split("x").map(Number);
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: Number(dpr) });
  const page = await ctx.newPage();
  let bytes = 0;
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  const t0 = Date.now();
  await page.goto(URL_PAGINA);
  await page.waitForSelector("[data-escena-lista]", { timeout: 30000 });
  const lista = Date.now() - t0;
  await page.waitForTimeout(2500);
  const inicial = bytes;
  const r = await page.evaluate(async () => {
    const seccion = document.querySelector("[data-escena]");
    const hero = seccion.offsetHeight - 2 * innerHeight;
    const total = document.documentElement.scrollHeight - innerHeight;
    const recorrer = (de, a, ms) =>
      new Promise((fin) => {
        const dt = [];
        let previo = 0, inicio = 0;
        const paso = (t) => {
          inicio ||= t;
          if (previo) dt.push(t - previo);
          previo = t;
          const p = Math.min(1, (t - inicio) / ms);
          scrollTo({ top: de + (a - de) * p, behavior: "instant" });
          if (p < 1) requestAnimationFrame(paso);
          else {
            dt.sort((x, y) => x - y);
            const suma = dt.reduce((x, y) => x + y, 0);
            fin({ media: +(1000 / (suma / dt.length)).toFixed(1), p95: +dt[Math.floor(dt.length * 0.95)].toFixed(1), peor: +dt.at(-1).toFixed(0) });
          }
        };
        requestAnimationFrame(paso);
      });
    const tramo = async (nombre, de, a, ms) => [nombre, await recorrer(hero * de, hero * a, ms)];
    const salida = Object.fromEntries([await tramo("presentación", 0, 0.17, 2000), await tramo("café", 0.17, 0.45, 2500), await tramo("leche y dibujo", 0.45, 0.89, 3500), await tramo("final", 0.89, 1, 1500), await tramo("hacia atrás", 1, 0, 3500)]);
    const lienzo = document.querySelector("[data-escena-lienzo]");
    salida.lienzo = `${lienzo.width}×${lienzo.height}`;
    salida.secciones = await recorrer(hero, total, 5000);
    return salida;
  });
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  console.log(`\n${caso}: escena lista en ${lista} ms, ${(inicial / 1024).toFixed(0)} KB al abrir, ${(bytes / 1024).toFixed(0)} KB en total, montón JS ${(usedSize / 1048576).toFixed(0)} MB`);
  for (const [n, v] of Object.entries(r)) console.log(" ", n.padEnd(16), typeof v === "string" ? v : `${v.media} fps · p95 ${v.p95} ms · peor ${v.peor} ms`);
  await ctx.close();
}
await b.close();
