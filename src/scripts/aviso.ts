// Avisos breves en la parte inferior: los botones que en un sitio real irían a un
// mapa, a un teléfono o a una red social explican por qué no llevan a ninguna parte.
let temporizador = 0;

function avisar(texto: string) {
  const caja = document.querySelector<HTMLElement>("[data-aviso]");
  if (!caja) return;
  caja.textContent = texto;
  caja.classList.add("es-visible");
  window.clearTimeout(temporizador);
  temporizador = window.setTimeout(() => caja.classList.remove("es-visible"), 5000);
}

const mensajes: Record<string, string> = {
  mapa: "La dirección de Hervor es inventada. Esta demo no tiene ubicación en el mapa.",
  llamar: "El teléfono de Hervor es inventado. La llamada está desactivada.",
};

export function iniciarAvisos() {
  document.querySelectorAll<HTMLButtonElement>("[data-demo]").forEach((boton) =>
    boton.addEventListener("click", () => avisar(mensajes[boton.dataset.demo!] ?? `Hervor todavía no tiene ${boton.dataset.red}.`)),
  );
}
