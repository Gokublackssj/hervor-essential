// Guarda como imagen lo que la escena no tiene por qué calcular en cada visita:
// el estudio ya filtrado, la marca de la taza y el primer fotograma, que se ve
// mientras se prepara el 3D (hero.css). Hay que repetirlo si cambian la luz, el
// sello, la taza o el arranque de la coreografía.
// Con npm run dev en marcha: node tools/hornear.mjs
import { chromium } from "@playwright/test";
import { Buffer } from "node:buffer";
import sharp from "sharp";
const destino = "src/assets/escena";
const lab = process.env.URL_LAB ?? "http://localhost:4321/laboratorio";
const aBuffer = (u) => Buffer.from(u.split(",")[1], "base64");
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const abrir = async (consulta) => {
  await page.goto(lab + consulta);
  await page.waitForSelector("html[data-listo]", { timeout: 60000 });
};
// Se escribe todo al final: tocar src/ recarga la página del servidor.
const salidas = [];
await abrir("");
const { imagen, tope } = await page.evaluate(() => window.__horno.entorno());
console.log("luz máxima del entorno:", tope.toFixed(2));
salidas.push(() => sharp(aBuffer(imagen)).removeAlpha().webp({ lossless: true, effort: 6 }).toFile(`${destino}/entorno.webp`));
const sello = await page.evaluate(() => window.__horno.sello());
salidas.push(() => sharp(aBuffer(sello)).webp({ lossless: true, exact: true, effort: 6 }).toFile(`${destino}/sello.webp`));

// El primer fotograma, sin el desplazamiento del encuadre y con aire alrededor:
// la hoja de estilo lo coloca igual que la cámara en cualquier proporción. Las
// medidas van en «unidades» u (las mismas de hero.css).
const portadas = [
  { nombre: "portada", ventana: [1440, 900], u: 900, encuadre: [1.6, 1], hoja: [2.4, 1.6] },
  { nombre: "portada-vertical", ventana: [390, 844], u: 975, encuadre: [0.6, 0.6 * (844 / 390)], hoja: [1.25, 2] },
];
for (const { nombre, ventana, u, encuadre, hoja } of portadas) {
  await page.setViewportSize({ width: ventana[0], height: ventana[1] });
  await abrir("?entorno=vivo");
  const url = await page.evaluate(([u, encuadre, hoja]) => {
    const e = window.__escena;
    e.fijar(0, 0);
    const [w, h, W, H] = [...encuadre, ...hoja].map((x) => Math.round(x * u));
    e.renderer.setSize(W, H, false);
    e.camara.aspect = w / h;
    e.camara.setViewOffset(w, h, (w - W) / 2, (h - H) / 2, W, H);
    e.renderer.render(e.escena, e.camara);
    return e.renderer.domElement.toDataURL("image/png");
  }, [u, encuadre, hoja]);
  salidas.push(() => sharp(aBuffer(url)).webp({ quality: 84, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile(`${destino}/${nombre}.webp`));
}
await b.close();
for (const guardar of salidas) console.log(JSON.stringify(await guardar(), ["width", "height", "size"]));
