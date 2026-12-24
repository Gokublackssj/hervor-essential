import type { ImageMetadata } from "astro";
import espresso from "../assets/fotos/viradas/menu-espresso.jpg";
import leche from "../assets/fotos/viradas/menu-leche.jpg";
import filtrado from "../assets/fotos/viradas/menu-filtrado.jpg";
import reposteria from "../assets/fotos/viradas/menu-reposteria.jpg";

const recortes = import.meta.glob<{ default: ImageMetadata }>("../assets/productos-estudio/webp/*.webp", { eager: true });
const recorte = (nombre: string) => recortes[`../assets/productos-estudio/webp/${nombre}.webp`]!.default;

/** Un nombre partido en líneas no deja «de» ni una cifra colgando al final. */
export const enLineas = (nombre: string) => nombre.replace(/ (de|para|del|y) /g, " $1\u00a0").replace(/(\d) /g, "$1\u00a0");

// La carta: cuatro categorías de cuatro productos. Nombres, descripciones y
// precios son ficticios (demo de un negocio inventado). Precios en bolivianos.
export type Producto = {
  id: string;
  nombre: string;
  precio: number;
  descripcion: string;
  /** Foto de estudio con fondo transparente y lo que se ve en ella. */
  imagen: ImageMetadata;
  alt: string;
  /** Color de la luz que lo rodea en el escenario. */
  luz: string;
  /** Dónde se apoya en la foto, en partes de 1: hueco hasta el borde de abajo,
   *  ancho de la base y centro de la base. Con eso se posa en la mesa y se
   *  coloca su sombra (carta.css). */
  apoyo: [number, number, number];
  /** Tamaño en el escenario, frente a 1. */
  escala?: number;
};
export type Categoria = {
  id: string;
  nombre: string;
  /** Una línea sobre cómo la altura cambia esta categoría. */
  altura: string;
  foto: ImageMetadata;
  alt: string;
  /** Encuadre de la foto (object-position). */
  encuadre?: string;
  productos: Producto[];
};

