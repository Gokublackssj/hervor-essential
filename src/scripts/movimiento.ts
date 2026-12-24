// Movimiento general de la página, con CSS y unas pocas líneas de JavaScript.
//
// - Revelados: cada [data-revelar] recibe .es-visible la primera vez que entra
//   en pantalla; movimiento.css define cada tipo (subir, desde un lado, las
//   listas, las filas del horario).
// - Navegación: la pastilla sigue a la sección que se lee y, en el móvil, la
//   cápsula se oculta al bajar y vuelve al subir.
// - Lo que va ligado al scroll en cada sección está en secciones.ts, y la
//   portada 3D, en escena.ts.
//
// Con movimiento reducido (html sin .motion), todo está visible desde el
// principio y nada se mueve: este archivo solo deja la navegación funcionando.

import { iniciarSecciones } from "./secciones";

const raiz = document.documentElement;
const conMovimiento = () => raiz.classList.contains("motion");

function revelados() {
  const elementos = [...document.querySelectorAll<HTMLElement>("[data-revelar]")];
  if (!("IntersectionObserver" in window)) {
    elementos.forEach((e) => e.classList.add("es-visible"));
    return;
  }
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.classList.add("es-visible");
        observador.unobserve(entrada.target);
      }
    },
    // Hacia arriba no hay límite: lo que un scroll muy rápido se salta también
    // cuenta como visto y no se queda oculto.
    { rootMargin: "1000000px 0px -10% 0px", threshold: 0.12 },
  );
  elementos.forEach((e) => observador.observe(e));
}

/** La cápsula: en el móvil se aparta al bajar y vuelve al subir. Un salto a otra
 *  sección no es bajar leyendo: al llegar, el menú está a la vista. */
function cabecera() {
  const cab = document.querySelector<HTMLElement>("[data-cabecera] .capsula");
  if (!cab) return;
  let anterior = scrollY;
  let pendiente = false;
  const pintar = () => {
    pendiente = false;
    const y = scrollY;
    if (Math.abs(y - anterior) <= 6) return;
    cab.classList.toggle("oculta", y > anterior && y > 160 && y - anterior < innerHeight);
    anterior = y;
  };
  addEventListener("scroll", () => {
    if (!pendiente) {
      pendiente = true;
      requestAnimationFrame(pintar);
    }
  }, { passive: true });
  // Con el foco dentro (teclado), se queda visible.
  cab.addEventListener("focusin", () => cab.classList.remove("oculta"));
}

/** La pastilla que se desliza hasta la sección que cruza el centro de la
 *  pantalla. En la portada no hay ninguna marcada. */
function seccionActiva() {
  const nav = document.querySelector<HTMLElement>("[data-nav]");
  const pastilla = nav?.querySelector<HTMLElement>("[data-nav-indicador]");
  if (!nav || !pastilla || !("IntersectionObserver" in window)) return;
  const enlaces = [...nav.querySelectorAll<HTMLAnchorElement>("a")];
  let activo: HTMLAnchorElement | undefined;
  const colocar = () => {
    if (!activo?.offsetWidth) return;
    pastilla.style.width = `${activo.offsetWidth}px`;
    pastilla.style.transform = `translateX(${activo.offsetLeft}px)`;
  };
  const marcar = (nuevo?: HTMLAnchorElement) => {
    if (nuevo === activo) return;
    activo?.removeAttribute("aria-current");
    // Si estaba escondida, aparece ya en su sitio en lugar de llegar desde lejos.
    pastilla.classList.toggle("se-desliza", Boolean(activo));
    activo = nuevo;
    activo?.setAttribute("aria-current", "location");
    colocar();
    pastilla.classList.toggle("es-visible", Boolean(activo));
  };
  const observador = new IntersectionObserver(
    (entradas) => {
      const e = entradas.find((x) => x.isIntersecting);
      if (e) marcar(enlaces.find((a) => a.hash === `#${e.target.id}`));
    },
    { rootMargin: "-50% 0px -49% 0px" },
  );
  for (const s of [document.querySelector("#inicio"), ...enlaces.map((a) => document.querySelector(a.hash))]) if (s) observador.observe(s);
  new ResizeObserver(colocar).observe(nav);
}

export function iniciarMovimiento() {
  cabecera();
  seccionActiva();
  if (!conMovimiento()) return;
  revelados();
  // El primer cuadro y los controles no esperan a los efectos del resto de la página.
  let deshacer: (() => void) | undefined;
  const montar = () => requestAnimationFrame(() => {
    if (conMovimiento()) deshacer = iniciarSecciones();
  });
  if (raiz.classList.contains("escena-3d") && matchMedia("(max-width: 899px)").matches && !scrollY && !location.hash) {
    // Dar al primer cuadro 3D prioridad sobre los efectos fuera de pantalla.
    // Si se baja antes, montar en el acto, incluso con WebGL lento o fallido.
    const eventos = new AbortController();
    const iniciar = () => {
      eventos.abort();
      montar();
    };
    addEventListener("scroll", iniciar, { passive: true, signal: eventos.signal });
    document.addEventListener("hervor:portada", iniciar, { signal: eventos.signal });
  } else montar();
  // Si el visitante activa «reducir movimiento» con la página abierta: todo
  // visible y quieto al instante.
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
    if (!e.matches || !conMovimiento()) return;
    raiz.classList.remove("motion");
    deshacer?.();
  });
}
