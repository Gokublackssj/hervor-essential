// Líquidos sin simulación física: la superficie del café, los chorros, el
// líquido dentro de las jarras y el vapor. Todos son funciones del avance de la
// escena (más un tiempo que solo anima ondas pequeñas), así que se recorren
// igual hacia delante y hacia atrás.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  RepeatWrapping,
  SRGBColorSpace,
  Vector4,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import { GLSL_LATTE, MAX_GOTAS, type EstadoLatte } from "./latte";
import { GLSL_RUIDO_2D } from "./ruido";

/* ------------------------------------------------- Superficie del café */

function disco(anillos: number, lados: number) {
  const pos: number[] = [0, 0, 0];
  for (let a = 1; a <= anillos; a++) {
    // Más anillos junto al borde, donde el líquido trepa por la pared.
    const r = 1 - (1 - a / anillos) ** 1.7;
    for (let l = 0; l < lados; l++) {
      const t = (l / lados) * Math.PI * 2;
      pos.push(Math.cos(t) * r, Math.exp(-(1 - r) / 0.022), -Math.sin(t) * r);
    }
  }
  const idx: number[] = [];
  for (let l = 0; l < lados; l++) idx.push(0, 1 + l, 1 + ((l + 1) % lados));
  for (let a = 0; a < anillos - 1; a++)
    for (let l = 0; l < lados; l++) {
      const i = 1 + a * lados + l;
      const j = 1 + a * lados + ((l + 1) % lados);
      idx.push(i, i + lados, j, j, i + lados, j + lados);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setIndex(idx);
  return g;
}

export type EstadoSuperficie = {
  /** 0 a 1: café servido. */
  cafe: number;
  /** 0 a 1: leche mezclada bajo la crema. */
  mezcla: number;
  latte: EstadoLatte;
  /** Dónde cae el chorro, en el disco (x, y hacia el fondo), y con qué fuerza. */
  impacto: Vector2;
  fuerza: number;
  /** 0 a 1: lo llena que está la taza (dentro llega menos luz). */
  nivel: number;
};

export class Superficie {
  readonly malla: Mesh;
  private readonly destino: WebGLRenderTarget;
  private readonly pase: ShaderMaterial;
  private readonly escena = new Scene();
  private readonly camara = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly uniformes;
  private firma = "";

  constructor(lado: number, anisotropia: number, rosetta: Texture, burbujas: Texture) {
    rosetta.colorSpace = SRGBColorSpace;
    burbujas.wrapS = burbujas.wrapT = RepeatWrapping;
    burbujas.anisotropy = anisotropia;
    this.destino = new WebGLRenderTarget(lado, lado, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    this.destino.texture.anisotropy = anisotropia;
    this.pase = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uRosetta: { value: rosetta },
        uGotas: { value: Array.from({ length: MAX_GOTAS }, () => new Vector4()) },
        uPrimera: { value: 0 },
        uFalta: { value: 0 },
        uLatte: { value: 0 },
        uTrazo: { value: 0 },
        uPuntaY: { value: 0 },
        uCafe: { value: 0 },
        uMezcla: { value: 0 },
        uImpacto: { value: new Vector2() },
        uFuerza: { value: 0 },
      },
      vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // Sale el color ya resuelto (en raíz cuadrada, para no perder los oscuros)
      // y, en alfa, el grosor de la espuma.
      fragmentShader: /* glsl */ `
        varying vec2 vP;
        uniform sampler2D uRosetta;
        uniform float uCafe, uMezcla, uLatte, uFuerza;
        uniform vec2 uImpacto;
        ${GLSL_RUIDO_2D}
        ${GLSL_LATTE}
        vec3 leerFoto(vec2 p) {
          vec2 uv = p * 0.5 + 0.5;
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          // Donde el dibujo se corta las derivadas saltan: se limitan.
          dx *= min(1.0, 0.006 / max(length(dx), 1e-6)) * 0.7;
          dy *= min(1.0, 0.006 / max(length(dy), 1e-6)) * 0.7;
          vec3 c = textureGrad(uRosetta, uv, dx, dy).rgb;
          // Junto a la pared solo interesa su color: las burbujas van aparte.
          float pared = smoothstep(0.85, 0.97, length(p));
          if (p.y < 0.0) pared *= smoothstep(0.015, 0.075, abs(p.x - 0.042)); // el tallo llega al borde
          return mix(c, vec3(0.50, 0.190, 0.028) * (0.8 + 0.4 * ruido2(p * 7.0)), pared);
        }
        void main() {
          if (dot(vP, vP) > 1.12) { gl_FragColor = vec4(0.0); return; }

          // La crema del espresso: vetas que giran con lo que se ha vertido.
          vec3 color = vec3(0.0);
          if (uLatte < 0.3) {
            float rr = length(vP);
            float giro = (uCafe * 2.4 + uMezcla * 3.2) * exp(-rr * 1.3);
            float s = sin(giro), c = cos(giro);
            vec2 q = mat2(c, -s, s, c) * vP;
            vec2 w = vec2(nube(q * 2.2 + uCafe * 1.4), nube(q * 2.2 + 9.0 - uMezcla * 1.7));
            float vetas = nube(q * vec2(3.2, 4.6) + w * 2.6);
            // Hilos finos, estirados en el sentido del giro.
            float hilos = nube(vec2(atan(q.y, q.x) * 1.6 + w.x * 3.0, length(q) * 15.0 + w.y * 5.0));
            float grano = ruido2(vP * 95.0) * 0.5 + ruido2(vP * 210.0) * 0.5;
            float tono = clamp(smoothstep(0.24, 0.72, vetas) * 0.62 + (hilos - 0.32) * 0.72 + (grano - 0.5) * 0.16, 0.0, 1.0);
            vec3 oscuro = mix(vec3(0.050, 0.017, 0.006), vec3(0.120, 0.043, 0.012), smoothstep(0.0, 0.55, uCafe));
            vec3 claro = mix(vec3(0.115, 0.043, 0.013), vec3(0.335, 0.145, 0.045), smoothstep(0.15, 1.0, uCafe));
            oscuro = mix(oscuro, vec3(0.180, 0.072, 0.021), uMezcla);
            claro = mix(claro, vec3(0.375, 0.182, 0.066), uMezcla);
            color = mix(oscuro, claro, tono);
          }

          // Y el dibujo: cada punto busca su sitio en la foto.
          float leche = 0.0;
          if (uLatte > 0.0) {
            vec3 des = destino(vP);
            float x = des.x - 0.042;
            vec2 fin = alDisco(des, x < 0.0 ? -1.0 : 1.0);
            vec3 foto = leerFoto(fin);
            // Sin peinar, las hojas cruzan el centro: se funden las dos mitades.
            float junta = des.z * 0.5 * (1.0 - smoothstep(0.0, 0.07, abs(x)));
            if (junta > 0.004) foto = mix(foto, leerFoto(alDisco(des, x < 0.0 ? 1.0 : -1.0)), junta);
            leche = smoothstep(0.16, 0.62, foto.b / max(foto.r, 0.02));
            // La foto trae la luz del estudio: se baja a color de superficie.
            vec3 crema = foto * vec3(0.55, 0.665, 0.90) + vec3(0.0, 0.004, 0.015);
            vec3 blanco = foto * vec3(0.83, 0.795, 0.745);
            // Una hoja no existe hasta que la jarra pasa por ella.
            float frente = mix(-0.80, 1.05, min(1.0, uLatte / 0.82));
            float porVenir = smoothstep(frente - 0.05, frente + 0.12, fin.y - 0.7 * abs(fin.x - 0.042));
            leche *= 1.0 - porVenir;
            // Mientras tanto, en su sitio solo hay crema.
            float hueco = porVenir * (1.0 - smoothstep(0.20, 0.44, abs(fin.x - 0.042)));
            hueco = max(hueco, smoothstep(0.22, 0.5, foto.b / max(foto.r, 0.02)) * porVenir);
            if (hueco > 0.0) crema = mix(crema, mix(vec3(0.225, 0.092, 0.026), vec3(0.325, 0.150, 0.048), nube(fin * vec2(7.0, 3.0) + 3.0)), hueco);
            foto = mix(crema, blanco, leche);
            color = mix(color, foto, max(smoothstep(0.0, 0.26, uLatte), leche * smoothstep(0.0, 0.04, uLatte)));
            leche *= smoothstep(0.0, 0.04, uLatte);
          }

          // Espuma donde golpea el chorro.
          float d = distance(vP, uImpacto);
          float espuma = uFuerza * exp(-d * d * 18.0) * (0.45 + 0.9 * nube(vP * 9.0 + uCafe * 9.0 + uMezcla * 14.0));
          espuma = clamp(espuma, 0.0, 1.0);
          color = mix(color, mix(vec3(0.50, 0.26, 0.10), vec3(0.80, 0.66, 0.49), uMezcla), espuma * 0.8);
          gl_FragColor = vec4(sqrt(color), max(leche, espuma * 0.7));
        }`,
    });
    const triangulo = new BufferGeometry();
    triangulo.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = new Mesh(triangulo, this.pase);
    m.frustumCulled = false;
    this.escena.add(m);

    this.uniformes = {
      uDibujo: { value: this.destino.texture },
      uBurbujas: { value: burbujas },
      uTexel: { value: 1 / lado },
      uCafe: { value: 0 },
      uMezcla: { value: 0 },
      uNivel: { value: 0 },
      uImpacto: { value: new Vector2() },
      uFuerza: { value: 0 },
      uTiempo: { value: 0 },
    };
    const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0 });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniformes);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vDisco;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDisco = vec2(position.x, -position.z);");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          varying vec2 vDisco;
          uniform mat3 normalMatrix;
          uniform sampler2D uDibujo, uBurbujas;
          uniform float uTexel, uCafe, uMezcla, uNivel, uFuerza, uTiempo;
          uniform vec2 uImpacto;`,
        )
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          vec2 uvd = vDisco * 0.5 + 0.5;
          vec4 dib = texture2D(uDibujo, uvd, -0.5);
          float borde = length(vDisco);
          // Microburbujas: en corro junto a la pared, donde cae el chorro y, muy
          // finas, por toda la crema.
          float corro = smoothstep(0.82, 0.955, borde + 0.035 * (sin(vDisco.x * 9.0 + vDisco.y * 5.0) + sin(vDisco.y * 13.0 - vDisco.x * 4.0)));
          float golpe = uFuerza * exp(-dot(vDisco - uImpacto, vDisco - uImpacto) * 15.0);
          float burbujeo = clamp(corro * smoothstep(0.1, 0.8, uCafe) + golpe * 0.9, 0.0, 1.0);
          vec3 gordas = texture2D(uBurbujas, vDisco * 3.3).xyz;
          vec3 finas = texture2D(uBurbujas, mat2(0.8, 0.6, -0.6, 0.8) * vDisco * 5.3 + 0.37).xyz;
          float fino = mix(0.17, 0.07, dib.a) * uCafe;
          diffuseColor.rgb = dib.rgb * dib.rgb;
          diffuseColor.rgb *= 1.0 - gordas.z * burbujeo * 0.85 - finas.z * fino * 0.8;
          // Más oscura contra la pared, donde la espuma se afina.
          diffuseColor.rgb *= mix(1.0, 0.58, smoothstep(0.90, 1.0, borde));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          /* glsl */ `#include <roughnessmap_fragment>
          roughnessFactor = mix(mix(0.12, 0.27, uCafe), 0.36, dib.a);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `#include <normal_fragment_maps>
          {
            // La leche queda un pelo por encima de la crema.
            float e = uTexel * 2.0;
            vec2 g = vec2(
              texture2D(uDibujo, uvd + vec2(e, 0.0)).a - texture2D(uDibujo, uvd - vec2(e, 0.0)).a,
              texture2D(uDibujo, uvd + vec2(0.0, e)).a - texture2D(uDibujo, uvd - vec2(0.0, e)).a) * 0.13;
            g -= (gordas.xy * 2.0 - 1.0) * burbujeo * 0.75 + (finas.xy * 2.0 - 1.0) * fino;
            // Ondas desde el punto de impacto, que rebotan en la pared.
            vec2 dv = vDisco - uImpacto;
            float d = length(dv) + 1e-4;
            float onda = cos(d * 34.0 - uTiempo * 11.0) * exp(-d * 2.6) * 0.20
                       + cos((1.0 - borde) * 46.0 - uTiempo * 7.0) * exp(-(1.0 - borde) * 7.0) * 0.05;
            g += dv / d * onda * uFuerza;
            normal = normalize(normal + normalMatrix * vec3(-g.x, 0.0, g.y));
          }`,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `#include <lights_fragment_end>
          {
            // Con la taza medio vacía, las paredes tapan parte del estudio.
            float tapa = mix(mix(0.42, 0.70, 1.0 - borde), 1.0, uNivel);
            reflectedLight.indirectDiffuse *= tapa;
            reflectedLight.indirectSpecular *= tapa;
          }`,
        );
    };
    this.malla = new Mesh(disco(18, 72), material);
    this.malla.receiveShadow = true;
  }

  actualizar(renderer: WebGLRenderer, e: EstadoSuperficie, tiempo: number) {
    const u = this.uniformes;
    u.uCafe.value = e.cafe;
    u.uMezcla.value = e.mezcla;
    u.uImpacto.value.copy(e.impacto);
    u.uFuerza.value = e.fuerza;
    u.uNivel.value = e.nivel;
    u.uTiempo.value = tiempo;
    // El dibujo solo se vuelve a pintar si algo ha cambiado.
    const { latte } = e;
    const firma = [e.cafe, e.mezcla, e.fuerza, latte.avance, e.impacto.x, e.impacto.y].map((n) => n.toFixed(4)).join();
    if (firma === this.firma) return;
    this.firma = firma;
    const p = this.pase.uniforms;
    (p.uGotas!.value as Vector4[]).forEach((g, i) => g.fromArray(latte.gotas, i * 4));
    p.uPrimera!.value = latte.primera;
    p.uFalta!.value = latte.falta;
    p.uLatte!.value = latte.avance;
    p.uTrazo!.value = latte.trazo;
    p.uPuntaY!.value = latte.punta.y;
    p.uCafe!.value = e.cafe;
    p.uMezcla!.value = e.mezcla;
    p.uImpacto!.value.copy(e.impacto);
    p.uFuerza!.value = e.fuerza;
    const antes = renderer.getRenderTarget();
    renderer.setRenderTarget(this.destino);
    renderer.render(this.escena, this.camara);
    renderer.setRenderTarget(antes);
  }

  /** El programa depende de dónde se dibuja: se compila con su destino puesto. */
  compilar(renderer: WebGLRenderer) {
    const antes = renderer.getRenderTarget();
    renderer.setRenderTarget(this.destino);
    const lista = renderer.compileAsync(this.escena, this.camara);
    renderer.setRenderTarget(antes);
    return lista;
  }

  liberar() {
    this.destino.dispose();
    this.pase.dispose();
  }
}

