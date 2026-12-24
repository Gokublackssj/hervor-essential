// Lo que la escena necesita y no cambia nunca se calcula aquí una vez, en
// desarrollo, y se guarda como imagen (tools/hornear.mjs): el estudio que se
// refleja, ya filtrado, y la marca de la taza. Así, quien visita la página no
// espera a que su equipo repita siempre el mismo trabajo.
import "@fontsource-variable/bodoni-moda/opsz.css"; // solo para el sello de la taza
import "@fontsource-variable/hanken-grotesk/wght.css";
import { Color, DoubleSide, EquirectangularReflectionMapping, Mesh, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, Vector3, type WebGLRenderer } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import urlHdr from "../assets/escena/studio_small_08.hdr?url";
import { ANCHO_ATLAS, ALTO_ATLAS, CARAS, codificar, NIVELES, TAM_ENTORNO } from "../escena/entorno";

type Panel = { en: [number, number, number]; tam: [number, number]; color: Color; hojas?: [number, number] };

// El HDRI da el color y la luz general, y encima se cuelgan los paneles que
// dibujan un brillo limpio, como en una sesión de producto.
const PANELES: Panel[] = [
  // Ventana alta a la izquierda: el reflejo principal.
  { en: [-12, 2.5, 9], tam: [6.5, 13], color: new Color(1, 0.86, 0.68).multiplyScalar(11), hojas: [2, 3] },
  // Tira estrecha detrás, a la derecha: perfila el borde.
  { en: [14, 3, 1], tam: [1.6, 16], color: new Color(1, 0.66, 0.36).multiplyScalar(15) },
  // Techo suave: el brillo del borde y del café.
  { en: [2, 16, -5], tam: [12, 4], color: new Color(1, 0.88, 0.72).multiplyScalar(4) },
];

/** Filtra el estudio con el giro indicado (en grados). */
export async function crearEntorno(renderer: WebGLRenderer, giro: number) {
  const hdr = await new HDRLoader().loadAsync(urlHdr);
  hdr.mapping = EquirectangularReflectionMapping;
  const plato = new Scene();
  plato.background = hdr;
  plato.backgroundRotation.y = (giro * Math.PI) / 180;
  for (const p of PANELES) {
    const m = new Mesh(
      new PlaneGeometry(...p.tam),
      new ShaderMaterial({
        side: DoubleSide,
        transparent: true,
        uniforms: { uColor: { value: p.color }, uHojas: { value: p.hojas ?? [1, 1] } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        // La luz cae hacia abajo, y los listones de la ventana la parten.
        fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform vec2 uHojas;
          void main() {
            vec2 h = abs(fract(vUv * uHojas) - 0.5) * 2.0;
            vec2 liston = 1.0 - smoothstep(vec2(0.86), vec2(0.93), h);
            float a = liston.x * liston.y;
            gl_FragColor = vec4(uColor * mix(0.35, 1.0, vUv.y), a);
          }`,
      }),
    );
    m.position.set(...p.en);
    m.lookAt(new Vector3(0, 4, 0));
    plato.add(m);
  }
  const filtro = new PMREMGenerator(renderer);
  const destino = filtro.fromScene(plato, 0, 0.1, 100, { size: TAM_ENTORNO, position: new Vector3(0, 4, 0) });
  filtro.dispose();
  return destino;
}

/** El entorno filtrado, desplegado en una imagen: una fila por nivel. */
export async function hornearEntorno(renderer: WebGLRenderer, giro: number) {
  const { texture } = await crearEntorno(renderer, giro);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const tex = (renderer.properties.get(texture) as { __webglTexture: WebGLTexture }).__webglTexture;
  const marco = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, marco);
  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO_ATLAS;
  lienzo.height = ALTO_ATLAS;
  const x = lienzo.getContext("2d")!;
  let tope = 0;
  for (let n = 0, y = 0; n < NIVELES; n++) {
    const s = TAM_ENTORNO >> n;
    for (let c = 0; c < CARAS; c++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + c, tex, n);
      const luz = new Float32Array(s * s * 4);
      gl.readPixels(0, 0, s, s, gl.RGBA, gl.FLOAT, luz);
      const img = x.createImageData(s, s);
      luz.forEach((v, i) => {
        tope = Math.max(tope, i % 4 === 3 ? 0 : v);
        img.data[i] = i % 4 === 3 ? 255 : codificar(v);
      });
      x.putImageData(img, c * s, y);
    }
    y += s;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { imagen: lienzo.toDataURL("image/png"), tope };
}

/** La marca, impresa en la cerámica. */
export async function hornearSello() {
  await Promise.all(["500 40px 'Bodoni Moda Variable'", "500 40px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)));
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 768;
  const x = c.getContext("2d")!;
  x.scale(2, 2);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.font = "500 212px 'Bodoni Moda Variable'";
  // Un pelo de contorno: los trazos finos de la letra miden menos de un pixel en
  // pantalla y desaparecían.
  x.strokeStyle = "#fff";
  x.lineWidth = 3;
  x.strokeText("Hervor", 480, 210);
  x.fillText("Hervor", 480, 210);
  const a = x.measureText("Hervor").width;
  x.font = "500 130px 'Bodoni Moda Variable'";
  x.fillText("°", 480 + a / 2 + 34, 160);
  x.font = "500 50px 'Hanken Grotesk Variable'";
  x.letterSpacing = "9px";
  x.fillText("Potosí 4.090 m", 512, 310);
  return c.toDataURL("image/png");
}
