// Pruebas del dominio y los servicios (sin navegador). Ejecutar con: npm test
import assert from "node:assert/strict";

import { Carrito } from "../js/modelo/Carrito.js";
import { Cliente } from "../js/modelo/Cliente.js";
import { Dinero } from "../js/modelo/Dinero.js";
import { ErrorValidacion } from "../js/modelo/ErrorValidacion.js";
import { Historial } from "../js/modelo/Historial.js";
import { Producto } from "../js/modelo/Producto.js";
import { Transaccion } from "../js/modelo/Transaccion.js";
import { Usuario } from "../js/modelo/Usuario.js";
import { MedioPago } from "../js/pagos/MedioPago.js";
import { PagoDaviplata } from "../js/pagos/PagoDaviplata.js";
import { PagoNequi } from "../js/pagos/PagoNequi.js";
import { PagoPorCelular } from "../js/pagos/PagoPorCelular.js";
import { PagoPSE } from "../js/pagos/PagoPSE.js";
import { PagoTarjeta } from "../js/pagos/PagoTarjeta.js";
import { ServicioClima } from "../js/servicios/ServicioClima.js";
import { ServicioDivisas } from "../js/servicios/ServicioDivisas.js";
import { ServicioEnvio } from "../js/servicios/ServicioEnvio.js";

let pasaron = 0;
const fallos = [];

async function prueba(nombre, fn) {
  try {
    await fn();
    pasaron++;
    console.log(`  ✔ ${nombre}`);
  } catch (error) {
    fallos.push(nombre);
    console.log(`  ✘ ${nombre}\n      ${error.message}`);
  }
}

const cafe = () => new Producto({ sku: "CAF-500", nombre: "Café 500 g", precio: 38000, stock: 40 });
const panela = () => new Producto({ sku: "PAN-1K", nombre: "Panela 1 kg", precio: 9800, stock: 3 });
const medellin = { nombre: "Medellín", lat: 6.2442, lon: -75.5812 };
const bogota = { nombre: "Bogotá", lat: 4.711, lon: -74.0721 };
const nuevoCliente = () => new Cliente("Ana Restrepo", " Ana@Correo.co ", bogota, true);

console.log("\nEncapsulamiento · Producto");
await prueba("rechaza precio no positivo", () => {
  assert.throws(() => new Producto({ sku: "X", nombre: "X", precio: -5, stock: 1 }), ErrorValidacion);
});
await prueba("reservar descuenta stock y valida", () => {
  const p = cafe();
  assert.equal(p.reservar(3), 37);
  assert.throws(() => p.reservar(100), /Stock insuficiente/);
  assert.equal(p.stock, 37);
});
await prueba("no expone campos privados ni setters", () => {
  const p = cafe();
  assert.equal(Object.keys(p).length, 0);
  assert.throws(() => { "use strict"; p.precio = 1; }, TypeError);
});
await prueba("desdeJSON es un método estático de fábrica", () => {
  const p = Producto.desdeJSON({ sku: "A", nombre: "A", precio: 100, stock: 2 });
  assert.ok(p instanceof Producto);
});

console.log("\nHerencia · Usuario → Cliente");
await prueba("Usuario es abstracta", () => {
  assert.throws(() => new Usuario("Ana Restrepo", "a@b.co"), /abstracta/);
});
await prueba("Cliente normaliza el correo y es instancia de Usuario", () => {
  const c = nuevoCliente();
  assert.equal(c.correo, "ana@correo.co");
  assert.ok(c instanceof Usuario);
  assert.match(c.describir(), /Cliente Ana Restrepo/);
});
await prueba("Cliente exige autorización de datos y correo válido", () => {
  assert.throws(() => new Cliente("Ana Restrepo", "ana@correo.co", bogota, false), /Ley 1581/);
  assert.throws(() => new Cliente("Ana Restrepo", "sin-arroba", bogota, true), ErrorValidacion);
  assert.throws(() => new Cliente("Ana Restrepo", "ana@correo.co", { nombre: "X", lat: 200, lon: 0 }, true), ErrorValidacion);
});

console.log("\nComposición · Carrito");
await prueba("agrega, acumula y calcula subtotal", () => {
  const c = new Carrito();
  const p = cafe();
  c.agregar(p, 2);
  c.agregar(p, 1);
  assert.equal(c.cantidadTotal, 3);
  assert.equal(c.subtotal, 114000);
});
await prueba("no supera el stock", () => {
  const c = new Carrito();
  const p = panela();
  c.agregar(p, 3);
  assert.throws(() => c.agregar(p, 1), /Stock insuficiente/);
  assert.equal(c.cantidadTotal, 3);
});
await prueba("modificar y quitar", () => {
  const c = new Carrito();
  const p = cafe();
  c.agregar(p, 2);
  c.modificar("CAF-500", 5);
  assert.equal(c.subtotal, 190000);
  c.modificar("CAF-500", 0);
  assert.ok(c.vacio);
  assert.throws(() => c.quitar("CAF-500"), ErrorValidacion);
});

