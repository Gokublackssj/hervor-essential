import { defineConfig } from "astro/config";

// El laboratorio de la escena 3D (/laboratorio) solo existe en desarrollo.
const laboratorio = {
  name: "laboratorio",
  hooks: {
    "astro:config:setup": ({ command, injectRoute }) => {
      if (command === "dev") injectRoute({ pattern: "/laboratorio", entrypoint: "./src/laboratorio/laboratorio.astro" });
    },
  },
};

// Sitio estático. Para GitHub Pages en una ruta de proyecto, se definen SITE y
// BASE al construir (ver README); en un dominio propio, solo SITE.
export default defineConfig({
  site: process.env.SITE ?? "https://example.com",
  base: process.env.BASE ?? "/",
  build: { inlineStylesheets: "always" },
  devToolbar: { enabled: false },
  integrations: [laboratorio],
  // La escena se carga aparte y solo si el equipo puede con ella.
  vite: { assetsInclude: ["**/*.hdr"], build: { chunkSizeWarningLimit: 900 } },
});
