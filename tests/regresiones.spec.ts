import { test, expect, abrir } from "./ayudas";

for (const conScript of [false, true]) {
  test.describe(conScript ? "Módulo principal ausente" : "JavaScript desactivado", () => {
    test.use({ javaScriptEnabled: conScript });
    test("la carta completa y los enlaces siguen disponibles", async ({ page }) => {
      if (conScript) await page.route("**/*.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
      await page.goto("/");
      await expect(page.locator("[data-producto]:visible")).toHaveCount(16, { timeout: 8000 });
      await expect(page.locator(".producto-desc:visible")).toHaveCount(16);
      await expect(page.locator("[data-menu-abrir]:visible, [data-abrir-reserva]:visible")).toHaveCount(0);
      await page.locator(".hero-intro a").click();
      await expect(page).toHaveURL(/#carta$/);
    });
  });
}

test("un producto activado con Enter conserva el foco en pantalla", async ({ page }) => {
  await abrir(page);
  await page.getByRole("tab", { name: "Espresso" }).focus();
  await page.keyboard.press("End");
  const ultimo = page.locator("[data-producto=alfajor]");
  await ultimo.focus();
  await expect(ultimo).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(ultimo).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-cartel-plato]")).toHaveCount(1);
  await expect(ultimo).toBeFocused();
  await expect(ultimo).toBeInViewport();
});

test("una hora caducada no pasa del resumen al mensaje", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T14:00:00Z"));
  await abrir(page);
  await page.locator(".hero-intro button").click();
  const siguiente = page.locator("[data-reserva-siguiente]");
  await page.locator("[data-horas] label").first().click();
  await siguiente.click();
  await page.locator("#reserva-nombre").fill("Ana");
  await page.locator("#reserva-contacto").fill("ana@example.com");
  await siguiente.click();
  await expect(page.locator("[data-resumen]")).toContainText("10:30");
  await page.clock.setFixedTime(new Date("2026-12-23T14:32:00Z"));
  await siguiente.click();
  await expect(page.locator("#error-hora")).toBeVisible();
  await expect(page.locator('[aria-describedby="error-hora"]')).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("[data-horas] label").first()).toHaveText("11:30");
  await expect(page.locator("[data-mensaje]")).toHaveValue("");
  await page.locator("[data-horas] label").first().click();
  await siguiente.click();
  await expect(page.locator("#reserva-nombre")).toHaveValue("Ana");
});

test("un salto temprano espera la rosetta sin adelantar el texto", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "WebGL en escritorio");
  test.setTimeout(90000);
  let liberar!: () => void;
  const espera = new Promise<void>(r => { liberar = r; });
  await page.route(/rosetta.*webp/, async r => { await espera; await r.continue(); });
  try {
    await abrir(page, "?escena=si");
    await page.waitForSelector("[data-escena-lista]");
    await page.evaluate(() => scrollTo({ top: document.querySelector<HTMLElement>(".hero")!.offsetHeight - innerHeight * 2, behavior: "instant" }));
    await page.waitForTimeout(1500);
    await expect(page.locator("[data-fase=final]")).toBeHidden();
    await expect(page.locator("[data-temperatura]")).toHaveText("100");
  } finally {
    liberar();
  }
  await expect(page.locator("[data-servicio-listo]")).toHaveCount(1, { timeout: 25000 });
  await expect(page.locator("[data-fase=final]")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("[data-temperatura]")).toHaveText("87");
});
test("la segunda línea de La casa cabe sin recortarse", async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => document.fonts.ready);
  for (const linea of await page.locator("[data-casa-linea]").all()) {
    expect(await linea.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test("la portada mantiene sus líneas durante la carga de la fuente", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "composición horizontal");
  let liberar!: () => void;
  const espera = new Promise<void>(r => { liberar = r; });
  await page.route(/bricolage.*woff2/, async r => { await espera; await r.continue(); });
  const posicion = () => page.locator("h1 .palabra").evaluateAll(els => els.map(el => (el as HTMLElement).offsetTop));
  try {
    await page.goto("/?escena=si", { waitUntil: "domcontentloaded" });
    const antes = await posicion();
    expect(new Set(antes).size).toBe(2);
    liberar();
    await page.evaluate(() => document.fonts.ready);
    expect(await posicion()).toEqual(antes);
  } finally {
    liberar();
  }
});

