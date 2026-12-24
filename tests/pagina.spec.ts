import { test, expect, abrir, esMovil, recorrer, modos } from "./ayudas";

for (const modo of modos) {
  test.describe(`Página (${modo.nombre})`, () => {
    test.use({ reducedMotion: modo.reducedMotion });

    test("carga completa, sin desbordamiento y con el aviso en el pie", async ({ page }) => {
      await abrir(page);
      const g = await page.evaluate(() => ({
        motion: document.documentElement.classList.contains("motion"),
        desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        h1: document.querySelectorAll("h1").length,
        ocultosVisibles: [...document.querySelectorAll("[hidden]")].filter((e) => getComputedStyle(e).display !== "none").length,
      }));
      expect(g.motion).toBe(modo.reducedMotion === "no-preference");
      expect(g.desborde).toBeLessThanOrEqual(0);
      expect(g.h1).toBe(1);
      expect(g.ocultosVisibles).toBe(0);
      await expect(page.locator(".pie-demo")).toContainText("Hervor es un negocio ficticio");
    });

    test("todas las imágenes son locales, tienen alt y cargan", async ({ page }) => {
      await abrir(page);
      await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager")));
      // El visor (<dialog>) no tiene imagen hasta que se abre.
      await page.waitForFunction(() =>
        [...document.querySelectorAll("img")].filter((i) => !i.closest("dialog")).every((i) => i.currentSrc && i.complete),
      );
      const img = await page.evaluate(() =>
        [...document.querySelectorAll("img")]
          .filter((i) => !i.closest("dialog"))
          .map((i) => ({ alt: i.hasAttribute("alt"), src: i.currentSrc, ancho: i.naturalWidth, dims: i.hasAttribute("width") && i.hasAttribute("height") })),
      );
      expect(img.length).toBe(33);
      for (const i of img) {
        expect(i.alt).toBe(true);
        expect(new URL(i.src).hostname).toBe("127.0.0.1");
        expect(i.src).toMatch(/\.(avif|webp)$/);
        expect(i.ancho).toBeGreaterThan(0);
        expect(i.dims).toBe(true);
      }
    });

    test("al recorrer la página, todo queda visible", async ({ page }) => {
      await abrir(page);
      await recorrer(page);
      await page.waitForTimeout(2000);
      const ocultos = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-revelar]")]
          .filter((e) => {
            // La cortina que cubre la foto tiene que haberse retirado del todo.
            const cortina = /^desde-/.test(e.dataset.revelar ?? "") && e.firstElementChild ? getComputedStyle(e.firstElementChild, "::after") : null;
            const [, , , , x = 0, y = 0] = cortina?.transform.match(/-?[\d.]+/g)?.map(Number) ?? [];
            const puesta = cortina && cortina.content !== "none" && Math.abs(x) < e.firstElementChild!.clientWidth && Math.abs(y) < e.firstElementChild!.clientHeight;
            return getComputedStyle(e).opacity !== "1" || Boolean(puesta);
          })
          .map((e) => e.className || e.tagName),
      );
      expect(ocultos).toEqual([]);
    });

    test("la navegación lleva a cada sección", async ({ page }) => {
      await abrir(page);
      if (esMovil(page)) {
        await page.locator("[data-menu-abrir]").click();
        await page.locator("[data-menu] a[href='#visitanos']").click();
      } else {
        await page.locator(".nav a[href='#visitanos']").click();
      }
      await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector("#visitanos")!.getBoundingClientRect().top)), { timeout: 4000 }).toBeLessThan(120);
      // Al llegar de un salto, el menú sigue a la vista para el siguiente.
      if (esMovil(page)) await expect(page.locator("[data-menu-abrir]")).toBeInViewport({ ratio: 1 });
    });

    test("la cápsula marca la sección en la que estás", async ({ page }) => {
      test.skip(esMovil(page), "en el móvil la navegación va en el menú");
      await abrir(page);
      const activo = page.locator(".nav a[aria-current]");
      const pastilla = page.locator("[data-nav-indicador]");
      await expect(activo).toHaveCount(0);
      for (const id of ["la-casa", "carta", "historia", "galeria", "visitanos", "carta"]) {
        await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id);
        await expect(activo).toHaveAttribute("href", `#${id}`);
        await expect(activo).toHaveAttribute("aria-current", "location");
        // La pastilla termina justo debajo del enlace.
        const enlace = (await activo.boundingBox())!;
        await expect.poll(async () => Math.abs((await pastilla.boundingBox())!.x - enlace.x)).toBeLessThan(2);
        await expect.poll(async () => Math.abs((await pastilla.boundingBox())!.width - enlace.width)).toBeLessThan(2);
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await expect(activo).toHaveCount(0);
    });

    test("«Cómo llegar», «Llamar» y las redes no llevan a datos inventados", async ({ page }) => {
      await abrir(page);
      await page.locator("[data-demo='mapa']").click();
      await expect(page.locator("[data-aviso]")).toContainText("La dirección de Hervor es inventada");
      await page.locator("[data-demo='llamar']").click();
      await expect(page.locator("[data-aviso]")).toContainText("teléfono de Hervor es inventado");
      await expect(page.locator(".pie .redes > *")).toHaveCount(3);
      for (const red of ["WhatsApp", "Instagram", "Facebook"]) {
        await page.locator(".pie").getByRole("button", { name: red }).click();
        await expect(page.locator("[data-aviso]")).toContainText(`Hervor todavía no tiene ${red}`);
      }
      if (!esMovil(page)) return;
      // En el menú, que es modal, el aviso se ve porque antes se cierra.
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.locator("[data-menu-abrir]").click();
      await page.locator("[data-menu]").getByRole("button", { name: "Instagram" }).click();
      await expect(page.locator("[data-menu]")).not.toBeVisible();
      await expect(page.locator("[data-aviso]")).toBeVisible();
    });
  });
}
