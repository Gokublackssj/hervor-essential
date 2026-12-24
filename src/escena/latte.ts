// El dibujo de la leche, sin simulación: «mathematical marbling».
//
// Verter una gota de radio r en el centro c empuja todo lo demás hacia fuera
// conservando el área: p → c + (p − c)·√(1 + r²/|p − c|²).
//
// Aquí el dibujo terminado es una foto (rosetta.webp, de las referencias), y la
// fórmula se usa al revés de lo habitual: a cada punto del café se le aplican las
// gotas que AÚN faltan por verter y se mira en qué lugar de la foto acabará. Así
// la hoja brota bajo el chorro, se abre y se estira hasta ser exactamente la de
// la foto. Depende solo del avance (0 a 1): sirve igual al bajar y al subir.
//
// El ritmo (pulsos, trazo final y su reparto) es el de la escena original.
// Las coordenadas son las del disco del café, de −1 a 1; +y es el fondo.

export const MAX_GOTAS = 20;

type Gota = { x: number; y: number; r: number; desde: number; hasta: number };

const HOJAS = 9;
/** El tallo de la foto no pasa por el centro exacto. */
const EJE = 0.042;
const GOTAS: Gota[] = [];
const CENTROS: { x: number; y: number }[] = [];
{
  let y = -0.3;
  for (let i = 0; i < HOJAS; i++) {
    const x = EJE + (i % 2 ? 1 : -1) * 0.066 * (1 - i / HOJAS);
    CENTROS.push({ x, y });
    GOTAS.push({ x, y, r: 0.258 - i * 0.012, desde: i, hasta: i + 0.85 });
    // Entre pulso y pulso asoma la crema: es lo que separa las hojas.
    if (i < HOJAS - 1) GOTAS.push({ x: EJE + (x - EJE) * 0.6, y: y + 0.045, r: 0.13 - i * 0.003, desde: i + 0.55, hasta: i + 1.15 });
    y += 0.122;
  }
  CENTROS.push({ x: EJE, y });
  GOTAS.push({ x: EJE, y, r: 0.17, desde: HOJAS, hasta: HOJAS + 1 });
}
const PULSOS = HOJAS + 1;
const CORAZON = 0.76;

/** Parte del avance dedicada a las gotas; el resto es el trazo final. */
export const FIN_GOTAS = 0.82;
/** Cuánto se comprime el dibujo contra la pared (con la taza llena). */
const PARED = 1.34;

export type EstadoLatte = {
  avance: number;
  /** x, y y área que falta por verter de cada gota, en orden. */
  gotas: Float32Array;
  /** La primera a la que aún le falta algo, y cuánto queda en total. */
  primera: number;
  falta: number;
  trazo: number;
  punta: { x: number; y: number };
};

export function crearEstadoLatte(): EstadoLatte {
  return { avance: 0, gotas: new Float32Array(MAX_GOTAS * 4), primera: 0, falta: 0, trazo: 0, punta: { x: 0, y: -0.3 } };
}

const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (t: number) => t * t * (3 - 2 * t);

export function calcularLatte(avance: number, e: EstadoLatte) {
  const s = Math.min(1, avance / FIN_GOTAS) * PULSOS;
  e.avance = avance;
  e.primera = GOTAS.length;
  e.falta = 0;
  GOTAS.forEach((g, i) => {
    const lleno = Math.min(1, Math.max(0, (s - g.desde) / (g.hasta - g.desde)));
    // El área crece de forma constante, así que el radio va con la raíz.
    const area = g.r * g.r * (1 - suave(lleno));
    if (area > 1e-7) e.primera = Math.min(e.primera, i);
    e.falta += area;
    e.gotas.set([g.x, g.y, area, 0], i * 4);
  });
  e.trazo = Math.max(0, (avance - FIN_GOTAS) / (1 - FIN_GOTAS));
  // Dónde cae el chorro: sigue a los centros y luego cruza el dibujo.
  if (e.trazo > 0) {
    e.punta.x = EJE;
    e.punta.y = mezcla(CORAZON, -0.86, suave(e.trazo));
  } else {
    const k = Math.min(PULSOS - 1, Math.max(0, s - 0.35));
    const a = CENTROS[Math.floor(k)]!;
    const b = CENTROS[Math.min(PULSOS - 1, Math.floor(k) + 1)]!;
    const f = suave(k - Math.floor(k));
    // De la escala del dibujo a la del disco: la misma compresión que en GLSL.
    const x = mezcla(a.x, b.x, f);
    const y = mezcla(a.y, b.y, f);
    const d = Math.hypot(x, y);
    const apretado = Math.sqrt(PARED * PARED - e.falta) - 1;
    let r = d;
    for (let i = 0; i < 4; i++) r = d / (1 + apretado * r ** 4);
    const escala = d > 1e-4 ? r / d : 1;
    e.punta.x = EJE + (x * escala - EJE) * 1.4;
    e.punta.y = Math.min(CORAZON, y * escala);
  }
  return e;
}

/** GLSL: en qué punto del dibujo terminado acabará este punto del café. */
export const GLSL_LATTE = /* glsl */ `
#define TOTAL_GOTAS ${GOTAS.length}
uniform vec4 uGotas[${MAX_GOTAS}];
uniform int uPrimera;
uniform float uFalta;
uniform float uTrazo;
uniform float uPuntaY;

// Sitio en el dibujo, antes de peinar el centro; z es lo que falta por peinar.
vec3 destino(vec2 p) {
  // Cerca de la pared el dibujo se comprime, como hace la taza de verdad.
  float d2 = dot(p, p);
  p *= 1.0 + (sqrt(${(PARED * PARED).toFixed(4)} - uFalta) - 1.0) * d2 * d2;
  for (int i = uPrimera; i < TOTAL_GOTAS; i++) {
    vec4 g = uGotas[i];
    vec2 q = p - g.xy;
    p = g.xy + q * sqrt(1.0 + g.z / max(dot(q, q), 1e-6));
  }
  return vec3(p, 1.0 - (uTrazo > 0.0 ? smoothstep(uPuntaY - 0.05, uPuntaY + 0.22, p.y) : 0.0));
}
// Donde la jarra no ha cruzado, se deshace el arrastre hacia abajo y se aparta
// el hilo del tallo; lado elige de qué mitad de la hoja se lee.
vec2 alDisco(vec3 d, float lado) {
  vec2 p = d.xy;
  float x = p.x - ${EJE.toFixed(3)};
  float a = abs(x);
  if (d.z > 0.0) {
    float hondo = clamp((1.05 - p.y) / 0.4, 0.0, 1.0);
    p.y -= (0.17 * exp(-a / 0.15) + 0.15 * exp(-a / 0.05)) * d.z * hondo;
    p.x = ${EJE.toFixed(3)} + mix(x, lado * sqrt(a * a + 0.0042), d.z * exp(-a * a / 0.02));
  }
  // De vuelta al disco: inversa de r·(1 + 0,34·r⁴).
  float R = length(p);
  float r = min(R, 1.0);
  for (int i = 0; i < 3; i++) {
    float r4 = r * r * r * r;
    r -= (r * (1.0 + ${(PARED - 1).toFixed(2)} * r4) - R) / (1.0 + ${((PARED - 1) * 5).toFixed(2)} * r4);
  }
  return p * (min(r, 0.985) / max(R, 1e-5));
}
`;