console.log("\nPolimorfismo y abstracción · MedioPago");
await prueba("MedioPago y PagoPorCelular son abstractas", () => {
  assert.throws(() => new MedioPago(), /abstracta/);
  assert.throws(() => new PagoPorCelular({ celular: "3001234567" }), /abstracta/);
});
await prueba("cada medio calcula su comisión con el mismo mensaje", () => {
  const medios = [
    new PagoTarjeta({ numero: "4111 1111 1111 1111", vencimiento: "12/99", cvv: "123" }),
    new PagoPSE({ banco: "Bancolombia", tipoPersona: "natural" }),
    new PagoNequi({ celular: "3001234567" }),
    new PagoDaviplata({ celular: "3001234567" }),
  ];
  const comisiones = medios.map((m) => m.procesar(120000).comision);
  assert.deepEqual(comisiones, [3480, 1500, 0, 800]);
});
await prueba("cada medio valida sus propios datos", () => {
  assert.throws(() => new PagoTarjeta({ numero: "1234 5678 9012 3456", vencimiento: "12/99", cvv: "123" }).procesar(1000), /tarjeta/i);
  assert.throws(() => new PagoTarjeta({ numero: "4111111111111111", vencimiento: "01/20", cvv: "123" }).procesar(1000), /vencida/);
  assert.throws(() => new PagoPSE({ banco: "", tipoPersona: "natural" }).procesar(1000), /banco/i);
  assert.throws(() => new PagoNequi({ celular: "12345" }).procesar(1000), /celular/i);
});
await prueba("la tarjeta borra sus datos sensibles tras procesar", () => {
  const t = new PagoTarjeta({ numero: "4111111111111111", vencimiento: "12/99", cvv: "123" });
  t.procesar(50000);
  assert.throws(() => t.procesar(50000), ErrorValidacion); // ya no tiene datos
  assert.equal(t.resumen(), "Tarjeta terminada en 1111");
});
await prueba("una subclase que no implementa el método abstracto falla", () => {
  class Incompleto extends MedioPago {}
  assert.throws(() => new Incompleto().procesar(1000), /debe implementar validar/);
});

console.log("\nServicios");
const envio = new ServicioEnvio();
await prueba("distancia Medellín–Medellín es 0 y Medellín–Bogotá es razonable", () => {
  assert.equal(envio.distanciaKm(medellin), 0);
  const km = envio.distanciaKm(bogota);
  assert.ok(km > 200 && km < 280, `km = ${km}`);
});
await prueba("costo de envío: gratis desde $ 250.000 y recargo por lluvia", () => {
  assert.equal(envio.costo(100, false, 250000), 0);
  assert.equal(envio.costo(100, false, 100000), 8000 + 100 * 35);
  assert.equal(envio.costo(100, true, 100000), 8000 + 100 * 35 + 3000);
});

const fetchOriginal = globalThis.fetch;
await prueba("ServicioDivisas usa la API cuando responde y cachea", async () => {
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas++;
    return { ok: true, json: async () => ({ result: "success", time_last_update_utc: "hoy", rates: { USD: 1, COP: 4000, EUR: 0.9 } }) };
  };
  const s = new ServicioDivisas();
  const r1 = await s.factor("COP", "USD");
  await s.factor("COP", "EUR");
  assert.equal(r1.respaldo, false);
  assert.equal(r1.factor, 1 / 4000);
  assert.equal(llamadas, 1);
  assert.equal(await s.convertir(8000, "COP", "USD"), 2);
});
await prueba("ServicioDivisas usa valores de respaldo si la API falla", async () => {
  globalThis.fetch = async () => { throw new Error("sin conexión"); };
  const r = await new ServicioDivisas().factor("COP", "USD");
  assert.equal(r.respaldo, true);
  assert.ok(r.factor > 0);
  assert.match(r.error, /sin conexión/);
});
await prueba("ServicioClima: llueve con código ≥ 51 y respaldo si falla", async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ current: { temperature_2m: 18, weather_code: 61 } }) });
  const lluvia = await new ServicioClima().actual(6.2, -75.5);
  assert.equal(lluvia.llueve, true);
  globalThis.fetch = async () => ({ ok: false, status: 500 });
  const respaldo = await new ServicioClima().actual(6.2, -75.5);
  assert.equal(respaldo.respaldo, true);
  assert.equal(respaldo.llueve, false);
});
globalThis.fetch = fetchOriginal;