test("la reserva detiene el dibujo y devuelve el foco sin mover la portada", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "WebGL en escritorio");
  test.setTimeout(90000);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const dibujar = gl.drawElements;
    gl.drawElements = function (...args) {
      const w = window as Window & { dibujos?: number };
      w.dibujos = (w.dibujos ?? 0) + 1;
      dibujar.apply(this, args);
    };
  });
  await abrir(page, "?escena=si");
  await page.waitForSelector("[data-servicio-listo]");
  const dibujos = () => page.evaluate(() => (window as Window & { dibujos?: number }).dibujos ?? 0);
  const boton = page.locator(".hero-intro button");
  await boton.click();
  await expect(page.locator("[data-reserva]")).toBeVisible();
  const antes = await dibujos();
  expect(antes).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  expect(await dibujos()).toBe(antes);
  await page.keyboard.press("Escape");
  await expect(boton).toBeFocused();
  await expect.poll(dibujos).toBeGreaterThan(antes);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("al girar a móvil la ficha queda debajo del producto y su nombre", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "requiere cruzar el umbral de escritorio");
  await abrir(page);
  await page.getByRole("tab", { name: "Con leche" }).click();
  await page.locator("[data-producto=mocachino]").click();
  const nombre = page.locator("[data-cartel-nombre]");
  await expect(nombre).toHaveText("Mocachino de cacao amazónico");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("[data-cartel-escenario]").evaluate(e => e.scrollIntoView({ behavior: "instant", block: "center" }));
  await expect(nombre).toHaveText("Mocachino de cacao amazónico");
  await expect.poll(() => page.evaluate(() => {
    const caja = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return caja("[data-cartel-centro]").bottom <= caja("[data-cartel-nombre]").top &&
      caja("[data-cartel-nombre]").bottom <= caja("[data-cartel-desc]").top;
  })).toBe(true);
});

test("en móvil la portada deja las fotos de la sala para el recorrido", async ({ page }, info) => {
  test.skip(info.project.name === "escritorio", "la carga escalonada es para móvil");
  test.setTimeout(90000);
  // La precarga se omite a propósito con ahorro de datos o red 2G/3G.
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", {
    value: { effectiveType: "4g", saveData: false },
  }));
  await abrir(page, "?escena=si");
  await page.waitForSelector("[data-servicio-listo]", { timeout: 30000 });
  const sala = page.locator("[data-casa-foto] img");
  await expect(sala).toHaveAttribute("loading", "lazy");
  await expect(page.locator("html")).not.toHaveAttribute("data-interior", "");
  await page.evaluate(() => scrollTo({ top: innerHeight * 2, behavior: "instant" }));
  await expect(page.locator("html")).toHaveAttribute("data-interior", "");
  await expect(sala).toHaveAttribute("loading", "eager");
  await sala.evaluate(img => (img as HTMLImageElement).decode());
  expect(await sala.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.locator("#galeria").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect.poll(() => page.locator(".mosaico img").evaluateAll(fotos =>
    fotos.filter(f => (f as HTMLImageElement).naturalWidth > 0).length,
  )).toBe(4);
});

test("al cambiar de categoría la miniatura cubre la espera de la foto grande", async ({ page }) => {
  await abrir(page);
  const grandes = await page.locator("[data-producto=capuchino]").evaluate(b =>
    (b as HTMLElement).dataset.srcset!.split(",").map(s => new URL(s.trim().split(" ")[0]!, location.href).href),
  );
  let liberar!: () => void;
  const espera = new Promise<void>(r => { liberar = r; });
  await page.route(url => grandes.includes(url.href), async ruta => {
    await espera;
    await ruta.continue();
  });
  const foto = page.locator("[data-cartel-plato] img");
  try {
    await page.getByRole("tab", { name: "Con leche" }).click();
    await expect(foto).toHaveCount(1);
    await expect(foto).toHaveAttribute("alt", /capuchino/i);
    await expect.poll(() => foto.evaluate((img: HTMLImageElement) =>
      img.naturalWidth > 0 && img.currentSrc.includes("capuchino"),
    )).toBe(true);
  } finally {
    liberar();
  }
  await expect.poll(() => foto.evaluate((img: HTMLImageElement, urls) => urls.includes(img.currentSrc) && img.naturalWidth > 0, grandes)).toBe(true);
});
