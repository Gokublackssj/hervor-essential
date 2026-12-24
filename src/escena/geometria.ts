// Modelos de la escena, construidos por código (medidas en centímetros).
// Todo sale de una malla cerrada en ángulo que comparte sus vértices de
// costura, así que las normales son continuas y no hacen falta coordenadas UV:
// el detalle de los materiales se calcula en el espacio del objeto.
import { BufferAttribute, BufferGeometry, SplineCurve, Vector2, Vector3 } from "three";

type Punto = [number, number];

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Curva suave que pasa por los puntos, muestreada a intervalos regulares. */
function curva(puntos: Punto[], n: number): Punto[] {
  return new SplineCurve(puntos.map(([x, y]) => new Vector2(x, y))).getSpacedPoints(n).map((p) => [p.x, p.y]);
}

/** Medio círculo que une dos paredes: el borde redondeado de una pieza. */
function borde([x0, y0]: Punto, [x1, y1]: Punto, alto: number, n = 8): Punto[] {
  const salida: Punto[] = [];
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    const m = (1 - Math.cos(a)) / 2;
    salida.push([x0 + (x1 - x0) * m, y0 + (y1 - y0) * m + Math.sin(a) * alto]);
  }
  return salida;
}

/** Malla de filas × columnas; las columnas dan la vuelta y se cierran. */
function malla(filas: number, columnas: number, punto: (f: number, c: number, destino: Vector3) => void, cerrarFilas = false) {
  const pos = new Float32Array(filas * columnas * 3);
  const v = new Vector3();
  for (let f = 0; f < filas; f++)
    for (let c = 0; c < columnas; c++) {
      punto(f, c, v);
      v.toArray(pos, (f * columnas + c) * 3);
    }
  const indices: number[] = [];
  for (let f = 0; f < filas - (cerrarFilas ? 0 : 1); f++)
    for (let c = 0; c < columnas; c++) {
      const a = f * columnas + c;
      const b = f * columnas + ((c + 1) % columnas);
      const d = ((f + 1) % filas) * columnas + c;
      const e = ((f + 1) % filas) * columnas + ((c + 1) % columnas);
      indices.push(a, b, d, b, e, d);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Sólido de revolución a partir de un perfil (radio, altura). */
function revolucion(perfil: Punto[], columnas: number, deformar?: (v: Vector3, angulo: number) => void) {
  return malla(perfil.length, columnas, (f, c, v) => {
    const [r, y] = perfil[f]!;
    const a = (c / columnas) * Math.PI * 2;
    // El radio nunca llega a cero: en el eje, los triángulos degenerados
    // estropearían las normales.
    v.set(Math.cos(a) * Math.max(r, 0.004), y, -Math.sin(a) * Math.max(r, 0.004));
    deformar?.(v, a);
  });
}

/** Asa: una sección de superelipse que recorre una curva plana (z = 0) y se
 *  ensancha en los extremos, como el barro al pegarse al cuerpo. */
function asa(puntos: Punto[], grosor: number, ancho: number, ensanche: number, filas = 48, columnas = 20, cuadratura = 2.4) {
  const c2 = new SplineCurve(puntos.map(([x, y]) => new Vector2(x, y)));
  const largo = c2.getLength();
  return malla(filas, columnas, (f, c, v) => {
    const t = f / (filas - 1);
    const p = c2.getPointAt(t);
    const tan = c2.getTangentAt(t);
    const d = Math.min(t, 1 - t) * largo;
    const k = 1 + ensanche * Math.exp(-((d / 0.55) ** 2));
    const a = (c / columnas) * Math.PI * 2;
    const se = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / cuadratura);
    const n = se(Math.cos(a)) * grosor * k;
    const z = se(Math.sin(a)) * ancho * (1 + (k - 1) * 0.7);
    v.set(p.x - tan.y * n, p.y + tan.x * n, z);
  });
}

/* ------------------------------------------------- Taza y plato */

/** Altura del plato bajo el pie de la taza. */
export const ALTURA_TAZA = 0.86;
export const BORDE_TAZA = 6.05;
export const FONDO_TAZA = 0.72;

// El perfil sale de medir la silueta de las referencias (prueba-taza-vistas):
// paredes casi verticales arriba, panza redonda y un pie estrecho.
const exteriorTaza = curva([[2.44, 0.26], [2.5, 0.5], [2.72, 0.76], [3.12, 1.17], [3.53, 1.66], [4.06, 2.5], [4.36, 3.2], [4.55, 3.95], [4.66, 4.7], [4.72, 5.4], [4.74, 6.0]], 52);
const interiorTaza = curva([[4.52, 6.0], [4.5, 5.4], [4.44, 4.7], [4.32, 3.95], [4.1, 3.2], [3.76, 2.5], [3.14, 1.66], [2.3, 1.05], [1.2, 0.78], [0, FONDO_TAZA]], 48);

const radioEn = (perfil: Punto[], y: number) => {
  for (let i = 1; i < perfil.length; i++) {
    const [r0, y0] = perfil[i - 1]!;
    const [r1, y1] = perfil[i]!;
    if (y <= y1) return r0 + ((r1 - r0) * (Math.max(y, y0) - y0)) / Math.max(1e-5, y1 - y0);
  }
  return perfil.at(-1)![0];
};

/** Radio interior de la taza a una altura (para que el líquido la llene). */
export function radioInterior(y: number) {
  for (let i = 1; i < interiorTaza.length; i++) {
    const [r1, y1] = interiorTaza[i]!;
    const [r0, y0] = interiorTaza[i - 1]!;
    if (y >= y1) return r1 + ((r0 - r1) * (y - y1)) / Math.max(1e-5, y0 - y1);
  }
  return 0;
}

export function crearTaza(columnas: number) {
  const cuerpo = revolucion(
    [
      // Por debajo: fondo esmaltado hundido y el aro de barro que apoya.
      [0, 0.36], [1.5, 0.36], [1.92, 0.33], [2.04, 0.2], [2.08, 0.05], [2.14, 0],
      [2.32, 0], [2.4, 0.04], [2.43, 0.12],
      ...exteriorTaza,
      ...borde([4.74, 6.0], [4.52, 6.0], 0.115, 10),
      ...interiorTaza,
    ],
    columnas,
  );
  const oreja = asa([[4.3, 4.62], [4.72, 4.98], [5.3, 5.38], [5.95, 5.5], [6.52, 5.27], [6.87, 4.75], [6.93, 4.12], [6.7, 3.45], [6.14, 2.86], [5.38, 2.38], [4.62, 2.04], [4.0, 1.82], [3.5, 1.68]], 0.32, 0.56, 0.34, 72, 26, 2.35);
  soldar(oreja);
  return { cuerpo, oreja };
}

/** Une el asa al cuerpo: nada asoma por dentro y, al llegar a la pared, la asa
 *  toma su inclinación. La junta se lee como un solo barro esmaltado. */
function soldar(g: BufferGeometry) {
  const pos = g.attributes.position!, nor = g.attributes.normal!;
  const n = new Vector3(), pared = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const rho = Math.hypot(x, z), r = radioEn(exteriorTaza, y), fuera = rho - r;
    if (fuera < -0.09) pos.setXYZ(i, (x / rho) * (r - 0.09), y, (z / rho) * (r - 0.09));
    const cae = (radioEn(exteriorTaza, y + 0.05) - radioEn(exteriorTaza, y - 0.05)) / 0.1;
    pared.set(x / rho, -cae, z / rho).normalize();
    n.fromBufferAttribute(nor, i).lerp(pared, 1 - suave(0, 0.42, fuera)).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
}

export function crearPlato(columnas: number) {
  return revolucion(
    [
      [0, 0.2], [2.9, 0.2], [3.3, 0.14], [3.4, 0], [3.75, 0], [3.85, 0.12],
      ...curva([[4.1, 0.26], [5.4, 0.58], [6.8, 1.08], [7.62, 1.5], [7.8, 1.63]], 18),
      ...borde([7.8, 1.63], [7.66, 1.7], 0.075, 8),
      // Ala tendida y, dentro, una caída suave hacia el pozo.
      ...curva([[7.62, 1.67], [7.2, 1.48], [6.5, 1.24], [5.7, 1.02], [5.0, 0.86], [4.2, 0.74], [3.4, 0.7]], 26),
      // El hueco donde encaja el pie de la taza.
      [3.12, 0.735], [2.94, 0.80], [2.80, 0.82], [2.68, 0.79], [2.6, 0.74], [2.4, 0.72], [0, 0.72],
    ],
    columnas,
  );
}

/* ------------------------------------------------- Jarras */

export type FormaJarra = {
  /** Paredes por fuera, de la base a la boca. */
  perfil: Punto[];
  /** Desde qué altura nace el pico, cuánto sale y cuánto sube. */
  pico: { desde: number; sale: number; sube: number; ancho: number };
  pared: number;
  asa: Punto[];
  asaGrosor: number;
  asaAncho: number;
};

export const JARRA_LECHE: FormaJarra = {
  perfil: [[3.72, 0.12], [3.92, 0.5], [4.02, 1.5], [3.98, 2.8], [3.7, 4.3], [3.25, 5.8], [2.98, 7.0], [2.98, 7.9], [3.14, 8.7]],
  pico: { desde: 5.4, sale: 1.35, sube: 0.42, ancho: 0.44 },
  pared: 0.1,
  asa: [[-3.0, 7.55], [-3.7, 7.95], [-4.9, 7.95], [-5.75, 7.2], [-5.85, 5.6], [-5.5, 3.8], [-4.8, 2.5], [-3.95, 2.0]],
  asaGrosor: 0.1,
  asaAncho: 0.72,
};

export const JARRA_CAFE: FormaJarra = {
  perfil: [[2.75, 0.12], [2.98, 0.42], [3.22, 1.2], [3.26, 2.1], [3.02, 3.2], [2.55, 4.3], [2.28, 5.2], [2.3, 5.9], [2.52, 6.6]],
  pico: { desde: 3.9, sale: 1.3, sube: 0.38, ancho: 0.4 },
  pared: 0.1,
  asa: [[-2.3, 5.75], [-3.0, 6.2], [-4.1, 6.15], [-4.85, 5.4], [-4.9, 4.1], [-4.4, 2.9], [-3.75, 2.2], [-3.15, 1.95]],
  asaGrosor: 0.13,
  asaAncho: 0.5,
};

function deformarPico(forma: FormaJarra) {
  const alto = forma.perfil.at(-1)![1];
  const { desde, sale, sube, ancho } = forma.pico;
  return (v: Vector3, angulo: number) => {
    const a = angulo > Math.PI ? angulo - Math.PI * 2 : angulo;
    const t = suave(desde, alto, v.y);
    const w = Math.exp(-((a / ancho) ** 2));
    // A los lados del pico la boca se estrecha un poco: así nace del cuerpo.
    const pellizco = Math.exp(-(((Math.abs(a) - ancho * 2.1) / (ancho * 0.8)) ** 2)) * 0.16;
    const k = t * t * (w * sale - pellizco);
    v.x += Math.cos(a) * k;
    v.z -= Math.sin(a) * k;
    v.y += t * t * t * w * sube;
  };
}

export function crearJarra(forma: FormaJarra, columnas: number) {
  const fuera = curva(forma.perfil, 44);
  const alto = forma.perfil.at(-1)![1];
  const dentro = fuera.map(([r, y]) => [r - forma.pared, y < 0.4 ? 0.4 : y] as Punto).reverse();
  const picoDe = deformarPico(forma);
  const cuerpo = revolucion(
    [[0, 0.05], [2.2, 0.05], [forma.perfil[0]![0] - 0.25, 0], [forma.perfil[0]![0] - 0.06, 0.03], ...fuera, ...borde(fuera.at(-1)!, dentro[0]!, 0.07, 6), ...dentro, [0, 0.36]],
    columnas,
    picoDe,
  );
  const mango = asa(forma.asa, forma.asaGrosor, forma.asaAncho, 0.35, 44, 16, 3.4);

  // Punta del pico y pared interior, para el chorro y el líquido de dentro.
  const labio = new Vector3(forma.perfil.at(-1)![0], alto, 0);
  picoDe(labio, 0);
  const COL = 56;
  const paredes: Vector3[][] = [];
  for (let c = 0; c < COL; c++) {
    const a = (c / COL) * Math.PI * 2;
    const fila: Vector3[] = [new Vector3(0, 0.4, 0)];
    for (const [r, y] of [...dentro].reverse()) {
      const v = new Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);
      picoDe(v, a);
      fila.push(v);
    }
    paredes.push(fila);
  }
  return { cuerpo, mango, labio, paredes };
}

