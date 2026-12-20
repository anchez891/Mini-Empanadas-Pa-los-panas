/* =====================================================
   MINI EMPANADAS PA' LOS PANAS - script.js
   ===================================================== */

// >>> CONFIGURA AQUÍ TU NÚMERO DE WHATSAPP (código de país + número, sin + ni espacios)
// Ejemplo Venezuela: "584141234567"
const WHATSAPP_NUMBER = "584163385598";

// >>> COMBOS: para cambiar precios o agregar combos, edita esta lista
// (y agrega la tarjeta correspondiente con data-combo="id" en index.html)
const COMBOS = {
  c10:  { nombre: "10 mini empanadas",                 precio: 1.70, unidades: 10 },
  c10s: { nombre: "10 mini empanadas, salsa y malta",  precio: 2.20, unidades: 10 },
  c100: { nombre: "100 mini empanadas",                precio: 15,   unidades: 100 },
  c200: { nombre: "200 mini empanadas",                precio: 29,   unidades: 200 }
};

// >>> SABORES disponibles ("Variadas" es un sabor más: puedes mezclarlo con otros en el mismo combo)
const SABORES = ["Molida", "Pollo", "Queso", "Jamón y queso", "Caraota con queso", "Queso, tocineta y maíz", "Variadas"];

// Los sabores se reparten de 10 en 10 (todos los combos son múltiplos de 10)
const PASO = 10;

// Estado del pedido: cada línea es un combo con su cantidad y reparto de sabores
let pedido = [];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = n => "$" + n.toFixed(2);

/* ---------- Enlaces de WhatsApp ---------- */
const waLink = (texto = "") =>
  `https://wa.me/${WHATSAPP_NUMBER}` + (texto ? `?text=${encodeURIComponent(texto)}` : "");

$$(".js-wa").forEach(a => (a.href = waLink("¡Hola! Quiero hacer un pedido de mini empanadas.")));

/* ---------- Aviso breve ---------- */
function aviso(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (t.hidden = true), 2200);
}

/* ---------- Agregar combos ---------- */
$$(".js-add").forEach(btn => {
  btn.addEventListener("click", () => {
    const id = btn.closest("[data-combo]").dataset.combo;
    // Si ya existe la línea, suma 1; si no, la crea
    let linea = pedido.find(l => l.id === id);
    if (linea) linea.cant++;
    else pedido.push({ id, cant: 1, sabores: {} });
    ocultarError();
    render();
    aviso("Agregado: " + COMBOS[id].nombre);
  });
});

/* ---------- Cálculos ---------- */
const totalUnidades = l => COMBOS[l.id].unidades * l.cant;
const asignadas = l => Object.values(l.sabores).reduce((a, b) => a + b, 0);
const totalPedido = () => pedido.reduce((s, l) => s + COMBOS[l.id].precio * l.cant, 0);

/* ---------- Dibujar el resumen ---------- */
function render() {
  const cont = $("#orderLines");
  if (!pedido.length) {
    cont.innerHTML = '<p class="empty">Aún no has agregado combos. Toca "Agregar" en el que quieras.</p>';
  } else {
    cont.innerHTML = pedido.map((l, i) => {
      const c = COMBOS[l.id], tot = totalUnidades(l), asig = asignadas(l);
      return `
      <div class="line" data-i="${i}">
        <div class="line-head"><span>${c.nombre}</span><span>${money(c.precio * l.cant)}</span></div>
        <div class="d-flex justify-content-between align-items-center mt-1">
          <span class="qty">
            <button type="button" data-act="menos" aria-label="Quitar uno">-</button>
            <strong>${l.cant}</strong>
            <button type="button" data-act="mas" aria-label="Agregar uno">+</button>
          </span>
          <span class="line-sub">${tot} empanadas</span>
        </div>
        <div class="flavors">
          ${SABORES.map(s => `
            <div class="fl"><span>${s}</span>
              <span class="qty">
                <button type="button" data-act="fmenos" data-s="${s}" aria-label="Quitar ${s}">-</button>
                <strong>${l.sabores[s] || 0}</strong>
                <button type="button" data-act="fmas" data-s="${s}" aria-label="Agregar ${s}">+</button>
              </span>
            </div>`).join("")}
        </div>
        <div class="line-sub mt-1 ${asig === tot ? "ok" : ""}">Sabores repartidos: ${asig} de ${tot} (de ${PASO} en ${PASO})</div>
      </div>`;
    }).join("");
  }
  $("#orderTotal").textContent = money(totalPedido());
  actualizarFlotantes();
}

