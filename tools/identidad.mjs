// El material gráfico de la marca: las curvas de nivel del Cerro Rico (que aquí
// son también las ondas del café), el papel, el kraft, la mesa de la carta y el
// grano de película. Todo queda en imágenes pequeñas y quietas (src/assets/marca).
//   node tools/identidad.mjs            (lee .recursos/v4, ver CREDITS.md)
//
// - Relieve: SRTM (USGS), teselas «terrarium» 13/2597-2601/4550-4553.
// - Papel y kraft: Paper001 y Paper004 de ambientCG (CC0).
// - Mesa: Dark Wood de Poly Haven (CC0).
import sharp from "sharp";
import { mkdirSync } from "node:fs";
const de = ".recursos/v4";
const a = "src/assets/marca";
mkdirSync(a, { recursive: true });
const solo = process.argv.slice(2);
const toca = (n) => !solo.length || solo.includes(n);
const limitar = (x, i = 0, f = 1) => Math.min(f, Math.max(i, x));
const suave = (i, f, x) => ((x = limitar((x - i) / (f - i))), x * x * (3 - 2 * x));
// Aleatorio repetible: la misma orden da siempre el mismo archivo.
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647), semilla / 2147483647);
const normal = () => Math.sqrt(-2 * Math.log(azar() + 1e-9)) * Math.cos(2 * Math.PI * azar());
const crudo = async (ruta, w, h) => (await sharp(ruta).resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer());
const guardar = async (buf, w, h, canales, nombre, op) => console.log(nombre, Math.round((await sharp(buf, { raw: { width: w, height: h, channels: canales } }).webp({ effort: 6, ...op }).toFile(`${a}/${nombre}.webp`)).size / 1024), "KB");

