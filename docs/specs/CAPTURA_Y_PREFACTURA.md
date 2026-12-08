# Especificación de captura y revisión previa

Esta especificación define el comportamiento de captura de albaranes, cálculo auxiliar
y revisión previa a la facturación.

## Objetivo

- Evitar que la edición de una línea afecte a otra.
- Mantener textos comerciales uniformes.
- Ofrecer una calculadora auxiliar sin alterar datos automáticamente.
- Mostrar exactamente qué se registrará antes de emitir una factura.

La lógica de precios y la composición final de la factura permanecen en la API.

## Edición de líneas

Cada línea se identifica por un ID estable, no por su posición visual.

Reglas:

- abrir una línea carga solo sus datos;
- guardar actualiza únicamente esa línea;
- cambiar de línea conserva los valores ya confirmados;
- cancelar descarta solo los cambios provisionales;
- una respuesta de precio tardía se aplica a la línea que originó la petición;
- un valor inválido impide guardar hasta corregirlo o cancelar.

La cantidad mínima es 1. El límite superior se mantiene coordinado entre web, esquema
HTTP y dominio.

### Criterios de aceptación

- Editar la línea A, abrir B y volver a A conserva el valor de A.
- Editar A y B mantiene ambos estados independientes.
- Una respuesta de A no sobrescribe B.
- Cancelar A no modifica B.

## Normalización de textos comerciales

La API normaliza en mayúsculas:

- nombre comercial y razón social;
- dirección, población y provincia;
- descripción de productos y piezas especiales;
- color manual, acabado y textos visibles en albaranes o facturas;
- NIF/CIF y códigos de país.

No se transforman:

- correos electrónicos;
- contraseñas, tokens o secretos;
- URL e identificadores técnicos;
- notas internas de texto libre, salvo regla funcional explícita.

La normalización conserva acentos, Ñ, guiones y separadores válidos. El resultado debe
ser el mismo para formulario manual, voz e importaciones.

## Descripción comercial de una línea

La descripción sigue un orden determinista para que la web y el PDF muestren el mismo
contenido:

1. descripción principal;
2. color;
3. textura o acabado;
4. medidas relevantes;
5. grosor, imprimación u otros atributos comerciales;
6. observación específica de la línea.

Los elementos vacíos se omiten. No se repiten color o textura si ya forman parte de la
descripción principal. El generador canónico vive en la API.

## Calculadora auxiliar

La web puede mostrar una calculadora flotante y desplazable.

Requisitos:

- permanece dentro del área visible;
- funciona con ratón, tacto y teclado;
- admite decimales y operaciones encadenadas;
- recuerda una posición válida;
- se adapta a cambios de orientación o tamaño;
- no modifica medidas, unidades o precios sin una acción explícita posterior.

El resultado es una ayuda de captura, no una fuente de precios.

## Previsualización de factura

La creación de una factura requiere una previsualización autoritativa generada por la
API. Abrir o regenerar la previsualización solo consulta los albaranes.

### Contenido

La previsualización muestra:

- aviso visible de borrador no emitido;
- emisor y cliente;
- fecha y condición de pago;
- albaranes incluidos;
- líneas en orden determinista;
- cantidad, precio unitario, base, impuesto y total;
- base imponible, cuota y total general;
- avisos por datos incompletos.

La web no reconstruye importes ni líneas. Presenta el contrato devuelto por la API.

### Contrato HTTP

La previsualización se solicita con POST /api/invoices/preview y una lista de
deliveryNoteIds. La respuesta incluye:

- previewToken;
- expiresAt;
- customer;
- deliveryNotes;
- lines;
- subtotal;
- taxAmount;
- total;
- taxRate.

La emisión usa POST /api/invoices con los mismos deliveryNoteIds, el previewToken y la
confirmación explícita.

Todos los identificadores de los ejemplos son ficticios.

### Protección frente a cambios

El token representa:

- albaranes y sus versiones;
- cliente y snapshot fiscal;
- líneas y orden;
- cantidades, precios e impuestos;
- persona solicitante;
- fecha de caducidad.

Reglas:

- el token tiene una caducidad corta;
- solo puede usarse una vez;
- cualquier cambio relevante invalida la previsualización;
- un conflicto obliga a generar y revisar una nueva;
- recargar la página no emite una factura;
- los reintentos respetan la idempotencia.

## Confirmación humana

Antes de habilitar la emisión, la persona usuaria:

1. revisa la previsualización completa;
2. confirma que cliente, albaranes, líneas e importes son correctos;
3. pulsa la acción final de emisión.

Durante el proceso la acción queda deshabilitada. Un control separado permite volver a
los albaranes sin emitir ninguna factura.

## Errores

- 400: selección o confirmación inválida.
- 404: cliente o albarán inexistente.
- 409: previsualización caducada, usada o distinta del estado actual.
- 422: datos fiscales o líneas incompletas.
- 502/503: integración externa no disponible.

Ningún error de previsualización realiza una escritura remota.

## Seguridad y privacidad

- La ruta requiere autenticación normal.
- Los importes se recalculan en la API.
- Los datos fiscales no se incluyen en logs completos.
- Los tokens de previsualización no se reutilizan.

## Pruebas mínimas

- Estado independiente de varias líneas.
- Respuestas de precio fuera de orden.
- Normalización Unicode.
- Composición uniforme de descripciones.
- Calculadora en móvil, escritorio y teclado.
- Preview de uno y varios albaranes.
- Invalidación por cambios posteriores.
- Doble envío sin factura duplicada.
- Coincidencia entre preview, payload y factura final.

## Criterios de aceptación

- Todas las líneas se pueden revisar antes de emitir.
- La web y el PDF muestran descripciones coherentes.
- Los importes proceden de la API.
- No existe escritura remota al abrir el preview.
- La emisión requiere confirmación explícita.
- Cambiar un dato después del preview bloquea el envío anterior.
- Un reintento no crea una segunda factura.
- La revisión es legible en móvil y escritorio.
