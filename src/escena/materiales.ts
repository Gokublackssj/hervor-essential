// Materiales PBR de la escena. Parten de MeshStandardMaterial y añaden el
// detalle en el espacio del objeto (motas del esmalte, borde de óxido,
// irregularidades), sin coordenadas UV ni más texturas que las de la mesa.
import {
  Color,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { ALTURA_TAZA, BORDE_TAZA, FONDO_TAZA } from "./geometria";
import { crearRuido3D, GLSL_RUIDO, GLSL_RUIDO_HORNEADO } from "./ruido";

type Trozos = { declarar?: string; color?: string; rugosidad?: string; normal?: string; /** Retoca la luz ya sumada: sombras propias y rebotes. */ luz?: string; uniformes?: Record<string, { value: unknown }>; /** Ruido calculado (los granos) en lugar del horneado. */ calculado?: boolean };

let ruido3D: ReturnType<typeof crearRuido3D> | undefined;
/** Libera la textura de ruido, que comparten todos los materiales. */
export function liberarRuido() {
  ruido3D?.dispose();
  ruido3D = undefined;
}

/** Añade GLSL propio a un material estándar. `vObj` es la posición local. */
function ampliar(m: MeshStandardMaterial, t: Trozos, clave: string) {
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, t.uniformes);
    if (!t.calculado) s.uniforms.uRuido = { value: (ruido3D ??= crearRuido3D()) };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vObj;\nuniform mat3 normalMatrix;\n${t.calculado ? GLSL_RUIDO : GLSL_RUIDO_HORNEADO}\n${t.declarar ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${t.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${t.rugosidad ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${t.normal ?? ""}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${t.luz ?? ""}`);
  };
  m.customProgramCacheKey = () => clave;
  return m;
}

/** Ondulación mínima de la superficie: los reflejos dejan de ser perfectos. */
const ondular = (escala: number, fuerza: number) => /* glsl */ `
normal = normalize(normal + normalMatrix * pendiente(vObj * ${escala.toFixed(2)}) * ${fuerza.toFixed(3)});`;

/** Lo que el café le hace a la taza: hasta dónde llega y cuánto hay. */
export const servido = { uNivel: { value: 0 }, uCafe: { value: 0 } };

const MARFIL = "vec3(0.79, 0.69, 0.545)";
const MIEL = "vec3(0.50, 0.215, 0.052)";
const BARRO = "vec3(0.47, 0.285, 0.135)";

/** Lo que refleja el esmalte hacia abajo no es el estudio sino el plato o la
 *  mesa, que quedan en sombra. */
const reflejoBajo = /* glsl */ `
  vec3 rebote = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  float haciaAbajo = smoothstep(0.12, -0.45, rebote.y);`;

/** Loza marfil satinada, como la de las referencias: limpia, con un filo fino de
 *  esmalte color miel y el pie sin esmaltar. */
export function ceramicaTaza(sello: Texture) {
  return ampliar(
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.17, metalness: 0 }),
    {
      uniformes: { uSello: { value: sello }, ...servido },
      declarar: "uniform sampler2D uSello;\nuniform float uNivel, uCafe;",
      color: /* glsl */ `
        float radio = length(vObj.xz);
        float nubes = ruido(vObj * 0.55) * 0.6 + ruido(vObj * 1.7) * 0.4;
        vec3 base = ${MARFIL} * mix(0.965, 1.025, nubes);
        float pix = length(fwidth(vObj)) * 0.7;
        // El filo: una pincelada sobre el canto, con el pulso de una mano.
        float pulso = (ruido(vObj * 1.9) - 0.5) * 0.045;
        float filo = (1.0 - smoothstep(0.062, 0.062 + max(pix, 0.012), abs(radio - 4.668 + pulso))) * smoothstep(${(BORDE_TAZA - 0.035).toFixed(3)} - pix, ${(BORDE_TAZA - 0.035).toFixed(3)} + pix, vObj.y + pulso);
        base = mix(base, ${MIEL} * mix(0.72, 1.25, ruido(vObj * 5.0)), filo * 0.92);
        // El pie, de barro cocido; el esmalte se recoge justo encima.
        float cota = vObj.y + (ruido(vObj * 2.7) - 0.5) * 0.035;
        float pie = 1.0 - smoothstep(0.115, 0.135 + pix, cota);
        base = mix(base, ${BARRO} * (0.82 + 0.36 * ruido(vObj * 15.0)), pie);
        base *= 1.0 - 0.28 * exp(-pow((cota - 0.15) / 0.035, 2.0));
        // La marca, en la cara que mira a la cámara (+z).
        if (vObj.z > 0.0 && radio > 3.6 && vObj.x < 4.5) {
          vec2 uvs = vec2(atan(vObj.x, vObj.z) * 4.5 / 4.6 + 0.5, (vObj.y - 2.72) / 1.725);
          if (uvs.x > 0.0 && uvs.x < 1.0 && uvs.y > 0.0 && uvs.y < 1.0 && dot(normalize(vObj.xz), vec2(vObj.x, vObj.z)) > 4.0) {
            // Un nivel de detalle más fino del que tocaría: las letras no se empastan.
            float t = texture2D(uSello, uvs, -0.75).a;
            // Y los trazos finos de la letra, que se perdían, conservan su tinta.
            t = smoothstep(0.03, 0.62, t);
            base = mix(base, vec3(0.115, 0.052, 0.025), t * 0.92);
          }
        }
        // Dentro llega menos luz cuanto más hondo, y el café tiñe la pared.
        float interior = step(radio, 4.54) * step(${FONDO_TAZA.toFixed(2)} - 0.05, vObj.y) * smoothstep(0.0, -0.3, dot(normalize(vNormal), normalize(normalMatrix * vec3(vObj.x, 0.0, vObj.z)) ));
        float hondura = smoothstep(${(BORDE_TAZA + 0.1).toFixed(2)}, ${(FONDO_TAZA - 0.4).toFixed(2)}, vObj.y);
        float cercaCafe = interior * uCafe * exp(-max(0.0, vObj.y - uNivel) * 1.25);
        base *= mix(vec3(1.0), vec3(0.98, 0.80, 0.60), cercaCafe * 0.62);
        // La línea húmeda que deja el líquido al tocar el esmalte.
        base *= 1.0 - 0.34 * interior * uCafe * exp(-pow((vObj.y - uNivel - 0.05) / 0.05, 2.0));
        // Y bajo la panza, donde el plato le quita luz.
        float apoyo = smoothstep(0.0, 1.9, vObj.y);
        diffuseColor.rgb = base;`,
      rugosidad: /* glsl */ `
        roughnessFactor = mix(0.13, 0.21, ruido(vObj * 1.3)) + filo * 0.05 + pie * 0.6;`,
      normal: ondular(1.15, 0.055),
      luz: /* glsl */ `
        {
          ${reflejoBajo}
          float ao = mix(0.34, 1.0, apoyo) * (1.0 - interior * hondura * 0.62);
          reflectedLight.indirectDiffuse *= ao;
          // El plato, iluminado, devuelve luz cálida a la panza.
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.115, 0.082, 0.052) * haciaAbajo * (1.0 - interior) * smoothstep(0.0, 0.7, vObj.y) * smoothstep(4.6, 0.8, vObj.y);
          reflectedLight.directDiffuse *= mix(0.72, 1.0, max(apoyo, interior));
          reflectedLight.indirectSpecular *= mix(1.0, 0.45, haciaAbajo) * mix(1.0, 0.62, interior * hondura);
        }`,
    },
    "loza-taza",
  );
}

export function ceramicaPlato() {
  return ampliar(
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0 }),
    {
      color: /* glsl */ `
        float radio = length(vObj.xz);
        vec3 base = ${MARFIL} * mix(0.965, 1.02, ruido(vObj * 0.7 + 4.0));
        float pix = length(fwidth(vObj)) * 0.7;
        float pulso = (ruido(vObj * 1.6 + 9.0) - 0.5) * 0.06;
        float filo = (1.0 - smoothstep(0.07, 0.07 + max(pix, 0.012), abs(radio - 7.755 + pulso))) * smoothstep(1.56 - pix, 1.56 + pix, vObj.y);
        base = mix(base, ${MIEL} * mix(0.72, 1.25, ruido(vObj * 4.0)), filo * 0.92);
        // El esmalte se remansa en el aro del pozo.
        base *= 1.0 - 0.10 * exp(-pow((radio - 3.02) / 0.13, 2.0));
        // Sombra de contacto de la taza.
        float contacto = smoothstep(2.35, 4.7, radio);
        base *= mix(0.40, 1.0, contacto);
        diffuseColor.rgb = base;`,
      rugosidad: "roughnessFactor = mix(0.14, 0.23, ruido(vObj * 1.1)) + filo * 0.05;",
      normal: ondular(0.9, 0.05),
      luz: /* glsl */ `
        reflectedLight.indirectDiffuse *= mix(0.55, 1.0, contacto);
        reflectedLight.indirectSpecular *= mix(0.25, 1.0, contacto);`,
    },
    "loza-plato",
  );
}

export function metal(color: number, rugosidad: number, clave: string) {
  return ampliar(
    new MeshStandardMaterial({ color, roughness: rugosidad, metalness: 1 }),
    {
      color: /* glsl */ `
        // Huellas y pátina; el interior recibe menos luz.
        float patina = ruido(vObj * 0.9) * 0.6 + ruido(vObj * 3.3) * 0.4;
        diffuseColor.rgb *= mix(0.80, 1.03, patina);`,
      rugosidad: /* glsl */ `
        roughnessFactor *= mix(0.72, 1.45, patina);
        // Cepillado: vetas finas alrededor del cuerpo.
        roughnessFactor += (azar(vec3(floor(vObj.y * 46.0), 1.0, 2.0)) - 0.5) * 0.05;`,
      normal: ondular(0.6, 0.05),
    },
    clave,
  );
}

export function materialGrano() {
  const m = new MeshStandardMaterial({ color: new Color(0.064, 0.026, 0.0125), roughness: 0.42, metalness: 0, vertexColors: true });
  return ampliar(
    m,
    {
      calculado: true,
      color: "diffuseColor.rgb *= mix(0.72, 1.3, ruido(vObj * 9.0));",
      rugosidad: "roughnessFactor = mix(0.27, 0.52, ruido(vObj * 13.0));",
    },
    "grano",
  );
}

/** La mesa: madera de Poly Haven que se desvanece en el fondo de la página. */
export function materialMesa(color: Texture, normal: Texture, arm: Texture, anisotropia: number) {
  color.colorSpace = SRGBColorSpace;
  for (const t of [color, normal, arm]) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = anisotropia;
  }
  const m = new MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: arm, roughness: 0.95, metalness: 0, transparent: true });
  m.normalScale.set(0.8, 0.8);
  return ampliar(
    m,
    {
      uniformes: { uVelo: { value: 26 } },
      declarar: "uniform float uVelo;",
      color: /* glsl */ `
        float lejos = length(vObj.xz);
        diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.12)) * vec3(0.51, 0.43, 0.37);
        // Contacto del plato con la mesa.
        diffuseColor.rgb *= 1.0 - 0.86 * (1.0 - smoothstep(3.2, 9.4, lejos));
        diffuseColor.a = 1.0 - smoothstep(uVelo * 0.34, uVelo, lejos);`,
    },
    "mesa",
  );
}

export { ALTURA_TAZA };
