# Créditos de las fotografías

Las fotografías de las secciones vienen de [Unsplash](https://unsplash.com) y se usan bajo la
[licencia de Unsplash](https://unsplash.com/license) («Free to use under the
Unsplash License», comprobado en la página de cada foto el 30 de octubre de 2026).
Se descargaron una vez y se sirven desde el propio sitio (`src/assets/fotos/`);
Astro genera las versiones AVIF y WebP al construir. La página usa las copias de
`src/assets/fotos/viradas/`, con el color llevado a la escala de la marca
(`tools/identidad.mjs`); los originales no se han tocado.

Hervor es un negocio ficticio: ninguna foto muestra el negocio, y ninguna se
presenta como tal. Se descartaron fotos con marcas o rótulos legibles, y una del
interior de un local de una cadena real (indicado en su página de Unsplash).

| Archivo | Uso | Autor | Foto en Unsplash | Lugar indicado en Unsplash |
|---|---|---|---|---|
| `hero.jpg` | La casa: la barra | Cemrecan Yurtman ([@cmrcn_](https://unsplash.com/@cmrcn_)) | [XXLXQYrKuqo](https://unsplash.com/photos/XXLXQYrKuqo) | Konya, Türkiye |
| `casa.jpg` | La casa | Elist Nguyen ([@hieuanhcauam](https://unsplash.com/@hieuanhcauam)) | [YISEqk2Zbq4](https://unsplash.com/photos/YISEqk2Zbq4) | — |
| `menu-espresso.jpg` | Carta: espresso | Nathan Dumlao ([@nate_dumlao](https://unsplash.com/@nate_dumlao)) | [QxL6R8_bQ_4](https://unsplash.com/photos/QxL6R8_bQ_4) | — |
| `menu-leche.jpg` | Carta: con leche | Ahmet Yüksek ([@ahmetyuksek](https://unsplash.com/@ahmetyuksek)) | [bhbirk_C4-w](https://unsplash.com/photos/bhbirk_C4-w) | — |
| `menu-filtrado.jpg` | Carta: filtrados | Beau Carpenter ([@btcarpenter](https://unsplash.com/@btcarpenter)) | [KGR2u2rG6c4](https://unsplash.com/photos/KGR2u2rG6c4) | — |
| `menu-reposteria.jpg` | Carta: repostería | Mae Mu ([@picoftasty](https://unsplash.com/@picoftasty)) | [m9pzwmxm2rk](https://unsplash.com/photos/m9pzwmxm2rk) | «Mae, Winnipeg, Canada» (la foto no muestra ninguna marca) |
| `historia-grano.jpg` | Historia: el grano | blackieshoot ([@blackieshoot](https://unsplash.com/@blackieshoot)) | [vimMDduzk_k](https://unsplash.com/photos/vimMDduzk_k) | Barcelona, España |
| `historia-oficio.jpg` | Historia: el oficio | Charmoré Nel ([@chamie88](https://unsplash.com/@chamie88)) | [xLN3w7kf0sQ](https://unsplash.com/photos/xLN3w7kf0sQ) | — |
| `galeria-vapor.jpg` | Galería | Krists Luhaers ([@kristsll](https://unsplash.com/@kristsll)) | [EI50hwMVp28](https://unsplash.com/photos/EI50hwMVp28) | Riga, Latvia |
| `galeria-dos.jpg` | Galería | Kevin Butz ([@kevin_butz](https://unsplash.com/@kevin_butz)) | [BBFRIGifYQ8](https://unsplash.com/photos/BBFRIGifYQ8) | Portland, OR |
| `galeria-chemex.jpg` | Galería | Eiliv Aceron ([@shootdelicious](https://unsplash.com/@shootdelicious)) | [XP5zW2ngk9w](https://unsplash.com/photos/XP5zW2ngk9w) | Mandaluyong, Philippines |
| `galeria-saco.jpg` | Galería | Tina Guina ([@kittinskie](https://unsplash.com/@kittinskie)) | [obV_LM0KjxY](https://unsplash.com/photos/obV_LM0KjxY) | Manila, Philippines |
| `visita.jpg` | Visítanos | Kobe Kian Clata ([@kobe007](https://unsplash.com/@kobe007)) | [mNAS4KzVamU](https://unsplash.com/photos/mNAS4KzVamU) | — |

## Productos de la carta

Las 16 imágenes de `src/assets/productos-estudio/webp/` son recreaciones
fotorrealistas generadas con inteligencia artificial (Codex, herramienta
`image_gen`) para esta demo. No son fotografías de productos reales ni proceden
de bancos de imágenes. Los originales en PNG y las indicaciones de producción se conservan en local.

## Identidad

| Archivo (`src/assets/marca/`) | Origen | Licencia |
|---|---|---|
| `cerro-*.webp` | Curvas de nivel del Cerro Rico de Potosí, calculadas con el relieve de [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM, cortesía del U.S. Geological Survey) | Datos de dominio público; dibujo propio |
| `papel.webp` | [ambientCG: Paper001](https://ambientcg.com/a/Paper001), a partir de su relieve | CC0 |
| `kraft.webp` | [ambientCG: Paper004](https://ambientcg.com/a/Paper004), con el color de la marca | CC0 |
| `mesa.webp` | [Poly Haven: dark_wood](https://polyhaven.com/a/dark_wood), en perspectiva e iluminada | CC0 |
| `grano.webp`, `sombra.webp`, `cerco.webp` | Calculadas (`tools/identidad.mjs`) | Propias |

El sello (`src/components/Sello.astro`) es un dibujo propio.

## Tipografías

Bricolage Grotesque (titulares), Hanken Grotesk (texto) y Bodoni Moda (solo el
sello de la taza 3D), SIL Open Font License, servidas desde el propio sitio
mediante Fontsource.

## Escena 3D

| Archivo | Origen | Licencia |
|---|---|---|
| `escena/studio_small_08.hdr` | [Poly Haven: studio_small_08](https://polyhaven.com/a/studio_small_08), reducido a 512 × 256 y con la luz más oscura y cálida. Solo se usa para calcular `entorno.webp` | CC0 |
| `escena/mesa-*.webp` | [Poly Haven: wood_table_worn](https://polyhaven.com/a/wood_table_worn), reducido y convertido | CC0 |
| `escena/entorno.webp` | La luz de la escena, calculada a partir del anterior (`tools/hornear.mjs`) | CC0 en origen |
| `escena/portada*.webp`, `sello.webp` | El primer fotograma y la marca de la taza (`tools/hornear.mjs`) | Propias |
| `escena/rosetta.webp` | Referencia cenital del capuchino, generada con inteligencia artificial (Codex, `image_gen`) y llevada a textura (`tools/preparar-capuchino.mjs`) | Propia |
| `escena/burbujas.webp` | Calculada (`tools/preparar-capuchino.mjs`) | Propia |
| `escena/cafe.jpg`, `leche.jpg`, `final.jpg`, `granos/` | Imágenes de la propia escena (`tools/imagenes-escena.mjs`) | Propias |

La taza, el plato, las jarras, los granos, los líquidos y el arte latte están
modelados por código en `src/escena/`. CC0 permite el uso comercial y no exige
atribución; se indica por transparencia.

Bibliotecas: [three.js](https://threejs.org) (MIT) y [GSAP](https://gsap.com)
([licencia estándar sin coste](https://gsap.com/standard-license)).
