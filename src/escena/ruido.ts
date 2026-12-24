// Ruido barato en GLSL, compartido por los materiales.
import { Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat } from "three";

/** El mismo tipo de ruido, horneado: r es el valor y gba su pendiente. Una
 *  lectura de textura sustituye a ocho hashes (o a treinta y dos cuando hace
 *  falta la pendiente), y lo que se ahorra se gasta en resolución. */
const CELDAS = 16;
export function crearRuido3D() {
  const n = CELDAS * 4;
  const azares = new Float32Array(CELDAS ** 3);
  let semilla = 7;
  for (let i = 0; i < azares.length; i++) {
    semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0;
    azares[i] = semilla / 4294967296;
  }
  const curva = [0, 1, 2, 3].map((k) => (k / 4) ** 2 * (3 - k / 2));
  const valor = new Float32Array(n ** 3);
  const datos = new Uint8Array(n ** 3 * 4);
  // Bucles planos: son 262.144 puntos y se calculan mientras se abre la página.
  for (let z = 0, i = 0; z < n; z++) {
    const c0 = (z >> 2) * CELDAS * CELDAS, c1 = (((z >> 2) + 1) & 15) * CELDAS * CELDAS, w = curva[z & 3]!;
    for (let y = 0; y < n; y++) {
      const b0 = (y >> 2) * CELDAS, b1 = (((y >> 2) + 1) & 15) * CELDAS, v = curva[y & 3]!;
      for (let x = 0; x < n; x++) {
        const a0 = x >> 2, a1 = (a0 + 1) & 15, u = curva[x & 3]!, r = 1 - u;
        const f00 = azares[a0 + b0 + c0]! * r + azares[a1 + b0 + c0]! * u;
        const f10 = azares[a0 + b1 + c0]! * r + azares[a1 + b1 + c0]! * u;
        const f01 = azares[a0 + b0 + c1]! * r + azares[a1 + b0 + c1]! * u;
        const f11 = azares[a0 + b1 + c1]! * r + azares[a1 + b1 + c1]! * u;
        valor[i++] = (f00 * (1 - v) + f10 * v) * (1 - w) + (f01 * (1 - v) + f11 * v) * w;
      }
    }
  }
  const m = n - 1; // n es potencia de dos: el índice da la vuelta con una máscara
  for (let z = 0, i = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++, i++) {
        const yz = (y + z * n) * n, xz = x + z * n * n, xy = x + y * n;
        datos[i * 4] = valor[i]! * 255;
        datos[i * 4 + 1] = 127.5 + (valor[((x + 1) & m) + yz]! - valor[((x - 1) & m) + yz]!) * 127.5;
        datos[i * 4 + 2] = 127.5 + (valor[((y + 1) & m) * n + xz]! - valor[((y - 1) & m) * n + xz]!) * 127.5;
        datos[i * 4 + 3] = 127.5 + (valor[((z + 1) & m) * n * n + xy]! - valor[((z - 1) & m) * n * n + xy]!) * 127.5;
      }
  const t = new Data3DTexture(datos, n, n, n);
  t.format = RGBAFormat;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
export const GLSL_RUIDO_HORNEADO = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uRuido;
float ruido(vec3 p) { return texture(uRuido, p / ${CELDAS}.0).r; }
vec3 pendiente(vec3 p) { return texture(uRuido, p / ${CELDAS}.0).gba - 0.498; }
float azar(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
// Motas del esmalte. El borde mide siempre un pixel y las que quedan por debajo
// se funden en su media: ni parpadean ni dibujan una rejilla.
float motas(vec3 p, float escala, float parte, float radio, float pix) {
  vec3 q = p * escala;
  vec3 c = floor(q);
  float h = azar(c + 3.7);
  if (h < 1.0 - parte) return 0.0;
  float k = (h - 1.0 + parte) / parte;
  vec3 centro = 0.3 + 0.4 * vec3(azar(c + 11.3), azar(c + 23.9), azar(c + 41.1));
  float r = radio * (0.35 + 0.65 * k * k);
  float e = max(pix * escala, 0.012);
  float d = length(fract(q) - centro);
  return (1.0 - smoothstep(r - e * 0.5, r + e * 0.5, d)) * min(1.0, r / e);
}
`;
export const GLSL_RUIDO = /* glsl */ `
float azar(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float ruido(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(azar(i), azar(i + vec3(1, 0, 0)), f.x), mix(azar(i + vec3(0, 1, 0)), azar(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(azar(i + vec3(0, 0, 1)), azar(i + vec3(1, 0, 1)), f.x), mix(azar(i + vec3(0, 1, 1)), azar(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;
export const GLSL_RUIDO_2D = /* glsl */ `
float azar2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float ruido2(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar2(i), azar2(i + vec2(1, 0)), f.x), mix(azar2(i + vec2(0, 1)), azar2(i + vec2(1, 1)), f.x), f.y);
}
float nube(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * ruido2(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    a *= 0.5;
  }
  return s;
}
`;
