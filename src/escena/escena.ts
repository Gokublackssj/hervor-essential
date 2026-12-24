// La escena principal: monta los modelos, la luz y los líquidos, y dibuja el
// estado que marca la coreografía. Un solo contexto WebGL, que se detiene
// cuando no se ve y se libera entero al destruirla.
//
// Se monta en dos etapas. La primera tiene solo lo que sale en el primer
// fotograma (mesa, plato, taza y granos). Las jarras, los líquidos y el vapor
// llegan después, a trozos, con la portada ya viva: hacen falta al bajar.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
  type Texture,
} from "three";
import urlEntorno from "../assets/escena/entorno.webp?url";
import urlSello from "../assets/escena/sello.webp?url";
import urlMesa from "../assets/escena/mesa-color.webp?url";
import urlMesaNormal from "../assets/escena/mesa-normal.webp?url";
import urlMesaArm from "../assets/escena/mesa-arm.webp?url";
import urlRosetta from "../assets/escena/rosetta.webp?url";
import urlBurbujas from "../assets/escena/burbujas.webp?url";
import { crearCoreografia, estadoInicial, type Estado, type EstadoJarra } from "./coreografia";
import { ALTURA_TAZA, crearGrano, crearJarra, crearPlato, crearTaza, FONDO_TAZA, JARRA_CAFE, JARRA_LECHE, radioInterior, type FormaJarra } from "./geometria";
import { abrirEntorno, subirEntorno } from "./entorno";
import { Granos } from "./granos";
import { calcularLatte, crearEstadoLatte } from "./latte";
import { Chorro, LiquidoJarra, Superficie, crearVapor, type EstadoChorro } from "./liquidos";
import { ceramicaPlato, ceramicaTaza, liberarRuido, materialGrano, materialMesa, metal, servido } from "./materiales";

const rad = Math.PI / 180;
const NIVEL_MIN = FONDO_TAZA + 0.12;
const NIVEL_MAX = 5.42;

/** Escalones de resolución, del mejor al más económico. */
const RESOLUCIONES = [1.5, 1.25, 1, 0.8, 0.65];

/** Estudio cálido (ver README, «La escena 3D»). El entorno se hornea con este
 *  mismo giro: tools/hornear.mjs. */
export const LUZ = { giro: 292, entorno: 0.5, clave: 3.3, contra: 3.2 };

type Opciones = {
  alAvanzar?: (avance: number) => void;
  alFallar?: () => void;
  /** Resolución fija (capturas y pruebas). */
  resolucion?: number;
  /** Acepta también un WebGL emulado por la CPU (?escena=si). */
  forzar?: boolean;
  /** Espera a que esté todo, no solo el primer fotograma (laboratorio). */
  entera?: boolean;
};

type Jarra = { grupo: Group; inclina: Group; cuerpo: Group; liquido: LiquidoJarra; chorro: Chorro; estado: EstadoChorro; labio: Vector3; tilt: number; vaiven: number; impulso: number };

/** Cede el hilo entre dos pasos: el navegador atiende lo pendiente y pinta. */
const respirar = () => new Promise<void>((r) => setTimeout(r));

/** El primer pintado de la página (o un segundo y medio, si no se anuncia). */
const pintada = () =>
  new Promise<void>((r) => {
    if (performance.getEntriesByName("first-contentful-paint").length) return r();
    new PerformanceObserver((l, o) => {
      if (!l.getEntriesByName("first-contentful-paint").length) return;
      o.disconnect();
      r();
    }).observe({ type: "paint", buffered: true });
    setTimeout(r, 1500);
  });

async function abrirTextura(url: string) {
  const t = await new TextureLoader().loadAsync(url);
  // Descomprimida ya, fuera del hilo principal: subirla a la GPU no lo detiene.
  await (t.image as HTMLImageElement).decode();
  return t;
}

