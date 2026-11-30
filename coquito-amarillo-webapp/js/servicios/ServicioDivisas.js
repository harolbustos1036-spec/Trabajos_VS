/**
 * API 1 · ExchangeRate-API (acceso abierto, exige atribución visible).
 * Aísla todo lo externo: la URL, el formato de la respuesta, el tiempo de
 * espera y los valores de respaldo. Si mañana cambia el proveedor, solo
 * se modifica esta clase.
 */
export class ServicioDivisas {
  static #URL = "https://open.er-api.com/v6/latest/USD";
  static #TIEMPO_MAX_MS = 6000;
  /** Tasas aproximadas e ilustrativas (base USD), usadas solo si la API falla. */
  static #RESPALDO = Object.freeze({ COP: 4000, USD: 1, EUR: 0.92 });

  #cache = null; // { rates, fecha }

  async #tasas() {
    if (this.#cache) return this.#cache;
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), ServicioDivisas.#TIEMPO_MAX_MS);
    try {
      const resp = await fetch(ServicioDivisas.#URL, { signal: controlador.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data.result !== "success" || !data.rates) throw new Error("Respuesta inválida de la API");
      this.#cache = { rates: data.rates, fecha: data.time_last_update_utc };
      return this.#cache;
    } finally {
      clearTimeout(temporizador);
    }
  }

  /**
   * Cuántas unidades de `a` equivalen a 1 unidad de `de`.
   * Nunca lanza por fallos de red: devuelve valores de respaldo y lo indica.
   */
  async factor(de = "COP", a = "USD") {
    if (de === a) {
      return { factor: 1, fecha: null, fuente: "sin conversión", respaldo: false };
    }
    try {
      const { rates, fecha } = await this.#tasas();
      if (!(rates[de] > 0) || !(rates[a] > 0)) throw new Error(`Moneda no disponible: ${de}/${a}`);
      return { factor: rates[a] / rates[de], fecha, fuente: "ExchangeRate-API", respaldo: false };
    } catch (error) {
      const r = ServicioDivisas.#RESPALDO;
      if (!(r[de] > 0 && r[a] > 0)) throw error; // sin respaldo para esa moneda
      return {
        factor: r[a] / r[de],
        fecha: null,
        fuente: "valores de respaldo",
        respaldo: true,
        error: error.message,
      };
    }
  }

  /** Convierte un valor entre monedas ISO 4217 (p. ej., COP → USD). */
  async convertir(valor, de = "COP", a = "USD") {
    const { factor } = await this.factor(de, a);
    return valor * factor;
  }
}
