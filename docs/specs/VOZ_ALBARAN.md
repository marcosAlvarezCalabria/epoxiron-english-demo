# Especificación de entrada por voz

La entrada por voz permite dictar piezas desde la pantalla de albaranes y convertir el
audio en datos editables. Es una ayuda de captura: nunca crea un albarán por sí sola.

## Objetivo

Reducir la fricción de captura manteniendo las reglas existentes:

- la API calcula los precios;
- la persona usuaria revisa el resultado;
- el formulario normal sigue siendo la vía de creación;
- la escritura final requiere una acción explícita.

## Flujo

1. La web abre el formulario de nuevo albarán.
2. La persona usuaria inicia una grabación corta.
3. La web envía el audio a la API autenticada.
4. El backend transcribe y extrae una estructura validada.
5. La web muestra el transcript y las piezas detectadas.
6. El resultado se incorpora al borrador editable.
7. La persona usuaria corrige, calcula y confirma mediante el flujo normal.

Si la captura, la transcripción o el parseo fallan, el formulario manual continúa
disponible.

## Alcance

Incluye:

- audio desde navegadores compatibles con MediaRecorder;
- transcripción en el proveedor configurado;
- extracción estructurada de cliente, fecha, notas e items;
- resolución de clientes y piezas especiales existentes;
- normalización de medidas, color, textura y modo de precio;
- avisos por datos ambiguos o incompletos.

No incluye:

- creación automática;
- dictado continuo;
- cambios en la lógica de precios;
- persistencia del audio;
- aprendizaje automático por cliente.

## Contrato HTTP

### Texto

POST /api/voice/parse-albaran recibe un transcript y devuelve el resultado estructurado.

### Audio

POST /api/voice/parse-albaran-audio recibe un archivo de audio compatible y devuelve:

- transcript;
- cliente propuesto;
- fecha y notas;
- items normalizados;
- advertencias de revisión.

Ambas rutas requieren autenticación normal.

## Contrato estructurado

Cada item puede incluir:

- descripción;
- cantidad;
- color;
- textura;
- largo, ancho y otras medidas aplicables;
- grosor;
- imprimación;
- modo de precio;
- referencia a una pieza especial resuelta.

Los valores ausentes permanecen vacíos. El modelo no inventa medidas, colores, precios
ni identificadores.

## Normalización

El backend:

- valida la respuesta con Zod;
- convierte coma decimal cuando corresponde;
- rechaza cantidades no válidas;
- normaliza códigos RAL;
- conserva nombres compuestos;
- elimina medidas inferidas que no fueron expresadas;
- normaliza textos comerciales según las reglas del dominio;
- responde con error si no queda ningún item válido.

La respuesta del proveedor se considera entrada no confiable hasta completar esta
validación.

## Resolución de datos

La web intenta relacionar el resultado con datos ya cargados:

- cliente por coincidencia exacta y alternativas controladas;
- pieza especial por nombre;
- color y textura por valores admitidos;
- pricingMode según la información disponible.

Una coincidencia dudosa genera una advertencia. No se selecciona silenciosamente un
cliente, una pieza o un color.

## Interfaz

- El control de voz solo se habilita si el navegador puede grabar.
- La grabación tiene parada manual y límite de duración.
- El estado de procesamiento es visible.
- El transcript y los items se pueden revisar antes de incorporarlos.
- El formulario queda completamente editable.
- Reprocesar un transcript no debe ocultar posibles duplicados.
- El flujo manual sigue accesible en todo momento.

## Backend

Las piezas principales son:

- api/src/routes/voice.routes.ts;
- api/src/controllers/VoiceController.ts;
- api/src/application/use-cases/parseVoiceAlbaran.ts;
- api/src/application/use-cases/parseVoiceAlbaranAudio.ts;
- api/src/application/use-cases/normalizeVoiceTranscript.ts;
- api/src/infrastructure/services/VoiceAlbaranParserFactory.ts;
- api/src/infrastructure/services/voicePrompt.ts;
- api/src/config/env.ts.

El prompt es de extracción estructurada. Su fuente de verdad vive en el código y no se
duplica en esta documentación.

## Frontend

Las piezas principales son:

- web/src/components/VoiceAlbaranButton.tsx;
- web/src/features/voice/voiceAlbaran.ts;
- web/src/pages/DeliveryNotesPage.tsx.

El adaptador convierte el resultado de la API al estado del formulario, pero no calcula
el precio final ni guarda el albarán.

## Proveedores y configuración

El parser admite Ollama y proveedores compatibles con OpenAI. La transcripción admite
Gemini, OpenAI y Ollama.

Variables relevantes:

- VOICE_PARSER_PROVIDER;
- VOICE_PARSER_BASE_URL;
- VOICE_PARSER_MODEL;
- VOICE_PARSER_API_KEY;
- VOICE_PARSER_TIMEOUT_MS;
- VOICE_TRANSCRIBER_PROVIDER;
- VOICE_TRANSCRIBER_BASE_URL;
- VOICE_TRANSCRIBER_MODEL;
- VOICE_TRANSCRIBER_API_KEY;
- VOICE_TRANSCRIBER_TIMEOUT_MS;
- VOICE_TRANSCRIBER_LANGUAGE.

Los valores se validan al arrancar. Las claves reales permanecen fuera del repositorio.

## Privacidad y seguridad

- El audio se mantiene en memoria durante la petición.
- Este flujo no guarda audio en PostgreSQL, almacenamiento de objetos ni disco.
- El proveedor configurado recibe el audio necesario para transcribirlo.
- El transcript se trata como datos y no puede ordenar acciones al backend.
- Los errores no muestran stack traces ni respuestas crudas completas.
- Los logs no contienen claves, cookies, audio ni transcripciones completas.
- Los precios y la escritura final quedan fuera del parser.

## Errores

- Navegador sin soporte: se mantiene el formulario manual.
- Permiso de micrófono denegado: mensaje accionable sin bloquear.
- Audio no válido o demasiado grande: rechazo antes del proveedor.
- Transcripción fallida: el formulario no cambia.
- Respuesta estructurada inválida: error de validación.
- Cliente o pieza ambiguos: advertencia y revisión manual.

## Pruebas mínimas

### API

- validación del esquema;
- normalización de transcript;
- selección de proveedor;
- límite y tipo de audio;
- parseo correcto y respuesta inválida;
- cliente y medidas ambiguas;
- errores sanitizados.

### Web

- soporte y permiso de grabación;
- mapeo al formulario;
- resolución de cliente y piezas;
- advertencias por datos incompletos;
- conservación del flujo manual;
- ausencia de creación automática.

## Criterios de aceptación

- Se puede dictar un albarán corto en español desde un navegador compatible.
- El resultado pre-rellena cliente, notas e items sin guardar nada.
- La persona usuaria puede revisar y corregir todos los campos.
- El precio se calcula mediante la API.
- Un fallo de voz no bloquea la captura manual.
- El audio no queda persistido por este flujo.
- Ninguna escritura ocurre sin la confirmación normal del formulario.
