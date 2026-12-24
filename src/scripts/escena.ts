// La portada con 3D: une el desplazamiento, la escena (src/escena) y los textos.
//
// El código y los recursos 3D se piden aparte, después de pintar la página. La
// escena marca el paso: los textos usan su mismo avance suavizado, así que
// nunca van por delante de la imagen. Si algo falla (sin WebGL, sin red,
// contexto perdido), se quita html.escena-3d y queda la versión con fotos.
import { gsap, ScrollTrigger } from "./gsap";
import type { EscenaHervor } from "../escena/escena";

const raiz = document.documentElement;

/** Punto de ebullición del agua según la altitud (los mismos valores
 *  redondeados que la gráfica de Historia). */
const EBULLICION: [number, number][] = [[0, 100], [2558, 92], [3640, 88], [4090, 87]];
function grados(metros: number) {
  for (let i = 1; i < EBULLICION.length; i++) {
    const [m1, g1] = EBULLICION[i]!;
    const [m0, g0] = EBULLICION[i - 1]!;
    if (metros <= m1) return g0 + ((g1 - g0) * (metros - m0)) / (m1 - m0);
  }
  return 87;
}

/** Los textos, en la misma escala de 0 a 100 que la coreografía de la escena. */
function crearTextos(seccion: HTMLElement, vertical: boolean) {
  const q = gsap.utils.selector(seccion);
  const palabras = q(".palabra");
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });

  // El titular se abre: la primera línea sube y «mil» y «metros» se apartan.
  // En vertical, donde no rodea la taza, sube entero.
  if (vertical) tl.to(palabras, { yPercent: -260, stagger: 0.35, duration: 8, ease: "power2.in" }, 4.5);
  else
    tl.to(palabras.slice(0, 3), { yPercent: -160, stagger: 0.8, duration: 8, ease: "power2.in" }, 5)
      .to(palabras[3]!, { xPercent: -190, duration: 8, ease: "power2.in" }, 5.5)
      .to(palabras[4]!, { xPercent: 130, duration: 8, ease: "power2.in" }, 5.5);
  tl.to(palabras, { autoAlpha: 0, duration: 2.5 }, 11.5)
    .to(q("[data-escena-pista]"), { autoAlpha: 0, duration: 2 }, 1.5)
    .to(q("[data-escena-intro]"), { autoAlpha: 0, y: -50, duration: 5, ease: "power1.in" }, 4)
    .to(q("[data-altimetro]"), { "--altimetro": 1, duration: 3 }, 12);

  const fase = (nombre: string, entra: number, sale?: number) => {
    const caja = q(`[data-fase="${nombre}"]`);
    const lineas = q(`[data-fase="${nombre}"] .linea > span`);
    const resto = q(`[data-fase="${nombre}"] > :not(.fase-titulo, picture)`);
    tl.set(caja, { visibility: "visible" }, entra)
      .fromTo(lineas, { yPercent: 115 }, { yPercent: 0, duration: 4, stagger: 1, ease: "power3.out" }, entra)
      .fromTo(resto, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 3.5, stagger: 0.7, ease: "power2.out" }, entra + 1.8);
    if (sale === undefined) return;
    tl.to(lineas, { yPercent: -115, duration: 3, stagger: 0.6, ease: "power2.in" }, sale)
      .to(resto, { autoAlpha: 0, y: -22, duration: 2.6, ease: "power1.in" }, sale)
      .set(caja, { visibility: "hidden" }, sale + 4.5);
  };
  fase("cafe", 17, 40);
  fase("leche", 50, 79);
  fase("final", 91);
  // La luz de detrás acompaña a la taza cuando la cámara la aparta del centro.
  if (!vertical)
    tl.to(q("[data-escena-halo]"), { xPercent: 17, scale: 0.86, duration: 18, ease: "sine.inOut" }, 14)
      .to(q("[data-escena-halo]"), { xPercent: -18, duration: 22, ease: "sine.inOut" }, 38)
      .to(q("[data-escena-halo]"), { xPercent: 15, scale: 0.7, duration: 19, ease: "power2.inOut" }, 80);
  tl.set({}, {}, 100);
  return tl;
}

