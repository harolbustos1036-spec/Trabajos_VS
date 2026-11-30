import { MedioPago } from "./MedioPago.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/** Pago por PSE: tarifa fija (valor ilustrativo del ejercicio). */
export class PagoPSE extends MedioPago {
  static DESCRIPCION = "tarifa fija de $ 1.500";
  static #BANCOS = Object.freeze([
    "Bancolombia", "Davivienda", "Banco de Bogotá", "BBVA Colombia",
    "Banco de Occidente", "Banco Popular", "Scotiabank Colpatria",
  ]);
  static #PERSONAS = Object.freeze(["natural", "juridica"]);

  #banco;
  #tipoPersona;

  constructor({ banco, tipoPersona } = {}) {
    super();
    this.#banco = String(banco ?? "").trim();
    this.#tipoPersona = String(tipoPersona ?? "").trim();
  }

  static get bancos() { return [...PagoPSE.#BANCOS]; }
  static get tiposPersona() { return [...PagoPSE.#PERSONAS]; }

  get etiqueta() { return "PSE"; }

  validar() {
    if (!PagoPSE.#BANCOS.includes(this.#banco)) {
      throw new ErrorValidacion("Selecciona el banco con el que vas a pagar por PSE");
    }
    if (!PagoPSE.#PERSONAS.includes(this.#tipoPersona)) {
      throw new ErrorValidacion("Selecciona el tipo de persona (natural o jurídica)");
    }
  }

  calcularComision() { return 1500; } // tarifa fija

  resumen() { return `PSE · ${this.#banco}`; }
}