console.log("\nTransaccion e Historial");
function almacenFalso() {
  const datos = new Map();
  return {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => datos.set(k, v),
    removeItem: (k) => datos.delete(k),
  };
}
const crearTx = (producto, cantidad, moneda = "USD", tasa = 1 / 4000) => {
  const carrito = new Carrito();
  carrito.agregar(producto, cantidad);
  return Transaccion.crear({
    cliente: nuevoCliente(),
    carrito,
    envio: { km: 240, costo: 16400, lluvia: false, fuenteClima: "Open-Meteo" },
    moneda,
    tasa,
    fechaTasa: "2026-10-27",
    fuenteTasa: "ExchangeRate-API",
  });
};

await prueba("flujo completo: pagar, descontar stock y calcular totales", () => {
  const p = cafe();
  const tx = crearTx(p, 2);
  assert.equal(tx.estado, "PENDIENTE");
  tx.pagar(new PagoPSE({ banco: "Bancolombia", tipoPersona: "natural" }));
  assert.equal(tx.estado, "PAGADA");
  assert.equal(p.stock, 38);
  assert.equal(tx.subtotal, 76000);
  assert.equal(tx.totalCOP, 76000 + 16400 + 1500);
  assert.equal(tx.total, Dinero.convertir(93900, 1 / 4000, "USD"));
  assert.throws(() => tx.pagar(new PagoNequi({ celular: "3001234567" })), /ya está PAGADA/);
});
await prueba("si el pago es inválido la transacción sigue pendiente y el stock intacto", () => {
  const p = cafe();
  const tx = crearTx(p, 1);
  assert.throws(() => tx.pagar(new PagoNequi({ celular: "000" })), ErrorValidacion);
  assert.equal(tx.estado, "PENDIENTE");
  assert.equal(p.stock, 40);
});
await prueba("no se puede crear con new y exige carrito con productos", () => {
  assert.throws(() => new Transaccion({}, Symbol("x")), TypeError);
  assert.throws(() => Transaccion.crear({ cliente: nuevoCliente(), carrito: new Carrito(), envio: { costo: 0 } }), /vacío/);
});
await prueba("toJSON / desdeJSON conservan datos y no incluyen datos de tarjeta", () => {
  const tx = crearTx(cafe(), 1);
  tx.pagar(new PagoTarjeta({ numero: "4111 1111 1111 1111", vencimiento: "12/99", cvv: "987" }));
  const texto = JSON.stringify(tx);
  assert.ok(!texto.includes("4111"), "no debe aparecer el número de tarjeta");
  assert.ok(!texto.includes("987"), "no debe aparecer el CVV");
  assert.match(texto, /terminada en 1111/);
  const copia = Transaccion.desdeJSON(JSON.parse(texto));
  assert.equal(copia.id, tx.id);
  assert.equal(copia.total, tx.total);
  assert.equal(copia.tasa, tx.tasa);
  assert.throws(() => copia.pagar(new PagoNequi({ celular: "3001234567" })), ErrorValidacion);
});
await prueba("la tasa registrada no cambia aunque el mercado cambie", () => {
  const tx = crearTx(cafe(), 1, "USD", 0.00025);
  const antes = tx.total;
  tx.pagar(new PagoNequi({ celular: "3001234567" }));
  assert.equal(tx.tasa, 0.00025);
  assert.equal(tx.total, Dinero.convertir(tx.totalCOP, 0.00025, "USD"));
  assert.ok(antes < tx.total + 1);
});
await prueba("Historial guarda, lista y limpia (y tolera datos dañados)", () => {
  const almacen = almacenFalso();
  const historial = new Historial(almacen);
  const tx = crearTx(cafe(), 1, "COP", 1);
  tx.pagar(new PagoNequi({ celular: "3001234567" }));
  assert.equal(historial.agregar(tx), true);
  assert.equal(historial.listar().length, 1);
  assert.equal(historial.listar()[0].id, tx.id);
  almacen.setItem("coquito-amarillo:transacciones", "{no es json");
  assert.deepEqual(historial.listar(), []);
  historial.limpiar();
  assert.deepEqual(historial.listar(), []);
});

console.log("\nDinero");
await prueba("redondeo y formato por moneda", () => {
  assert.equal(Dinero.convertir(93900, 1, "COP"), 93900);
  assert.equal(Dinero.convertir(10000, 1 / 4000, "USD"), 2.5);
  assert.throws(() => Dinero.convertir(1, 1, "JPY"), ErrorValidacion);
  assert.match(Dinero.formatear(38000, "COP"), /38\.000/);
});

console.log(`\n${pasaron} pruebas correctas, ${fallos.length} con fallos.`);
if (fallos.length) process.exit(1);
