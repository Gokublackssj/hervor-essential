// El estudio que se refleja en el esmalte y el metal. Llega ya filtrado en una
// imagen (src/laboratorio/horno.ts): aquí solo se abre y se sube a la GPU, un
// nivel por cada grado de aspereza.
import { DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, WebGLCubeRenderTarget, type WebGLRenderer } from "three";

export const TAM_ENTORNO = 256;
export const NIVELES = 6; // de 256 a 8 px, los que espera three para ese tamaño
export const CARAS = 6;
export const ANCHO_ATLAS = TAM_ENTORNO * CARAS;
export const ALTO_ATLAS = TAM_ENTORNO * 2 - (TAM_ENTORNO >> (NIVELES - 1));

// Luz de alto rango en 8 bits, en escala logarítmica: cada escalón es un 3 %.
const TOPE = 90;
const SUELO = 0.02;
const ESCALA = Math.log1p(TOPE / SUELO) / 255;
export const codificar = (v: number) => Math.round(Math.log1p(Math.min(TOPE, Math.max(0, v)) / SUELO) / ESCALA);
const descodificar = (c: number) => SUELO * Math.expm1(c * ESCALA);

export async function abrirEntorno(url: string) {
  const imagen = await createImageBitmap(await (await fetch(url)).blob());
  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO_ATLAS;
  lienzo.height = ALTO_ATLAS;
  const x = lienzo.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(imagen, 0, 0);
  imagen.close();
  return x.getImageData(0, 0, ANCHO_ATLAS, ALTO_ATLAS);
}

export function subirEntorno(renderer: WebGLRenderer, atlas: ImageData): WebGLCubeRenderTarget {
  const destino = new WebGLCubeRenderTarget(TAM_ENTORNO, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
  for (let n = 0; n < NIVELES; n++) destino.texture.mipmaps.push({ width: TAM_ENTORNO >> n, height: TAM_ENTORNO >> n } as never);
  // La marca de three para una textura que ya está filtrada.
  Object.assign(destino.texture, { isPMREMTexture: true });
  renderer.initRenderTarget(destino);

  const valores = Uint16Array.from({ length: 256 }, (_, c) => DataUtils.toHalfFloat(descodificar(c)));
  const gl = renderer.getContext() as WebGL2RenderingContext;
  renderer.state.bindTexture(gl.TEXTURE_CUBE_MAP, (renderer.properties.get(destino.texture) as { __webglTexture: WebGLTexture }).__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (let n = 0, y0 = 0; n < NIVELES; n++) {
    const s = TAM_ENTORNO >> n;
    const datos = new Uint16Array(s * s * 4);
    for (let c = 0; c < CARAS; c++) {
      for (let y = 0, i = 0; y < s; y++) {
        let j = ((y0 + y) * ANCHO_ATLAS + c * s) * 4;
        for (let x = 0; x < s * 4; x++) datos[i++] = valores[atlas.data[j++]!]!;
      }
      gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + c, n, 0, 0, s, s, gl.RGBA, gl.HALF_FLOAT, datos);
    }
    y0 += s;
  }
  return destino;
}