export async function crearEscena(lienzo: HTMLCanvasElement, opciones: Opciones = {}) {
  // Los recursos se piden antes de crear el contexto, que también tarda.
  const recursos = Promise.all([abrirEntorno(urlEntorno), ...[urlSello, urlMesa, urlMesaNormal, urlMesaArm].map(abrirTextura)] as const);
  // Los del café, cuando ya están los de la taza: no compiten con el arranque.
  const recursosCafe = recursos.then(() => Promise.all([urlRosetta, urlBurbujas].map(abrirTextura)));
  recursosCafe.catch(() => undefined); // quien falla es el await de abajo
  // Y el contexto, cuando la página ya se ha pintado: crearlo detiene el hilo.
  await pintada();
  await respirar();
  const renderer = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !opciones.forzar });
  renderer.shadowMap.enabled = true;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  await respirar();
  const [atlas, sello, mesaColor, mesaNormal, mesaArm] = (await recursos) as [ImageData, Texture, Texture, Texture, Texture];

  const escena = new Scene();
  const camara = new PerspectiveCamera(26, 1, 5, 140);

  /* ----------------------------------------------- Luces */
  const clave = new DirectionalLight(0xffdcb6, LUZ.clave);
  clave.position.set(-14, 17, 6);
  clave.target.position.set(0, 2, 0);
  clave.castShadow = true;
  clave.shadow.mapSize.set(2048, 2048);
  Object.assign(clave.shadow.camera, { left: -13, right: 13, top: 13, bottom: -11, near: 4, far: 48 });
  clave.shadow.radius = 5;
  clave.shadow.normalBias = 0.045;
  clave.shadow.bias = -0.0004;
  const contra = new DirectionalLight(0xffb987, LUZ.contra);
  contra.position.set(9, 7, -14);
  escena.add(clave, clave.target, contra);

  const entorno = subirEntorno(renderer, atlas);
  await respirar();
  escena.environment = entorno.texture;
  escena.environmentIntensity = LUZ.entorno;

  /* ----------------------------------------------- Mesa, plato y taza */
  const anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const gMesa = new PlaneGeometry(90, 90);
  gMesa.rotateX(-Math.PI / 2);
  for (const t of [mesaColor, mesaNormal, mesaArm]) {
    t.repeat.set(2.1, 2.1);
    t.rotation = 0.35;
  }
  const mMesa = materialMesa(mesaColor, mesaNormal, mesaArm, anis);
  const mesa = new Mesh(gMesa, mMesa);
  mesa.receiveShadow = true;
  mesa.renderOrder = -1;

  sello.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mTaza = ceramicaTaza(sello);
  const gTaza = crearTaza(112);
  const taza = new Group();
  const cuerpoTaza = new Mesh(gTaza.cuerpo, mTaza);
  const orejaTaza = new Mesh(gTaza.oreja, mTaza);
  await respirar();
  const plato = new Mesh(crearPlato(112), ceramicaPlato());
  for (const m of [cuerpoTaza, orejaTaza, plato]) m.castShadow = m.receiveShadow = true;
  taza.add(cuerpoTaza, orejaTaza);
  taza.position.y = ALTURA_TAZA - 0.12;
  const granos = new Granos(crearGrano(30, 44), materialGrano());
  escena.add(mesa, plato, taza, granos.malla);

  /* ----------------------------------------------- Segunda etapa: lo que sirve el café */
  function montarJarra(forma: FormaJarra, material: MeshStandardMaterial, liquido: MeshStandardMaterial, orilla: Color, chorro: Chorro, direccion: Vector3): Jarra {
    const g = crearJarra(forma, 88);
    const grupo = new Group();
    const inclina = new Group();
    const cuerpo = new Group();
    // El grupo gira sobre la punta del pico: así el chorro nunca se despega.
    cuerpo.position.copy(g.labio).negate();
    const pared = new Mesh(g.cuerpo, material);
    const mango = new Mesh(g.mango, material);
    pared.castShadow = mango.castShadow = true;
    const l = new LiquidoJarra(g.paredes, g.labio, liquido, orilla);
    cuerpo.add(pared, mango, l.malla);
    inclina.add(cuerpo);
    grupo.add(inclina);
    grupo.rotation.y = Math.atan2(-direccion.z, direccion.x);
    return {
      grupo, inclina, cuerpo, liquido: l, chorro, labio: g.labio, tilt: 0, vaiven: 0, impulso: 0,
      estado: { desde: new Vector3(), hasta: new Vector3(), direccion, cabeza: 0, cola: 0, radio: 0.24 },
    };
  }
  async function montarServicio() {
    const jarraCafe = montarJarra(
      JARRA_CAFE,
      metal(0xd9794a, 0.24, "cobre"),
      new MeshStandardMaterial({ color: new Color(0.03, 0.0105, 0.004), roughness: 0.16 }),
      new Color(0.56, 0.29, 0.1),
      new Chorro(new Color(0.05, 0.017, 0.006), new Color(0.50, 0.19, 0.05), 0.08, "chorro-cafe"),
      new Vector3(-0.93, 0, 0.37).normalize(),
    );
    jarraCafe.estado.radio = 0.23;
    await respirar();
    const jarraLeche = montarJarra(
      JARRA_LECHE,
      metal(0xd3cfca, 0.2, "acero"),
      new MeshStandardMaterial({ color: new Color(0.84, 0.76, 0.64), roughness: 0.3 }),
      new Color(0.95, 0.88, 0.76),
      new Chorro(new Color(0.86, 0.775, 0.65), new Color(0.90, 0.80, 0.66), 0.2, "chorro-leche"),
      new Vector3(0.02, 0, 1).normalize(),
    );
    jarraLeche.estado.radio = 0.27;
    await respirar();
    const [rosetta, burbujas] = (await recursosCafe) as [Texture, Texture];
    if (destruida) return;
    texturasCafe.push(rosetta, burbujas);
    const superficie = new Superficie(1024, anis, rosetta, burbujas);
    for (const t of texturasCafe) {
      renderer.initTexture(t);
      await respirar();
    }
    const vapor = crearVapor();
    vapor.malla.position.y = ALTURA_TAZA + 4.6;
    return { jarraCafe, jarraLeche, superficie, vapor };
  }
  const texturasCafe: Texture[] = [];
  let servicio: Awaited<ReturnType<typeof montarServicio>> | undefined;

  const pendientes: Object3D[] = [];

  /** Compilar los materiales antes de iniciar el recorrido. */
  async function completar() {
    const s = await montarServicio();
    if (!s || destruida) return;
    const piezas = [s.jarraCafe.grupo, s.jarraCafe.chorro.malla, s.jarraLeche.grupo, s.jarraLeche.chorro.malla, s.vapor.malla];
    const todo = new Group().add(...piezas, s.superficie.malla);
    await Promise.all([renderer.compileAsync(todo, camara, escena), s.superficie.compilar(renderer)]);
    if (destruida) return;
    escena.add(...piezas);
    taza.add(s.superficie.malla);
    servicio = s;
    s.superficie.actualizar(renderer, { cafe: 0, mezcla: 0, latte, impacto, fuerza: 0, nivel: 0 }, 0);
    // Subir una pieza por cuadro de la animación normal. Evita dibujar doce
    // veces más la escena completa y no trabaja si la portada está en pausa.
    if (!opciones.entera) pendientes.push(...piezas, s.superficie.malla);
  }

  function ensayar(pieza: Object3D) {
    const antes = pieza.scale.clone();
    pieza.visible = true;
    pieza.scale.setScalar(1e-5);
    const recortes: Object3D[] = [];
    pieza.traverse((o) => {
      if (o.frustumCulled) recortes.push(o);
      o.frustumCulled = false;
    });
    renderer.render(escena, camara);
    for (const o of recortes) o.frustumCulled = true;
    pieza.scale.copy(antes);
    pieza.visible = false;
  }

  /* ----------------------------------------------- Estado → escena */
  const estado: Estado = estadoInicial();
  const latte = crearEstadoLatte();
  const impacto = new Vector2();
  const giroTotal = new Quaternion();
  const FUERA_CAFE = new Vector3(20, 13, -4);
  const FUERA_LECHE = new Vector3(-9, 14, -24);
  const puntero = { x: 0, y: 0, sx: 0, sy: 0 };
  let ancho = 1, alto = 1, vertical = false, encuadre = 1;
  let linea = crearCoreografia(estado, false);

  function colocarJarra(j: Jarra, e: EstadoJarra, fuera: Vector3, x: number, z: number, ySup: number, dt: number) {
    j.grupo.visible = e.entra > 0.002;
    const alcance = 0.35 + Math.min(1.5, e.alto * 0.16);
    const d = j.estado.direccion;
    j.grupo.position.set(x - d.x * alcance, ySup + e.alto, z - d.z * alcance).addScaledVector(fuera, 1 - e.entra);
    j.inclina.rotation.z = -e.tilt * rad;
    j.estado.desde.copy(j.grupo.position);
    j.estado.hasta.set(x, ySup, z);
    j.estado.cabeza = e.cabeza;
    j.estado.cola = e.cola;
    if (j.grupo.visible) {
      giroTotal.copy(j.grupo.quaternion).multiply(j.inclina.quaternion);
      // Balanceo: la superficie se retrasa cuando la jarra gira y vuelve como un
      // péndulo. Solo existe en movimiento; en reposo es cero.
      const giro = dt > 0 ? Math.max(-3, Math.min(3, ((e.tilt - j.tilt) * rad) / dt)) : 0;
      j.impulso += (giro * 0.9 - j.vaiven * 90 - j.impulso * 9) * dt;
      j.vaiven = dt > 0 ? Math.max(-0.12, Math.min(0.12, j.vaiven + j.impulso * dt)) : 0;
      j.liquido.actualizar(giroTotal, e.nivel, Math.min(1, e.cabeza * 3) * (1 - Math.min(1, e.cola * 3)), j.vaiven);
      j.tilt = e.tilt;
    }
  }

  function dibujar(tiempo: number, dt = 0) {
    const s = estado;

    // Cámara en esféricas alrededor de la taza, con el encuadre desplazado para
    // dejar sitio al texto sin deformar la perspectiva.
    const quieto = Math.min(1, Math.max(0, (80 - s.el) / 40));
    const az = (s.az + (Math.sin(tiempo * 0.23) * 0.9 + puntero.sx * 3.2) * quieto) * rad;
    const el = (s.el + (Math.sin(tiempo * 0.31) * 0.35 - puntero.sy * 1.6) * quieto) * rad;
    const dist = s.dist * encuadre;
    camara.position.set(Math.sin(az) * Math.cos(el) * dist, s.mira + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camara.lookAt(0, s.mira, 0);
    camara.setViewOffset(ancho, alto, -s.ox * ancho, -s.oy * alto, ancho, alto);

    granos.actualizar(s.deriva, s.caida, tiempo);
    if (servicio) servir(servicio, tiempo, dt);
    const pieza = pendientes.shift();
    if (pieza && !pieza.visible) ensayar(pieza);
    else renderer.render(escena, camara);
  }

  function servir({ jarraCafe, jarraLeche, superficie, vapor }: NonNullable<typeof servicio>, tiempo: number, dt: number) {
    const s = estado;
    // Café: el nivel local manda sobre el radio, y así siempre toca la pared.
    calcularLatte(s.latte, latte);
    const y = NIVEL_MIN + (NIVEL_MAX - NIVEL_MIN) * s.nivel;
    const r = radioInterior(y);
    superficie.malla.visible = s.cafe > 0.002;
    servido.uNivel.value = y;
    servido.uCafe.value = Math.min(1, s.cafe * 4);
    superficie.malla.position.y = y;
    superficie.malla.scale.set(r + 0.012, 0.055, r + 0.012);
    const ySup = y + taza.position.y;

    // Punto de impacto: el café, algo descentrado y girando despacio; la leche,
    // donde manda el dibujo.
    const conLeche = s.jarraLeche.entra > 0;
    if (conLeche) {
      const k = Math.min(1, s.mezcla * 1.05);
      const vuelta = s.mezcla * 9;
      const libre = 1 - Math.min(1, Math.max(0, (s.mezcla - 0.72) / 0.28));
      impacto.set(latte.punta.x * k + Math.cos(vuelta) * 0.2 * libre, latte.punta.y + Math.sin(vuelta) * 0.2 * libre);
    } else impacto.set(0.16 + Math.cos(s.cafe * 7) * 0.12, 0.05 + Math.sin(s.cafe * 7) * 0.12);
    const ix = impacto.x * r;
    const iz = -impacto.y * r;
    colocarJarra(jarraCafe, s.jarraCafe, FUERA_CAFE, conLeche ? 0.16 * r : ix, conLeche ? -0.05 * r : iz, ySup, dt);
    colocarJarra(jarraLeche, s.jarraLeche, FUERA_LECHE, ix, iz, ySup, dt);
    jarraCafe.chorro.actualizar(jarraCafe.estado, tiempo);
    jarraLeche.chorro.actualizar(jarraLeche.estado, tiempo);

    const golpe = (e: EstadoJarra) => (e.cabeza >= 0.98 ? 1 - e.cola : 0);
    const fuerza = Math.max(golpe(s.jarraCafe), golpe(s.jarraLeche) * (1 - 0.72 * Math.min(1, s.latte * 8)));
    if (superficie.malla.visible) superficie.actualizar(renderer, { cafe: s.cafe, mezcla: s.mezcla, latte, impacto, fuerza, nivel: s.nivel }, tiempo);

    vapor.malla.visible = s.vapor > 0.01;
    vapor.material.uniforms.uTiempo!.value = tiempo;
    vapor.material.uniforms.uFuerza!.value = s.vapor;
  }

  /* ----------------------------------------------- Tamaño y resolución */
  const mejor = Math.max(0, RESOLUCIONES.findIndex((r) => r <= Math.max(1, Math.min(devicePixelRatio, 1.5)) + 0.01));
  let nivelRes = mejor;
  const resolucion = () => opciones.resolucion ?? RESOLUCIONES[nivelRes]!;
  function medir() {
    ancho = Math.max(1, lienzo.clientWidth);
    alto = Math.max(1, lienzo.clientHeight);
    const eraVertical = vertical;
    vertical = ancho <= alto;
    // En pantallas estrechas la cámara se aleja hasta que la taza cabe.
    encuadre = Math.max(1, vertical ? 0.6 / Math.min(0.5, ancho / alto) : 1.6 / (ancho / alto));
    camara.aspect = ancho / alto;
    if (vertical !== eraVertical) {
      linea.kill();
      linea = crearCoreografia(estado, vertical);
      linea.progress(avance);
    }
    previo = 0;
    renderer.setPixelRatio(resolucion());
    renderer.setSize(ancho, alto, false);
  }

  /* ----------------------------------------------- Bucle */
  let meta = 0, avance = 0, reloj = 0, previo = 0, cuadro = 0, activa = false, destruida = false;
  let lento = 0, muestras = 0, buenas = 0, intentos = 2;
  const medidas = { ms: 0, fps: 0 };

  // Mantener el movimiento ambiental a 30 Hz sin reducir detalle. El puntero
  // y el scroll recuperan la frecuencia de pantalla en el siguiente cuadro.
  let reposo = false;
  function paso(ahora: number) {
    if (!activa) return;
    cuadro = requestAnimationFrame(paso);
    const quieta = meta === avance && Math.abs(puntero.x - puntero.sx) + Math.abs(puntero.y - puntero.sy) < 0.002;
    // En el plano cenital ya no hay vapor ni granos en movimiento.
    if (quieta && previo && avance >= 0.97 && estado.el >= 80) return;
    if (quieta && previo && ahora - previo < 1000 / 30 - 1) return;
    const dt = previo ? ahora - previo : 16.7;
    previo = ahora;
    const s = Math.min(0.05, dt / 1000);
    reloj += s;
    // Suavizado propio: el desplazamiento sigue siendo el del navegador.
    const falta = meta - avance;
    // Con fotogramas lentos, seguir el scroll sin acumular segundos de
    // retraso. La simulación del líquido conserva su paso máximo de 50 ms.
    const pasoScroll = Math.min(0.2, dt / 1000);
    avance = Math.abs(falta) < 0.00005 ? meta : avance + falta * (1 - Math.exp(-pasoScroll * 7.5));
    puntero.sx += (puntero.x - puntero.sx) * (1 - Math.exp(-s * 3));
    puntero.sy += (puntero.y - puntero.sy) * (1 - Math.exp(-s * 3));
    if (falta) {
      linea.progress(avance);
      opciones.alAvanzar?.(avance);
    }
    dibujar(reloj, s);
    if (!quieta && !reposo) vigilar(dt);
    reposo = quieta;
  }

  /** Si el equipo no llega, baja la resolución antes que perder fluidez. */
  function vigilar(dt: number) {
    if (dt > 250) return;
    medidas.ms += (dt - medidas.ms) * 0.08;
    medidas.fps = 1000 / medidas.ms;
    if (opciones.resolucion || document.hidden || reloj < 1) return;
    muestras++;
    if (dt > 23) lento++;
    if (muestras < 45) return;
    if (lento > 24 && nivelRes < RESOLUCIONES.length - 1) {
      nivelRes++;
      buenas = 0;
      medir();
    } else if (lento < 3 && nivelRes > mejor && ++buenas > 6 && intentos > 0) {
      // Un bache al cargar no condena a toda la visita: se vuelve a probar.
      nivelRes--;
      intentos--;
      buenas = 0;
      medir();
    }
    muestras = lento = 0;
  }

  const alPerder = (e: Event) => {
    e.preventDefault();
    parar();
    opciones.alFallar?.();
  };
  lienzo.addEventListener("webglcontextlost", alPerder);
  const observador = new ResizeObserver(medir);
  observador.observe(lienzo);

  function arrancar() {
    if (activa || destruida) return;
    activa = true;
    previo = 0;
    cuadro = requestAnimationFrame(paso);
  }
  function parar() {
    activa = false;
    cancelAnimationFrame(cuadro);
  }

  medir();
  for (const t of [sello, mesaColor, mesaNormal, mesaArm]) {
    renderer.initTexture(t);
    await respirar();
  }
  await renderer.compileAsync(escena, camara);
  linea.progress(0);
  dibujar(0);
  if (opciones.entera) await completar();

  return {
    arrancar,
    parar,
    completar,
    /** Avance de la secuencia, de 0 a 1. */
    ir(p: number, alInstante = false) {
      meta = Math.min(1, Math.max(0, p));
      if (alInstante) {
        avance = meta;
        linea.progress(avance);
        opciones.alAvanzar?.(avance);
      }
    },
    apuntar(x: number, y: number) {
      puntero.x = x;
      puntero.y = y;
    },
    /** Un solo cuadro en un punto exacto (capturas y controles de desarrollo). */
    fijar(p: number, tiempo = 2) {
      parar();
      meta = avance = p;
      linea.progress(p);
      opciones.alAvanzar?.(p);
      dibujar(tiempo);
    },
    /** El estado actual con otro encuadre (fotos fijas de la página sin 3D). */
    retratar(encuadreFijo: Partial<Pick<Estado, "az" | "el" | "dist" | "mira" | "ox" | "oy">>) {
      const antes = encuadre;
      encuadre = 1;
      Object.assign(estado, encuadreFijo);
      dibujar(2);
      encuadre = antes;
    },
    estado,
    camara,
    renderer,
    escena,
    medidas,
    get jarras() {
      return { cafe: servicio!.jarraCafe, leche: servicio!.jarraLeche };
    },
    get superficie() {
      return servicio!.superficie.malla;
    },
    granos: granos.malla,
    get avance() {
      return avance;
    },
    destruir() {
      parar();
      destruida = true;
      observador.disconnect();
      lienzo.removeEventListener("webglcontextlost", alPerder);
      linea.kill();
      servicio?.superficie.liberar();
      entorno.dispose();
      liberarRuido();
      escena.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      });
      for (const t of [mesaColor, mesaNormal, mesaArm, sello, ...texturasCafe]) t.dispose();
      renderer.dispose();
    },
  };
}

export type EscenaHervor = Awaited<ReturnType<typeof crearEscena>>;
