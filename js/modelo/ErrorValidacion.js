/** Error de regla de negocio; la interfaz muestra su mensaje tal cual. */
export class ErrorValidacion extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "ErrorValidacion";
  }
}
