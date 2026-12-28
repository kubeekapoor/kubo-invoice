# KUBO INVOICE

Generador de cotizaciones que funciona en el navegador, sin servidor, dependencias ni instalación. Diseño mobile first para celular, tableta y escritorio.

> **Aviso:** por el momento, la lógica de impuestos está pensada para uso exclusivo en México.

Repositorio: https://github.com/kubeekapoor/kubo-invoice

## Modos de captura
El interruptor **⚡** del encabezado cambia entre los dos modos sin borrar lo capturado.

| | Normal | Captura rápida |
|---|---|---|
| Datos | Empresa y cliente, con campos opcionales desplegables | Origen, contacto, destino y fecha |
| Producto | Cantidad, unidad, descripción, precio y código | Cantidad, descripción y costo unitario |
| Impuesto y descuento por producto | Opcionales y desplegables | No se aplican |
| Descuento global | Con motivo, antes o después de impuestos | Sin motivo |
| PDF | Datos de empresa, desglose, notas y firmas | Cantidad, descripción y monto |
| Color de botones y títulos | Neutro | Rojo |

## Funciones
- Secciones: empresa, cotización, partidas, resumen y notas. En Partidas, primero se captura y después se muestra el desglose.
- Agregar, editar y eliminar productos (eliminar pide confirmación).
- Varios descuentos globales, en porcentaje o monto.
- Folio automático o editable, total con letra y monedas MXN, USD y EUR.
- Tema claro y oscuro con el interruptor **☀ / ☾**.
- Vista previa antes de generar el PDF.

## Uso
1. Conserva la estructura de carpetas y abre `index.html`.
2. Captura los datos y presiona **Aceptar y agregar** por cada producto.
3. Presiona **Generar PDF**, revisa la vista previa y elige **Confirmar PDF**.
4. En la ventana de impresión, elige **Guardar como PDF**. Si aparecen fecha o ruta, desactiva "Encabezados y pies de página".

Para publicarlo (por ejemplo, en Cloudflare Pages), sube el contenido de la carpeta como sitio estático, sin comando de compilación.

## Estructura
```
index.html       Estructura y política de seguridad (CSP)
css/styles.css   Estilos de pantalla e impresión
css/fonts.css    Fuentes incrustadas
css/OFL.txt      Licencias de las fuentes
js/app.js        Lógica de la aplicación
LICENSE          Licencia MIT
```

## Cálculo
- Cada línea se redondea a centavos.
- El descuento por producto se resta antes del impuesto (0, 8, 16 % u otra tasa; por defecto, 0 %).
- Los descuentos globales se aplican en cascada: primero los de "antes de impuestos", que se reparten entre los productos y recalculan el impuesto; después los de "después de impuestos", que se restan del total.

## Privacidad y seguridad
- Los datos capturados no se envían a ningún servidor y no se guardan: se pierden al cerrar o recargar la página.
- `localStorage` guarda solo el tema y el modo de captura.
- Si se publica en línea, el proveedor de hosting puede registrar datos técnicos de la visita.
- La CSP permite solo archivos propios; no hay scripts ni estilos en línea.

## Pendientes y límites
- No genera CFDI ni sustituye asesoría fiscal.
- Cargar y exportar XML están ocultos (quitar `hidden` de los botones para retomarlos). Falta probarlos con el diseño actual e incluir el campo Contacto.

## Créditos
Fuentes Montserrat, Instrument Sans y Red Hat Mono.

## Licencia
Autor: KUBEE KAPOOR.

Código bajo licencia [MIT](LICENSE): gratuito y de código abierto. Las fuentes conservan su licencia [SIL OFL 1.1](css/OFL.txt).
