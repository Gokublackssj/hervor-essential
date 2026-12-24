// La secuencia completa, en una sola línea de tiempo de 0 a 100. GSAP solo
// calcula los números de este estado; la escena los dibuja. Como no se
// reproduce sino que se coloca (tl.progress), funciona igual en los dos
// sentidos y se puede abrir en cualquier punto.
import gsap from "gsap";

export type EstadoJarra = {
  /** 0 fuera de cuadro, 1 sobre la taza. */
  entra: number;
  /** Inclinación, en grados. */
  tilt: number;
  /** Altura del pico sobre el café, en cm. */
  alto: number;
  /** Tramo del chorro. */
  cabeza: number;
  cola: number;
  /** Nivel dentro de la jarra, en cm. */
  nivel: number;
};

export function estadoInicial() {
  return {
    az: 24, el: 7.5, dist: 53, mira: 4.6, ox: -0.012, oy: 0.012,
    cafe: 0, nivel: 0, mezcla: 0, latte: 0,
    vapor: 0, deriva: 0, caida: 0, velo: 25,
    jarraCafe: { entra: 0, tilt: 0, alto: 14, cabeza: 0, cola: 0, nivel: 4.2 } as EstadoJarra,
    jarraLeche: { entra: 0, tilt: 0, alto: 14, cabeza: 0, cola: 0, nivel: 5.9 } as EstadoJarra,
  };
}
export type Estado = ReturnType<typeof estadoInicial>;

/** Momentos con nombre (en %), para los textos y para revisar cada fase. */
export const FASES = {
  presentacion: 0,
  jarra: 17,
  cafe: 32,
  relevo: 45,
  leche: 60,
  latte: 74,
  trazo: 83.5,
  retirada: 89,
  final: 100,
} as const;

export function crearCoreografia(estado: Estado, vertical: boolean) {
  Object.assign(estado, estadoInicial());
  const v = vertical;
  if (v) Object.assign(estado, { ox: 0, oy: 0.12, dist: 50 });
  const tl = gsap.timeline({ paused: true, defaults: { ease: "sine.inOut" } });
  const { jarraCafe: c, jarraLeche: l } = estado;

  /* Cámara: una sola trayectoria; cada tramo empieza donde acaba el anterior. */
  tl.to(estado, { az: 10, el: 12, duration: 14, ease: "sine.in" }, 0)
    .to(estado, { az: -16, el: 27, dist: v ? 47 : 43, mira: 6.5, ox: v ? 0 : 0.17, oy: v ? -0.03 : -0.02, duration: 18, ease: "sine.inOut" }, 14)
    .to(estado, { az: -50, el: 40, dist: v ? 47 : 40, mira: 6.3, ox: v ? 0 : -0.19, oy: v ? -0.05 : -0.01, duration: 22 }, 38)
    .to(estado, { az: -44, el: 52, dist: v ? 42 : 31, mira: 5.7, ox: v ? 0 : -0.19, oy: v ? -0.07 : 0, duration: 17 }, 60)
    .to(estado, { az: 0, el: 87.5, dist: v ? 57 : 39, mira: 5, ox: v ? 0 : 0.155, oy: v ? 0.125 : 0, duration: 19, ease: "power2.inOut" }, 80);

  /* Fase 2: el café. */
  tl.to(c, { entra: 1, duration: 11, ease: "power2.out" }, 11)
    .to(c, { tilt: 39, duration: 7.5, ease: "sine.inOut" }, 17.5)
    .to(c, { alto: 7.3, duration: 9, ease: "sine.inOut" }, 18)
    .to(c, { cabeza: 1, duration: 2.2, ease: "power1.in" }, 24.5)
    .to(c, { tilt: 56, nivel: 1.35, duration: 13, ease: "none" }, 26)
    .to(c, { cola: 1, duration: 2.4, ease: "power1.in" }, 39)
    .to(c, { alto: 15, duration: 6, ease: "sine.inOut" }, 39.6)
    .to(c, { tilt: 8, duration: 6, ease: "sine.inOut" }, 40.2)
    .to(c, { entra: 0, duration: 9, ease: "power2.in" }, 41.5)
    .to(estado, { nivel: 0.40, duration: 13, ease: "none" }, 26.6)
    .to(estado, { cafe: 1, duration: 13.5, ease: "none" }, 26.6);

  /* Fase 3: la leche, primero desde arriba (se mezcla) y luego casi rozando
     la crema (dibuja). */
  tl.to(l, { entra: 1, duration: 10, ease: "power2.out" }, 45)
    .to(l, { tilt: 37, duration: 6.4, ease: "sine.inOut" }, 50)
    .to(l, { alto: 8.5, duration: 7.5, ease: "sine.inOut" }, 50.5)
    .to(l, { cabeza: 1, duration: 2, ease: "power1.in" }, 56)
    .to(estado, { mezcla: 1, duration: 11, ease: "none" }, 57.6)
    .to(estado, { nivel: 0.80, duration: 10.4, ease: "none" }, 57.6)
    .to(l, { alto: 5, tilt: 50, nivel: 3.77, duration: 5, ease: "sine.inOut" }, 63.5)
    .to(l, { alto: 2.3, duration: 5.5, ease: "sine.inOut" }, 71.5)
    .to(estado, { nivel: 1, duration: 17, ease: "none" }, 68)
    .to(estado, { latte: 1, duration: 17.5, ease: "none" }, 68.5)
    .to(l, { tilt: 60, nivel: 1.34, duration: 14, ease: "none" }, 68.5)
    .to(l, { alto: 4.8, duration: 3.4, ease: "sine.inOut" }, 82)
    .to(l, { cola: 1, duration: 1.6, ease: "power1.in" }, 85.2)
    .to(l, { alto: 15, duration: 6, ease: "sine.inOut" }, 85.8)
    .to(l, { tilt: 25, duration: 6, ease: "sine.inOut" }, 87)
    .to(l, { entra: 0, duration: 8, ease: "power1.in" }, 86.2);

  /* Los granos se apartan cuando llega la jarra y caen al final. */
  tl.to(estado, { deriva: 1, duration: 40, ease: "sine.inOut" }, 6)
    .to(estado, { caida: 1, duration: 15, ease: "none" }, 82)
    .to(estado, { vapor: 1, duration: 10 }, 32)
    .to(estado, { vapor: 0.35, duration: 10 }, 60)
    .to(estado, { vapor: 0, duration: 6 }, 82)
    .to(estado, { velo: 40, duration: 18 }, 80);

  // La línea mide siempre 100, aunque nada termine justo ahí.
  tl.set({}, {}, 100);
  return tl;
}
