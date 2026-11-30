import { Carrito } from "../modelo/Carrito.js";
import { Cliente } from "../modelo/Cliente.js";
import { Dinero } from "../modelo/Dinero.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";
import { Producto } from "../modelo/Producto.js";
import { Transaccion } from "../modelo/Transaccion.js";
import { PagoPSE } from "../pagos/PagoPSE.js";
import { h } from "./dom.js";

/**
 * Controlador de la interfaz: conecta el DOM con el modelo y los servicios.
 * No contiene reglas de negocio: lee los formularios, llama a las clases del
 * dominio y muestra lo que ellas devuelven. Las dependencias llegan por el
 * constructor (inyección), así es fácil cambiar un servicio por otro.
 */
export class CheckoutUI {
  /** Campos del formulario de cada medio de pago (solo presentación). */
  static #CAMPOS = {
    tarjeta: [
      { id: "numero", etiqueta: "Número de tarjeta", tipo: "text", ayuda: "Prueba: 4111 1111 1111 1111", inputmode: "numeric" },
      { id: "vencimiento", etiqueta: "Vencimiento (MM/AA)", tipo: "text", ayuda: "Ejemplo: 12/30", inputmode: "numeric" },
      { id: "cvv", etiqueta: "CVV", tipo: "password", ayuda: "3 o 4 dígitos; no se guarda", inputmode: "numeric" },
    ],
    pse: [
      { id: "banco", etiqueta: "Banco", tipo: "select", opciones: PagoPSE.bancos },
      { id: "tipoPersona", etiqueta: "Tipo de persona", tipo: "select", opciones: PagoPSE.tiposPersona },
    ],
    nequi: [
      { id: "celular", etiqueta: "Celular Nequi", tipo: "tel", ayuda: "10 dígitos, empieza por 3", inputmode: "numeric" },
    ],
    daviplata: [
      { id: "celular", etiqueta: "Celular Daviplata", tipo: "tel", ayuda: "10 dígitos, empieza por 3", inputmode: "numeric" },
    ],
  };

  #divisas;
  #clima;
  #envio;
  #historial;
  #medios; // Map clave → { etiqueta, clase }

  #catalogo = [];
  #ciudades = [];
  #carrito = new Carrito();
  #cliente = null;
  #destinoGeo = null;
  #cotizacion = null; // { km, costo, lluvia, temperatura, fuenteClima }
  #moneda = "COP";
  #cambio = { factor: 1, fecha: null, fuente: "sin conversión", respaldo: false };

  constructor({ divisas, clima, envio, historial, medios }) {
    this.#divisas = divisas;
    this.#clima = clima;
    this.#envio = envio;
    this.#historial = historial;
    this.#medios = medios;
  }

  // ---------------------------------------------------------------- arranque

  async iniciar() {
    this.#enlazar();
    this.#renderMedios();
    this.#renderCamposPago();
    try {
      const [productos, ciudades] = await Promise.all([
        this.#cargarJSON("data/productos.json"),
        this.#cargarJSON("data/ciudades.json"),
      ]);
      this.#catalogo = productos.map((p) => Producto.desdeJSON(p)); // RF-02
      this.#ciudades = ciudades;
    } catch (error) {
      this.#avisar(
        `No se pudo cargar el catálogo (${error.message}). Abre el sitio con Live Server o ` +
        "«npx serve», no con doble clic sobre index.html.",
        "error"
      );
      return;
    }
    this.#renderCiudades();
    this.#renderCatalogo();
    this.#renderCarrito();
    this.#renderEnvio();
    this.#renderHistorial();
  }

  async #cargarJSON(ruta) {
    const resp = await fetch(ruta);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} en ${ruta}`);
    return resp.json();
  }

  #el(id) { return document.getElementById(id); }

  #enlazar() {
    this.#el("form-cliente").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#manejar(() => this.#registrarCliente());
    });
    this.#el("btn-ubicar").addEventListener("click", () => this.#manejar(() => this.#ubicar()));
    this.#el("btn-cotizar").addEventListener("click", () => this.#manejar(() => this.#cotizar()));
    this.#el("moneda").addEventListener("change", (e) => this.#manejar(() => this.#cambiarMoneda(e.target.value)));
    this.#el("medio-pago").addEventListener("change", () => this.#renderCamposPago());
    this.#el("form-pago").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#manejar(() => this.#pagar());
    });
    this.#el("btn-borrar-historial").addEventListener("click", () => {
      this.#historial.limpiar();
      this.#renderHistorial();
    });
  }

  /** Ejecuta una acción y convierte los errores en avisos visibles. */
  async #manejar(accion) {
    try {
      await accion();
    } catch (error) {
      if (error instanceof ErrorValidacion) {
        this.#avisar(error.message, "error");
      } else {
        console.error(error);
        this.#avisar(`Ocurrió un problema: ${error?.message ?? error}`, "error");
      }
    }
  }

  #avisar(texto, tipo = "info") {
    const zona = this.#el("avisos");
    zona.append(h("p", { class: `aviso aviso-${tipo}` }, texto));
    while (zona.children.length > 3) zona.firstElementChild.remove();
  }

  // ------------------------------------------------------------ acciones

  #agregar(sku) {
    const producto = this.#catalogo.find((p) => p.sku === sku);
    this.#carrito.agregar(producto, 1); // RF-03: el carrito no supera el stock
    this.#alCambiarCarrito();
  }

  #cambiarCantidad(sku, cantidad) {
    try {
      this.#carrito.modificar(sku, cantidad);
      this.#alCambiarCarrito();
    } finally {
      this.#renderCarrito(); // restaura el valor mostrado si fue rechazado
    }
  }

  #quitar(sku) {
    this.#carrito.quitar(sku);
    this.#alCambiarCarrito();
  }

  /** El envío depende del subtotal: si el carrito cambia, hay que volver a cotizar. */
  #alCambiarCarrito() {
    this.#cotizacion = null;
    this.#renderCarrito();
    this.#renderEnvio();
  }

  #registrarCliente() {
    const datos = new FormData(this.#el("form-cliente"));
    this.#cliente = new Cliente( // las validaciones viven en las clases (RF-01)
      datos.get("nombre"),
      datos.get("correo"),
      this.#destinoSeleccionado(),
      datos.get("autorizo") === "on"
    );
    this.#cotizacion = null;
    this.#renderCliente();
    this.#renderEnvio();
    this.#avisar("Datos del cliente registrados.", "ok");
  }

  #destinoSeleccionado() {
    const valor = this.#el("ciudad").value;
    if (valor === "geo") {
      if (!this.#destinoGeo) throw new ErrorValidacion("Pulsa «Usar mi ubicación» de nuevo");
      return this.#destinoGeo;
    }
    const ciudad = this.#ciudades.find((c) => c.nombre === valor);
    if (!ciudad) throw new ErrorValidacion("Elige una ciudad o comparte tu ubicación");
    return { nombre: ciudad.nombre, lat: ciudad.lat, lon: ciudad.lon };
  }

  async #ubicar() {
    if (!("geolocation" in navigator)) {
      throw new ErrorValidacion("Tu navegador no soporta geolocalización; elige una ciudad");
    }
    const posicion = await new Promise((resolver, rechazar) =>
      navigator.geolocation.getCurrentPosition(resolver, rechazar, { timeout: 8000 })
    );
    this.#destinoGeo = {
      nombre: "Mi ubicación",
      lat: posicion.coords.latitude,
      lon: posicion.coords.longitude,
    };
    const select = this.#el("ciudad");
    if (!select.querySelector("option[value='geo']")) {
      select.append(h("option", { value: "geo" }, "Mi ubicación (geolocalización)"));
    }
    select.value = "geo";
    this.#avisar("Ubicación obtenida. Ahora pulsa «Registrar cliente».", "ok");
  }

  async #cotizar() {
    if (!this.#cliente) throw new ErrorValidacion("Primero registra tus datos de cliente");
    if (this.#carrito.vacio) throw new ErrorValidacion("Agrega productos antes de cotizar el envío");
    const destino = this.#cliente.destino;
    const clima = await this.#clima.actual(destino.lat, destino.lon); // API 2
    if (clima.respaldo) {
      this.#avisar(`Clima no disponible (${clima.error}); se asume tiempo seco.`, "aviso");
    }
    const { km, costo } = this.#envio.cotizar({
      destino,
      llueve: clima.llueve,
      subtotal: this.#carrito.subtotal,
    });
    this.#cotizacion = {
      km,
      costo,
      lluvia: clima.llueve,
      temperatura: clima.temperatura,
      fuenteClima: clima.fuente,
    };
    this.#renderEnvio();
  }

  async #cambiarMoneda(moneda) {
    const cambio = await this.#divisas.factor("COP", moneda); // API 1
    this.#moneda = moneda;
    this.#cambio = cambio;
    if (cambio.respaldo) {
      this.#avisar(`Tasa de cambio no disponible (${cambio.error}); se usan valores de respaldo.`, "aviso");
    }
    this.#renderEnvio();
    this.#renderCarrito();
  }

  #pagar() {
    if (!this.#cliente) throw new ErrorValidacion("Primero registra tus datos de cliente");
    if (this.#carrito.vacio) throw new ErrorValidacion("Tu carrito está vacío");
    if (!this.#cotizacion) throw new ErrorValidacion("Cotiza el envío antes de pagar");

    const { clase } = this.#medios.get(this.#el("medio-pago").value);
    const datos = Object.fromEntries(new FormData(this.#el("form-pago")));
    const medio = new clase(datos); // polimorfismo: cada medio valida lo suyo (RF-06)

    const transaccion = Transaccion.crear({ // RF-07
      cliente: this.#cliente,
      carrito: this.#carrito,
      envio: this.#cotizacion,
      moneda: this.#moneda,
      tasa: this.#cambio.factor,
      fechaTasa: this.#cambio.fecha ?? new Date().toISOString(),
      fuenteTasa: this.#cambio.fuente,
    });
    transaccion.pagar(medio);

    if (!this.#historial.agregar(transaccion)) { // RF-08
      this.#avisar("No se pudo guardar el historial en este navegador.", "aviso");
    }
    this.#carrito.vaciar();
    this.#cotizacion = null;
    this.#el("form-pago").reset();
    this.#renderCamposPago();
    this.#renderCatalogo(); // el stock cambió
    this.#renderCarrito();
    this.#renderEnvio();
    this.#renderRecibo(transaccion);
    this.#renderHistorial();
    this.#avisar(`Pago aprobado. Transacción ${transaccion.id}.`, "ok");
  }

  // -------------------------------------------------------------- render

  #renderCiudades() {
    this.#el("ciudad").replaceChildren(
      h("option", { value: "" }, "Selecciona una ciudad…"),
      ...this.#ciudades.map((c) => h("option", { value: c.nombre }, c.nombre))
    );
  }

  #renderCatalogo() {
    this.#el("catalogo").replaceChildren(
      ...this.#catalogo.map((p) =>
        h("article", { class: "producto" },
          h("span", { class: "producto-emoji", "aria-hidden": "true" }, p.emoji),
          h("h3", {}, p.nombre),
          h("p", { class: "precio" }, Dinero.formatear(p.precio)),
          h("p", { class: "stock" }, p.stock > 0 ? `${p.stock} disponibles` : "Agotado"),
          h("button", {
            type: "button",
            class: "primario",
            disabled: p.stock === 0,
            onclick: () => this.#manejar(() => this.#agregar(p.sku)),
          }, "Agregar al carrito")
        )
      )
    );
  }

  #renderCarrito() {
    const zona = this.#el("carrito");
    if (this.#carrito.vacio) {
      zona.replaceChildren(h("p", { class: "vacio" }, "Tu carrito está vacío."));
    } else {
      zona.replaceChildren(
        h("ul", { class: "lista-carrito" },
          this.#carrito.items.map((item) =>
            h("li", { class: "item" },
              h("span", { class: "item-nombre" }, item.producto.nombre),
              h("label", { class: "cantidad" },
                "Cantidad ",
                h("input", {
                  type: "number",
                  min: 0,
                  max: item.producto.stock,
                  value: item.cantidad,
                  onchange: (e) =>
                    this.#manejar(() => this.#cambiarCantidad(item.producto.sku, Number(e.target.value))),
                })
              ),
              h("span", { class: "item-subtotal" }, Dinero.formatear(item.subtotal)),
              h("button", {
                type: "button",
                class: "secundario",
                "aria-label": `Quitar ${item.producto.nombre}`,
                onclick: () => this.#manejar(() => this.#quitar(item.producto.sku)),
              }, "Quitar")
            )
          )
        )
      );
    }
    this.#renderTotales();
  }

  #renderCliente() {
    this.#el("cliente-resumen").textContent = this.#cliente ? this.#cliente.describir() : "";
  }

  #renderEnvio() {
    const zona = this.#el("resumen-envio");
    if (!this.#cotizacion) {
      zona.replaceChildren(h("p", { class: "vacio" }, "Envío por cotizar."));
    } else {
      const { km, costo, lluvia, temperatura, fuenteClima } = this.#cotizacion;
      zona.replaceChildren(
        h("p", {}, `Distancia aproximada: ${Math.round(km)} km desde Medellín.`),
        h("p", {},
          `Clima en el destino: ${lluvia ? "lluvia (recargo logístico)" : "sin lluvia"}`,
          temperatura == null ? "" : ` · ${Math.round(temperatura)} °C`,
          ` (${fuenteClima}).`
        ),
        h("p", { class: "destacado" },
          costo === 0 ? "Envío gratis" : `Costo de envío: ${Dinero.formatear(costo)}`)
      );
    }
    this.#renderTotales();
  }

  #renderTotales() {
    const subtotal = this.#carrito.subtotal;
    const envio = this.#cotizacion?.costo ?? 0;
    const total = subtotal + envio;
    const convertir = (valor) => Dinero.convertir(valor, this.#cambio.factor, this.#moneda);
    const fila = (texto, valor) => h("div", { class: "fila" }, h("dt", {}, texto), h("dd", {}, valor));

    const filas = [
      fila("Subtotal", Dinero.formatear(subtotal)),
      fila("Envío", this.#cotizacion ? Dinero.formatear(envio) : "por cotizar"),
      fila("Total sin comisión", Dinero.formatear(total)),
    ];
    if (this.#moneda !== "COP") {
      filas.push(fila(`Total en ${this.#moneda}`, Dinero.formatear(convertir(total), this.#moneda)));
      const origen = this.#cambio.fecha ? ` · ${this.#cambio.fecha}` : "";
      filas.push(h("p", { class: "nota" },
        `Tasa: 1 ${this.#moneda} = ${Dinero.formatear(Math.round(1 / this.#cambio.factor))} ` +
        `(${this.#cambio.fuente}${origen}).`));
    }
    this.#el("totales").replaceChildren(h("dl", {}, ...filas.filter((f) => f.tagName === "DIV")),
      ...filas.filter((f) => f.tagName !== "DIV"));
  }

  #renderMedios() {
    this.#el("medio-pago").replaceChildren(
      ...[...this.#medios].map(([clave, { etiqueta, clase }]) =>
        h("option", { value: clave }, `${etiqueta} · ${clase.DESCRIPCION}`))
    );
  }

  #renderCamposPago() {
    const clave = this.#el("medio-pago").value;
    const campos = CheckoutUI.#CAMPOS[clave] ?? [];
    this.#el("campos-pago").replaceChildren(
      ...campos.map((campo) => {
        const idCampo = `campo-${campo.id}`;
        const control = campo.tipo === "select"
          ? h("select", { id: idCampo, name: campo.id, required: true },
              h("option", { value: "" }, "Selecciona…"),
              campo.opciones.map((o) => h("option", { value: o }, o)))
          : h("input", {
              id: idCampo,
              name: campo.id,
              type: campo.tipo,
              inputmode: campo.inputmode,
              autocomplete: "off", // los datos de pago no se guardan en el navegador
              required: true,
              "aria-describedby": campo.ayuda ? `${idCampo}-ayuda` : null,
            });
        return h("div", { class: "campo" },
          h("label", { for: idCampo }, campo.etiqueta),
          control,
          campo.ayuda ? h("small", { id: `${idCampo}-ayuda` }, campo.ayuda) : null);
      })
    );
  }

  #renderRecibo(tx) {
    const fila = (c1, c2, c3 = "") => h("tr", {}, h("td", {}, c1), h("td", {}, c2), h("td", { class: "num" }, c3));
    const filas = [
      ...tx.items.map((i) => fila(i.nombre, `x${i.cantidad}`, Dinero.formatear(i.subtotal))),
      fila(`Envío (${Math.round(tx.envio.km)} km${tx.envio.lluvia ? ", lluvia" : ""})`, "", Dinero.formatear(tx.envio.costo)),
      fila(`Comisión ${tx.pago.medio}`, "", Dinero.formatear(tx.pago.comision)),
      fila("Total en COP", "", Dinero.formatear(tx.totalCOP)),
    ];
    if (tx.moneda !== "COP") {
      filas.push(fila(`Total en ${tx.moneda}`, "", Dinero.formatear(tx.total, tx.moneda)));
    }
    this.#el("recibo").replaceChildren(
      h("article", { class: "recibo", "aria-label": `Recibo ${tx.id}` },
        h("h3", {}, `Recibo ${tx.id}`),
        h("p", {}, `${tx.fecha.toLocaleString("es-CO")} · Estado: ${tx.estado}`),
        h("p", {}, `Cliente: ${tx.cliente.nombre} (${tx.cliente.correo}) · Destino: ${tx.cliente.destino.nombre}`),
        h("p", {}, `Medio de pago: ${tx.pago.detalle}`),
        h("table", {},
          h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Concepto"), h("th", { scope: "col" }, "Cant."), h("th", { scope: "col", class: "num" }, "Valor"))),
          h("tbody", {}, filas)),
        tx.moneda !== "COP"
          ? h("p", { class: "nota" },
              `Tasa usada: 1 ${tx.moneda} = ${Dinero.formatear(Math.round(1 / tx.tasa))} ` +
              `(${tx.fuenteTasa}, ${tx.fechaTasa}).`)
          : null
      )
    );
  }

  #renderHistorial() {
    const lista = this.#historial.listar().reverse();
    this.#el("historial").replaceChildren(
      lista.length === 0
        ? h("p", { class: "vacio" }, "Aún no hay compras en este navegador.")
        : h("ul", { class: "historial" },
            lista.map((tx) =>
              h("li", {}, `${tx.id} · ${tx.fecha.toLocaleString("es-CO")} · ${Dinero.formatear(tx.total, tx.moneda)} · ${tx.estado}`)))
    );
  }
}
