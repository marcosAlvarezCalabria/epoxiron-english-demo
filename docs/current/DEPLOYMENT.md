# Despliegue

El despliegue de Epoxiron sigue un flujo GitHub-first. El VPS ejecuta revisiones
aprobadas; no se utiliza como entorno de desarrollo.

## Flujo de cambios

1. Preparar el cambio en local o en un entorno aislado.
2. Ejecutar las comprobaciones proporcionales al cambio.
3. Crear el commit y publicarlo en GitHub.
4. Revisar la revisión exacta que se quiere desplegar.
5. Actualizar el checkout del VPS mediante acceso de solo lectura.
6. Construir o actualizar únicamente los servicios afectados.
7. Verificar el artefacto activo y el flujo funcional.

En producción no se edita código, no se crean commits y no se hace push.

## Acceso del VPS a GitHub

El VPS usa una deploy key exclusiva del repositorio y de solo lectura. Permite fetch y
pull, pero no permite publicar cambios. La clave privada permanece en el servidor y la
clave pública se registra en el repositorio.

## Servicios

La infraestructura activa se define con Docker Compose y separa:

- API de Epoxiron;
- PostgreSQL;
- proxy o terminación TLS del entorno.

Los nombres, rutas y dominios concretos pertenecen a la configuración del entorno y no
se documentan con valores reales.

## Configuración

- Los secretos no se guardan en Git.
- Los archivos de entorno tienen permisos restrictivos.
- Los ejemplos contienen nombres de variables, nunca credenciales.
- Las variables de Vite se resuelven durante el build.
- La configuración efectiva se comprueba dentro del servicio que la consume.

Marcadores usados en procedimientos:

- <VPS_HOST>: servidor de producción;
- <API_DOMAIN>: dominio público de la API;
- <DATABASE_SECRET>: credencial de base de datos;
- <AUTHORIZED_EMAIL>: cuenta autorizada;
- <DEPLOYMENT_ID>: identificador del despliegue.

## Revisión antes de desplegar

- La rama y el commit son los esperados.
- El árbol de trabajo no contiene cambios ajenos.
- La imagen o artefacto procede de esa revisión.
- Las migraciones son compatibles y tienen una copia de seguridad.
- Existe una versión anterior recuperable.
- La configuración de destino está disponible.
- Los tests, lint y builds necesarios están en verde.

## Actualización del VPS

La actualización se realiza siempre con avance directo desde la rama aprobada. Antes de
reconstruir se comprueba qué servicios cambian. Después se registran:

- revisión de origen;
- imagen o artefacto construido;
- servicios actualizados;
- migraciones ejecutadas;
- comprobaciones funcionales;
- opción de recuperación.

Un pull correcto no demuestra que producción se haya actualizado. También hay que
verificar la imagen activa y el comportamiento servido.

## Verificación posterior

- Contenedores y healthchecks estables.
- API accesible mediante <API_DOMAIN>.
- Inicio de sesión y autorización.
- Carga de recursos web, CORS y TLS.
- Flujo funcional afectado por el cambio.
- Logs sin errores nuevos.
- Revisión activa coincidente con el registro del despliegue.

## Recuperación

La recuperación usa una imagen o artefacto conocido y compatible con los datos actuales.
Si hubo una migración, se evalúa por separado la compatibilidad de datos. No se eliminan
volúmenes ni copias de seguridad durante una actualización ordinaria.
