# Guía paso a paso para trabajar en Visual Studio Code

Esta guía asume **Visual Studio Code** (el editor que menciona el libro), no el Visual Studio grande de Windows.

## 1. Instalar lo necesario (una sola vez)

1. **VS Code:** https://code.visualstudio.com
2. **Node.js (versión LTS):** https://nodejs.org. Comprueba en una terminal: `node --version`.
3. En VS Code, abre *Extensiones* (`Ctrl + Shift + X`) e instala **Live Server** (autor: Ritwick Dey).
4. Opcional: **Mermaid Preview** o **Markdown Preview Mermaid Support** para ver los diagramas del README.

## 2. Abrir la carpeta

1. Descomprime `coquito-amarillo-webapp.zip`.
2. En VS Code: *Archivo → Abrir carpeta…* y elige `coquito-amarillo-webapp`.
3. Abre la terminal integrada: *Terminal → Nueva terminal* (`Ctrl + ñ` o `` Ctrl + ` ``).

## 3. Capítulos 2 y 3 (retos de laboratorio)

En la terminal integrada:

```bash
node ejercicios/capitulo2.js
node ejercicios/capitulo3.js
```

Verás en consola los resultados: el descuento, el `RangeError` esperado, las comisiones de cada
medio de pago incluido `PagoDaviplata`, y el permiso del administrador. Para experimentar,
edita el archivo, guarda (`Ctrl + S`) y vuelve a ejecutar. También puedes depurar con `F5`
(*Node.js*) y poner puntos de interrupción.

## 4. Capítulo 4 (la tienda web)

1. Abre `index.html`, clic derecho → **Open with Live Server** (o el botón *Go Live* abajo a la derecha).
2. Se abre `http://127.0.0.1:5500`. **No** abras el archivo con doble clic: los módulos ES (`import`/`export`) se bloquean con `file://`.
3. Recorre el flujo: agrega productos → registra el cliente (marca la autorización) → *Cotizar envío* → elige moneda → paga.
   Tarjeta de prueba: `4111 1111 1111 1111`, vencimiento `12/30`, CVV `123`. Nequi/Daviplata: `3001234567`.
4. Abre las herramientas del navegador (`F12`) para ver la consola y la pestaña *Network* (las dos llamadas a las APIs).
   Si no hay internet, la app usa valores de respaldo y lo avisa.

Alternativa sin extensión: `npx serve .` y abre la dirección que muestre.

## 5. Pruebas del modelo

```bash
npm test
```

Deben pasar las 27 pruebas.

## 6. Entregar (Git + GitHub + GitHub Pages)

```bash
git init
git add .
git commit -m "Proyecto Coquito Amarillo: modelo, pagos, servicios e interfaz"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/coquito-amarillo-webapp.git
git push -u origin main
```

Cada integrante debe hacer sus propios *commits* (la rúbrica los revisa). Luego, en GitHub:
*Settings → Pages → Deploy from a branch → main / (root)*. La URL pública queda como
`https://TU_USUARIO.github.io/coquito-amarillo-webapp/`.

En el aula virtual entrega: (1) enlace al repositorio, (2) URL de GitHub Pages, (3) el `README.md`
(con el diagrama UML, las APIs y los nombres de tu equipo en la sección *Equipo*).

## 7. Para la sustentación (10 min por equipo)

Todos deben poder explicar y modificar el código en vivo. Practica estos cambios:

- Agregar un medio de pago nuevo (crea la clase en `js/pagos/` y regístrala en `js/main.js`).
- Cambiar la tarifa de envío (`js/servicios/ServicioEnvio.js`).
- Cambiar de proveedor de divisas (solo `js/servicios/ServicioDivisas.js`).
- Explicar por qué `Transaccion` guarda la tasa y la fecha al confirmar el pago.

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| Pantalla sin catálogo y aviso rojo | Abriste con doble clic. Usa Live Server o `npx serve .` |
| `Cannot use import statement outside a module` | Falta `"type": "module"` en `package.json` o ejecutas un archivo fuera de la carpeta del proyecto |
| `node` no se reconoce | Reinstala Node.js y reinicia VS Code |
| «Clima/Tasa no disponible» | Sin internet o dominio bloqueado: es el comportamiento de respaldo, la compra continúa |
| La ubicación no funciona | Necesita permiso del navegador y HTTPS o `localhost` (Live Server sirve en `127.0.0.1`) |

## Cómo poner fotos reales a los productos

1. Copia la foto a la carpeta `img/productos/` (por ejemplo `CAF-500.jpg`).
2. Abre `data/productos.json` y cambia la línea `"imagen"` del producto: `"imagen": "img/productos/CAF-500.jpg"`.
3. Guarda; Live Server recarga solo. Si la imagen no carga, la tienda muestra el nombre del producto.
4. Usa fotos tuyas o con licencia libre (Unsplash, Pexels) y da crédito si lo piden.
