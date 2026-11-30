import { PagoPorCelular } from "./PagoPorCelular.js";

/**
 * Reto 3.5: Daviplata con comisión fija de $ 800.
 * Se agrega SIN modificar MedioPago ni la lógica de Transaccion
 * (principio abierto/cerrado + polimorfismo).
 */
export class PagoDaviplata extends PagoPorCelular {
  static DESCRIPCION = "tarifa fija de $ 800";

  get etiqueta() { return "Daviplata"; }

  calcularComision() { return 800; }
}
