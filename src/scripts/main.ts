import { iniciarEscena } from "./escena";
import { iniciarMovimiento } from "./movimiento";
import { iniciarNavegacion } from "./navegacion";
import { iniciarMenu } from "./menu";
import { iniciarCarta } from "./carta";
import { iniciarVisor } from "./visor";
import { iniciarHorario } from "./horario";
import { iniciarReserva } from "./reserva";
import { iniciarAvisos } from "./aviso";

// También si el módulo llega después del plazo de Base.astro.
document.documentElement.classList.add("js");
iniciarNavegacion();
iniciarMenu();
iniciarCarta();
iniciarVisor();
iniciarHorario();
iniciarReserva();
iniciarAvisos();
document.documentElement.dataset.listo = "";
iniciarEscena();
iniciarMovimiento();

// En móvil la portada 3D ocupa seis pantallas. Mientras el visitante
// siga arriba, reservar el ancho de banda para la taza y los dos vertidos.
const pedirFondos = () => {
  const raiz = document.documentElement;
  const pedir = () => {
    raiz.dataset.fondos = "";
    const sala = document.querySelector<HTMLImageElement>("[data-casa-foto] img");
    const red = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const ahorrar = red?.saveData || /2g|3g/.test(red?.effectiveType ?? "");
    const movil = matchMedia("(max-width: 899px)").matches;
    const interior = () => {
      raiz.dataset.interior = "";
      if (!ahorrar && sala) {
        sala.loading = "eager";
        void sala.decode().catch(() => undefined);
      }
    };
    if (movil && sala && raiz.classList.contains("escena-3d") && !location.hash) {
      // También si un enlace salta por encima de la sala hasta la carta o el pie.
      const cerca = new IntersectionObserver(([entrada]) => {
        if (!entrada!.isIntersecting) return;
        cerca.disconnect();
        interior();
      }, { rootMargin: `1000000px 0px ${3 * innerHeight}px 0px` });
      cerca.observe(sala);
    } else interior();
    if (ahorrar) return;
    // Descomprimir las fotos próximas de una en una antes del primer parallax.
    const preparar = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        preparar.unobserve(e.target);
        const img = e.target as HTMLImageElement;
        cola = cola.then(async () => {
          if (img.getBoundingClientRect().bottom < 0) return;
          img.loading = "eager";
          await img.decode().catch(() => undefined);
        });
      }
    }, { rootMargin: movil ? `0px 0px ${4 * innerHeight}px 0px` : "0px 0px 300% 0px" });
    let cola = Promise.resolve();
    document.querySelectorAll(".casa-barra img, .historia img, .mosaico img, .visitanos img").forEach((img) => preparar.observe(img));
  };
  if ("requestIdleCallback" in window) requestIdleCallback(pedir, { timeout: 2500 });
  else setTimeout(pedir, 600);
};
if (document.readyState === "complete") pedirFondos();
else addEventListener("load", pedirFondos, { once: true });
