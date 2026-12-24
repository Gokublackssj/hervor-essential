// Genera, a partir de la propia escena, las imágenes que usa la página sin 3D
// (equipos incompatibles, movimiento reducido) y los granos sueltos.
// Necesita npm run dev en marcha. node tools/imagenes-escena.mjs
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { Buffer } from "node:buffer";
import { mkdirSync } from "node:fs";
const destino = "src/assets/escena";
mkdirSync(`${destino}/granos`, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: 1200, height: 1200 } });
await page.goto((process.env.URL_LAB ?? "http://localhost:4321/laboratorio") + "?res=1.6");
await page.waitForFunction(() => window.__escena);
const aBuffer = (u) => Buffer.from(u.split(",")[1], "base64");
// Se escribe todo al final: tocar src/ recarga la página del servidor.
const salidas = [];
const tomas = [
  ["final", 100, { ox: 0, oy: 0, dist: 31, az: 0, el: 87.5 }],
  ["cafe", 34, { ox: 0, oy: 0.06, dist: 42, az: -14, el: 24 }],
  ["leche", 78, { ox: 0, oy: 0.02, dist: 34, az: -46, el: 48 }],
];
for (const [nombre, p, camara] of tomas) {
  const url = await page.evaluate(([p, camara]) => {
    const e = window.__escena;
    e.fijar(p / 100);
    // El mismo momento, con un encuadre propio para una foto fija.
    e.retratar(camara);
    return e.renderer.domElement.toDataURL("image/png");
  }, [p, camara]);
  salidas.push(() => sharp(aBuffer(url)).flatten({ background: "#130f0c" }).resize(1400).jpeg({ quality: 88, mozjpeg: true }).toFile(`${destino}/${nombre}.jpg`));
}
await page.setViewportSize({ width: 320, height: 320 });
await page.waitForTimeout(300);
const giros = [[0.5, 0.4, 0.3], [-1.2, 1.9, 0.6], [1.35, 0.2, -0.7], [3.4, 0.9, 0.4], [0.9, 2.6, 1.2]];
for (const [i, g] of giros.entries()) {
  const url = await page.evaluate((g) => {
    const e = window.__escena, m = e.granos;
    e.escena.children.forEach((o) => (o.visible = o === m || !!o.isLight));
    const M = m.matrix.clone(), E = m.rotation.clone().set(...g);
    m.count = 1;
    M.makeRotationFromEuler(E);
    m.setMatrixAt(0, M);
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = m.receiveShadow = false;
    e.camara.clearViewOffset();
    e.camara.position.set(2, 1.5, 7);
    e.camara.near = 0.1;
    e.camara.fov = 11;
    e.camara.updateProjectionMatrix();
    e.camara.lookAt(0, 0, 0);
    e.renderer.render(e.escena, e.camara);
    return e.renderer.domElement.toDataURL("image/png");
  }, g);
  salidas.push(() => sharp(aBuffer(url)).trim({ threshold: 1 }).resize(220, 220, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82, alphaQuality: 90 }).toFile(`${destino}/granos/grano-${i + 1}.webp`));
}
// Los mismos granos desenfocados, para el primer plano y el fondo.
salidas.push(async () => {
  for (let i = 1; i <= 5; i++)
    for (const [plano, sigma, luz] of [["cerca", 9, 0.7], ["lejos", 11, 0.55]])
      await sharp(`${destino}/granos/grano-${i}.webp`).extend({ top: 55, bottom: 55, left: 55, right: 55, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(sigma).linear([luz, luz, luz, 1], [0, 0, 0, 0]).webp({ quality: 80 }).toFile(`${destino}/granos/grano-${i}-${plano}.webp`);
});
await b.close();
for (const guardar of salidas) await guardar();
