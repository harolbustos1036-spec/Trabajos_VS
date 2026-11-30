import { PagoPorCelular } from "./PagoPorCelular.js";

/** Daviplata con comisión fija de $ 800 (reto 3.5), sin modificar MedioPago. */
export class PagoDaviplata extends PagoPorCelular {
  static DESCRIPCION = "tarifa fija de $ 800";

  get etiqueta() { return "Daviplata"; }

  calcularComision() { return 800; }
}
