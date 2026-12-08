# Especificación de seguridad

Esta especificación define los controles de seguridad vigentes para la API, la web y
las integraciones de Epoxiron.

## Principios

- Denegar por defecto.
- Validar todas las entradas en la API.
- Mantener los secretos fuera del código y de la documentación.
- Aplicar el mínimo privilegio a personas, servicios y claves.
- No revelar detalles internos en respuestas o logs.
- Exigir confirmación humana antes de operaciones irreversibles.

## Autenticación

La demo local usa una cuenta privada de correo y contraseña. La API verifica
la contraseña contra un hash con sal y emite una sesión de duración limitada.

Las rutas protegidas bajo `/api/*` requieren un token de sesión Bearer.
El inicio de sesión es la excepción registrada de acceso invitado en la demo.

## Autorización de escrituras

El futuro agente de taller debe respetar este orden para las escrituras:

1. consultar los datos necesarios;
2. preparar una propuesta completa;
3. mostrarla a la persona usuaria;
4. recibir una confirmación explícita posterior;
5. aprobar una única operación;
6. escribir una sola vez;
7. verificar el resultado mediante lectura.

Cambiar cliente, líneas, cantidades, precios o estado invalida la confirmación anterior.

## Validación de entrada

- Los esquemas Zod validan parámetros, cuerpos y respuestas estructuradas.
- Los identificadores se comprueban antes de consultar persistencia.
- La lógica de precios ignora cualquier total calculado por el cliente.
- Los archivos y audios tienen límites de tipo y tamaño.
- Los textos procedentes de modelos se tratan como datos, no como instrucciones.
- Los valores externos se normalizan antes de entrar en el dominio.

## Protección frente a abuso

El login y las rutas sensibles disponen de límites de frecuencia configurables. La
política debe:

- limitar intentos repetidos por origen;
- responder con un estado explícito al superar el umbral;
- permitir observación sin registrar credenciales ni datos personales.

## Errores y logs

Las respuestas públicas no incluyen trazas, consultas, credenciales ni mensajes crudos
de la base de datos. Los logs técnicos pueden incluir el tipo de operación y un código
de error, pero no:

- contraseñas, tokens, cookies o claves;
- datos fiscales completos;
- contenido íntegro de documentos;
- audio o transcripciones completas;
- payloads crudos de proveedores.

## Secretos y configuración

- Los valores reales viven en el gestor o archivo de entorno del despliegue.
- Los archivos de entorno no se versionan y tienen permisos restrictivos.
- Las claves se separan por servicio y finalidad.
- La rotación identifica previamente todos los consumidores.
- Los ejemplos usan marcadores como <DATABASE_SECRET>.
- Las variables públicas del frontend nunca contienen secretos.

## Dependencias

Antes de publicar una revisión se ejecuta la auditoría de dependencias de producción y
se revisan los avisos aplicables a la arquitectura real.

Epoxiron usa React Router como SPA. Las funciones de RSC, Framework Mode, SSR y acciones
de servidor permanecen fuera del alcance. Cualquier adopción de esas funciones exige
una revisión de seguridad específica antes del despliegue.

## Base de datos y migraciones

- Prisma es la única vía ordinaria de acceso desde la aplicación.
- La web y el servicio de dictado no reciben credenciales de PostgreSQL.
- Las migraciones se revisan y prueban antes de producción.
- Se verifica una copia de seguridad antes de cambios destructivos.
- No se corrigen fallos de interfaz mediante ediciones manuales de datos.

## Comprobaciones de release

- Lint, tests y build de API y web.
- Auditoría de dependencias aplicable.
- Login de una cuenta autorizada.
- Rechazo de una cuenta no autorizada.
- Límite de frecuencia en login y rutas sensibles.
- Errores sin detalles internos.
- Flujo de facturación con previsualización y confirmación.
- Descarga autenticada de documentos.

## Criterios de aceptación

- Ninguna ruta protegida queda accesible sin la credencial prevista.
- Los secretos no aparecen en Git, artefactos web, logs ni documentación.
- Las operaciones de agentes no escriben sin confirmación.
- Los precios y estados se validan en la API.
- Los avisos de dependencias se resuelven o se justifican según la arquitectura activa.
- Las copias de seguridad y la recuperación se verifican antes de cambios de datos.
