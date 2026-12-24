// Movimiento ligado al scroll de cada sección, con GSAP. Cada una tiene su
// gesto: la sala se abre, el texto se lee solo, el producto de la carta sube a
// escena, la banda corre, el termómetro baja, el mosaico se arma, la lámpara se
// enciende y el nombre sube. Entre una y otra, un borde líquido las une.
// Lo que solo tiene que aparecer una vez sigue en CSS (movimiento.css).
import { gsap, ScrollTrigger } from "./gsap";

const todos = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const uno = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);

/** Parte un texto en palabras o letras sin cambiar lo que lee un lector de
 *  pantalla: el texto completo queda en aria-label o en las propias palabras. */
function partir(el: HTMLElement, por: "palabras" | "letras") {
  const texto = el.textContent!.trim().replace(/[ \n\t\r]+/g, " ");
  const piezas: HTMLElement[] = [];
  if (por === "palabras") {
    el.replaceChildren(
      ...texto.split(" ").flatMap((p, i) => {
        const s = document.createElement("span");
        s.textContent = p;
        piezas.push(s);
        return i ? [" ", s] : [s];
      }),
    );
    return piezas;
  }
  const visual = document.createElement("span");
  visual.ariaHidden = "true";
  texto.split(" ").forEach((palabra, i) => {
    const caja = document.createElement("span");
    // Cada palabra recorta a sus letras, y no se parte entre líneas.
    caja.style.cssText = "display:inline-block;overflow:hidden;white-space:nowrap;padding:.1em .05em .22em;margin:-.1em -.05em -.22em";
    for (const l of palabra) {
      const s = document.createElement("span");
      s.style.display = "inline-block";
      s.textContent = l;
      piezas.push(s);
      caja.append(s);
    }
    visual.append(...(i ? [" ", caja] : [caja]));
  });
  const lector = document.createElement("span");
  lector.className = "sr";
  lector.textContent = texto;
  el.replaceChildren(lector, visual);
  return piezas;
}

function casa(ancho: boolean) {
  const pantalla = uno("[data-casa-pantalla]");
  const foto = uno("[data-casa-foto]");
  if (!pantalla || !foto) return;
  // La puerta, en arco, sube sobre la escena y termina de abrirse justo al llegar
  // arriba: detrás sigue la taza, no un fondo vacío. La primera caja recorta por
  // arriba y por la izquierda, la segunda por la derecha, y la tercera devuelve la
  // foto a su sitio.
  const [arriba, lado] = ancho ? [10, 30] : [5, 14];
  const cajas = [foto, foto.firstElementChild!, foto.firstElementChild!.firstElementChild!];
  const cierres = [[lado, arriba], [-2 * lado, 0], [lado, -arriba]];
  const ventana = gsap.timeline({ scrollTrigger: { trigger: pantalla, start: "top bottom", end: "top top", scrub: true }, defaults: { ease: "power2.in", duration: 1 } });
  cajas.forEach((c, i) => ventana.fromTo(c, { xPercent: cierres[i]![0], yPercent: cierres[i]![1] }, { xPercent: 0, yPercent: 0 }, 0));
  gsap
    .timeline({ scrollTrigger: { trigger: pantalla, start: "top 75%", end: "bottom bottom", scrub: 0.6 }, defaults: { ease: "none" } })
    .fromTo(foto.querySelector("img"), { scale: 1.2 }, { scale: 1.02, duration: 9 }, 0)
    .fromTo("[data-casa-linea='1']", { xPercent: ancho ? 34 : 12 }, { xPercent: 0, duration: 8, ease: "power2.out" }, 0)
    .fromTo("[data-casa-linea='-1']", { xPercent: ancho ? -34 : -12 }, { xPercent: 0, duration: 8, ease: "power2.out" }, 0);
}

/** Profundidad: cada plano, a su velocidad. [data-capa] se desplaza esa parte del
 *  alto de la pantalla hacia cada lado (positivo: más cerca, corre más que la
 *  página; negativo: más lejos). Las fotos se mueven además dentro de su corte. */
function planos(ancho: boolean) {
  const transito = (el: HTMLElement, scrub: number | true) => ({ trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub, invalidateOnRefresh: true });
  if (ancho)
    for (const el of todos("[data-capa]")) {
      const recorrido = () => Number(el.dataset.capa) * innerHeight;
      gsap.fromTo(el, { y: recorrido }, { y: () => -recorrido(), ease: "none", scrollTrigger: transito(el, 0.5) });
    }
  const dentro = ancho ? 6.5 : 4;
  for (const el of todos("[data-dentro]")) gsap.fromTo(el, { yPercent: -dentro }, { yPercent: dentro, ease: "none", scrollTrigger: transito(el, true) });
  for (const el of todos("[data-acercar]")) gsap.fromTo(el, { scale: ancho ? 1.16 : 1.1 }, { scale: 1, ease: "none", scrollTrigger: { ...transito(el, true), trigger: el.closest("section") } });
}

