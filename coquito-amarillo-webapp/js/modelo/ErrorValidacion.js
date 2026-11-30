/**
 * Error de regla de negocio (dato inválido, stock insuficiente, permiso, etc.).
 * La interfaz distingue este error de los errores técnicos para mostrar el
 * mensaje tal cual al usuario.
 */
export class ErrorValidacion extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "ErrorValidacion";
  }
}
