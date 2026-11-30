import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/** Cotiza el envío según la distancia a la bodega de Medellín y la lluvia. */
export class ServicioEnvio {
  static ORIGEN = Object.freeze({ nombre: "Bodega Medellín", lat: 6.2442, lon: -75.5812 });
  static ENVIO_GRATIS_DESDE = 250000;
  static #RADIO_TIERRA_KM = 6371;
  // Tarifa ilustrativa del ejercicio
  static #BASE = 8000;
  static #POR_KM = 35;
  static #RECARGO_LLUVIA = 3000;

  /** Distancia en línea recta (fórmula del haversine), en km. */
  distanciaKm(destino, origen = ServicioEnvio.ORIGEN) {
    if (!Number.isFinite(destino?.lat) || !Number.isFinite(destino?.lon)) {
      throw new ErrorValidacion("El destino no tiene coordenadas válidas");
    }
    const rad = (grados) => (grados * Math.PI) / 180;
    const dLat = rad(destino.lat - origen.lat);
    const dLon = rad(destino.lon - origen.lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(origen.lat)) * Math.cos(rad(destino.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * ServicioEnvio.#RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
  }

  /** Costo en COP: gratis desde cierto subtotal; recargo si llueve en el destino. */
  costo(km, llueve, subtotal) {
    if (subtotal >= ServicioEnvio.ENVIO_GRATIS_DESDE) return 0;
    const base = ServicioEnvio.#BASE + Math.round(km) * ServicioEnvio.#POR_KM;
    return llueve ? base + ServicioEnvio.#RECARGO_LLUVIA : base;
  }

  /** Atajo que combina distancia y costo. */
  cotizar({ destino, llueve, subtotal }) {
    const km = this.distanciaKm(destino);
    return { km, costo: this.costo(km, llueve, subtotal) };
  }
}
