import { Carrito } from "../modelo/Carrito.js";
import { Cliente } from "../modelo/Cliente.js";
import { Dinero } from "../modelo/Dinero.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";
import { Producto } from "../modelo/Producto.js";
import { Transaccion } from "../modelo/Transaccion.js";
import { PagoPSE } from "../pagos/PagoPSE.js";
import { h } from "./dom.js";

/** Conecta el DOM con el modelo y los servicios; no contiene reglas de negocio. */
export class CheckoutUI {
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
  #medios;

  #catalogo = [];
  #ciudades = [];
  #carrito = new Carrito();
  #cliente = null;
  #destinoGeo = null;
  #cotizacion = null;
  #moneda = "COP";
  #categoria = "Todas";
  #busqueda = "";
  #cambio = { factor: 1, fecha: null, fuente: "sin conversión", respaldo: false };

  constructor({ divisas, clima, envio, historial, medios }) {
    this.#divisas = divisas;
    this.#clima = clima;
    this.#envio = envio;
    this.#historial = historial;
    this.#medios = medios;
  }

  async iniciar() {
    this.#enlazar();
    this.#renderMedios();
    this.#renderCamposPago();
    try {
      const [productos, ciudades] = await Promise.all([
        this.#cargarJSON("data/productos.json"),
        this.#cargarJSON("data/ciudades.json"),
      ]);
      this.#catalogo = productos.map((p) => Producto.desdeJSON(p));
      this.#ciudades = ciudades;
    } catch (error) {
      this.#avisar(
        `No se pudo cargar el catálogo (${error.message}). Abre el sitio con Live Server o ` +
        "«npx serve», no con doble clic sobre index.html.",
        "error"
      );
      return;
    }
    this.#renderUmbral();
    this.#renderCiudades();
    this.#renderFiltros();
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
    this.#el("buscar").addEventListener("input", (e) => {
      this.#busqueda = e.target.value.trim().toLowerCase();
      this.#renderCatalogo();
    });

    this.#el("campos-pago").addEventListener("input", (e) => this.#formatearEntrada(e.target));
    this.#el("form-pago").addEventListener("submit", (e) => {
      e.preventDefault();
      this.#manejar(() => this.#pagar());
    });
    this.#el("btn-borrar-historial").addEventListener("click", () => {
      this.#historial.limpiar();
      this.#renderHistorial();
    });
  }

  /** Ejecuta una acción y muestra los errores como avisos. */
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
    const toast = h("p", { class: `aviso aviso-${tipo}` },
      texto,
      h("button", { type: "button", "aria-label": "Cerrar aviso", onclick: () => toast.remove() }, "×"));
    zona.append(toast);
    while (zona.children.length > 3) zona.firstElementChild.remove();
    setTimeout(() => toast.remove(), tipo === "error" ? 9000 : 5500);
  }

  #agregar(sku) {
    const producto = this.#catalogo.find((p) => p.sku === sku);
    this.#carrito.agregar(producto, 1);
    this.#alCambiarCarrito();
  }

  #cambiarCantidad(sku, cantidad) {
    try {
      this.#carrito.modificar(sku, cantidad);
      this.#alCambiarCarrito();
    } finally {
      this.#renderCarrito();
    }
  }

  #quitar(sku) {
    this.#carrito.quitar(sku);
    this.#alCambiarCarrito();
  }

  /** Si el carrito cambia, hay que volver a cotizar el envío. */
  #alCambiarCarrito() {
    this.#cotizacion = null;
    this.#renderCarrito();
    this.#renderEnvio();
  }

  #registrarCliente() {
    const datos = new FormData(this.#el("form-cliente"));
    this.#cliente = new Cliente(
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
    this.#avisar("Ubicación obtenida. Ahora pulsa «Guardar mis datos».", "ok");
  }

  async #cotizar() {
    if (!this.#cliente) throw new ErrorValidacion("Primero registra tus datos de cliente");
    if (this.#carrito.vacio) throw new ErrorValidacion("Agrega productos antes de cotizar el envío");
    const destino = this.#cliente.destino;
    const clima = await this.#clima.actual(destino.lat, destino.lon);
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
    const cambio = await this.#divisas.factor("COP", moneda);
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

    const { clase } = this.#medios.get(this.#medioActual);
    const datos = Object.fromEntries(new FormData(this.#el("form-pago")));
    delete datos.medio;
    const medio = new clase(datos);

    const transaccion = Transaccion.crear({
      cliente: this.#cliente,
      carrito: this.#carrito,
      envio: this.#cotizacion,
      moneda: this.#moneda,
      tasa: this.#cambio.factor,
      fechaTasa: this.#cambio.fecha ?? new Date().toISOString(),
      fuenteTasa: this.#cambio.fuente,
    });
    transaccion.pagar(medio);

    if (!this.#historial.agregar(transaccion)) {
      this.#avisar("No se pudo guardar el historial en este navegador.", "aviso");
    }
    this.#carrito.vaciar();
    this.#cotizacion = null;
    this.#el("form-pago").reset();
    this.#renderMedios();
    this.#renderCamposPago();
    this.#renderCatalogo();
    this.#renderCarrito();
    this.#renderEnvio();
    this.#renderRecibo(transaccion);
    this.#renderHistorial();
    this.#avisar(`Pago aprobado. Transacción ${transaccion.id}.`, "ok");
    this.#el("recibo-seccion").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  get #medioActual() {
    return document.querySelector("input[name='medio']:checked")?.value ?? [...this.#medios.keys()][0];
  }

  #precioEn(valorCOP) {
    return this.#moneda === "COP"
      ? Dinero.formatear(valorCOP)
      : Dinero.formatear(Dinero.convertir(valorCOP, this.#cambio.factor, this.#moneda), this.#moneda);
  }

  #formatearEntrada(input) {
    if (input.name === "numero") {
      const d = input.value.replace(/\D/g, "").slice(0, 19);
      input.value = d.replace(/(.{4})/g, "$1 ").trim();
    } else if (input.name === "vencimiento") {
      const d = input.value.replace(/\D/g, "").slice(0, 4);
      input.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    } else if (input.name === "celular" || input.name === "cvv") {
      input.value = input.value.replace(/\D/g, "").slice(0, input.name === "cvv" ? 4 : 10);
    }
  }

  #renderUmbral() {
    const umbral = Dinero.formatear(this.#envio.constructor.ENVIO_GRATIS_DESDE ?? 250000);
    document.querySelectorAll("[data-umbral-envio]").forEach((n) => { n.textContent = umbral; });
  }

  #renderCiudades() {
    this.#el("ciudad").replaceChildren(
      h("option", { value: "" }, "Selecciona una ciudad…"),
      ...this.#ciudades.map((c) => h("option", { value: c.nombre }, c.nombre))
    );
  }

  #renderFiltros() {
    const categorias = ["Todas", ...new Set(this.#catalogo.map((p) => p.categoria))];
    this.#el("filtros").replaceChildren(
      ...categorias.map((c) =>
        h("button", {
          type: "button",
          class: "chip",
          "aria-pressed": String(c === this.#categoria),
          onclick: () => { this.#categoria = c; this.#renderFiltros(); this.#renderCatalogo(); },
        }, c))
    );
  }

  #renderCatalogo() {
    const visibles = this.#catalogo.filter((p) =>
      (this.#categoria === "Todas" || p.categoria === this.#categoria) &&
      `${p.nombre} ${p.descripcion} ${p.categoria}`.toLowerCase().includes(this.#busqueda));
    if (visibles.length === 0) {
      this.#el("catalogo").replaceChildren(h("p", { class: "vacio" }, "No encontramos productos con ese filtro."));
      return;
    }
    this.#el("catalogo").replaceChildren(
      ...visibles.map((p) => {
        const foto = p.imagen
          ? h("img", {
              src: p.imagen, alt: `${p.nombre}: ${p.descripcion}`, loading: "lazy", width: 480, height: 480,
              onerror: (e) => e.target.replaceWith(h("span", { class: "foto-vacia" }, p.nombre)),
            })
          : h("span", { class: "foto-vacia" }, p.nombre);
        return h("article", { class: "producto" },
          h("div", { class: "foto" },
            foto,
            p.stock === 0 ? h("span", { class: "etiqueta pocas" }, "Agotado")
              : p.stock <= 10 ? h("span", { class: "etiqueta pocas" }, `Quedan ${p.stock}`) : null,
            p.etiqueta ? h("span", { class: "etiqueta" }, p.etiqueta) : null),
          h("div", { class: "producto-cuerpo" },
            h("p", { class: "categoria" }, p.categoria),
            h("h3", {}, p.nombre),
            h("p", { class: "descripcion" }, p.descripcion),
            h("p", { class: "precio" },
              this.#precioEn(p.precio),
              this.#moneda !== "COP" ? h("small", {}, Dinero.formatear(p.precio)) : null),
            h("p", { class: p.stock <= 10 ? "stock bajo" : "stock" },
              p.stock > 0 ? `${p.stock} disponibles` : "Sin existencias"),
            h("button", {
              type: "button",
              class: "primario",
              disabled: p.stock === 0,
              onclick: () => this.#manejar(() => this.#agregar(p.sku)),
            }, "Agregar al pedido"))
        );
      })
    );
  }

  #renderCarrito() {
    const zona = this.#el("carrito");
    const unidades = this.#carrito.items.reduce((n, i) => n + i.cantidad, 0);
    const contador = this.#el("contador");
    if (contador.textContent !== String(unidades)) {
      contador.textContent = unidades;
      contador.classList.remove("salto");
      void contador.offsetWidth;
      contador.classList.add("salto");
    }
    this.#el("movil-cantidad").textContent = `${unidades} ${unidades === 1 ? "producto" : "productos"}`;

    if (this.#carrito.vacio) {
      zona.replaceChildren(h("p", { class: "vacio" }, "Tu pedido está vacío. Agrega productos del catálogo."));
    } else {
      const umbral = this.#envio.constructor.ENVIO_GRATIS_DESDE ?? 250000;
      const sub = this.#carrito.subtotal;
      const falta = umbral - sub;
      zona.replaceChildren(
        h("p", { class: "barra-gratis" },
          falta > 0 ? `Te faltan ${Dinero.formatear(falta)} para el envío gratis` : "¡Tienes envío gratis!",
          h("span", { class: "pista" }, h("i", { style: `width:${Math.min(100, Math.round((sub / umbral) * 100))}%` }))),
        h("ul", { class: "lista-carrito" },
          this.#carrito.items.map((item) => {
            const p = item.producto;
            return h("li", { class: "item" },
              h("img", { src: p.imagen, alt: "", width: 64, height: 64, loading: "lazy" }),
              h("div", {},
                h("span", { class: "item-nombre" }, p.nombre),
                h("span", { class: "item-unit" }, `${Dinero.formatear(p.precio)} c/u`),
                h("div", { class: "cantidad", role: "group", "aria-label": `Cantidad de ${p.nombre}` },
                  h("button", { type: "button", "aria-label": "Disminuir cantidad",
                    onclick: () => this.#manejar(() => this.#cambiarCantidad(p.sku, item.cantidad - 1)) }, "−"),
                  h("output", {}, item.cantidad),
                  h("button", { type: "button", "aria-label": "Aumentar cantidad",
                    disabled: item.cantidad >= p.stock,
                    onclick: () => this.#manejar(() => this.#cambiarCantidad(p.sku, item.cantidad + 1)) }, "+")),
                h("button", { type: "button", class: "quitar", "aria-label": `Quitar ${p.nombre}`,
                  onclick: () => this.#manejar(() => this.#quitar(p.sku)) }, "Quitar")),
              h("span", { class: "item-precio" }, Dinero.formatear(item.subtotal)));
          }))
      );
    }
    this.#renderTotales();
    this.#renderCatalogo();
  }

  #renderCliente() {
    this.#el("cliente-resumen").textContent = this.#cliente ? this.#cliente.describir() : "";
    this.#el("paso-datos").classList.toggle("hecho", Boolean(this.#cliente));
  }

  #renderEnvio() {
    const zona = this.#el("resumen-envio");
    this.#el("paso-envio").classList.toggle("hecho", Boolean(this.#cotizacion));
    if (!this.#cotizacion) {
      zona.replaceChildren(h("p", { class: "vacio" }, "Envío por cotizar."));
    } else {
      const { km, costo, lluvia, temperatura, fuenteClima } = this.#cotizacion;
      zona.replaceChildren(
        h("p", {}, `Distancia aproximada: ${Math.round(km)} km desde Medellín.`),
        h("p", {},
          `Clima en el destino: ${lluvia ? "lluvia (recargo logístico)" : "sin lluvia"}`,
          temperatura == null ? "" : ` · ${Math.round(temperatura)} °C`,
          ` (${fuenteClima}).`),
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
    const fila = (texto, valor, clase = "fila") => h("div", { class: clase }, h("dt", {}, texto), h("dd", {}, valor));

    const filas = [
      fila("Subtotal", Dinero.formatear(subtotal)),
      fila("Envío", this.#cotizacion ? (envio === 0 ? "Gratis" : Dinero.formatear(envio)) : "por cotizar"),
      fila("Total sin comisión", Dinero.formatear(total), "fila total"),
    ];
    if (this.#moneda !== "COP") {
      filas.push(fila(`Equivale a (${this.#moneda})`, Dinero.formatear(Dinero.convertir(total, this.#cambio.factor, this.#moneda), this.#moneda)));
    }
    const nodos = [h("dl", {}, ...filas)];
    if (this.#moneda !== "COP") {
      const origen = this.#cambio.fecha ? ` · ${this.#cambio.fecha}` : "";
      nodos.push(h("p", { class: "nota" },
        `Tasa: 1 ${this.#moneda} = ${Dinero.formatear(Math.round(1 / this.#cambio.factor))} (${this.#cambio.fuente}${origen}).`));
    }
    this.#el("totales").replaceChildren(...nodos);
    this.#el("movil-total").textContent = Dinero.formatear(total);
    const resumenPago = this.#el("pago-resumen");
    if (resumenPago) {
      resumenPago.textContent = this.#carrito.vacio
        ? "Agrega productos para ver el total a pagar."
        : `Total a pagar (antes de la comisión del medio de pago): ${Dinero.formatear(total)}`;
    }
  }

  #renderMedios() {
    const marcas = { tarjeta: ["#4b1d6e", "TC"], pse: ["#0b5cab", "PSE"], nequi: ["#da0081", "N"], daviplata: ["#e30613", "D"] };
    this.#el("medio-pago").replaceChildren(
      ...[...this.#medios].map(([clave, { etiqueta, clase }], i) => {
        const [color, simbolo] = marcas[clave] ?? ["#4b1d6e", etiqueta[0]];
        return h("div", { class: "medio" },
          h("input", { type: "radio", name: "medio", id: `medio-${clave}`, value: clave, checked: i === 0 }),
          h("label", { for: `medio-${clave}` },
            h("span", { class: "logo-medio", style: `background:${color}`, "aria-hidden": "true" }, simbolo),
            etiqueta,
            h("small", {}, clase.DESCRIPCION)));
      })
    );
  }

  #renderCamposPago() {
    const campos = CheckoutUI.#CAMPOS[this.#medioActual] ?? [];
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
              autocomplete: "off",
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
    const fila = (c1, c2, c3 = "", clase = "") =>
      h("tr", { class: clase }, h("td", {}, c1), h("td", {}, c2), h("td", { class: "num" }, c3));
    const filas = [
      ...tx.items.map((i) => fila(i.nombre, `x${i.cantidad}`, Dinero.formatear(i.subtotal))),
      fila(`Envío (${Math.round(tx.envio.km)} km${tx.envio.lluvia ? ", lluvia" : ""})`, "", Dinero.formatear(tx.envio.costo)),
      fila(`Comisión ${tx.pago.medio}`, "", Dinero.formatear(tx.pago.comision)),
      fila("TOTAL COP", "", Dinero.formatear(tx.totalCOP), "total"),
    ];
    if (tx.moneda !== "COP") {
      filas.push(fila(`Total ${tx.moneda}`, "", Dinero.formatear(tx.total, tx.moneda), "total"));
    }
    this.#el("recibo-seccion").hidden = false;
    this.#el("recibo").replaceChildren(
      h("article", { class: "recibo", "aria-label": `Recibo ${tx.id}` },
        h("div", { class: "recibo-cab" },
          h("img", { src: "img/logo.svg", alt: "", width: 48, height: 48 }),
          h("h3", {}, "Coquito Amarillo SAS"),
          h("p", {}, `Recibo ${tx.id}`),
          h("p", {}, tx.fecha.toLocaleString("es-CO")),
          h("span", { class: "sello-aprobado" }, String(tx.estado).toUpperCase())),
        h("p", {}, `Cliente: ${tx.cliente.nombre}`),
        h("p", {}, `Correo: ${tx.cliente.correo}`),
        h("p", {}, `Destino: ${tx.cliente.destino.nombre}`),
        h("p", {}, `Pago: ${tx.pago.detalle}`),
        h("table", {},
          h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Concepto"), h("th", { scope: "col" }, "Cant."), h("th", { scope: "col", class: "num" }, "Valor"))),
          h("tbody", {}, filas)),
        tx.moneda !== "COP"
          ? h("p", { class: "nota" },
              `Tasa usada: 1 ${tx.moneda} = ${Dinero.formatear(Math.round(1 / tx.tasa))} (${tx.fuenteTasa}, ${tx.fechaTasa}).`)
          : null,
        h("p", { class: "recibo-gracias" }, "¡Gracias por llevar el sabor de Antioquia a tu mesa!"),
        h("div", { class: "recibo-acciones no-imprimir" },
          h("button", { type: "button", class: "primario", onclick: () => window.print() }, "Imprimir recibo")))
    );
  }

  #renderHistorial() {
    const lista = this.#historial.listar().reverse();
    this.#el("historial").replaceChildren(
      lista.length === 0
        ? h("p", { class: "vacio" }, "Aún no hay compras en este navegador.")
        : h("ul", { class: "historial" },
            lista.map((tx) =>
              h("li", {},
                h("strong", {}, tx.id),
                h("span", {}, tx.fecha.toLocaleString("es-CO")),
                h("span", {}, Dinero.formatear(tx.total, tx.moneda)),
                h("span", {}, tx.estado))))
    );
  }
}
