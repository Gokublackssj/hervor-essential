// Saltos largos entre secciones. Recorrer la escena entera para llegar a la
// carta marea: si el destino está a más de dos pantallas, una cortina tapa la
// página, el salto es instantáneo y la cortina se va. El ancla funciona igual
// que siempre (dirección, foco e historial). Con movimiento reducido o sin
// JavaScript, son enlaces normales.
import { gsap } from "./gsap";

export function iniciarNavegacion() {
  const cortina = document.querySelector<HTMLElement>("[data-cortina]");
  if (!cortina) return;
  const marca = cortina.firstElementChild;
  let salto: gsap.core.Timeline | undefined;
  let hacia: { destino: HTMLElement; hash: string } | undefined; // mientras la cortina sube

  const saltar = () => {
    const { destino, hash } = hacia!;
    hacia = undefined;
    history.pushState(null, "", hash);
    destino.scrollIntoView({ behavior: "instant", block: "start" });
    // El foco sigue al destino, como en un ancla normal.
    destino.setAttribute("tabindex", "-1");
    destino.focus({ preventScroll: true });
    destino.addEventListener("blur", () => destino.removeAttribute("tabindex"), { once: true });
  };

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!document.documentElement.classList.contains("motion")) return;
    const enlace = (e.target as Element).closest<HTMLAnchorElement>("a[href^='#']:not(.skip)");
    const destino = enlace && document.querySelector<HTMLElement>(enlace.hash);
    if (!enlace || !destino) return;
    // Si se cambia de idea con la cortina subiendo, solo cambia el destino.
    if (hacia) {
      e.preventDefault();
      hacia = { destino, hash: enlace.hash };
      return;
    }
    if (Math.abs(destino.getBoundingClientRect().top) < innerHeight * 2) return;
    e.preventDefault();
    hacia = { destino, hash: enlace.hash };
    const lado = destino.getBoundingClientRect().top < 0 ? -1 : 1;
    salto?.kill();
    salto = gsap
      .timeline()
      .set(cortina, { visibility: "visible" })
      .fromTo(cortina, { yPercent: 100 * lado }, { yPercent: 0, duration: 0.42, ease: "power3.out" })
      .fromTo(marca, { yPercent: 60 * lado, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.34, ease: "power3.out" }, 0.1)
      .add(saltar)
      .to(marca, { yPercent: -60 * lado, autoAlpha: 0, duration: 0.24, ease: "power2.in" }, "+=0.08")
      .to(cortina, { yPercent: -100 * lado, duration: 0.45, ease: "power3.inOut" }, "<0.05")
      .set(cortina, { visibility: "hidden" });
  });
}