/* ---------- Eventos dentro del resumen (delegación) ---------- */
$("#orderLines").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const i = +b.closest(".line").dataset.i, l = pedido[i], act = b.dataset.act, s = b.dataset.s;

  if (act === "mas") l.cant++;
  if (act === "menos") {
    l.cant--;
    if (l.cant <= 0) pedido.splice(i, 1);
    else recortarSabores(l);
  }
  if (act === "fmas") {
    // No deja asignar más sabores que empanadas totales
    if (asignadas(l) + PASO > totalUnidades(l)) return aviso("Ya repartiste todas las empanadas");
    l.sabores[s] = (l.sabores[s] || 0) + PASO;
  }
  if (act === "fmenos" && l.sabores[s]) {
    l.sabores[s] -= PASO;
    if (l.sabores[s] <= 0) delete l.sabores[s];
  }
  ocultarError();
  render();
});

// Si se baja la cantidad, quita sabores sobrantes para no pasarse del total
function recortarSabores(l) {
  while (asignadas(l) > totalUnidades(l)) {
    const k = Object.keys(l.sabores).pop();
    l.sabores[k] -= PASO;
    if (l.sabores[k] <= 0) delete l.sabores[k];
  }
}

/* ---------- Validación y mensaje ---------- */
function mostrarError(msg) {
  const e = $("#orderError");
  e.textContent = msg; e.hidden = false;
  e.classList.remove("shake"); void e.offsetWidth; e.classList.add("shake");
}
function ocultarError() { $("#orderError").hidden = true; }

function validar() {
  if (!pedido.length) return "Agrega al menos un combo antes de enviar el pedido.";
  for (const l of pedido) {
    const c = COMBOS[l.id];
    if (asignadas(l) === 0)
      return `Elige los sabores de "${c.nombre}" (puedes usar "Variadas").`;
    if (asignadas(l) !== totalUnidades(l))
      return `En "${c.nombre}" repartiste ${asignadas(l)} de ${totalUnidades(l)} empanadas. Completa el reparto de sabores.`;
  }
  return "";
}

function armarMensaje() {
  const nombre = $("#clientName").value.trim();
  const nota = $("#orderNote").value.trim();
  let m = `*Pedido - Mini Empanadas Pa' los panas*\n`;
  if (nombre) m += `Cliente: ${nombre}\n`;
  m += `\n`;
  pedido.forEach(l => {
    const c = COMBOS[l.id];
    m += `• ${l.cant} x ${c.nombre} (${totalUnidades(l)} empanadas) - ${money(c.precio * l.cant)}\n`;
    m += `   Sabores: ${Object.entries(l.sabores).map(([s, n]) => `${s} (${n})`).join(", ")}\n`;
  });
  m += `\n*Total estimado: ${money(totalPedido())}*\n`;
  if (nota) m += `\nNota: ${nota}\n`;
  m += `\n¡Gracias!`;
  return m;
}

$("#sendOrder").addEventListener("click", () => {
  const error = validar();
  if (error) return mostrarError(error);
  ocultarError();
  window.open(waLink(armarMensaje()), "_blank", "noopener");
});

/* ---------- Copiar dirección ---------- */
$("#copyAddress").addEventListener("click", async () => {
  const texto = $("#direccion").textContent.trim();
  try { await navigator.clipboard.writeText(texto); aviso("Dirección copiada"); }
  catch { aviso("No se pudo copiar, selecciónala a mano"); }
});

/* ---------- Ampliar capturas de reseñas ---------- */
$$(".review").forEach(b => b.addEventListener("click", () => {
  const img = $("img", b);
  $("#reviewModalImg").src = img.src;
  $("#reviewModalImg").alt = img.alt;
}));

/* ---------- Animaciones al hacer scroll (IntersectionObserver) ---------- */
const io = new IntersectionObserver(entradas => {
  entradas.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("visible"); io.unobserve(en.target); }
  });
}, { threshold: 0.12 });
$$(".reveal").forEach(el => io.observe(el));

/* ---------- Navbar: sombra al bajar, enlace activo y cierre del menú móvil ---------- */
const nav = $("#navbar");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 10), { passive: true });

const secciones = $$("main section[id]");
const activo = new IntersectionObserver(entradas => {
  entradas.forEach(en => {
    if (en.isIntersecting) {
      $$(".nav-link").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
secciones.forEach(s => activo.observe(s));

$$(".navbar-nav .nav-link, .navbar .btn").forEach(a => a.addEventListener("click", () => {
  const panel = $("#menuNav");
  if (panel.classList.contains("show")) bootstrap.Collapse.getOrCreateInstance(panel).hide();
}));

/* ---------- Botones flotantes: "PIDE!" (al menú) y "Culmina tu pedido" ---------- */
// "Culmina tu pedido" aparece cuando hay combos y la caja del pedido no está a la vista.
const cajaPedido = $("#pedido"), btnFin = $("#finishBtn"), btnPide = $(".wa-float");
let cajaVisible = false;
new IntersectionObserver(([en]) => { cajaVisible = en.isIntersecting; actualizarFlotantes(); }, { threshold: 0.1 }).observe(cajaPedido);
function actualizarFlotantes() {
  const hayPedido = pedido.length > 0;
  btnFin.hidden = !(hayPedido && !cajaVisible);
  btnPide.hidden = hayPedido;
}

render();