/* ------------------------------------------------ Las curvas de nivel */
async function curvas() {
  const W = 1280, H = 1024, alt = new Float32Array(W * H);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 5; i++) {
      const d = await crudo(`${de}/relieve/${j}-${i}.png`, 256, 256);
      for (let k = 0; k < 65536; k++) alt[(j * 256 + ((k / 256) | 0)) * W + i * 256 + (k % 256)] = d[k * 3] * 256 + d[k * 3 + 1] + d[k * 3 + 2] / 256 - 32768;
    }
  // Un recorte con la cima en el centro, suavizado: interesa la forma, no el ruido.
  const [cx, cy, L] = [723, 366, 400];
  let r = new Float32Array(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) r[y * L + x] = alt[limitar(cy - L / 2 + y, 0, H - 1) * W + limitar(cx - L / 2 + x, 0, W - 1)];
  for (let v = 0; v < 5; v++)
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const s = new Float32Array(L * L);
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        let t = 0;
        for (let k = -2; k <= 2; k++) t += r[limitar(y + k * dy, 0, L - 1) * L + limitar(x + k * dx, 0, L - 1)];
        s[y * L + x] = t / 5;
      }
      r = s;
    }
  // Marching squares: los tramos de cada celda, unidos por sus extremos.
  const trazos = [];
  for (let n = 4000; n < 4780; n += 40) {
    const sig = new Map();
    const v = (x, y) => r[y * L + x];
    for (let y = 0; y < L - 1; y++) for (let x = 0; x < L - 1; x++) {
      const e = [v(x, y), v(x + 1, y), v(x + 1, y + 1), v(x, y + 1)].map((q) => q - n);
      const c = [];
      [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([p, q], lado) => {
        if (e[p] > 0 === e[q] > 0) return;
        const t = e[p] / (e[p] - e[q]);
        c.push([[x + t, y], [x + 1, y + t], [x + 1 - t, y + 1], [x, y + 1 - t]][lado]);
      });
      for (let k = 0; k + 1 < c.length; k += 2) {
        const [p, q] = [c[k], c[k + 1]].map((z) => z.map((m) => m.toFixed(3)).join());
        (sig.get(p) ?? sig.set(p, []).get(p)).push(q);
        (sig.get(q) ?? sig.set(q, []).get(q)).push(p);
      }
    }
    while (sig.size) {
      const inicio = [...sig].find(([, s]) => s.length === 1)?.[0] ?? sig.keys().next().value;
      const linea = [inicio];
      for (let p = inicio; ; ) {
        const s = sig.get(p), q = s?.pop();
        if (s && !s.length) sig.delete(p);
        if (!q) break;
        const vq = sig.get(q);
        if (vq) { vq.splice(vq.indexOf(p), 1); if (!vq.length) sig.delete(q); }
        linea.push((p = q));
      }
      const cerrada = linea[0] === linea.at(-1);
      if (cerrada) linea.pop();
      if (linea.length > 26) trazos.push({ n, cerrada, p: linea.filter((_, i) => i % 3 === 0 || (!cerrada && i === linea.length - 1)).map((z) => z.split(",").map(Number)) });
    }
  }
  const T = 1800, k = T / L;
  const d = trazos.map(({ n, p, cerrada }) => {
    const q = p.map(([x, y]) => [x * k, y * k]);
    // Una curva cerrada empieza a mitad de un tramo, para que no se note dónde.
    if (cerrada) q.unshift(q[0].map((m, i) => (m + q.at(-1)[i]) / 2)), q.push(q[0]);
    let s = `M${q[0].map((m) => m.toFixed(1))}`;
    for (let i = 1; i < q.length - 1; i++) if (cerrada && i === q.length - 2) s += `Q${q[i].map((m) => m.toFixed(1))} ${q[0].map((m) => m.toFixed(1))}`;
    else s += `Q${q[i].map((m) => m.toFixed(1))} ${((q[i][0] + q[i + 1][0]) / 2).toFixed(1)} ${((q[i][1] + q[i + 1][1]) / 2).toFixed(1)}`;
    return `<path d="${s}" stroke-width="${n % 200 ? 2.4 : 4.9}"/>`;
  });
  for (const [nombre, color] of [["cerro-claro", "#f2b85b"], ["cerro-oscuro", "#7a4a20"]]) {
    // Se disuelven hacia el borde: nunca se ve dónde acaba la imagen.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}"><defs><radialGradient id="g"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="m"><rect width="${T}" height="${T}" fill="url(#g)"/></mask></defs><g mask="url(#m)" fill="none" stroke="${color}" stroke-linejoin="round">${d.join("")}</g></svg>`;
    const s = await sharp(Buffer.from(svg)).webp({ quality: 10, alphaQuality: 38, effort: 6 }).toFile(`${a}/${nombre}.webp`);
    console.log(nombre, Math.round(s.size / 1024), "KB");
  }
}

/* ------------------------------------------------ Papel, kraft y grano */
async function papeles() {
  // Más grandes que en la página (base.css), para que se vean nítidos en pantallas
  // densas; sin pasar de 512, donde Chrome los pinta de otra forma y se detiene.
  const L = 504;
  for (const [nombre, ruta, base, fuerza, tam] of [
    ["papel", "papel1/Displacement.jpg", [247, 234, 215], 0.26, [1024, 600]],
    ["kraft", "papel4/Color.jpg", [201, 158, 104], 0.7, [1024, 1024]],
  ]) {
    const [w, h] = tam;
    const grande = await crudo(`${de}/${ruta}`, w, h);
    const LL = Math.min(L, h - 65, w - 65);
    const s = baldosa(grande, w, LL);
    const media = [0, 1, 2].map((c) => { let t = 0; for (let i = c; i < s.length; i += 3) t += s[i]; return t / (LL * LL); });
    const sal = Buffer.alloc(LL * LL * 3);
    for (let i = 0; i < LL * LL; i++) for (let c = 0; c < 3; c++) sal[i * 3 + c] = limitar(base[c] + (s[i * 3 + c] - media[c]) * fuerza + normal() * 1.4, 0, 255);
    await guardar(sal, LL, LL, 3, nombre, { quality: 62 });
  }
}
/** Una baldosa que repite sin costura: los primeros 64 px se funden con los que
 *  siguen al borde contrario. */
