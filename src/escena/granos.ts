// Los granos: una sola InstancedMesh. Cada uno tiene un sitio en el aire (la
// presentación) y otro sobre la mesa (el final); la escena los lleva de uno a
// otro con dos números, «deriva» y «caída».
import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from "three";

type Grano = { aire: Vector3; mesa: Vector3; giroAire: Quaternion; giroMesa: Quaternion; eje: Vector3; vueltas: number; espera: number; fase: number; escala: number; quieto: boolean };

/** Azar repetible: la composición es siempre la misma. */
function semilla(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sitios en el aire (x, y, z), elegidos a mano para rodear la taza sin tapar
// ni el titular ni la marca.
const AIRE: [number, number, number][] = [
  [-7.6, 9.4, 1.5], [-10.4, 6.2, -2.5], [-8.6, 3.4, 5.2], [-5.0, 11.6, -4.0], [-12.8, 10.6, -5.5], [-13.6, 3.6, 0.5],
  [7.8, 10.2, 0.5], [10.6, 7.4, 2.8], [9.4, 12.6, -5.0], [12.4, 4.6, -3.0], [6.0, 13.0, -6.5], [14.4, 9.6, -6.0],
  [-2.4, 12.8, -1.5], [2.6, 14.4, -3.5], [-15.6, 7.4, -8.0], [16.2, 12.6, -9.0], [-9.2, 13.8, -9.0], [11.0, 2.6, 6.4],
  [-11.6, 1.9, 7.6], [4.4, 10.8, 5.4],
];
// Los que ya están en la mesa desde el principio.
const EN_MESA: [number, number][] = [[-10.4, 6.9], [-12.8, 6.9], [11.6, 5.4], [-8.3, 7], [12.6, 1.4], [9.6, -8.4], [-12.4, -7.6]];
// Vistos desde arriba, los textos del final quedan aquí: [x, x, z, z]. En
// horizontal, a la izquierda y el altímetro; en vertical, encima del plato.
const TEXTOS: [number, number, number, number][] = [[-30, -7, -6.6, 6.6], [6, 11.6, 6.4, 10], [-8.6, 8.6, -30, -8]];
const PLATO = 9.3;
const SEPARACION = 1.9;

export class Granos {
  readonly malla: InstancedMesh;
  private readonly datos: Grano[] = [];
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly e = new Vector3();
  private readonly extra = new Quaternion();

  constructor(geometria: BufferGeometry, material: Material) {
    const azar = semilla(87);
    const total = AIRE.length + EN_MESA.length;
    this.malla = new InstancedMesh(geometria, material, total);
    this.malla.castShadow = true;
    this.malla.receiveShadow = true;
    this.malla.frustumCulled = false;
    const color = new Color();
    for (let i = 0; i < total; i++) {
      const quieto = i >= AIRE.length;
      const escala = 1.28 + azar() * 0.34;
      const alReves = azar() > 0.42;
      let mesa: Vector3;
      if (quieto) {
        const [x, z] = EN_MESA[i - AIRE.length]!;
        mesa = new Vector3(x, 0, z);
      } else {
        // Caen alrededor del plato, cerca de donde flotaban, sin pisarse y sin
        // quedar debajo de un texto: se prueban sitios cada vez más lejos.
        const a = Math.atan2(AIRE[i]![2] * 1.7, AIRE[i]![0]);
        mesa = new Vector3();
        for (let intento = 0; intento < 400; intento++) {
          const giro = a + (azar() - 0.5) * (0.5 + intento * 0.06);
          const r = PLATO + azar() ** 0.8 * (6.5 + intento * 0.02);
          mesa.set(Math.cos(giro) * r, 0, Math.sin(giro) * r);
          const tapa = TEXTOS.some(([x0, x1, z0, z1]) => mesa.x > x0 && mesa.x < x1 && mesa.z > z0 && mesa.z < z1);
          if (!tapa && this.datos.every((g) => Math.hypot(g.mesa.x - mesa.x, g.mesa.z - mesa.z) > SEPARACION) && !EN_MESA.some(([x, z]) => Math.hypot(x - mesa.x, z - mesa.z) < SEPARACION)) break;
        }
      }
      mesa.y = (alReves ? 0.16 : 0.27) * escala;
      this.datos.push({
        aire: quieto ? mesa.clone() : new Vector3(...AIRE[i]!),
        mesa,
        giroAire: new Quaternion().setFromEuler(new Euler(azar() * 6.3, azar() * 6.3, azar() * 6.3)),
        giroMesa: new Quaternion().setFromEuler(new Euler((alReves ? Math.PI : 0) + (azar() - 0.5) * 0.24, azar() * 6.3, (azar() - 0.5) * 0.16, "YXZ")),
        eje: new Vector3(azar() - 0.5, azar() - 0.5, azar() - 0.5).normalize(),
        vueltas: 0.5 + azar() * 1.2,
        espera: azar() * 0.42,
        fase: azar() * 6.3,
        escala,
        quieto,
      });
      const t = 0.72 + azar() * 0.62;
      this.malla.setColorAt(i, color.setRGB(t, t * (0.92 + azar() * 0.12), t * (0.88 + azar() * 0.16)));
    }
  }

  /** deriva: se apartan; caida: a la mesa. */
  actualizar(deriva: number, caida: number, tiempo: number) {
    this.datos.forEach((g, i) => {
      if (g.quieto) {
        this.m.compose(g.mesa, g.giroMesa, this.e.setScalar(g.escala));
        this.malla.setMatrixAt(i, this.m);
        return;
      }
      const t = Math.min(1, Math.max(0, (caida - g.espera) / 0.55));
      const flota = 1 - Math.min(1, t * 4);
      const { p } = this;
      p.copy(g.aire);
      p.x *= 1 + deriva * 0.34;
      p.z *= 1 + deriva * 0.3;
      p.y += deriva * 5.5 + Math.sin(tiempo * 0.7 + g.fase) * 0.22 * flota;
      if (t > 0) {
        const lateral = 1 - (1 - t) ** 1.6;
        p.x += (g.mesa.x - p.x) * lateral;
        p.z += (g.mesa.z - p.z) * lateral;
        // Cae con la gravedad y da un bote corto antes de quedarse.
        const golpe = 0.68;
        const y = t < golpe ? 1 - (t / golpe) ** 2 : 0;
        const b = t > golpe ? (t - golpe) / (1 - golpe) : 0;
        p.y = g.mesa.y + (p.y - g.mesa.y) * y + 4 * b * (1 - b) * 0.75;
      }
      const giro = (tiempo * 0.16 + deriva * 1.4 + t * g.vueltas * 5) * (1 - t * t);
      this.q.copy(g.giroAire).slerp(g.giroMesa, t * t * (3 - 2 * t));
      this.q.premultiply(this.extra.setFromAxisAngle(g.eje, giro));
      this.m.compose(p, this.q, this.e.setScalar(g.escala));
      this.malla.setMatrixAt(i, this.m);
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
}
