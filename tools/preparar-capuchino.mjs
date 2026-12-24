// Texturas del café, a partir de las referencias de Codex:
//   rosetta.webp   el café visto desde arriba, llevado al disco unidad
//   burbujas.webp  microburbujas: normal en RG, anillo oscuro en B (se repite)
// node tools/preparar-capuchino.mjs src/assets/fotos/nuevas
import sharp from "sharp";
const refs = process.argv[2];
const destino = "src/assets/escena";
let semilla = 11;
const azar = () => ((semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0) / 4294967296);
const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---- Rosetta: el centro y los radios vienen de LEEME.md */
{
  const L = 1024, CX = 534, CY = 596, RX = 432, RY = 451;
  const { data, info } = await sharp(`${refs}/capuchino-3d/cenital.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const lee = (x, y, c) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0, p = (i, j) => data[(j * info.width + i) * 3 + c];
    return (p(x0, y0) * (1 - u) + p(x0 + 1, y0) * u) * (1 - v) + (p(x0, y0 + 1) * (1 - u) + p(x0 + 1, y0 + 1) * u) * v;
  };
  const sale = Buffer.alloc(L * L * 3);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    let x = ((i + 0.5) / L) * 2 - 1, y = 1 - ((j + 0.5) / L) * 2;
    const r = Math.hypot(x, y);
    if (r > 0.985) { x *= 0.985 / r; y *= 0.985 / r; } // fuera del disco se prolonga el borde
    for (let c = 0; c < 3; c++) sale[(j * L + i) * 3 + c] = lee(CX + RX * x, CY - RY * y, c);
  }
  console.log("rosetta", (await sharp(sale, { raw: { width: L, height: L, channels: 3 } }).sharpen({ sigma: 0.8, m1: 0.4, m2: 1.2 }).webp({ quality: 84, smartSubsample: true, effort: 6 }).toFile(`${destino}/rosetta.webp`)).size);
}

/* ---- Microburbujas: cúpulas de tamaños mezclados, sin solaparse */
{
  const L = 256, alto = new Float32Array(L * L), aro = new Float32Array(L * L), puestas = [];
  const dist = (a, b) => { const d = Math.abs(a - b); return Math.min(d, L - d); };
  for (let k = 0; k < 9000; k++) {
    const r = 1.3 + 8.2 * azar() ** 5, x = azar() * L, y = azar() * L;
    if (puestas.some((b) => Math.hypot(dist(b.x, x), dist(b.y, y)) < (b.r + r) * 0.94)) continue;
    puestas.push({ x, y, r });
    const m = Math.ceil(r + 2);
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const px = (Math.floor(x) + i + L) % L, py = (Math.floor(y) + j + L) % L;
      const d = Math.hypot(dist(px + 0.5, x), dist(py + 0.5, y)) / r;
      const n = py * L + px;
      if (d < 1) alto[n] = Math.max(alto[n], Math.sqrt(1 - d * d) * r);
      aro[n] = Math.max(aro[n], Math.exp(-(((d - 0.9) / 0.2) ** 2)) * limitar(r / 3.2, 0.35, 1));
    }
  }
  const h = (x, y) => alto[((y + L) % L) * L + ((x + L) % L)];
  const sale = Buffer.alloc(L * L * 3);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 0.5, dy = (h(x, y + 1) - h(x, y - 1)) * 0.5, n = 1 / Math.hypot(dx, dy, 1), i = (y * L + x) * 3;
    sale[i] = 127.5 - dx * n * 127.5; sale[i + 1] = 127.5 + dy * n * 127.5; sale[i + 2] = aro[y * L + x] * 255;
  }
  console.log("burbujas", puestas.length, (await sharp(sale, { raw: { width: L, height: L, channels: 3 } }).webp({ nearLossless: true, quality: 40, effort: 6 }).toFile(`${destino}/burbujas.webp`)).size);
}
