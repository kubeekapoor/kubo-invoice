# KUBO INVOICE

Generador de cotizaciones que funciona en el navegador, sin servidor, dependencias, instalación ni recopilación de datos. Diseño mobile first.

> **Aviso:** por el momento, la lógica de impuestos está pensada para uso exclusivo en México.

## Funciones

- **Tres modos de trabajo** sobre el mismo formulario:
  - **Completa:** todos los campos visibles.
  - **Simplificada:** los campos opcionales se agrupan en botones desplegables (razón social y RFC; extensión, correo y dirección; origen, vigencia y moneda; código y unidad; impuesto y descuento) y la tabla muestra solo las columnas principales.
  - **Rápida:** cotización sin impuestos ni descuentos por producto. Muestra origen, contacto, destino y fecha, y captura cantidad, descripción y costo. La vista simplificada no está disponible en este modo.
- **Datos de empresa y cliente:** nombre comercial, razón social, RFC, teléfono, extensión, correo, dirección, origen/elaboró, destino/cliente y notas.
- **Productos y servicios:** descripción, código, cantidad, unidad, precio unitario, impuesto (0, 8, 16 % u otra tasa de 0 a 1000 %) y descuento propio en porcentaje o monto. Incluye edición y eliminación con confirmación.
- **Descuentos globales:** en porcentaje o monto, antes o después de impuestos, con motivo del descuento (obligatorio salvo en modo rápido) y aplicación en cascada. Se limitan automáticamente al saldo disponible.
- **Folio automático y editable:** iniciales del cliente, fecha de la cotización y hora de generación. El botón **Auto** lo vuelve a calcular.
- **Total con letra:** para MXN, USD y EUR. Soporta hasta billones; arriba de ese rango muestra la cifra numérica.
- **Otros:** moneda MXN/USD/EUR, fecha de vigencia, tema claro u oscuro, vista responsiva y PDF desde el diálogo de impresión del navegador.

## Estructura

```
index.html       Estructura, formulario y política de seguridad (CSP)
css/styles.css   Estilos de pantalla, temas e impresión
css/fonts.css    Fuente Inter incrustada
css/OFL.txt      Licencia SIL OFL 1.1 de la fuente Inter
js/app.js        Lógica de la aplicación
.gitignore       Archivos ignorados por Git
```

## Uso

Descomprime conservando las carpetas y abre `index.html`. Para publicarlo (por ejemplo, en Cloudflare Pages), sube el contenido de la carpeta como sitio estático, sin comando de compilación.

Para generar el PDF, pulsa **Generar / Descargar PDF** y elige **Guardar como PDF** en el diálogo de impresión. Si aparecen fecha o ruta en el documento, desactiva **Encabezados y pies de página**.

**Nueva cotización** borra cliente, productos, descuentos y notas, pero conserva los datos de la empresa. Si hay cambios sin guardar, el navegador pide confirmación antes de cerrar o recargar la página.

## Cálculo

- Cada importe de línea se redondea a dos decimales.
- El descuento por producto se resta antes del impuesto; el impuesto se calcula sobre la base menos ese descuento.
- El descuento global **antes de impuestos** se reparte proporcionalmente entre los productos, con ajuste por centavos, y recalcula el impuesto.
- El descuento global **después de impuestos** se resta del total.
- Los descuentos globales se aplican en el orden en que se agregan.

## Privacidad y seguridad

- Los datos capturados no se envían a ningún servidor y se pierden al cerrar la página.
- `localStorage` guarda solo preferencias de interfaz: tema (`kubo-tema`), tipo de vista (`kubo-vista`) y modo rápido (`kubo-rapida`).
- Si se publica en línea, el proveedor de hosting puede registrar datos técnicos de la visita.
- El botón **GitHub** del pie abre el repositorio en una pestaña nueva; no envía los datos de la cotización.
- La CSP permite solo archivos propios; no hay scripts ni estilos en línea.
- Todo el contenido capturado se escapa antes de insertarse en la tabla o en la hoja de impresión.

## Pendientes y límites

- El campo Contacto solo se muestra e imprime en la versión rápida; su impresión rápida no incluye notas ni firmas.
- No guarda cotizaciones ni las intercambia con otros programas.
- No genera CFDI ni sustituye asesoría fiscal.

## Créditos

Fuente [Inter](https://fonts.google.com/specimen/Inter), licencia SIL Open Font License 1.1.

## Licencia

Autor: KUBEE KAPOOR.

Repositorio: [kubeekapoor/kubo-invoice](https://github.com/kubeekapoor/kubo-invoice).

Código bajo licencia MIT: gratuito y de código abierto (consulta el archivo `LICENSE` del repositorio). La fuente Inter conserva su licencia SIL OFL 1.1 (ver `css/OFL.txt`).
