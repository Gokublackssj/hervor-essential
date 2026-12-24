// Prepara los recursos de la escena 3D a partir de los originales de Poly Haven
// (CC0), que se descargan en .recursos/ (ver CREDITS.md):
//   - HDRI: reducido a 512 × 256 y recodificado en RGBE con RLE. La iluminación
//     sale de un mapa prefiltrado, así que 1K no se nota y pesa cinco veces más.
//   - Mesa: color a 1024, normales y rugosidad a 512, en WebP.
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import sharp from "sharp";

const destino = "src/assets/escena";
mkdirSync(destino, { recursive: true });

function leerHdr(ruta) {
  const b = readFileSync(ruta);
  let i = 0;
  const linea = () => {
    let s = "";
    while (b[i] !== 10) s += String.fromCharCode(b[i++]);
    i++;
    return s;
  };
  while (linea() !== "");
  const [, alto, , ancho] = linea().split(" ").map((v, k) => (k % 2 ? Number(v) : v));
  const datos = new Float32Array(ancho * alto * 3);
  const fila = new Uint8Array(ancho * 4);
  for (let y = 0; y < alto; y++) {
    i += 4; // cabecera RLE nueva: 2, 2, ancho
    for (let c = 0; c < 4; c++) {
      let x = 0;
      while (x < ancho) {
        const n = b[i++];
        if (n > 128) {
          fila.fill(0, 0, 0);
          const v = b[i++];
          for (let k = 0; k < n - 128; k++) fila[(x++) * 4 + c] = v;
        } else for (let k = 0; k < n; k++) fila[(x++) * 4 + c] = b[i++];
      }
    }
    for (let x = 0; x < ancho; x++) {
      const e = fila[x * 4 + 3];
      const f = e ? 2 ** (e - 136) : 0;
      for (let c = 0; c < 3; c++) datos[(y * ancho + x) * 3 + c] = fila[x * 4 + c] * f;
    }
  }
  return { ancho, alto, datos };
}

function reducir({ ancho, alto, datos }, w, h) {
  const fx = ancho / w, fy = alto / h;
  const sal = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let j = 0; j < fy; j++) for (let k = 0; k < fx; k++) s += datos[((y * fy + j) * ancho + x * fx + k) * 3 + c];
        sal[(y * w + x) * 3 + c] = s / (fx * fy);
      }
  return { ancho: w, alto: h, datos: sal };
}

function escribirHdr(ruta, { ancho, alto, datos }) {
  const partes = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${alto} +X ${ancho}\n`)];
  for (let y = 0; y < alto; y++) {
    const canales = [0, 1, 2, 3].map(() => new Uint8Array(ancho));
    for (let x = 0; x < ancho; x++) {
      const p = (y * ancho + x) * 3;
      const m = Math.max(datos[p], datos[p + 1], datos[p + 2]);
      if (m < 1e-32) continue;
      const e = Math.ceil(Math.log2(m) + 1e-9);
      const f = 256 / 2 ** e;
      for (let c = 0; c < 3; c++) canales[c][x] = Math.min(255, datos[p + c] * f);
      canales[3][x] = e + 128;
    }
    partes.push(Buffer.from([2, 2, ancho >> 8, ancho & 255]));
    for (const c of canales) {
      const o = [];
      let x = 0;
      while (x < ancho) {
        let n = 1;
        while (x + n < ancho && n < 127 && c[x + n] === c[x]) n++;
        if (n > 2) { o.push(128 + n, c[x]); x += n; continue; }
        const ini = x;
        while (x < ancho && x - ini < 128 && !(x + 2 < ancho && c[x] === c[x + 1] && c[x] === c[x + 2])) x++;
        o.push(x - ini, ...c.subarray(ini, x));
      }
      partes.push(Buffer.from(o));
    }
  }
  writeFileSync(ruta, Buffer.concat(partes));
}

/** El estudio original tiene paredes blancas, que aplanan la cerámica sobre un
 *  fondo oscuro: se bajan las paredes, se conservan los focos y se entibia. */
function estudioOscuro(h) {
  const { datos } = h;
  for (let i = 0; i < datos.length; i += 3) {
    const l = 0.2126 * datos[i] + 0.7152 * datos[i + 1] + 0.0722 * datos[i + 2];
    const t = Math.min(1, Math.max(0, (l - 0.55) / 2.2));
    const k = 0.3 + 0.9 * t * t * (3 - 2 * t);
    datos[i] *= k * 1.08;
    datos[i + 1] *= k * 0.96;
    datos[i + 2] *= k * 0.8;
  }
  return h;
}

for (const n of process.argv[2] ? process.argv[2].split(",") : ["studio_small_08"])
  escribirHdr(`${destino}/${n}.hdr`, estudioOscuro(reducir(leerHdr(`.recursos/hdr/${n}.hdr`), 512, 256)));

const tex = ".recursos/tex";
await sharp(`${tex}/mesa_diff.jpg`).resize(1024).webp({ quality: 74 }).toFile(`${destino}/mesa-color.webp`);
await sharp(`${tex}/mesa_nor_gl.jpg`).resize(512).webp({ quality: 82 }).toFile(`${destino}/mesa-normal.webp`);
await sharp(`${tex}/mesa_arm.jpg`).resize(512).webp({ quality: 76 }).toFile(`${destino}/mesa-arm.webp`);
for (const f of ["studio_small_08.hdr", "mesa-color.webp", "mesa-normal.webp", "mesa-arm.webp"]) console.log(f, Math.round(statSync(`${destino}/${f}`).size / 1024), "KB");
