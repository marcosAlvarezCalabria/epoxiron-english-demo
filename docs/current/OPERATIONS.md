# Operación y recuperación

Esta guía reúne las comprobaciones ordinarias para mantener Epoxiron disponible y
recuperable. Los comandos exactos dependen del entorno y se ejecutan sin imprimir
secretos.

## Comprobación habitual

- Rama y revisión esperadas en GitHub y en el checkout del VPS.
- Árbol rastreado limpio en producción.
- Estado, salud y reinicios de los contenedores.
- Disponibilidad de API, base de datos e integraciones.
- Uso de disco y crecimiento de logs.
- Estado de volúmenes y copias de seguridad.
- Permisos restrictivos en archivos de entorno y claves.
- Certificados y conectividad externa.

## Logs

Los logs deben identificar el servicio, la operación y el resultado sin incluir:

- tokens, contraseñas o cookies;
- datos fiscales completos;
- contenido íntegro de documentos;
- audio o transcripciones completas;
- respuestas crudas de proveedores externos.

Los errores expuestos a la interfaz son accionables, pero no revelan detalles internos.

## Copias de seguridad

Antes de una migración o cambio con impacto en datos se comprueba:

1. fecha y alcance de la copia;
2. ubicación independiente del servicio activo;
3. tamaño y finalización correcta;
4. procedimiento de restauración;
5. compatibilidad con la revisión de aplicación que se usaría para recuperar.

Una copia no se considera válida solo por existir: debe poder verificarse y restaurarse.

## Cambios de aplicación

- Preparar una revisión aislada.
- Ejecutar tests proporcionales.
- Confirmar la configuración de destino.
- Actualizar solo los servicios afectados.
- Verificar el flujo funcional, no solo el healthcheck.
- Conservar una recuperación compatible.

## Incidencias

1. Identificar el servicio y el flujo afectados.
2. Separar síntoma, causa demostrada e hipótesis.
3. Comprobar la revisión y el artefacto activos.
4. Evitar reinicios o despliegues en cadena sin evidencia.
5. Aplicar la corrección mínima o recuperar una versión conocida.
6. Verificar el servicio y registrar la prevención necesaria en la documentación vigente.

## Retención

Stashes, imágenes, contenedores, releases y copias se revisan de forma individual. No se
realizan limpiezas generales mientras no exista una política de retención y una copia de
seguridad adecuada.

## Límites

- No se modifican datos directamente en PostgreSQL para resolver un fallo de interfaz.
- No se desactivan controles de autenticación para facilitar una prueba.
- No se rotan credenciales sin identificar primero todos sus consumidores.
- No se considera completado un despliegue hasta comprobar el servicio público.
