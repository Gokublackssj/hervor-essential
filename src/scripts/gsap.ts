// Un solo punto de entrada para GSAP y ScrollTrigger.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
// En el móvil, la barra del navegador cambia el alto sin que la página cambie.
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger };
