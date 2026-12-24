// La carta: pestañas (patrón ARIA con activación automática: clic, flechas,
// Inicio y Fin) y el escenario del producto elegido. Al elegir otro, su foto
// vuela en arco desde la lista hasta el centro mientras la anterior vuelve a su
// sitio; el nombre se releva letra a letra, el precio cuenta y la luz toma el
// color del producto. Todo sale de los datos de cada botón: no hay otra copia.
//
// La respuesta es inmediata: nada espera a una descarga ni al cambio anterior.
// Cada foto sale de donde esté en ese momento, así que elegir otra cosa a mitad
// de un vuelo solo la hace cambiar de rumbo.
import { gsap } from "./gsap";

const quieto = () => !document.documentElement.classList.contains("motion");

export function iniciarCarta() {
  const seccion = document.querySelector<HTMLElement>("[data-cartel]");
  const lista = seccion?.querySelector<HTMLElement>("[role='tablist']");
  if (!seccion || !lista) return;
  const pestanas = [...lista.querySelectorAll<HTMLButtonElement>("[role='tab']")];
  const indicador = lista.querySelector<HTMLElement>("[data-indicador]")!;
  const fotos = [...seccion.querySelectorAll<HTMLElement>("[data-foto]")];
  const paneles = [...seccion.querySelectorAll<HTMLElement>("[data-panel]")];
  const productos = [...seccion.querySelectorAll<HTMLButtonElement>("[data-producto]")];
  for (const panel of paneles) panel.hidden = panel !== paneles[0];
  for (const b of productos) b.disabled = false;
  const uno = (s: string) => seccion.querySelector<HTMLElement>(s)!;
  const centro = uno("[data-cartel-centro]");
  const nombre = uno("[data-cartel-nombre]");
  const desc = uno("[data-cartel-desc]");
  const precio = uno("[data-cartel-precio]");
  const voz = uno("[data-cartel-voz]");
  const anillo = uno("[data-cartel-anillo]");
  const granos = seccion.querySelectorAll<HTMLElement>("[data-grano]");

  const texto = (b: Element, clase: string) => b.querySelector(clase)!.textContent!.trim();
  const cifra = (b: Element) => Number(texto(b, ".producto-precio").replace(/\D/g, ""));

  /* ----------------------------------------------- El producto */
  let elegido = productos[0]!;
  let plato = uno("[data-cartel-plato]");
  let giro = 0;
  const cuenta = { v: cifra(elegido) };
  let empuje: gsap.core.Tween | undefined;
  /** Las fotos que hay en escena: la elegida y las que aún se están yendo. */
  const enEscena = new Map<HTMLButtonElement, HTMLElement>([[elegido, plato]]);
  const luces = seccion.querySelectorAll<HTMLElement>("[data-cartel-halo] i");

  /* Las fotos grandes se piden poco a poco: primero las de la categoría abierta,
     o la que se está a punto de elegir. */
  const red = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const anticipar = () => !red?.saveData && !/2g|3g/.test(red?.effectiveType ?? "");
  const sizes = plato.querySelector("img")!.sizes;
  const grandes = new Map<HTMLButtonElement, { img: HTMLImageElement; lista: Promise<void>; ya: boolean }>();
  function respaldo(b: HTMLButtonElement, img: HTMLImageElement) {
    // Si falta el recorte grande todavía se puede consultar el producto.
    const recuperar = () => {
      const miniatura = b.querySelector("img")!;
      img.removeAttribute("srcset");
      img.src = miniatura.currentSrc || miniatura.src;
    };
    if (img.complete && !img.naturalWidth && img.currentSrc) recuperar();
    else img.addEventListener("error", recuperar, { once: true });
  }
  function grande(b: HTMLButtonElement) {
    let g = grandes.get(b);
    if (!g) {
      const img = Object.assign(new Image(Number(b.dataset.ancho), Number(b.dataset.alto)), { alt: b.dataset.alt!, sizes, srcset: b.dataset.srcset!, src: b.dataset.src! });
      respaldo(b, img);
      const nueva = { img, ya: false, lista: img.decode().catch(() => undefined).then(() => void (nueva.ya = true)) };
      grandes.set(b, (g = nueva));
      // Retener solo una categoría completa y los elementos que están saliendo.
      for (const k of grandes.keys()) {
        if (grandes.size <= 5) break;
        if (k !== b && !enEscena.has(k)) grandes.delete(k);
      }
    }
    return g;
  }

  /** El nombre, en palabras que recortan a sus letras. */
  function letras(t: string) {
    const caja = document.createElement("span");
    const piezas: HTMLElement[] = [];
    // El espacio normal parte la línea; el duro mantiene juntas sus palabras.
    t.split(" ").forEach((tramo, i) => {
      const grupo = document.createElement("span");
      grupo.className = "tramo";
      tramo.split("\u00a0").forEach((p, k) => {
        const palabra = document.createElement("span");
        palabra.className = "palabra";
        for (const l of p) {
          const s = document.createElement("span");
          s.textContent = l;
          piezas.push(s);
          palabra.append(s);
        }
        grupo.append(...(k ? ["\u00a0", palabra] : [palabra]));
      });
      caja.append(...(i ? [" ", grupo] : [grupo]));
      // Cuanto más larga la línea más pequeña, para que el producto no la tape.
      if (tramo.length > 9) grupo.classList.add(tramo.length > 12 ? "es-largo" : "es-medio");
      else if (tramo.length === 9 && !tramo.includes("\u00a0")) grupo.classList.add("es-ancho");
    });
    const ultimo = Math.max(1, piezas.length - 1);
    piezas.forEach((pieza, i) => pieza.style.setProperty("--orden", String(i / ultimo)));
    return caja;
  }

  function crearPlato(b: HTMLButtonElement) {
    const caja = plato.cloneNode() as HTMLElement;
    const [pie, base, medio] = b.dataset.apoyo!.split(",");
    caja.style.cssText = `--pie:${pie};--base:${base};--centro:${medio};--escala:${b.dataset.escala}`;
    const { img, lista, ya } = grande(b);
    // Una pestaña recién abierta puede tener currentSrc vacío. Usar su
    // miniatura responsive hasta que la foto de estudio esté decodificada.
    if (ya) caja.append(img);
    else {
      const vista = b.querySelector("img")!.cloneNode() as HTMLImageElement;
      vista.alt = img.alt;
      vista.fetchPriority = "high";
      vista.loading = "eager";
      caja.append(vista);
      void lista.then(() => vista.replaceWith(img));
    }
    return caja;
  }

  /** De dónde sale (o adónde vuelve) un producto: su hueco en la lista. */
  function hueco(b: HTMLButtonElement) {
    const o = b.querySelector(".producto-foto")!.getBoundingClientRect();
    const d = centro.getBoundingClientRect();
    if (!o.width) return null;
    return { x: o.left + o.width / 2 - d.left - d.width / 2, y: o.top + o.height / 2 - d.top - d.height / 2, scale: o.height / d.height };
  }

  function retirar(b: HTMLButtonElement, caja: HTMLElement) {
    gsap.killTweensOf(caja);
    caja.remove();
    enEscena.delete(b);
  }

  function mostrar(b: HTMLButtonElement, sentido = 1, categoria = false) {
    if (b === elegido) return;
    const anterior = elegido;
    elegido = b;
    // Primero se mide y después se escribe: así no hay que recolocar dos veces.
    const viejoNombre = nombre.lastElementChild as HTMLElement;
    const centroNombre = viejoNombre.offsetTop - nombre.offsetHeight / 2;
    const lejos = { x: sentido * innerWidth * 0.5, y: centro.offsetHeight * 0.22 };
    const sale = (categoria ? null : hueco(b)) ?? { ...lejos, scale: 0.5 };
    const vuelve = (categoria ? null : hueco(anterior)) ?? { x: -lejos.x, y: lejos.y, scale: 0.6 };

    anterior.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-pressed", "true");
    voz.textContent = `${texto(b, ".producto-nombre").replaceAll("\u00a0", " ")}, ${texto(b, ".producto-precio")}. ${texto(b, ".producto-desc")}`;
    desc.textContent = texto(b, ".producto-desc");
    const [apagada, encendida] = luces[0]!.classList.contains("es-activa") ? [luces[1]!, luces[0]!] : [luces[0]!, luces[1]!];
    apagada.style.setProperty("--luz", b.dataset.luz!);
    apagada.classList.add("es-activa");
    encendida.classList.remove("es-activa");

    const viejo = plato;
    const regresa = enEscena.get(b); // aún se estaba yendo: da la vuelta
    plato = regresa ?? crearPlato(b);
    if (!regresa) centro.append(plato);
    enEscena.set(b, plato);
    const caja = letras(texto(b, ".producto-nombre"));
    if (quieto()) {
      for (const [k, c] of enEscena) if (k !== b) retirar(k, c);
      nombre.replaceChildren(caja);
      precio.textContent = String(cifra(b));
      return;
    }

    // La que se va arranca ya y se apaga pronto; nunca quedan más de dos yéndose.
    gsap.killTweensOf([viejo, plato]);
    gsap.to(viejo, { ...vuelve, rotation: 14 * sentido, duration: 0.55, ease: "power2.out" });
    gsap.to(viejo, { autoAlpha: 0, duration: 0.2, delay: 0.16, ease: "none", onComplete: () => retirar(anterior, viejo) });
    for (const [k, c] of enEscena) {
      if (enEscena.size <= 3) break;
      if (k !== b && k !== anterior) retirar(k, c);
    }
    // La que llega: horizontal y vertical con distinta curva, y así traza un arco.
    if (!regresa) gsap.set(plato, { ...sale, rotation: 18 * sentido });
    gsap.to(plato, { x: 0, duration: 0.7, ease: "power3.out" });
    gsap.to(plato, { y: 0, autoAlpha: 1, duration: 0.6, ease: "power4.out" });
    gsap.to(plato, { scale: 1, rotation: 0, duration: 0.8, ease: "back.out(1.2)" });

    // Los dos nombres se cruzan: uno sube y el otro llega por debajo.
    for (const n of [...nombre.children]) if (n !== viejoNombre) n.remove();
    viejoNombre.className = "se-va";
    viejoNombre.style.top = `calc(50% + ${centroNombre}px)`;
    caja.className = "llega";
    nombre.append(caja);
    window.setTimeout(() => viejoNombre.remove(), 400);

    gsap.killTweensOf([cuenta, desc, precio.parentElement]);
    gsap.fromTo([precio.parentElement, desc], { autoAlpha: 0.2, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.04, ease: "power3.out" });
    gsap.to(cuenta, { v: cifra(b), duration: 0.45, ease: "power2.out", onUpdate: () => {
      const valor = String(Math.round(cuenta.v));
      if (precio.textContent !== valor) precio.textContent = valor;
    } });

    // El anillo y los granos acompañan el sentido del cambio.
    giro -= 70 * sentido;
    gsap.to(anillo, { rotation: giro, duration: 1.1, ease: "power3.out", overwrite: true });
    empuje?.kill();
    empuje = gsap.fromTo(granos, { xPercent: 0 }, { xPercent: -22 * sentido, duration: 0.4, ease: "power2.out", stagger: 0.03, yoyo: true, repeat: 1 });
  }

  /* ----------------------------------------------- Descargas, sin prisa */
  const reposo = (f: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 200));
  /** Una detrás de otra: no compiten entre sí ni con lo que se está moviendo. */
  async function adelantar(lista: Iterable<HTMLButtonElement>) {
    if (!anticipar()) return;
    for (const b of lista) {
      if (grandes.has(b)) continue;
      await new Promise<void>((r) => reposo(r));
      if (document.hidden || !seccion?.classList.contains("en-pantalla")) return;
      await grande(b).lista;
    }
  }
  const deCategoria = (id: string) => productos.filter((b) => b.closest<HTMLElement>("[data-panel]")!.dataset.panel === id);
  for (const b of productos) for (const ev of ["pointerenter", "pointerdown", "focus"])
    b.addEventListener(ev, () => { if (ev === "pointerdown" || anticipar()) grande(b); });

  /* ----------------------------------------------- Las pestañas */
  const moverIndicador = (p: HTMLElement) => {
    indicador.style.width = `${p.offsetWidth}px`;
    indicador.style.transform = `translateX(${p.offsetLeft}px)`;
  };

  function categoria(pestana: HTMLButtonElement, foco = false, ultimo = false) {
    if (foco) pestana.focus();
    if (pestana.getAttribute("aria-selected") === "true") return;
    const antes = pestanas.findIndex((p) => p.getAttribute("aria-selected") === "true");
    const sentido = pestanas.indexOf(pestana) > antes ? 1 : -1;
    const id = pestana.dataset.pestana!;
    for (const p of pestanas) {
      p.setAttribute("aria-selected", String(p === pestana));
      p.tabIndex = p === pestana ? 0 : -1;
    }
    moverIndicador(pestana);
    for (const f of fotos) f.classList.toggle("es-activa", f.dataset.foto === id);
    for (const panel of paneles) {
      panel.hidden = panel.dataset.panel !== id;
      if (panel.hidden) continue;
      panel.style.setProperty("--sentido", String(sentido));
      // Forzar un reflow entre quitar y poner la clase reinicia la animación.
      panel.classList.remove("entrando");
      void panel.offsetWidth;
      panel.classList.add("entrando");
      const suyos = panel.querySelectorAll<HTMLButtonElement>("[data-producto]");
      mostrar(suyos[ultimo ? suyos.length - 1 : 0]!, sentido, true);
    }
  }

  for (const p of pestanas) for (const ev of ["pointerenter", "focus"]) p.addEventListener(ev, () => void adelantar(deCategoria(p.dataset.pestana!).slice(0, 1)), { once: true });
  lista.addEventListener("click", (e) => {
    const p = (e.target as Element).closest<HTMLButtonElement>("[role='tab']");
    if (p) categoria(p);
  });
  lista.addEventListener("keydown", (e) => {
    const i = pestanas.findIndex((p) => p === document.activeElement);
    if (i < 0) return;
    const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    categoria(pestanas[(destino + pestanas.length) % pestanas.length]!, true);
  });

  /** Siguiente o anterior; al acabar una categoría, sigue la próxima. */
  function pasar(n: number) {
    const i = productos.indexOf(elegido) + n;
    // Una vez indicado el sentido, preparar solo el próximo paso.
    void adelantar([productos[(i + n + productos.length) % productos.length]!]);
    const b = productos[(i + productos.length) % productos.length]!;
    const suya = b.closest<HTMLElement>("[data-panel]")!;
    if (suya.hidden) categoria(pestanas.find((p) => p.dataset.pestana === suya.dataset.panel)!, false, n < 0);
    else mostrar(b, n);
  }

  for (const b of productos)
    b.addEventListener("click", (e) => {
      mostrar(b, productos.indexOf(b) > productos.indexOf(elegido) ? 1 : -1);
      // En el móvil el escenario puede haber quedado por encima.
      if (!e.detail) return; // El teclado conserva a la vista el producto enfocado.
      const r = centro.getBoundingClientRect();
      if (r.top < 0) centro.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
    });
  for (const p of seccion.querySelectorAll<HTMLElement>("[data-cartel-paso]")) p.addEventListener("click", () => pasar(Number(p.dataset.cartelPaso)));

  // Deslizar el producto con el dedo.
  let x0: number | null = null;
  centro.addEventListener("pointerdown", (e) => (x0 = e.pointerType === "mouse" ? null : e.clientX));
  centro.addEventListener("pointerup", (e) => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 44) pasar(e.clientX < x0 ? 1 : -1);
    x0 = null;
  });
  centro.addEventListener("pointercancel", () => (x0 = null));

  const primera = plato.querySelector("img")!;
  respaldo(elegido, primera);
  grandes.set(elegido, { img: primera, lista: Promise.resolve(), ya: true });
  const movil = matchMedia("(max-width: 899px)");
  const cerca = new IntersectionObserver(([e]) => {
    if (!e!.isIntersecting) return;
    primera.loading = "eager";
    if (anticipar()) void primera.decode().catch(() => undefined);
    cerca.disconnect();
  }, { rootMargin: movil.matches && anticipar() ? `${3 * innerHeight}px 0px` : "160% 0px" });
  cerca.observe(centro);
  // Un paso rápido por la carta no necesita el resto de fotos grandes.
  let turno: number | undefined;
  new IntersectionObserver(([e]) => {
    seccion.classList.toggle("en-pantalla", e!.isIntersecting);
    clearTimeout(turno);
    if (!e!.isIntersecting || !anticipar()) return;
    turno = window.setTimeout(() => {
      const grupo = deCategoria(activa().dataset.pestana!);
      const indice = productos.indexOf(elegido);
      const siguiente = productos[(indice + 1) % productos.length]!;
      void adelantar([siguiente, ...grupo]);
    }, movil.matches ? 600 : 0);
  }).observe(centro);

  nombre.replaceChildren(letras(texto(elegido, ".producto-nombre")));
  const activa = () => pestanas.find((p) => p.getAttribute("aria-selected") === "true")!;
  moverIndicador(activa());
  new ResizeObserver(() => moverIndicador(activa())).observe(lista);
  document.fonts?.ready.then(() => moverIndicador(activa()));
  lista.classList.add("con-indicador");
}
