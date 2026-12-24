// Mide lo que nota quien visita la página compilada, con la GPU del equipo:
// arranque en frío, fluidez de las secciones en la primera y la segunda visita,
// y respuesta de la carta. Cada visita usa el mismo perfil de Chrome, que
// empieza vacío (sin caché de red ni de sombreadores).
// node tools/medir.mjs [url] [ancho x alto] [red]    red: "10" = 10 Mb/s y 40 ms
import { chromium } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const [url = "http://127.0.0.1:4322/", tam = "1440x900", red = ""] = process.argv.slice(2);
const [width, height] = tam.split("x").map(Number);
const perfil = mkdtempSync(join(tmpdir(), "hervor-medir-"));
const movil = width < 700;
const abrir = async () => {
  const c = await chromium.launchPersistentContext(perfil, { channel: "chrome", headless: true, viewport: { width, height }, isMobile: movil, hasTouch: movil, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const p = c.pages()[0];
  const cdp = await c.newCDPSession(p);
  await cdp.send("Network.enable");
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  if (red) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: (red * 1e6) / 8, uploadThroughput: 5e5 });
  await p.addInitScript(() => {
    window.__m = { largas: [], lcp: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__m.largas.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.lcp = Math.round(e.startTime)))).observe({ type: "largest-contentful-paint", buffered: true });
    const mira = () => {
      if (document.querySelector("[data-escena-lista]")) window.__m.lista = Math.round(performance.now());
      else requestAnimationFrame(mira);
    };
    mira();
  });
  await p.goto(url);
  await p.waitForFunction(() => window.__m.lista, null, { timeout: 30000 });
  const m = await p.evaluate(() => ({ ...window.__m, fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0) }));
  await p.waitForTimeout(3000);
  return { c, p, m, kb: () => Math.round(bytes / 1024) };
};
/** Recorre de la portada al final y cuenta fotogramas por sección. */
const recorrer = (p, ms, desde = "secciones") =>
  p.evaluate(
    async ([ms, desde]) => {
      const s = document.querySelector("[data-escena]");
      const hero = s.offsetHeight - 2 * innerHeight;
      const de = desde === "hero" ? 0 : hero;
      const a = desde === "hero" ? hero : document.documentElement.scrollHeight - innerHeight;
      const zonas = [["casa", ".casa"], ["borde claro", ".casa-interior"], ["carta", ".carta"], ["banda", ".banda"], ["historia", ".historia"], ["galería", ".galeria"], ["visítanos", ".visitanos"], ["pie", ".pie"]].map(([n, q]) => [n, document.querySelector(q).getBoundingClientRect().top + scrollY - innerHeight]);
      const dt = [];
      let previo = 0, inicio = 0;
      await new Promise((fin) => {
        const paso = (t) => {
          inicio ||= t;
          if (previo) dt.push([t - previo, scrollY]);
          previo = t;
          const k = Math.min(1, (t - inicio) / ms);
          scrollTo({ top: de + (a - de) * k, behavior: "instant" });
          k < 1 ? requestAnimationFrame(paso) : fin();
        };
        requestAnimationFrame(paso);
      });
      const res = (l) => {
        const o = l.map((x) => x[0]).sort((x, y) => x - y);
        return `${(1000 / (o.reduce((x, y) => x + y, 0) / o.length)).toFixed(1).padStart(5)} fps · p95 ${o[Math.floor(o.length * 0.95)].toFixed(0).padStart(3)} · peor ${o.at(-1).toFixed(0).padStart(3)} · >50 ms: ${o.filter((x) => x > 50).length}`;
      };
      const r = { total: res(dt) };
      if (desde !== "hero") zonas.forEach(([n, y], i) => { const l = dt.filter(([, s]) => s >= y && s < (zonas[i + 1]?.[1] ?? 1e9)); if (l.length > 2) r[n] = res(l); });
      return r;
    },
    [ms, desde],
  );
const ver = (t, r) => { console.log(`  ${t}: ${r.total}`); for (const [k, v] of Object.entries(r)) if (k !== "total") console.log(`      ${k.padEnd(12)} ${v}`); };
/** Del clic al primer cambio visible en el escenario, y fluidez mientras cambia. */
const elegir = (p, veces, cada) =>
  p.evaluate(
    async ([veces, cada]) => {
      const centro = document.querySelector("[data-cartel-centro]"), nombre = document.querySelector("[data-cartel-nombre]");
      const sig = document.querySelector('[data-cartel-paso="1"]');
      const dt = [], resp = [];
      let previo = 0, sigue = true;
      const bucle = (t) => { if (previo) dt.push(t - previo); previo = t; if (sigue) requestAnimationFrame(bucle); };
      requestAnimationFrame(bucle);
      for (let i = 0; i < veces; i++) {
        const t0 = performance.now();
        const cambio = new Promise((ok) => {
          const mo = new MutationObserver(() => { mo.disconnect(); requestAnimationFrame(() => ok(performance.now() - t0)); });
          mo.observe(centro, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "src", "srcset"] });
          mo.observe(nombre, { childList: true, subtree: true, attributes: true });
          setTimeout(() => ok(999), 999);
        });
        sig.click();
        const quieto = performance.now() - t0;
        resp.push([await cambio, quieto]);
        await new Promise((r) => setTimeout(r, Math.max(0, cada - (performance.now() - t0))));
      }
      await new Promise((r) => setTimeout(r, 1400));
      sigue = false;
      dt.sort((a, b) => a - b);
      return `respuesta ${resp.map((r) => Math.round(r[0])).join("/")} ms · clic ocupa ${Math.max(...resp.map((r) => r[1])).toFixed(0)} ms · ${(1000 / (dt.reduce((a, b) => a + b, 0) / dt.length)).toFixed(0)} fps, peor ${dt.at(-1).toFixed(0)} ms · platos al final ${document.querySelectorAll("[data-cartel-plato]").length} · ${nombre.textContent.trim()}`;
    },
    [veces, cada],
  );
const largas = (m) => `${m.largas.filter((l) => l[0] < m.lista + 500).map((l) => l[1]).join("+") || 0} ms`;

console.log(`${url} ${tam}${red ? ` red ${red} Mb/s` : ""}`);
let v = await abrir();
console.log(`  arranque frío: pinta ${v.m.fcp} ms · LCP ${v.m.lcp} ms · escena 3D ${v.m.lista} ms · bloqueos ${largas(v.m)} · ${v.kb()} KB`);
if (!red) {
  ver("primera visita, rápido", await recorrer(v.p, 5000));
  await v.p.evaluate(() => scrollTo({ top: document.querySelector("[data-cartel-escenario]").getBoundingClientRect().top + scrollY - 160, behavior: "instant" }));
  await v.p.waitForTimeout(1200);
  console.log("  carta, de uno en uno:", await elegir(v.p, 3, 1500));
  console.log("  carta, seguido:      ", await elegir(v.p, 6, 130));
  console.log(`  peso total ${v.kb()} KB`);
}
await v.c.close();
if (!red) {
  v = await abrir();
  console.log(`  segunda visita: pinta ${v.m.fcp} ms · escena 3D ${v.m.lista} ms · bloqueos ${largas(v.m)}`);
  ver("portada 3D", await recorrer(v.p, 9000, "hero"));
  ver("secciones, lento", await recorrer(v.p, 12000));
  await v.c.close();
}
rmSync(perfil, { recursive: true, force: true });