/* ------------------------------------------------- Chorro */

const ANILLOS = 40;
const LADOS = 14;
/** Tramo del chorro que aún está dentro de la jarra. */
const DENTRO = 0.26;

export type EstadoChorro = {
  /** Punta del pico y punto de impacto, en coordenadas de la escena. */
  desde: Vector3;
  hasta: Vector3;
  /** Hacia dónde mira el pico (horizontal). */
  direccion: Vector3;
  /** Tramo visible: la cabeza cae de 0 a 1 al empezar; la cola, al terminar. */
  cabeza: number;
  cola: number;
  radio: number;
};

export class Chorro {
  readonly malla: Mesh;
  private readonly pos = new Float32Array(ANILLOS * LADOS * 3);
  private readonly nor = new Float32Array(ANILLOS * LADOS * 3);
  private readonly geometria = new BufferGeometry();
  private readonly p = new Vector3();
  private readonly q = new Vector3();
  private readonly tan = new Vector3();
  private readonly lado = new Vector3();
  private readonly n = new Vector3();

  constructor(color: Color, borde: Color, rugosidad: number, clave: string) {
    this.geometria.setAttribute("position", new BufferAttribute(this.pos, 3));
    this.geometria.setAttribute("normal", new BufferAttribute(this.nor, 3));
    const idx: number[] = [];
    for (let a = 0; a < ANILLOS - 1; a++)
      for (let l = 0; l < LADOS; l++) {
        const i = a * LADOS + l;
        const j = a * LADOS + ((l + 1) % LADOS);
        idx.push(i, i + LADOS, j, j, i + LADOS, j + LADOS);
      }
    this.geometria.setIndex(idx);
    const m = new MeshStandardMaterial({ color, roughness: rugosidad, metalness: 0, side: 2 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uBorde = { value: borde };
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uBorde;").replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        {
          // Un líquido fino deja pasar la luz por los bordes.
          float fino = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uBorde, fino * fino * 0.85);
          totalEmissiveRadiance += uBorde * pow(fino, 3.0) * 0.22;
        }`,
      );
    };
    m.customProgramCacheKey = () => clave;
    this.malla = new Mesh(this.geometria, m);
    this.malla.frustumCulled = false;
    this.malla.castShadow = true;
  }

  /** Recorrido: sale por el pico casi horizontal y cae en parábola. */
  private punto(s: number, e: EstadoChorro, v: Vector3) {
    const H = e.desde.y - e.hasta.y;
    if (s < 0) {
      // Dentro de la jarra es la propia superficie, que llega horizontal al pico.
      return v.copy(e.desde).addScaledVector(e.direccion, s * 5).setY(e.desde.y + 0.05 * Math.min(1, -s * 12) - 0.03);
    }
    v.lerpVectors(e.desde, e.hasta, 1 - Math.max(0, 1 - s) ** 1.25);
    v.y = e.desde.y - H * (0.16 * s + 0.84 * s * s);
    return v;
  }

  actualizar(e: EstadoChorro, tiempo: number) {
    this.malla.visible = e.cabeza > 0.001 && e.cola < 0.999;
    if (!this.malla.visible) return;
    const { p, q, tan, lado, n, pos, nor } = this;
    const H = Math.max(0.2, e.desde.y - e.hasta.y);
    const ini = e.cola > 0 ? e.cola : -DENTRO;
    const fin = Math.max(ini + 0.01, e.cabeza);
    lado.set(-e.direccion.z, 0, e.direccion.x);
    for (let a = 0; a < ANILLOS; a++) {
      const k = a / (ANILLOS - 1);
      // Anillos más juntos en los extremos, donde cambia la forma.
      const s = ini + (fin - ini) * (k + Math.sin(k * Math.PI * 2) * -0.06);
      this.punto(s, e, p);
      this.punto(s + 0.01, e, q);
      tan.subVectors(q, p).normalize();
      n.crossVectors(lado, tan).normalize();
      const caido = Math.max(0, s) * H;
      let r = e.radio / (1 + caido * 0.62) ** 0.3;
      const cinta = Math.exp(-Math.max(0, s) * H * 0.95);
      // Sobre el metal es una lámina estrecha, metida en el canal del pico.
      const canal = s < 0 ? 1 + 0.9 * (-s / DENTRO) : 1;
      let anchoLado = r * (1 + 1.15 * cinta) * canal;
      let anchoN = r * (1 - 0.5 * cinta) * (s < 0 ? 1 + s / DENTRO : 1) + 0.004;
      // Puntas redondeadas y, abajo, el pie que se abre sobre la superficie.
      const alFin = Math.max(0, fin - s) * H;
      const alIni = Math.max(0, s - ini) * H;
      let punta = 1;
      if (e.cabeza < 1) punta *= Math.sqrt(1 - (1 - Math.min(1, alFin / 0.5)) ** 2);
      else {
        const pie = 1 + 1.1 * Math.exp(-alFin / 0.13);
        anchoLado *= pie;
        anchoN *= pie;
      }
      if (e.cola > 0) punta *= Math.sqrt(1 - (1 - Math.min(1, alIni / 0.9)) ** 2);
      if (s < 0) punta *= Math.sqrt(Math.max(0, 1 - (s / DENTRO) ** 4)) * 0.9 + 0.1;
      r = Math.max(0.0005, punta);
      for (let l = 0; l < LADOS; l++) {
        const t = (l / LADOS) * Math.PI * 2;
        const vivo = 1 + 0.07 * Math.sin(caido * 2.3 - tiempo * 15 + t * 2) + 0.045 * Math.sin(caido * 5.1 - tiempo * 23 - t);
        const cl = Math.cos(t);
        const cn = Math.sin(t);
        const i = (a * LADOS + l) * 3;
        for (let c = 0; c < 3; c++) {
          const L = lado.getComponent(c);
          const N = n.getComponent(c);
          pos[i + c] = p.getComponent(c) + (L * cl * anchoLado + N * cn * anchoN) * vivo * r;
          nor[i + c] = (L * cl) / anchoLado + (N * cn) / anchoN;
        }
        const m = Math.hypot(nor[i]!, nor[i + 1]!, nor[i + 2]!) || 1;
        nor[i]! /= m;
        nor[i + 1]! /= m;
        nor[i + 2]! /= m;
      }
    }
    this.geometria.attributes.position!.needsUpdate = true;
    this.geometria.attributes.normal!.needsUpdate = true;
  }
}

/* ------------------------------------------------- Líquido dentro de la jarra */

/** La superficie del líquido en la jarra: siempre horizontal, recortada contra
 *  la pared interior según la inclinación. */
export class LiquidoJarra {
  readonly malla: Mesh;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly geometria = new BufferGeometry();
  private readonly bordes: Float32Array;
  private readonly arriba = new Vector3();
  private readonly inversa = new Quaternion();

  constructor(private readonly paredes: Vector3[][], private readonly labio: Vector3, material: MeshStandardMaterial, orilla: Color) {
    const n = paredes.length;
    this.pos = new Float32Array((n + 1) * 3);
    this.nor = new Float32Array((n + 1) * 3);
    this.geometria.setAttribute("position", new BufferAttribute(this.pos, 3));
    this.geometria.setAttribute("normal", new BufferAttribute(this.nor, 3));
    // 0 en el centro y 1 en la pared: dónde trepa el líquido y se aclara.
    this.bordes = new Float32Array(n + 1).fill(1);
    this.bordes[0] = 0;
    this.geometria.setAttribute("aBorde", new BufferAttribute(this.bordes, 1));
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
    this.geometria.setIndex(idx);
    material.side = 2;
    material.onBeforeCompile = (s) => {
      s.uniforms.uOrilla = { value: orilla };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aBorde;\nvarying float vBorde;\nvarying vec3 vLiq;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBorde = aBorde;\nvLiq = position;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\nuniform vec3 uOrilla;\nvarying float vBorde;\nvarying vec3 vLiq;\n${GLSL_RUIDO_2D}`)
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          // Espuma fina pegada a la pared y vetas sobre el líquido.
          float veta = nube(vLiq.xz * 1.5 + vLiq.y * 0.4);
          float orilla = smoothstep(0.80 + (veta - 0.5) * 0.22, 0.97, vBorde);
          diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.8, 1.22, veta), uOrilla, orilla * 0.85);
          // La boca de la jarra le quita luz: más cuanto más cerca de la pared.
          diffuseColor.rgb *= mix(1.0, 0.80, smoothstep(0.2, 0.95, vBorde));
          float grano = azar2(floor(vLiq.xz * 26.0));
          diffuseColor.rgb *= 1.0 - 0.10 * step(0.86, grano) * orilla;`,
        );
    };
    this.malla = new Mesh(this.geometria, material);
    this.malla.frustumCulled = false;
  }

  /** `giro`: rotación total de la jarra; `altura`: nivel en reposo, en cm;
   *  `vierte`: 1 mientras cae el chorro; `vaiven`: balanceo de la superficie. */
  actualizar(giro: Quaternion, altura: number, vierte: number, vaiven: number) {
    const n = this.arriba.set(0, 1, 0).applyQuaternion(this.inversa.copy(giro).invert());
    n.x += vaiven;
    n.normalize();
    // El nivel nunca pasa del pico, y mientras se vierte llega justo hasta él:
    // el líquido de dentro, el del pico y el chorro son el mismo.
    const pico = n.dot(this.labio) + 0.04;
    const reposo = Math.min(n.y * altura, pico);
    const d = reposo + (pico - reposo) * vierte;
    const { pos, nor, paredes } = this;
    let cx = 0, cy = 0, cz = 0;
    paredes.forEach((fila, i) => {
      let j = 1;
      while (j < fila.length - 1 && n.dot(fila[j]!) < d) j++;
      const a = fila[j - 1]!;
      const b = fila[j]!;
      const da = n.dot(a);
      const db = n.dot(b);
      const t = Math.min(1, Math.max(0, (d - da) / (db - da || 1)));
      const k = (i + 1) * 3;
      cx += pos[k] = a.x + (b.x - a.x) * t;
      cy += pos[k + 1] = a.y + (b.y - a.y) * t;
      cz += pos[k + 2] = a.z + (b.z - a.z) * t;
      n.toArray(nor, k);
    });
    pos[0] = cx / paredes.length;
    pos[1] = cy / paredes.length;
    pos[2] = cz / paredes.length;
    n.toArray(nor, 0);
    this.geometria.attributes.position!.needsUpdate = true;
    this.geometria.attributes.normal!.needsUpdate = true;
  }
}

/* ------------------------------------------------- Vapor */

export function crearVapor() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTiempo: { value: 0 }, uFuerza: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // Siempre de frente a la cámara, girando solo sobre el eje vertical.
        vec3 centro = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 haciaCamara = normalize(vec3(cameraPosition.x - centro.x, 0.0, cameraPosition.z - centro.z) + 1e-5);
        vec3 derecha = vec3(haciaCamara.z, 0.0, -haciaCamara.x);
        vec3 p = centro + derecha * position.x + vec3(0.0, position.y, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTiempo, uFuerza;
      ${GLSL_RUIDO_2D}
      void main() {
        vec2 p = vUv;
        float sube = uTiempo * 0.11;
        p.x += (nube(vec2(p.x * 1.4, p.y * 1.5 - sube * 1.3)) - 0.47) * 0.75 * p.y;
        float hebras = nube(vec2(p.x * 4.2, p.y * 1.7 - sube * 2.1));
        float forma = smoothstep(0.42, 0.78, hebras);
        float x = abs(p.x - 0.5) * 2.0;
        float mascara = smoothstep(0.62 + 0.3 * p.y, 0.05, x) * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float a = forma * mascara * uFuerza * 0.34;
        gl_FragColor = vec4(vec3(0.93, 0.86, 0.77), a);
      }`,
  });
  const g = new PlaneGeometry(9, 15);
  g.translate(0, 7.5, 0);
  const malla = new Mesh(g, material);
  malla.renderOrder = 5;
  malla.frustumCulled = false;
  return { malla, material };
}
