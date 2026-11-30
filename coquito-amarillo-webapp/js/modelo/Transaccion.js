import { Carrito } from "./Carrito.js";
import { Cliente } from "./Cliente.js";
import { Dinero } from "./Dinero.js";
import { ErrorValidacion } from "./ErrorValidacion.js";
import { MedioPago } from "../pagos/MedioPago.js";

const ESTADOS = Object.freeze({ PENDIENTE: "PENDIENTE", PAGADA: "PAGADA", FALLIDA: "FALLIDA" });

/**
 * Registro de una compra: ítems, envío, moneda, tasa usada y estado.
 * Los datos quedan «congelados» al crearla (precios, tasa y fecha de la tasa),
 * de modo que el recibo nunca muestre un total distinto al cobrado.
 *
 * Solo se crea con Transaccion.crear() o Transaccion.desdeJSON().
 */
export class Transaccion {
  static ESTADOS = ESTADOS;
  static #FABRICA = Symbol("fabrica");

  #id;
  #fecha;
  #estado;
  #cliente;
  #items;
  #lineas; // referencias a Producto (solo transacciones nuevas) para reservar stock
  #envio;
  #pago;
  #moneda;
  #tasa;
  #fechaTasa;
  #fuenteTasa;

  constructor(datos, clave) {
    if (clave !== Transaccion.#FABRICA) {
      throw new TypeError("Use Transaccion.crear() o Transaccion.desdeJSON()");
    }
    this.#id = datos.id;
    this.#fecha = new Date(datos.fecha);
    this.#estado = datos.estado;
    this.#cliente = datos.cliente;
    this.#items = datos.items;
    this.#lineas = datos.lineas ?? null;
    this.#envio = datos.envio;
    this.#pago = datos.pago ?? null;
    this.#moneda = datos.moneda;
    this.#tasa = datos.tasa;
    this.#fechaTasa = datos.fechaTasa ?? null;
    this.#fuenteTasa = datos.fuenteTasa ?? "";
  }

  // ---------- fábricas ----------