function baldosa(d, w, L) {
  const B = 64, s = new Float32Array(L * L * 3);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) for (let c = 0; c < 3; c++) {
    const p = (u, v) => d[(v * w + u) * 3 + c];
    const mx = suave(0, B, x), my = suave(0, B, y);
    const fila = (v) => p(x, v) * mx + p(Math.min(w - 1, x + L), v) * (1 - mx);
    s[(y * L + x) * 3 + c] = fila(y) * my + (y < B ? fila(y + L) : 0) * (1 - my);
  }
  return s;
}
async function grano() {
  const L = 160, s = Buffer.alloc(L * L * 4);
  for (let i = 0; i < L * L; i++) {
    const v = normal();
    s.set(v > 0 ? [255, 226, 186, limitar(v * 9, 0, 34)] : [6, 3, 1, limitar(-v * 16, 0, 60)], i * 4);
  }
  await guardar(s, L, L, 4, "grano", { quality: 10, alphaQuality: 40 });
}

/* ------------------------------------------------ La mesa de la carta */
// Un tablero visto desde 23° de altura, como las fotos de los productos: el
// fondo de la mesa arriba, un foco cálido donde se apoya el producto y la
// penumbra alrededor. Donde da la luz es algo transparente: deja pasar el color
// de cada producto.
async function mesa() {
  const W = 2560, H = 854, N = 2048, m = await crudo(`${de}/madera/diff-2k.jpg`, N, N);
  const s = Buffer.alloc(W * H * 4);
  const canto = 8;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Más cerca de la cámara, las vetas se separan.
    const f = 1 + 0.55 * (y / H), u = ((x - W / 2) / f) * 1.08 + W, v = (y / 0.39 / f) * 0.93;
    const p = [0, 1, 2].map((c) => {
      const x0 = Math.floor(u) % N, y0 = Math.floor(v) % N, tx = u % 1, ty = v % 1;
      const q = (i, j) => m[(((y0 + j) % N) * N + ((x0 + i) % N)) * 3 + c];
      return (q(0, 0) * (1 - tx) + q(1, 0) * tx) * (1 - ty) + (q(0, 1) * (1 - tx) + q(1, 1) * tx) * ty;
    });
    const dx = (x / W - 0.5) / 0.3, dy = (y / H - 0.27) / 0.34;
    const luz = Math.exp(-(dx * dx + dy * dy) * 0.9);
    const brillo = Math.exp(-((x / W - 0.43) ** 2 / 0.012 + (y / H - 0.1) ** 2 / 0.006)) * 0.32;
    const borde = y < canto ? 0.5 + 0.9 * (y / canto) : 1;
    const e = (0.2 + 0.98 * luz + brillo) * borde;
    const i = (y * W + x) * 4;
    const gris = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2];
    for (let c = 0; c < 3; c++) p[c] += (gris * [1.24, 0.98, 0.72][c] - p[c]) * 0.42; // menos rojiza, más espresso
    s[i] = limitar(p[0] * e * 1.02 + brillo * 46 + normal() * 1.5, 0, 255);
    s[i + 1] = limitar(p[1] * e * 0.94 + brillo * 28 + normal() * 1.5, 0, 255);
    s[i + 2] = limitar(p[2] * e * 0.8 + brillo * 14 + normal() * 1.5, 0, 255);
    const lados = suave(0, 0.2, x / W) * suave(1, 0.8, x / W);
    s[i + 3] = 255 * limitar(y / 1.5) * (0.25 + 0.75 * lados) * suave(1, 0.52, y / H) * (1 - 0.16 * luz);
  }
  await guardar(s, W, H, 4, "mesa", { quality: 68, alphaQuality: 100, smartSubsample: true });
}

