import { Usuario } from "./Usuario.js";
import { ErrorValidacion } from "./ErrorValidacion.js";

/**
 * Cliente «es un» Usuario. Agrega el destino de entrega y exige la
 * autorización de tratamiento de datos (Ley 1581 de 2012).
 */
export class Cliente extends Usuario {
  #destino;

  /**
   * @param {string} nombre
   * @param {string} correo
   * @param {{nombre: string, lat: number, lon: number}} destino ciudad o ubicación
   * @param {boolean} autorizoDatos debe ser exactamente true
   */
  constructor(nombre, correo, destino, autorizoDatos) {
    super(nombre, correo); // obligatorio antes de usar this
    if (autorizoDatos !== true) {
      throw new ErrorValidacion(
        "Debes autorizar el tratamiento de tus datos personales (Ley 1581 de 2012)"
      );
    }
    this.#destino = Cliente.#validarDestino(destino);
  }

  /** Copia: quien la reciba no puede alterar el destino interno. */
  get destino() { return { ...this.#destino }; }
  get ciudad() { return this.#destino.nombre; }

  describir() {
    return `Cliente ${this.nombre} <${this.correo}> · ${this.#destino.nombre}`;
  }

  static #validarDestino(destino) {
    const nombre = String(destino?.nombre ?? "").trim();
    const { lat, lon } = destino ?? {};
    if (!nombre) {
      throw new ErrorValidacion("Elige una ciudad o comparte tu ubicación");
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lon) || lon < -180 || lon > 180) {
      throw new ErrorValidacion("Las coordenadas del destino no son válidas");
    }
    return Object.freeze({ nombre, lat, lon });
  }
}
