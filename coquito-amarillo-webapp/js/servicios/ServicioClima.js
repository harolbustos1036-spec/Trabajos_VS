import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/**
 * API 2 · Open-Meteo (sin clave, uso no comercial, datos CC BY 4.0).
 * Si la API falla, se asume tiempo seco y se avisa que es un valor por defecto.
 */
export class ServicioClima {
  static #URL = "https://api.open-meteo.com/v1/forecast";
  static #TIEMPO_MAX_MS = 6000;

  async actual(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new ErrorValidacion("Coordenadas inválidas para consultar el clima");
    }
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), ServicioClima.#TIEMPO_MAX_MS);
    try {
      const url = new URL(ServicioClima.#URL);
      url.search = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: "temperature_2m,weather_code",
      });
      const resp = await fetch(url, { signal: controlador.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const { current } = await resp.json();
      if (!current) throw new Error("Respuesta inválida de la API");
      return {
        temperatura: current.temperature_2m,
        codigo: current.weather_code,
        llueve: current.weather_code >= 51, // códigos WMO de precipitación
        fuente: "Open-Meteo",
        respaldo: false,
      };
    } catch (error) {
      return {
        temperatura: null,
        codigo: null,
        llueve: false,
        fuente: "valor por defecto",
        respaldo: true,
        error: error.message,
      };
    } finally {
      clearTimeout(temporizador);
    }
  }
}