/** Lectura: las palabras se encienden al ritmo del scroll. */
function lecturas() {
  for (const p of todos("[data-lectura]"))
    gsap.fromTo(partir(p, "palabras"), { opacity: 0.68 }, { opacity: 1, stagger: 0.1, duration: 0.4, ease: "none", scrollTrigger: { trigger: p, start: "top 82%", end: "bottom 52%", scrub: 0.5 } });
}

/** Titulares que suben letra a letra, una sola vez. */
function titulares() {
  for (const t of todos("[data-letras]"))
    gsap.from(partir(t, "letras"), { yPercent: 118, duration: 1, stagger: 0.022, ease: "power4.out", scrollTrigger: { trigger: t, start: "top 86%", once: true } });
}

/** El producto sube a escena, con el nombre y la ficha a distinta velocidad. */
function carta(ancho: boolean) {
  const escenario = uno("[data-cartel-escenario]");
  if (!escenario) return;
  const st = { trigger: escenario, start: "top bottom", end: ancho ? "center 58%" : "top 40%", scrub: 0.6 };
  gsap.fromTo("[data-cartel-centro]", { y: ancho ? 340 : 120, rotation: ancho ? 14 : 8, scale: 0.72 }, { y: 0, rotation: 0, scale: 1, ease: "power2.out", scrollTrigger: st });
  gsap.fromTo("[data-cartel-halo]", { scale: 0.35, opacity: 0 }, { scale: 1, opacity: 1, ease: "power1.out", scrollTrigger: st });
  if (ancho) {
    // El centrado vertical lo decide CSS. Evitar que GSAP lo capture en un
    // transform inline que persista al girar de escritorio a móvil.
    for (const [selector, x] of [["[data-cartel-nombre]", -260], [".cartel-ficha", 180]] as const) {
      gsap.fromTo(selector, { "--entrada-x": `${x}px` }, { "--entrada-x": "0px", ease: "power2.out", scrollTrigger: st });
    }
  }
  gsap.fromTo(".producto", { y: 44 }, { y: 0, stagger: 0.08, ease: "power2.out", clearProps: "transform", scrollTrigger: { trigger: ".productos", start: "top 98%", once: true }, duration: 0.8 });
}

/** La banda corre con el scroll. */
function banda() {
  const tira = uno("[data-banda-tira]");
  if (tira) gsap.fromTo(tira, { xPercent: -2 }, { xPercent: -38, ease: "none", scrollTrigger: { trigger: tira, start: "top bottom", end: "bottom top", scrub: 0.8 } });
}

/** Los bordes líquidos: la ola asoma; las gotas bajan, cada una a su ritmo. */
function derrames() {
  for (const d of todos("[data-derrame]")) {
    if (d.dataset.derrame === "sube") gsap.fromTo(d, { yPercent: 86 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: d.parentElement, start: "top bottom", end: "top 35%", scrub: 0.5 } });
    else gsap.fromTo(d.querySelectorAll("i"), { yPercent: -88 }, { yPercent: 0, ease: "power1.out", stagger: { each: 0.05, from: "random" }, scrollTrigger: { trigger: d, start: "top 92%", end: "top 8%", scrub: 0.9 } });
  }
}

/** 100 → 87 °C, a la vez que se dibujan las barras de la gráfica. */
function historia() {
  const cuenta = uno("[data-cuenta]");
  if (cuenta) {
    const n = { v: 100 };
    gsap.to(n, {
      v: 87,
      ease: "none",
      onUpdate: () => {
        const valor = String(Math.round(n.v));
        if (cuenta.textContent !== valor) cuenta.textContent = valor;
      },
      scrollTrigger: { trigger: cuenta, start: "top 88%", end: "top 38%", scrub: 0.4 },
    });
    cuenta.textContent = "100";
  }
  const grafica = uno("[data-altitud]");
  if (grafica) {
    const filas = [...grafica.querySelectorAll("li")];
    const tl = gsap.timeline({ scrollTrigger: { trigger: grafica, start: "top 85%", end: "bottom 72%", scrub: 0.6 }, defaults: { ease: "none" } });
    filas.forEach((li, i) => {
      tl.fromTo(li, { "--crece": 0 }, { "--crece": 1, duration: 1, ease: "power1.out" }, i * 0.55).fromTo(li.lastElementChild, { opacity: 0 }, { opacity: 1, duration: 0.4 }, i * 0.55 + 0.5);
    });
  }
}

