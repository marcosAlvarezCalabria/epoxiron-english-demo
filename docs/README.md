# Documentación de Epoxiron

Esta carpeta contiene la documentación vigente del proyecto. Está organizada para que
una persona que no conozca Epoxiron pueda entender el producto, su arquitectura y sus
reglas operativas sin consultar documentos auxiliares.

## Visión general

- [Arquitectura](current/ARCHITECTURE.md): componentes, flujos y límites del sistema.
- [Despliegue](current/DEPLOYMENT.md): flujo de publicación desde GitHub hasta el VPS.
- [Operación](current/OPERATIONS.md): comprobaciones, copias de seguridad y recuperación.

## Especificaciones funcionales

- [Epoxiron English Demo V2: especificación vigente y plan por fases](specs/EPOXIRON_ENGLISH_DEMO_V2.md)
- [Facturación local](specs/FACTURACION_LOCAL.md)
- [Captura y revisión previa](specs/CAPTURA_Y_PREFACTURA.md)
- [Seguridad](specs/SEGURIDAD.md)
- [Entrada por voz](specs/VOZ_ALBARAN.md)

## Cómo mantener esta documentación

- Cada tema tiene un único documento canónico.
- Las reglas de negocio se describen junto con sus límites y criterios de aceptación.
- Los valores propios de cada entorno permanecen fuera del repositorio.
- Un cambio funcional debe actualizar código, pruebas y documentación en el mismo flujo.
- Si la documentación y el código difieren, se comprueba el comportamiento real y se
  actualiza el documento canónico.

## Valores de ejemplo

Los nombres, identificadores y datos usados en ejemplos son ficticios. Los valores
operativos se representan con marcadores como <VPS_HOST>, <API_DOMAIN>,
<AUTHORIZED_EMAIL> o <DATABASE_SECRET>.
