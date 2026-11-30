import { Historial } from "./modelo/Historial.js";
import { PagoDaviplata } from "./pagos/PagoDaviplata.js";
import { PagoNequi } from "./pagos/PagoNequi.js";
import { PagoPSE } from "./pagos/PagoPSE.js";
import { PagoTarjeta } from "./pagos/PagoTarjeta.js";
import { ServicioClima } from "./servicios/ServicioClima.js";
import { ServicioDivisas } from "./servicios/ServicioDivisas.js";
import { ServicioEnvio } from "./servicios/ServicioEnvio.js";
import { CheckoutUI } from "./ui/CheckoutUI.js";

// Punto de entrada: arma las dependencias y arranca la interfaz.
// Para ofrecer un medio de pago nuevo basta con crear su clase y registrarla aquí.
const ui = new CheckoutUI({
  divisas: new ServicioDivisas(),
  clima: new ServicioClima(),
  envio: new ServicioEnvio(),
  historial: new Historial(),
  medios: new Map([
    ["tarjeta", { etiqueta: "Tarjeta", clase: PagoTarjeta }],
    ["pse", { etiqueta: "PSE", clase: PagoPSE }],
    ["nequi", { etiqueta: "Nequi", clase: PagoNequi }],
    ["daviplata", { etiqueta: "Daviplata", clase: PagoDaviplata }],
  ]),
});

ui.iniciar();