/** Las fotos llegan desarmadas, encajan y siguen su camino a distinta velocidad:
 *  las que están delante corren más. */
function galeria(ancho: boolean) {
  const piezas = todos("[data-pieza]");
  if (!piezas.length) return;
  const [desde, sigue] = ancho
    ? [[{ y: 190, x: -60, s: 0.9 }, { y: 420, x: 0, s: 0.84 }, { y: 260, x: 70, s: 0.92 }, { y: 520, x: 0, s: 0.84 }], [-20, -90, -50, -130]]
    : [[{ y: 60, x: 0, s: 0.94 }, { y: 120, x: -20, s: 0.92 }, { y: 80, x: 0, s: 0.94 }, { y: 170, x: 20, s: 0.92 }], [0, -14, 0, -28]];
  const tl = gsap.timeline({ scrollTrigger: { trigger: ".mosaico", start: "top bottom", end: "bottom top", scrub: 0.7 } });
  piezas.forEach((p, i) => {
    const d = desde[i % desde.length]!;
    tl
      .fromTo(p, { y: d.y }, { y: sigue[i % sigue.length]!, duration: 1, ease: "power2.out" }, 0)
      .fromTo(p, { x: d.x, scale: d.s }, { x: 0, scale: 1, duration: 0.45, ease: "power2.out" }, 0);
  });
}

function visitanos() {
  const foto = uno("[data-lampara]");
  if (!foto) return;
  gsap
    .timeline({ defaults: { ease: "power2.in", duration: 1 }, scrollTrigger: { trigger: foto, start: "top 78%", end: "center 52%", scrub: 0.5 } })
    .fromTo(foto.querySelector(".visitanos-luz"), { opacity: 0 }, { opacity: 1 }, 0)
    .fromTo(foto.querySelector(".visitanos-noche"), { opacity: 1 }, { opacity: 0 }, 0);
  gsap.fromTo(foto.querySelector("img"), { scale: 1.16 }, { scale: 1, ease: "none", scrollTrigger: { trigger: foto, start: "top bottom", end: "bottom 40%", scrub: true } });
}

function pie() {
  const letras = todos("[data-rotulo] > span");
  if (letras.length)
    gsap.fromTo(letras, { yPercent: 105 }, { yPercent: 0, stagger: 0.12, ease: "power2.out", scrollTrigger: { trigger: "[data-rotulo]", start: "top bottom", end: "bottom 62%", scrub: 0.6 } });
}

function granos(ancho: boolean) {
  for (const g of todos("[data-grano]")) {
    // En móvil CSS ya oculta los granos que quedarían debajo del texto.
    if (!ancho && g.matches(".grano--lejos, .carta .grano:nth-child(3)")) continue;
    const z = Number(g.dataset.grano);
    const recorrido = (ancho ? 210 : 110) * (0.5 + z);
    gsap.fromTo(g, { y: recorrido, rotation: -50 * z - 20 }, { y: -recorrido, rotation: 60 * z + 30, ease: "none", scrollTrigger: { trigger: g.parentElement, start: "top bottom", end: "bottom top", scrub: 0.4 } });
  }
}

/** El avance de la página: la taza del sello se va llenando. */
function avance() {
  gsap.fromTo("[data-avance-pagina]", { y: 0, yPercent: 100 }, { yPercent: 0, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
}

export function iniciarSecciones() {
  const mm = gsap.matchMedia();
  mm.add({ ancho: "(min-width: 900px)", estrecho: "(max-width: 899px)" }, (c) => {
    const ancho = Boolean(c.conditions!.ancho);
    casa(ancho);
    planos(ancho);
    carta(ancho);
    avance();
    // Registrar el resto en otro turno, dentro del mismo contexto responsive.
    const turno = window.setTimeout(() => c.add(() => {
      banda();
      derrames();
      historia();
      galeria(ancho);
      visitanos();
      pie();
      granos(ancho);
    }));
    return () => clearTimeout(turno);
  });
  // Los textos se parten una vez: no dependen del ancho.
  const textos = gsap.context(() => undefined);
  const turno = window.setTimeout(() => {
    textos.add(() => {
      lecturas();
      titulares();
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  });
  return () => {
    clearTimeout(turno);
    mm.revert();
    textos.revert();
    const cuenta = uno("[data-cuenta]");
    if (cuenta) cuenta.textContent = "87";
  };
}
