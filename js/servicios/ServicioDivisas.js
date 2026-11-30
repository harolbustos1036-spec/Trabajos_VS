/** Tasas de cambio con ExchangeRate-API; si falla, usa valores de respaldo. */
export class ServicioDivisas {
  static #URL = "https://open.er-api.com/v6/latest/USD";
  static #TIEMPO_MAX_MS = 6000;
  /** Tasas de respaldo (base USD). */
  static #RESPALDO = Object.freeze({ COP: 4000, USD: 1, EUR: 0.92 });

  #cache = null;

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

  /** Unidades de `a` por 1 unidad de `de`. No lanza por fallos de red. */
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
      if (!(r[de] > 0 && r[a] > 0)) throw error;
      return {
        factor: r[a] / r[de],
        fecha: null,
        fuente: "valores de respaldo",
        respaldo: true,
        error: error.message,
      };
    }
  }

  /** Convierte un valor entre monedas. */
  async convertir(valor, de = "COP", a = "USD") {
    const { factor } = await this.factor(de, a);
    return valor * factor;
  }
}
