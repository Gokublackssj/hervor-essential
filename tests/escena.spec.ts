import { test, expect, abrir } from "./ayudas";
import type { Page } from "@playwright/test";

// La portada 3D. ?escena=si la monta aunque el equipo no tenga GPU, y ?escena=no
// deja la versión con fotos.

const irA = (page: Page, avance: number) =>
  page.evaluate((avance) => {
    const seccion = document.querySelector<HTMLElement>("[data-escena]")!;
    scrollTo({ top: (seccion.offsetHeight - 2 * innerHeight) * avance, behavior: "instant" });
  }, avance);

test.describe("Portada sin 3D", () => {
  test("cuenta lo mismo con tres fotos", async ({ page }) => {
    await abrir(page, "?escena=no");
    await expect(page.locator("html")).not.toHaveClass(/escena-3d/);
    await expect(page.locator("[data-escena-lienzo]")).toBeHidden();
    for (const fase of await page.locator("[data-fase]").all()) {
      await fase.scrollIntoViewIfNeeded();
      await expect(fase.locator("img")).toBeVisible();
      await expect(fase.locator("h2")).toBeVisible();
      const foto = (await fase.locator("img").boundingBox())!;
      expect(Math.abs(foto.width - foto.height), "la foto es cuadrada").toBeLessThan(2);
    }
    await expect(page.locator(".altimetro-grados")).toContainText("87");
  });

  test("con movimiento reducido no se monta", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "?escena=si");
    await expect(page.locator("html")).not.toHaveClass(/escena-3d|motion/);
    await expect(page.locator("[data-fase='final'] img")).toHaveCount(1);
  });

  test("si el código 3D no carga, vuelven las fotos", async ({ page }) => {
    await page.route(/_astro\/escena\.[^/]*\.js$/, (r) => r.fulfill({ contentType: "text/javascript", body: "throw new Error('sin escena')" }));
    await abrir(page, "?escena=si");
    await expect(page.locator("html")).not.toHaveClass(/escena-3d/);
    await expect(page.locator("[data-fase='cafe'] img")).toBeVisible();
    await expect(page.locator(".hero-titulo")).toBeVisible();
  });
});

test.describe("Portada 3D", () => {
  // Pequeña y solo en un proyecto: sin GPU, cada fotograma cuesta.
  test.use({ viewport: { width: 960, height: 540 } });
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== "escritorio", "basta con un proyecto");
    test.setTimeout(90_000);
    await abrir(page, "?escena=si");
    await expect(page.locator("[data-escena]")).toHaveAttribute("data-escena-lista", "", { timeout: 45_000 });
  });

  test("los botones y los enlaces funcionan con la escena montada", async ({ page }) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.locator(".hero-intro [data-abrir-reserva]").click();
    await expect(page.locator("dialog[open] [data-dias]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);

    // Salto largo: la cortina tapa, cambia de sección y se va.
    await expect(page.locator(".hero-intro [data-abrir-reserva]")).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.locator(".hero-intro a[href='#carta']").click();
    await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector("#carta")!.getBoundingClientRect().top)), { timeout: 8000 }).toBeLessThan(120);
    await expect(page.locator("[data-cortina]")).toBeHidden({ timeout: 8000 });
    expect(new URL(page.url()).hash).toBe("#carta");
  });

  test("avanza con el scroll y vuelve atrás", async ({ page }) => {
    const grados = page.locator("[data-temperatura]");
    const final = page.locator("[data-fase='final']");
    await expect(grados).toHaveText("100");
    await expect(final).toBeHidden();

    await irA(page, 1);
    await expect(grados).toHaveText("87", { timeout: 20_000 });
    await expect(final.locator("[data-abrir-reserva]")).toBeVisible({ timeout: 20_000 });

    await irA(page, 0);
    await expect(grados).toHaveText("100", { timeout: 20_000 });
    await expect(final).toBeHidden({ timeout: 20_000 });
    await expect(page.locator(".hero-intro [data-abrir-reserva]")).toBeVisible({ timeout: 20_000 });

    // El dibujo del lienzo tiene contenido: no es un rectángulo liso.
    const foto = await page.locator("[data-escena-lienzo]").screenshot();
    expect(foto.byteLength).toBeGreaterThan(8_000);
  });
});
