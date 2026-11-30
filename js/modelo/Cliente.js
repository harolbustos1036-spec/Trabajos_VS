import { Usuario } from "./Usuario.js";
import { ErrorValidacion } from "./ErrorValidacion.js";

/** Cliente es un Usuario con destino de entrega y autorización de datos (Ley 1581 de 2012). */
export class Cliente extends Usuario {
  #destino;

  constructor(nombre, correo, destino, autorizoDatos) {
    super(nombre, correo);
    if (autorizoDatos !== true) {
      throw new ErrorValidacion(
        "Debes autorizar el tratamiento de tus datos personales (Ley 1581 de 2012)"
      );
    }
    this.#destino = Cliente.#validarDestino(destino);
  }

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