/* ------------------------------------------------- Grano de café */

/** Un grano tostado: lomo curvo, cara plana y la hendidura en S, con la
 *  cascarilla clara al fondo (atributo color). */
export function crearGrano(filas: number, columnas: number) {
  const tono = new Float32Array(filas * columnas * 3);
  const g = malla(filas, columnas, (f, c, v) => {
    const x = -Math.cos(((f + 0.02) / (filas - 1 + 0.04)) * Math.PI);
    const seno = Math.sqrt(Math.max(0, 1 - x * x));
    // La mitad de las columnas se concentra en torno a la hendidura (+y).
    const u = c / columnas;
    const s = u * 2 - 1;
    const angulo = Math.PI / 2 + Math.PI * (0.16 * s + 0.84 * s * s * s);
    const ancho = 0.4 * seno ** 0.86 * (1 + 0.05 * x);
    const y = Math.sin(angulo);
    const z = -Math.cos(angulo) * ancho;
    let altura = (y > 0 ? y ** 0.62 * 0.13 : y * 0.29) * seno ** 0.8;
    const eje = 0.045 * Math.sin(x * 3.1) + 0.01 * Math.sin(x * 9);
    const cerca = y > 0 ? Math.exp(-(((z - eje) / 0.03) ** 2)) : 0;
    const labios = y > 0 ? Math.exp(-(((Math.abs(z - eje) - 0.075) / 0.045) ** 2)) : 0;
    const extremos = 1 - Math.abs(x) ** 7;
    altura += (-0.14 * cerca + 0.018 * labios) * extremos * seno ** 0.4;
    // Arrugas suaves del tueste.
    altura += 0.006 * Math.sin(x * 17 + z * 21) * Math.sin(z * 26 - x * 6) * seno;
    v.set(x * 0.56, altura, z);
    const i = (f * columnas + c) * 3;
    const claro = cerca ** 2 * extremos;
    const oscuro = 1 - 0.35 * Math.max(0, cerca - claro);
    tono[i] = (1 + claro * 1.9) * oscuro;
    tono[i + 1] = (1 + claro * 2.4) * oscuro;
    tono[i + 2] = (1 + claro * 2.7) * oscuro;
  });
  g.setAttribute("color", new BufferAttribute(tono, 3));
  return g;
}