export function iniciarEscena() {
  const seccion = document.querySelector<HTMLElement>("[data-escena]");
  const lienzo = seccion?.querySelector<HTMLCanvasElement>("[data-escena-lienzo]");
  if (!seccion || !lienzo || !raiz.classList.contains("escena-3d")) return;

  const cifra = seccion.querySelector<HTMLElement>("[data-temperatura]")!;
  const metros = seccion.querySelector<HTMLElement>("[data-metros]")!;
  const altimetro = seccion.querySelector<HTMLElement>("[data-altimetro]")!;
  const lugares = [...seccion.querySelectorAll<HTMLElement>("[data-lugar]")];
  // La misma condición que en hero.css.
  const estrecha = matchMedia("(max-aspect-ratio: 1/1)");
  const contexto = gsap.context(() => undefined, seccion);
  let textos!: gsap.core.Timeline;
  contexto.add(() => {
    textos = crearTextos(seccion, estrecha.matches);
  });

  // Al girar el móvil, los textos se colocan de nuevo para la otra composición.
  const alGirar = () => {
    const p = textos.progress();
    textos.revert();
    contexto.add(() => {
      textos = crearTextos(seccion, estrecha.matches);
    });
    textos.progress(p);
  };
  estrecha.addEventListener("change", alGirar);

  let escena: EscenaHervor | undefined;
  let desmontada = false;
  let enPantalla = true;

  let ultimo = -1;
  let preparada = false;
  let ultimoLugar: HTMLElement | undefined;
  let ultimoMetro = -1;
  const formato = new Intl.NumberFormat("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
  const pintar = (p: number) => {
    if (p === ultimo) return;
    ultimo = p;
    textos.progress(p);
    const subida = gsap.utils.clamp(0, 1, (p - 0.05) / 0.85);
    const m = subida * 4090;
    altimetro.style.setProperty("--subida", subida.toFixed(4));
    const temperatura = String(Math.round(grados(m)));
    const altitud = Math.round(m / 10) * 10;
    if (cifra.textContent !== temperatura) cifra.textContent = temperatura;
    if (ultimoMetro !== altitud) {
      metros.textContent = formato.format(altitud);
      ultimoMetro = altitud;
    }
    // El nombre del lugar solo aparece al pasar por él.
    const actual = lugares.find((l) => Math.abs(m - Number(l.dataset.lugar)) < 240);
    if (actual !== ultimoLugar) {
      ultimoLugar?.classList.remove("es-actual");
      actual?.classList.add("es-actual");
      ultimoLugar = actual;
    }
  };
  pintar(0);

  // El recorrido acaba una pantalla antes que la sección: en esa pantalla, la
  // siguiente sube por encima de la escena quieta.
  const recorrido = ScrollTrigger.create({
    trigger: seccion,
    start: "top top",
    end: () => `+=${seccion.offsetHeight - innerHeight * 2}`,
    // Hasta que estén listos ambos vertidos se conserva la portada completa.
    // ScrollTrigger sigue acumulando el destino, sin bloquear el desplazamiento.
    onUpdate: (st) => { if (preparada) escena?.ir(st.progress); },
  });
  const visible = ScrollTrigger.create({
    trigger: seccion,
    start: "top bottom",
    end: () => `+=${seccion.offsetHeight + innerHeight * 0.02}`,
    onToggle: (st) => {
      enPantalla = st.isActive;
      ajustar();
    },
  });
  contexto.add(() => {
    gsap.fromTo(
      seccion.querySelector("[data-escena-telon]"),
      { opacity: 0 },
      { opacity: 0.85, ease: "none", scrollTrigger: { trigger: seccion, start: () => `bottom ${innerHeight * 2}px`, end: () => `bottom ${innerHeight}px`, scrub: true } },
    );
  });

  function ajustar() {
    if (!escena) return;
    if (enPantalla && !document.hidden && !raiz.classList.contains("con-modal")) escena.arrancar();
    else escena.parar();
  }

  const mover = (e: PointerEvent) => {
    if (e.pointerType === "mouse") escena?.apuntar((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };

  function desmontar() {
    if (desmontada) return;
    desmontada = true;
    estrecha.removeEventListener("change", alGirar);
    document.removeEventListener("visibilitychange", ajustar);
    modales.disconnect();
    clearTimeout(plazo);
    seccion!.removeEventListener("pointermove", mover);
    recorrido.kill();
    visible.kill();
    contexto.revert();
    escena?.destruir();
    raiz.classList.remove("escena-3d");
    document.dispatchEvent(new Event("hervor:portada"));
    delete seccion!.dataset.escenaLista;
    delete seccion!.dataset.servicioListo;
    cifra.textContent = "87";
    ScrollTrigger.refresh();
  }

  const modales = new MutationObserver(ajustar);
  modales.observe(raiz, { attributes: true, attributeFilter: ["class"] });
  const plazo = window.setTimeout(desmontar, 30000);
  document.addEventListener("visibilitychange", ajustar);
  seccion.addEventListener("pointermove", mover);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => e.matches && desmontar());

  import("../escena/escena")
    .then(({ crearEscena }) => crearEscena(lienzo, { alAvanzar: pintar, alFallar: desmontar, forzar: /[?&]escena=si/.test(location.search) }))
    .then((creada) => {
      if (desmontada) return creada.destruir();
      escena = creada;
      enPantalla = scrollY < seccion.offsetHeight;
      seccion.dataset.escenaLista = "";
      document.dispatchEvent(new Event("hervor:portada"));
      ajustar();
      return creada.completar().then(() => {
        if (desmontada) return;
        clearTimeout(plazo);
        preparada = true;
        seccion.dataset.servicioListo = "";
        creada.ir(recorrido.progress);
      });
    })
    .catch((error: unknown) => {
      console.warn("La escena 3D no está disponible; se muestran las fotos.", error);
      desmontar();
    });
}
