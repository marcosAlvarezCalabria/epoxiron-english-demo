# Arquitectura de Epoxiron

Epoxiron es una aplicación para gestionar clientes, albaranes, cálculo de precios y
facturación. El repositorio reúne la interfaz web, la API, las integraciones y la
infraestructura necesaria para ejecutarlas.

## Componentes principales

### Web

La aplicación de web/ está construida con React, Vite y Tailwind. Presenta los
formularios, las listas y las vistas de revisión. Solicita a la API los precios para las vistas previas y envía a la API los cambios confirmados.

### API

La aplicación de api/ usa Node.js, TypeScript, Express, Prisma y PostgreSQL. Es la
fuente de verdad para:

- validación de entradas;
- reglas de negocio y cálculo de precios;
- autenticación y autorización;
- persistencia;
- facturación;
- transcripción y normalización de la entrada por voz.

La API se organiza por capas:

1. domain/: entidades, reglas y puertos;
2. application/use-cases/: casos de uso;
3. controllers/, routes/ y schemas/: entrada HTTP;
4. infrastructure/: repositorios y adaptadores externos.

### Base de datos

Prisma define el modelo persistente y PostgreSQL almacena los datos de negocio. Los
cambios de esquema se realizan mediante migraciones revisadas. Volver a una versión
anterior de la aplicación no revierte automáticamente una migración.

La tabla de sesiones del bot retirado se conserva por compatibilidad con
las migraciones aplicadas. El cliente de Prisma la excluye y el reset de la
demo la deja intacta.

### Facturación local

La API emite facturas de demostración en PostgreSQL. Reutiliza un mismo cálculo
para la vista previa y la emisión confirmada. La transacción asigna el número,
guarda la factura y bloquea los albaranes vinculados.

### Dictado con Google ADK

La web envía audio a la API, que lo transcribe y envía el texto al servicio
Python local de Google ADK. La API valida los datos devueltos y la web
los usa para pre-rellenar el formulario. La persona usuaria revisa y guarda
el albarán mediante el flujo habitual.

El agente de taller para consultas y propuestas corresponde a la fase 6
de la [spec de la demo](../specs/EPOXIRON_ENGLISH_DEMO_V2.md#13-ampliación-del-agente-google-adk-fase-6).

## Flujos principales

### Crear un albarán

1. La web recoge los datos manualmente o mediante voz.
2. La API valida cada línea y calcula los precios.
3. La persona usuaria revisa el formulario.
4. La API crea el albarán y lo persiste.

### Emitir una factura

1. Se seleccionan albaranes elegibles del mismo cliente.
2. La API genera una previsualización autoritativa.
3. La persona usuaria revisa líneas, impuestos y totales.
4. La API valida el token de previsualización.
5. PostgreSQL guarda la factura y marca los albaranes como facturados en una transacción.
6. La API ofrece el PDF en inglés y español.

## Reglas no negociables

- La lógica de precios vive solo en la API.
- El dictado solo pre-rellena el formulario.
- Las escrituras requieren confirmación explícita de la persona usuaria.
- Las rutas bajo /api/* requieren autenticación, salvo excepciones registradas.
- TypeScript se mantiene en modo estricto.
- La lógica crítica debe tener pruebas automatizadas.

## Mapa del repositorio

- api/: backend, dominio, persistencia e integraciones.
- web/: interfaz de usuario.
- agent/: servicio Python de extracción con Google ADK.
- deploy/: contenedores y configuración de despliegue.
- docs/current/: arquitectura y operación.
- docs/specs/: contratos funcionales vigentes.