export const carta: Categoria[] = [
  {
    id: "espresso",
    nombre: "Espresso",
    altura: "Si prefieres un café corto e intenso, prueba el doble ristretto. Para tomarlo más largo, pide un americano.",
    foto: espresso,
    alt: "Un espresso con crema dorada en un vaso de vidrio, sobre una mesa negra",
    encuadre: "50% 60%",
    productos: [
      {
        id: "espresso-altura", nombre: "Espresso de altura", precio: 12, descripcion: "Café lavado de Caranavi con notas de cacao amargo y panela.",
        imagen: recorte("espresso-altura"), alt: "Un espresso con crema color avellana en un vaso pequeño de vidrio grueso", luz: "#c8741f", apoyo: [0.114, 0.36, 0.484],
      },
      {
        id: "ristretto", nombre: "Doble ristretto", precio: 15, descripcion: "Dos espressos cortos en una taza. Intenso, con un final a nuez.",
        imagen: recorte("ristretto"), alt: "Un ristretto en taza blanca de porcelana, con su plato", luz: "#a8703c", apoyo: [0.157, 0.6, 0.49],
      },
      {
        id: "americano", nombre: "Americano largo", precio: 14, descripcion: "Espresso con agua caliente para una taza más larga y suave.",
        imagen: recorte("americano"), alt: "Un café americano, negro y brillante, en una taza alta de vidrio", luz: "#8f4a1c", apoyo: [0.115, 0.4, 0.415], escala: 0.98,
      },
      {
        id: "cortado", nombre: "Cortado", precio: 15, descripcion: "Espresso con un dedo de leche cremosa.",
        imagen: recorte("cortado"), alt: "Un cortado en taza de vidrio, con un corazón de leche sobre la crema", luz: "#d99a4e", apoyo: [0.186, 0.3, 0.44], escala: 1.04,
      },
    ],
  },
  {
    id: "con-leche",
    nombre: "Con leche",
    altura: "¿Con más espuma? Elige el capuchino. Si prefieres que destaque el café, prueba el flat white.",
    foto: leche,
    alt: "Un capuchino con arte latte en forma de hoja, visto desde arriba sobre granos de café",
    encuadre: "50% 45%",
    productos: [
      {
        id: "capuchino", nombre: "Capuchino Hervor", precio: 18, descripcion: "Espresso, leche y espuma fina y densa. Con canela de la casa si te apetece.",
        imagen: recorte("capuchino"), alt: "Un capuchino con una rosetta de leche, en una taza negra con su plato", luz: "#c96f2a", apoyo: [0.206, 0.62, 0.475], escala: 1.02,
      },
      {
        id: "flat-white", nombre: "Flat white", precio: 19, descripcion: "Doble ristretto y leche sedosa, con poca espuma.",
        imagen: recorte("flat-white"), alt: "Un flat white con una rosetta de leche, en una taza de color marfil", luz: "#cf8c4a", apoyo: [0.221, 0.36, 0.42],
      },
      {
        id: "latte-panela", nombre: "Latte de panela", precio: 20, descripcion: "La panela fundida endulza la leche y el espresso.",
        imagen: recorte("latte-panela"), alt: "Un latte en copa de vidrio, con la panela en el fondo y el café mezclándose con la leche", luz: "#e0a24c", apoyo: [0.114, 0.33, 0.436],
      },
      {
        id: "mocachino", nombre: "Mocachino de cacao amazónico", precio: 22, descripcion: "Espresso y leche con cacao amazónico boliviano al 70 %.",
        imagen: recorte("mocachino"), alt: "Un mocachino en taza de vidrio, con nata montada e hilos de chocolate", luz: "#b0552c", apoyo: [0.114, 0.34, 0.415],
      },
    ],
  },
  {
    id: "filtrados",
    nombre: "Filtrados",
    altura: "En Potosí dejamos el café en contacto con el agua medio minuto más que a nivel del mar.",
    foto: filtrado,
    alt: "Agua cayendo de una tetera de cuello largo sobre un filtro de café, con luz cálida",
    encuadre: "50% 50%",
    productos: [
      {
        id: "v60", nombre: "V60 del día", precio: 24, descripcion: "Filtrado a mano. Cada semana elegimos un café boliviano distinto.",
        imagen: recorte("v60"), alt: "Un cono de cerámica V60 con su filtro, sobre una jarra de vidrio con café", luz: "#b8643a", apoyo: [0.114, 0.42, 0.438], escala: 1.02,
      },
      {
        id: "chemex", nombre: "Chemex para dos", precio: 42, descripcion: "Dos tazas de café ligero y aromático. Lo preparamos en tu mesa.",
        imagen: recorte("chemex"), alt: "Una Chemex con su filtro de papel, el collar de madera y el café ya filtrado", luz: "#d08a35", apoyo: [0.114, 0.42, 0.503], escala: 1.02,
      },
      {
        id: "prensa", nombre: "Prensa francesa", precio: 22, descripcion: "Lo dejamos reposar cinco minutos para una taza con mucho cuerpo.",
        imagen: recorte("prensa"), alt: "Una prensa francesa de vidrio y acero con el café en infusión", luz: "#c27a35", apoyo: [0.114, 0.37, 0.43], escala: 1.02,
      },
      {
        id: "cold-brew", nombre: "Cold brew de 18 horas", precio: 20, descripcion: "Dieciocho horas en frío para un café suave y dulce.",
        imagen: recorte("cold-brew"), alt: "Un vaso tallado con café frío y hielo", luz: "#a8421a", apoyo: [0.114, 0.5, 0.492], escala: 0.98,
      },
    ],
  },
  {
    id: "reposteria",
    nombre: "Repostería",
    altura: "La masa reposa en frío toda la noche. Por la mañana encendemos el horno.",
    foto: reposteria,
    alt: "Dos croissants dorados sobre una pizarra oscura, con azúcar glas cayendo",
    encuadre: "50% 70%",
    productos: [
      {
        id: "croissant", nombre: "Croissant de mantequilla", precio: 14, descripcion: "Tres días para preparar el hojaldre de mantequilla. Lo horneamos cada mañana.",
        imagen: recorte("croissant"), alt: "Un croissant dorado y hojaldrado", luz: "#d3863a", apoyo: [0.255, 0.66, 0.48], escala: 0.9,
      },
      {
        id: "cunape", nombre: "Cuñapé recién horneado", precio: 10, descripcion: "Pan de queso y almidón de yuca. Te lo servimos tibio.",
        imagen: recorte("cunape"), alt: "Un cuñapé redondo y dorado, con la corteza agrietada", luz: "#e6a63f", apoyo: [0.174, 0.62, 0.487], escala: 1.02,
      },
      {
        id: "tarta", nombre: "Tarta de quinua y chocolate", precio: 18, descripcion: "Quinua real del altiplano, chocolate amargo y un toque de sal.",
        imagen: recorte("tarta"), alt: "Una tartaleta de chocolate con crema, quinua crujiente y escamas de sal", luz: "#a35a35", apoyo: [0.208, 0.6, 0.494], escala: 0.97,
      },
      {
        id: "alfajor", nombre: "Alfajor de maicena", precio: 8, descripcion: "Dos tapas de maicena con dulce de leche y coco rallado.",
        imagen: recorte("alfajor"), alt: "Un alfajor de maicena relleno de dulce de leche, con coco rallado en el borde", luz: "#dca763", apoyo: [0.155, 0.66, 0.491], escala: 0.94,
      },
    ],
  },
];