/* ------------------------------------------------ La sombra de contacto */
// Medida en anchos de la base del producto: 2,25 de ancho y 0,95 de alto, con el
// centro al 40 %. Un núcleo casi negro justo donde apoya, una penumbra que la
// rodea y la sombra que se alarga a la derecha: la luz viene de la izquierda.
async function sombra() {
  const W = 288, H = 122, s = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const x = ((i % W) / W - 0.4) * 2.25, y = (Math.floor(i / W) / H - 0.5) * 0.95;
    const nucleo = 0.96 * suave(1.34, 0.9, Math.hypot(x / 0.5, y / 0.195));
    const penumbra = 0.62 * suave(1, 0.15, Math.hypot((x - 0.06) / 0.88, y / 0.44));
    const larga = 0.5 * suave(1, 0.1, Math.hypot((x - 0.42) / 0.88, (y + 0.03) / 0.3));
    s.set([10, 5, 2, Math.round(255 * (1 - (1 - nucleo) * (1 - penumbra) * (1 - larga)))], i * 4);
  }
  await guardar(s, W, H, 4, "sombra", { quality: 40, alphaQuality: 100 });
}

/** El cerco que deja en la mesa el producto elegido. */
async function cerco() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="216" height="84"><ellipse cx="108" cy="42" rx="105" ry="39" fill="none" stroke="#f2b85b" stroke-width="6"/></svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 90 }).toFile("src/assets/marca/cerco.webp");
}

/* ------------------------------------------------ Las fotos, viradas */
// Las fotografías antiguas tiraban a azul y a verde; las de los productos son
// cálidas. Un virado como los de laboratorio: lo frío pasa a la escala de la
// marca (espresso, tueste, vainilla) y lo que ya era cálido casi no se toca. Los
// originales siguen en src/assets/fotos.
const ESCALA = [[0, [15, 8, 5]], [0.28, [74, 42, 24]], [0.6, [176, 124, 78]], [1, [250, 238, 219]]];
const TONO = Array.from({ length: 256 }, (_, i) => {
  const t = i / 255, k = Math.max(1, ESCALA.findIndex(([p]) => p >= t));
  const [[p0, c0], [p1, c1]] = [ESCALA[k - 1], ESCALA[k]];
  return c0.map((c, j) => c + ((c1[j] - c) * (t - p0)) / (p1 - p0));
});
/** gama: más de 1 aclara. calido: cuánto se vira lo que ya es cálido. */
const FOTOS = {
  casa: { gama: 1.2, calido: 0.62 }, hero: { gama: 1.05 }, visita: { gama: 1.22, calido: 0.6 },
  "historia-grano": { gama: 1.12 }, "historia-oficio": { gama: 1.18 },
  "galeria-vapor": {}, "galeria-dos": {}, "galeria-chemex": { gama: 1.08 }, "galeria-saco": { gama: 1.1 },
  "menu-espresso": {}, "menu-leche": {}, "menu-filtrado": {}, "menu-reposteria": {},
};
async function fotos() {
  mkdirSync("src/assets/fotos/viradas", { recursive: true });
  for (const [nombre, { gama = 1, calido = 0.22 }] of Object.entries(FOTOS)) {
    const { data: d, info } = await sharp(`src/assets/fotos/${nombre}.jpg`).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const curva = Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / gama));
    for (let i = 0; i < d.length; i += 3) {
      const [r, g, b] = [curva[d[i]], curva[d[i + 1]], curva[d[i + 2]]];
      const t = TONO[Math.round(0.3 * r + 0.59 * g + 0.11 * b)];
      // Calor del píxel: el rojo tiene que dominar al azul y también al verde.
      const M = Math.max(r, g, b) + 12;
      const calor = Math.min((r - b) / M, ((r - g) / M) * 2.4 + 0.06);
      const k = calido + (0.94 - calido) * suave(0.34, 0.04, calor);
      d[i] = r + (t[0] - r) * k;
      d[i + 1] = g + (t[1] - g) * k;
      d[i + 2] = b + (t[2] - b) * k;
    }
    const s = await sharp(d, { raw: { width: info.width, height: info.height, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true }).toFile(`src/assets/fotos/viradas/${nombre}.jpg`);
    console.log("virada", nombre, info.width, Math.round(s.size / 1024), "KB");
  }
}

if (toca("curvas")) await curvas();
if (toca("papeles")) await papeles();
if (toca("grano")) await grano();
if (toca("mesa")) await mesa();
if (toca("sombra")) await sombra();
if (toca("cerco")) await cerco();
if (toca("fotos")) await fotos();