  /** Crea una transacción PENDIENTE a partir del carrito y la cotización. */
  static crear({ cliente, carrito, envio, moneda = "COP", tasa = 1, fechaTasa = null, fuenteTasa = "" }) {
    if (!(cliente instanceof Cliente)) throw new ErrorValidacion("Falta registrar al cliente");
    if (!(carrito instanceof Carrito) || carrito.vacio) {
      throw new ErrorValidacion("El carrito está vacío");
    }
    if (!envio || !Number.isFinite(envio.costo) || envio.costo < 0) {
      throw new ErrorValidacion("Falta cotizar el envío");
    }
    if (!Dinero.MONEDAS.includes(moneda)) throw new ErrorValidacion(`Moneda no soportada: ${moneda}`);
    if (!Number.isFinite(tasa) || tasa <= 0) throw new ErrorValidacion("La tasa de cambio no es válida");

    const lineas = carrito.items.map((i) => ({ producto: i.producto, cantidad: i.cantidad }));
    const items = lineas.map(({ producto, cantidad }) => Object.freeze({
      sku: producto.sku,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      cantidad,
      subtotal: producto.precio * cantidad,
    }));

    return new Transaccion({
      id: Transaccion.#generarId(),
      fecha: new Date().toISOString(),
      estado: ESTADOS.PENDIENTE,
      cliente: Object.freeze({ nombre: cliente.nombre, correo: cliente.correo, destino: cliente.destino }),
      items: Object.freeze(items),
      lineas,
      envio: Object.freeze({
        km: envio.km ?? 0,
        costo: envio.costo,
        lluvia: Boolean(envio.lluvia),
        fuenteClima: envio.fuenteClima ?? "",
      }),
      moneda,
      tasa,
      fechaTasa,
      fuenteTasa,
    }, Transaccion.#FABRICA);
  }

  /** Reconstruye una transacción ya registrada (solo lectura) desde su JSON. */
  static desdeJSON(obj) {
    const valido = obj && typeof obj.id === "string" && Array.isArray(obj.items) &&
      Object.values(ESTADOS).includes(obj.estado) && !Number.isNaN(Date.parse(obj.fecha)) &&
      obj.cliente && obj.envio && Dinero.MONEDAS.includes(obj.moneda) && obj.tasa > 0;
    if (!valido) throw new ErrorValidacion("Registro de transacción inválido");
    return new Transaccion({
      ...obj,
      cliente: Object.freeze({ ...obj.cliente }),
      items: Object.freeze(obj.items.map((i) => Object.freeze({ ...i }))),
      envio: Object.freeze({ ...obj.envio }),
      pago: obj.pago ? Object.freeze({ ...obj.pago }) : null,
      lineas: null,
    }, Transaccion.#FABRICA);
  }

  static #generarId() {
    const marca = Date.now().toString(36).toUpperCase();
    const azar = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `TX-${marca}-${azar}`;
  }

  // ---------- consultas ----------

  get id() { return this.#id; }
  get fecha() { return new Date(this.#fecha); }
  get estado() { return this.#estado; }
  get cliente() { return this.#cliente; }
  get items() { return this.#items; }
  get envio() { return this.#envio; }
  get pago() { return this.#pago; }
  get moneda() { return this.#moneda; }
  get tasa() { return this.#tasa; }
  get fechaTasa() { return this.#fechaTasa; }
  get fuenteTasa() { return this.#fuenteTasa; }

  get subtotal() { return this.#items.reduce((suma, i) => suma + i.subtotal, 0); }

  /** Total en COP: ítems + envío + comisión del medio de pago (si ya se pagó). */
  get totalCOP() { return this.subtotal + this.#envio.costo + (this.#pago?.comision ?? 0); }

  /** Total expresado en la moneda elegida, con la tasa registrada. */
  get total() { return Dinero.convertir(this.totalCOP, this.#tasa, this.#moneda); }

  // ---------- comportamiento ----------

  /**
   * Cobra con cualquier MedioPago (polimorfismo): la transacción solo le envía
   * el mensaje procesar(); no sabe si es tarjeta, PSE, Nequi o Daviplata.
   */
  pagar(medio) {
    if (this.#estado !== ESTADOS.PENDIENTE || !this.#lineas) {
      throw new ErrorValidacion(`La transacción ${this.#id} ya está ${this.#estado}`);
    }
    if (!(medio instanceof MedioPago)) throw new ErrorValidacion("Medio de pago inválido");

    for (const { producto, cantidad } of this.#lineas) {
      if (!producto.hayDisponible(cantidad)) {
        throw new ErrorValidacion(`Stock insuficiente de ${producto.nombre}`);
      }
    }

    // Valida los datos del medio y calcula la comisión; si falla, sigue PENDIENTE.
    const resultado = medio.procesar(this.subtotal + this.#envio.costo);

    const reservados = [];
    try {
      for (const linea of this.#lineas) {
        linea.producto.reservar(linea.cantidad);
        reservados.push(linea);
      }
    } catch (error) {
      reservados.forEach(({ producto, cantidad }) => producto.liberar(cantidad));
      this.#estado = ESTADOS.FALLIDA;
      throw error;
    }

    this.#pago = Object.freeze({
      medio: resultado.medio,
      comision: resultado.comision,
      detalle: medio.resumen(),
    });
    this.#estado = ESTADOS.PAGADA;
    this.#lineas = null; // ya no se necesita acceso a los productos
    return this;
  }

  /** Serialización para localStorage. Nunca contiene datos de tarjeta. */
  toJSON() {
    return {
      id: this.#id,
      fecha: this.#fecha.toISOString(),
      estado: this.#estado,
      cliente: this.#cliente,
      items: this.#items,
      envio: this.#envio,
      pago: this.#pago,
      moneda: this.#moneda,
      tasa: this.#tasa,
      fechaTasa: this.#fechaTasa,
      fuenteTasa: this.#fuenteTasa,
      subtotal: this.subtotal,
      totalCOP: this.totalCOP,
      total: this.total,
    };
  }
}
