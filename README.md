# Hervor, café de altura

Demo conceptual de [luisdataworks](https://gokublackssj.github.io/): una web
inmersiva de una sola página para una cafetería **ficticia** de Potosí, Bolivia.

La idea del negocio: a 4.090 metros el agua hierve a unos 87 °C, por debajo del
rango habitual para preparar café, así que cada receta está ajustada a la altura.

> Hervor no existe. Nombre, carta, precios, horario, dirección y teléfono son
> inventados. La página lo aclara una vez, en el pie; la reserva avisa además de
> que no se envía nada antes de pedir datos personales.

## Funcionalidades

| Parte | Qué hace |
|---|---|
| Cabecera | Una cápsula con el sello, que se llena con el avance de la página, los enlaces y la reserva. Una pastilla marca la sección en la que estás (`aria-current`). Por debajo de 960 px se oculta al bajar, vuelve al subir o al saltar a una sección y lleva un menú a pantalla completa (se cierra con Escape, el botón o un enlace). |
| Portada | Escena 3D en tiempo real: con el scroll se vierte el café, la leche dibuja una rosetta y la cámara acaba encima del capuchino, mientras un altímetro sube de 0 a 4.090 m y el punto de ebullición baja de 100 a 87 °C. Es reversible. Sin 3D, la misma historia con tres fotos. |
| La casa | La foto de la sala sube como una puerta en arco sobre la taza y se abre hasta llenar la pantalla. |
| Carta | Cuatro pestañas accesibles (clic, toque, flechas, Inicio y Fin) con cuatro productos cada una. El producto elegido se posa en la mesa: su foto vuela desde la lista, y el nombre, la descripción, el precio y la luz cambian con él. También se pasa con los botones de anterior y siguiente o deslizando. |
| Banda | Los productos en grande, sobre caramelo, corren con el scroll. |
| Historia | Gráfica del punto de ebullición según la altitud (valores calculados y redondeados). |
| Galería | Cuatro fotos montadas unas sobre otras, a distinta velocidad, y un visor sencillo: anterior y siguiente (botones, flechas o deslizando), cierre con Escape, el botón o el fondo. |
| Visítanos | «Abierto ahora / Cerrado» y el día de hoy, calculados en hora de Bolivia (`America/La_Paz`). «Cómo llegar» y «Llamar» muestran un aviso en lugar de abrir un mapa o marcar un número inventados. |
| WhatsApp, Instagram y Facebook | En Visítanos, el menú del móvil y el pie. Hervor no tiene cuentas y no se inventan: cada botón avisa de que aún no hay enlace. Con una `url` en `redes` (`data/horario.ts`) pasan a ser enlaces. |
| Reserva | Cuatro pasos: día (próximos siete), hora (según el horario de ese día; hoy, solo las que aún no han pasado), personas (1 a 8); nombre y teléfono o correo, validados; resumen; y el mensaje de WhatsApp listo para copiar. |

Cada sección tiene su propio movimiento ligado al scroll. En La casa, Historia y
la galería, los fondos, las hojas de color, las fotos y los textos van a distinta
velocidad (`data-capa`, `data-dentro` y `planos()` en `secciones.ts`); en el móvil
solo se mueven las fotos. Los saltos largos del
menú pasan por una cortina, para no recorrer la escena entera. Con
`prefers-reduced-motion: reduce` todo aparece completo y quieto, y sin
JavaScript la página también se ve entera.

## La identidad

Las curvas de nivel del Cerro Rico de Potosí son también las ondas del café. Ese
dibujo, hecho con datos reales de relieve, une la portada, el papel, la banda, la
cortina, el menú y el pie; los bordes entre secciones repiten sus curvas. El
sello (`Sello.astro`) es una H dentro de una taza vista desde arriba: el hueco de
arriba es la taza y el de abajo, el cerro.

Cada sección tiene su material: la carta y Visítanos, penumbra y luz cálida; La
casa e Historia, papel; la galería, kraft. Las fotos usan una familia de formas
suaves: la taza (recta por arriba, redonda por abajo), el arco de las puertas y el
círculo del plato (`--forma`). Todo son imágenes
pequeñas (430 KB en total) que genera `tools/identidad.mjs` a partir de los
recursos de [CREDITS.md](CREDITS.md), descargados en `.recursos/v4/`. Las más
grandes se piden cuando la portada ya ha cargado (`data-fondos`, `main.ts`).

En la carta, los 16 productos apoyan en la misma línea. `apoyo`, en `carta.ts`,
dice dónde pisa cada foto, cuánto mide su base y dónde está su centro; con eso se
colocan la sombra de contacto y la altura.

## La escena 3D

Todo está modelado por código (`src/escena/`), sin archivos de modelo: taza,
plato, jarras, granos, líquidos y arte latte. GSAP solo calcula el estado
(`coreografia.ts`, de 0 a 100); la escena lo dibuja, así que funciona igual en
los dos sentidos.

- **Cuándo se monta:** movimiento permitido, WebGL 2 con aceleración y sin
  ahorro de datos. Si algo falla o se pierde el contexto, vuelven las fotos.
  `?escena=si` la fuerza y `?escena=no` la quita.
- **Rendimiento:** un solo lienzo, granos en una `InstancedMesh`, resolución que
  baja sola si faltan fotogramas (tope 1,5×) y pausa fuera de pantalla.
- **Arranque:** la página se pinta con una imagen del primer fotograma
  (`portada.webp`), idéntica a la escena; el lienzo aparece encima cuando la taza
  está lista, y las jarras y los líquidos se montan después. La iluminación y el
  sello ya vienen calculados (`tools/hornear.mjs`): hay que repetirlos si cambian
  la luz, el sello, la taza o la cámara del arranque.
- **Taza y café:** el perfil de la taza y el plato sigue las referencias de
  `src/assets/fotos/nuevas/`. La rosetta es la foto cenital, deformada hacia atrás
  en el tiempo (`latte.ts`): las hojas nacen bajo el chorro y acaban como en la foto.
  Las microburbujas son un mapa de normales. El vapor se calcula en el sombreador.
- **Laboratorio:** `npm run dev` y `http://localhost:4321/laboratorio?panel`,
  con cada fase y cámara libre. No existe en la compilación.

### Al añadir efectos

La primera vez que Chrome pinta cada tipo de efecto prepara su sombreador, y eso
detiene la página (hasta 0,3 s en un portátil con gráfica integrada). Por eso:

- se anima solo `transform` y `opacity`, en capas propias; los recortes se hacen
  con cajas que se desplazan, no con `clip-path`;
- los degradados llevan cuatro paradas como mucho, colores `rgb()` (no
  `color-mix`) y elementos en su propia capa si están ampliados o desplazados;
- los desenfoques vienen ya en la imagen, no en `filter`;
- nada de bordes elípticos ni sombras redondeadas grandes: mejor una imagen; un
  filo alrededor de una foto es un fondo, no un `box-shadow` sin desenfoque;
- las fotos con forma van en su propia capa (`will-change`) dentro del recorte,
  para que las recorte la tarjeta gráfica y no se redibujen;
- las baldosas que se repiten no pasan de 512 px;
- la última parada de un degradado va al 100 % (si no, cuenta como una más), y no
  se repite una textura encima de una foto ni se deja una capa animada dentro de
  un recorte girado.

Herramientas (`tools/`, con el servidor de desarrollo en marcha salvo `medir` y `fps`):

| Orden | Para |
|---|---|
| `node tools/pagina.mjs <carpeta> 1440x900 "0,34,72,100,#carta@0.1"` | Capturas de la página por avance de la escena o por sección |
| `node tools/medir.mjs http://127.0.0.1:4322/ 1440x900 [Mb/s]` | Lo que nota una visita: arranque en frío, fluidez por sección en la primera y la segunda visita, y respuesta de la carta |
| `node tools/identidad.mjs [curvas\|papeles\|grano\|mesa\|sombra\|cerco\|fotos]` | Regenerar los dibujos, los fondos y el color de las fotos |
| `node tools/hornear.mjs` | Regenerar la luz, el sello y la imagen del primer fotograma |
| `node tools/preparar-capuchino.mjs src/assets/fotos/nuevas` | Regenerar las texturas del café (rosetta y microburbujas) a partir de las referencias locales, excluidas del repositorio público |
| `node tools/fps.mjs 1440x900 1920x1080` | Fotogramas reales por fase, peso y memoria (sobre `npm run preview -- --port 4322`) |
| `node tools/choques.mjs` | Comprobar que las jarras no atraviesan la taza |
| `node tools/luces.mjs <carpeta> <avance> <giros…>` | Comparar giros de la luz |
| `node tools/imagenes-escena.mjs` | Regenerar las fotos fijas y los granos si cambia el modelo |

## Alcance y limitaciones

- Es un sitio estático, solo de frontend: no hay servidor, base de datos ni
  formularios que envíen datos. La reserva prepara un mensaje y nada más; el
  botón de WhatsApp está desactivado porque el número sería inventado (y podría
  ser el de una persona real).
- No guarda nada en el navegador (ni cookies ni almacenamiento local) y no
  incluye analítica ni servicios de terceros.
- Solo en español.
- La página lleva `noindex` y `robots.txt` bloquea a los buscadores: un negocio
  que no existe no debe aparecer en los resultados.

## Tecnología

- [Astro](https://astro.build) 7, salida estática. TypeScript estricto.
- Tipografías Bricolage Grotesque y Hanken Grotesk, alojadas en el propio sitio
  (Fontsource). El sello de la taza 3D usa Bodoni Moda.
- Fotografías locales; Astro genera AVIF y WebP en varios tamaños, con carga
  diferida salvo la portada.
- [three.js](https://threejs.org) para la escena y [GSAP](https://gsap.com) con
  ScrollTrigger para el movimiento. Sin frameworks de interfaz.
- Pruebas en el navegador con [Playwright Test](https://playwright.dev).

## Requisitos

- Node.js 22.23.4 o superior (lo exige Astro 7).
- Para las pruebas, Google Chrome instalado (o Edge, con `PW_CHANNEL=msedge`).
  No se descargan navegadores.

## Instalación y uso

```bash
npm install
npm run dev       # desarrollo en http://localhost:4321
npm run build     # comprueba los tipos (astro check) y construye en dist/
npm run preview   # sirve dist/ en http://localhost:4321
```

Para ver el horario en otro momento, añade a la dirección
`?ahora=AAAA-MM-DDTHH:MM` (hora de Bolivia). Por ejemplo,
`?ahora=2026-11-01T13:45` es un domingo poco antes del cierre: ya no quedan
horas para reservar ese día.

## Pruebas

```bash
npm run build
npm test
```

`npm test` sirve el sitio construido en el puerto 4322 (o reutiliza un
`astro preview` que ya esté ahí) y prueba en tres tamaños (1440 × 900,
390 × 844 y 320 × 640), con movimiento y con movimiento reducido:

- la página: carga sin errores en la consola, sin desbordamiento lateral, con
  el aviso en el pie; las fotos son locales, cargan y tienen texto
  alternativo; al recorrerla, todo queda visible;
- la navegación, la sección marcada, el menú del móvil y los avisos de «Cómo llegar», «Llamar» y las redes;
- la portada 3D: la versión con fotos, el respaldo si el código no carga, y el
  recorrido de ida y vuelta (el resto de pruebas usa `?escena=no`, para que no
  dependan de la GPU del equipo);
- la carta: pestañas con ratón y teclado, elegir un producto, anterior y
  siguiente, y precios;
- la galería: visor, navegación en círculo, Escape, foco;
- la reserva completa, incluida la validación, y que no hace ninguna petición
  al enviar;
- el horario en momentos concretos (abierto, cierra pronto, cerrado).

## Estructura

```
src/
  pages/index.astro       la página: el orden de las secciones
  layouts/Base.astro      <head>, fuentes y las clases js/motion antes de pintar
  components/             una sección por componente: Header, Hero, Casa, Carta,
                          Banda, Historia, Galeria, Visitanos, Reserva (el
                          diálogo), Pie; Redes, Sello (el monograma) y Derrame (el borde
                          líquido entre dos secciones)
  data/                   carta.ts (16 productos), horario.ts (horario, reservas,
                          dirección, redes), fotos.ts (fotos y créditos)
  escena/                 la escena 3D: geometria, materiales, liquidos, latte,
                          granos, coreografia y escena (cámara, luz, resolución)
  laboratorio/            banco de pruebas de la escena, solo en desarrollo
  scripts/                main (arranque), escena (portada), secciones y
                          navegacion (GSAP), movimiento, menu, carta, visor,
                          horario, reserva, aviso, modal (diálogos), bolivia (hora)
  styles/                 global.css importa, en orden, una hoja por sección y
                          al final movimiento.css
  assets/fotos/           las 13 fotografías originales; viradas/, las que usa la página;
                          PARA-CODEX.md, el encargo de las tres por sustituir
  assets/marca/           curvas de nivel, papeles, mesa, grano y sombra
  assets/productos-estudio/  los 16 productos recortados (webp)
  assets/escena/          luz, textura de la mesa e imágenes de la propia escena
tools/                    capturas, mediciones y recursos de la escena
public/                   favicon y robots.txt
tests/                    pruebas de Playwright y sus ayudas
```

## Publicación

Pendiente de aprobación. `.github/workflows/deploy.yml` construye, ejecuta las
pruebas y publica en GitHub Pages. Solo se ejecuta a mano (Actions > Publicar >
Run workflow), con «GitHub Actions» elegido en Settings > Pages. Para un dominio
propio, construir con `SITE=https://dominio` y sin `BASE`.

## Créditos

Fotografías de Unsplash y recursos 3D de Poly Haven, con autor y enlace en
[CREDITS.md](CREDITS.md) y en el pie de la página. Las imágenes de los productos
están generadas con inteligencia artificial para esta demo. Diseño y desarrollo: luisdataworks.
