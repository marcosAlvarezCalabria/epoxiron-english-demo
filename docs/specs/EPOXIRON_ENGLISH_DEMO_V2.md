# EPOXIRON ENGLISH DEMO V2 — MASTER BRIEF

Este documento es la especificación vigente de la demo. Las fases 0 a 4 están cerradas y verificadas en local. El orden acordado continúa con el dictado con Google ADK, la ampliación del agente y la voz en tiempo real con ADK Live.

La fase 5 está implementada y probada localmente con grabación y respuestas ficticias. La verificación con el proveedor de Google queda pendiente de una clave exclusiva de la demo.

## 1. Punto de partida

Este proyecto usa el repositorio independiente existente `epoxiron-english-demo`. No crees otro repositorio ni otra carpeta.

El repositorio está destinado exclusivamente a Epoxiron English Demo V2.

Primero debes traer a este proyecto una copia limpia del estado actual del repositorio original de Epoxiron. Si no existe un origen configurado o no puedes identificarlo con certeza, detente y pídeme la URL o el acceso correcto. No adivines el repositorio.

Antes de modificar archivos, comprueba y muéstrame:

- repositorio de origen;
- rama de origen;
- último commit disponible;
- estado limpio de la copia;
- repositorio de destino;
- rama de trabajo propuesta;
- diferencias importantes entre la estructura actual y este brief.

No uses el proyecto demo anterior como fuente. Este documento contiene las decisiones que deben reconstruirse directamente sobre el código actualizado.

No modifiques el repositorio original, sus servicios, sus datos ni producción. No hagas push ni despliegues nada sin autorización expresa.

## 2. Objetivo del producto

Construir una demo independiente de Epoxiron para presentarla a personas y empresas de habla inglesa, especialmente en Irlanda.

La demo debe:

- conservar las funciones útiles del Epoxiron actual;
- ofrecer interfaz en inglés y español;
- usar inglés como idioma inicial;
- tener un diseño profesional, moderno y responsive;
- utilizar únicamente datos ficticios;
- disponer de una cuenta privada de demostración;
- permitir gestionar clientes, albaranes y facturas;
- incluir entrada por voz como ayuda para rellenar albaranes;
- preparar un agente nuevo con Google ADK;
- exigir confirmación explícita antes de cualquier escritura propuesta por el agente;
- estar completamente separada de producción.

Nombre del proyecto: `Epoxiron Demo English`.

No utilizar:

- `Epoxiron Demo Ireland`;
- nombres e identidades visuales de agentes del proyecto original;
- Telegram como interfaz del agente;
- datos, secretos o servicios de producción.

## 3. Stack y documentación

Mantén el código, los nombres técnicos y la documentación nueva preparados para una explicación profesional en inglés.

No llames MERN al stack mientras la base de datos sea PostgreSQL. Documenta explícitamente la decisión entre conservar PostgreSQL o adoptar MongoDB. PostgreSQL es la opción inicial por las relaciones entre clientes, albaranes, líneas y facturas; no lo cambies sin una decisión aprobada.

## 4. Aislamiento obligatorio

La demo debe tener:

- repositorio propio;
- base de datos propia;
- secretos propios;
- cuenta privada propia;
- datos ficticios;
- configuración propia;
- despliegue independiente;
- dominio o subdominio propio cuando llegue la fase de despliegue.

La demo no puede acceder a:

- base de datos de producción;
- clientes reales;
- albaranes reales;
- facturas reales;
- archivos reales;
- secretos reales;
- R2 real;
- correo real;
- agentes de producción;
- ningún servicio del Epoxiron original.

Durante el desarrollo local:

- limita web, API y PostgreSQL a interfaces y puertos propios;
- genera secretos exclusivos;
- valida que no se hereden variables de producción;
- desactiva integraciones externas por defecto;
- impide que el seed se ejecute contra una base no autorizada;
- crea un mecanismo reproducible para restaurar los datos ficticios iniciales.

No muestres credenciales en la interfaz.

## 5. Datos ficticios

Todos los datos visibles deben ser inventados y claramente seguros para una demo:

- empresa emisora;
- clientes;
- direcciones;
- teléfonos;
- correos;
- identificadores fiscales;
- tarifas;
- piezas especiales;
- albaranes;
- facturas;
- informes;
- archivos.

No copies datos reales desde el proyecto original.

Marca como ficticio cualquier contenido de demostración que pudiera confundirse con un caso real.

## 6. Stack y arquitectura

Mantén inicialmente el monorepo existente:

- `api/`: Node.js, TypeScript, Express y Prisma;
- `web/`: React, Vite, Tailwind y TypeScript;
- `deploy/`: infraestructura independiente;
- `docs/`: especificaciones, decisiones y material de presentación;
- `agent/`: servicio Python con Google ADK para la extracción del dictado en la fase 5. La fase 6 amplía el mismo servicio.

Usa TypeScript con `strict: true` en API y web.

Mantén arquitectura limpia por capas:

- dominio;
- casos de uso;
- controladores;
- rutas;
- schemas;
- repositorios;
- servicios de infraestructura.

No uses `any` salvo justificación escrita.

Las rutas bajo `/api/*` deben usar autenticación, salvo excepciones explícitas y documentadas.

La API Node.js es el único componente que puede acceder a PostgreSQL.

La interfaz nunca escribe directamente en la base de datos.

El futuro agente ADK nunca accede directamente a la base de datos.

## 7. Reglas de negocio no negociables

- La lógica de precios vive únicamente en la API.
- La interfaz puede mostrar previews, pero no decide el precio final.
- El agente no inventa precios.
- El agente no escribe directamente en la base de datos.
- El backend es el único puente entre la interfaz, el agente y los datos.
- Toda escritura propuesta por el agente exige confirmación explícita.
- La entrada por voz solo pre-rellena el formulario.
- La voz nunca crea automáticamente un albarán.
- Los albaranes nuevos se crean inicialmente como `DRAFT`.
- Cambiar un albarán a `PENDING` o `REVIEWED` requiere una acción separada.
- La facturación debe impedir duplicar los mismos albaranes.
- Las operaciones críticas deben ser idempotentes.
- Debe haber tests mínimos para toda lógica crítica.

## 8. Autenticación de la demo

La demo tendrá una cuenta privada preparada previamente.

Requisitos:

- registro público desactivado;
- acceso limitado a personal autorizado;
- credenciales entregadas personalmente por Marcos;
- credenciales nunca visibles en la web;
- sesión protegida;
- rutas privadas protegidas en web y API;
- posibilidad de conservar Google Sign-In si el código actual lo soporta de forma segura;
- acceso local de demostración permitido únicamente en el entorno aislado y nunca en producción.

No guardes un usuario de demostración en PostgreSQL si la arquitectura actual no lo necesita. Distingue claramente:

- usuario: persona que utiliza el software;
- cliente: empresa para la que se realiza el trabajo.

## 9. Internacionalización

La aplicación será bilingüe:

- inglés;
- español.

Reglas:

- inglés es el idioma inicial;
- selector visible `English / Español`;
- preferencia recordada;
- una sola implementación de páginas y componentes;
- textos gestionados mediante internacionalización;
- inglés como fallback;
- traducción de navegación, formularios, tablas, estados, validaciones, errores y estados vacíos;
- fechas, números y euros según el locale;
- agente, voz, confirmaciones y PDF respetan el idioma seleccionado;
- los datos escritos por el usuario no se traducen automáticamente;
- tests que detecten traducciones ausentes.

Terminología base:

- Albarán → Delivery note
- Cliente → Customer
- Factura → Invoice
- Borrador → Draft
- Pendiente → Pending
- Revisado → Reviewed
- Emitida → Issued
- Pagada → Paid
- Anulada → Cancelled
- Confirmar → Confirm
- Cancelar → Cancel

## 10. Diseño de interfaz

La demo no será solo una traducción del frontend original.

Dirección visual:

- navegación en azul petróleo;
- fondo de trabajo azul grisáceo claro;
- paneles blancos;
- ámbar para acciones principales;
- verde para estados revisados o correctos;
- rojo para errores;
- todo color de estado acompañado por texto;
- paneles planos con borde fino y redondeado moderado;
- sombras reservadas para controles flotantes;
- importes y contadores con números tabulares.

Layout:

- las mismas cinco áreas en rail izquierdo de escritorio y barra inferior móvil;
- idioma, calculadora y cierre de sesión disponibles en ambos tamaños;
- dashboard encabezado por fecha actual y acción de nuevo albarán;
- resumen del día, cola, progreso de revisión y controles de PDF;
- entrada manual siempre accesible;
- voz como opción, nunca como requisito;
- acciones de guardar borrador y marcar pendiente claramente separadas;
- foco de teclado visible;
- textos de estado y error legibles;
- diseño seguro en móvil para inglés y español;
- accesibilidad mediante teclado.

Revisa especialmente:

- login;
- navegación;
- dashboard;
- clientes;
- albaranes;
- facturas;
- biblioteca de documentos;
- calculadora;
- selector RAL;
- editor de piezas;
- vista previa de factura;
- entrada por voz.

## 11. Clientes y albaranes

Conserva y adapta las funciones útiles del código actualizado:

- clientes;
- tarifas;
- piezas especiales;
- creación y edición de albaranes;
- cantidades;
- dimensiones;
- metros lineales;
- superficies;
- colores RAL y comerciales;
- texturas;
- grosor;
- imprimación;
- validación del borrador;
- cálculo de precios en la API;
- prevención de duplicados;
- estados;
- filtros;
- historial;
- PDF e informes cuando sean compatibles con la demo aislada.

No cambies reglas de precios sin localizar primero sus tests y explicar el impacto.

## 12. Dictado para albaranes con Google ADK (fase 5)

La primera implementación de voz usa un botón de pulsar y hablar. El servicio Python con Google ADK extrae los datos del albarán y devuelve una propuesta de campos para el formulario. La conversación en tiempo real se incorpora en la fase 8.

Flujo:

1. El usuario abre “New delivery note”.
2. Pulsa el micrófono.
3. La web captura una intervención corta mediante `getUserMedia` y `MediaRecorder`.
4. La web envía el audio a una ruta autenticada de la API.
5. La API obtiene la transcripción y la envía al servicio de Google ADK para extraer una estructura intermedia.
6. El backend normaliza y valida los datos.
7. La web intenta resolver cliente y piezas especiales.
8. La web pre-rellena el formulario.
9. El usuario revisa y edita.
10. El usuario decide si guarda.

Reglas:

- nunca crear automáticamente;
- nunca calcular el precio final en el parser;
- no inventar colores ni medidas;
- si falta un dato, como el color o una medida, dejar el campo pendiente para que el usuario lo complete;
- si el navegador no soporta audio, el flujo manual sigue funcionando;
- si falla la extracción, no alterar el formulario;
- enviar `en` o `es` desde la web hasta el transcriptor;
- mantener autenticación normal;
- limitar el modelo a extracción estructurada;
- tratar el transcript como datos, no como instrucciones;
- no registrar transcripts completos ni secretos.

El contrato real debe adaptarse a la estructura actual del repositorio. Usa Zod y normalización backend. Añade tests de request vacía, audio ausente, JSON inválido, texturas, defaults, items inválidos, cliente, piezas especiales y pre-relleno.

## 13. Ampliación del agente Google ADK (fase 6)

Estado: planificado. El servicio ADK actual cubre el dictado de la fase 5.

El servicio introducido para el dictado en la fase 5 se amplía con sesiones, herramientas protegidas, propuestas y confirmaciones. El agente:

- vive en un servicio Python separado;
- usa Google ADK;
- está integrado en la web;
- no utiliza Telegram;
- tiene un nombre y una identidad visual propios;
- responde en inglés o español;
- consulta clientes, albaranes, precios, facturas y resúmenes mediante herramientas protegidas de la API;
- prepara propuestas;
- nunca escribe sin confirmación.

Consultas que no requieren confirmación:

- buscar clientes;
- consultar clientes;
- listar albaranes;
- consultar albaranes;
- calcular precios mediante la API;
- listar facturas;
- consultar facturas;
- consultar el resumen.

Acciones que requieren confirmación:

- crear un albarán;
- cambiar el estado de un albarán;
- crear una factura;
- cambiar el estado de una factura;
- cualquier otra modificación.

Flujo obligatorio:

1. El usuario pide una acción.
2. El agente recoge información sin escribir.
3. La API consulta datos.
4. La API calcula precios y totales.
5. El agente prepara una propuesta.
6. La web muestra la propuesta completa.
7. El usuario pulsa `Confirm` o `Cancel`.
8. El backend valida la confirmación.
9. El backend ejecuta una única acción.
10. El agente vuelve a leer el resultado.
11. La web muestra el resultado verificado.

Una frase como `yes`, `sí`, `ok` o `do it` no es una confirmación suficiente.

Cada confirmación:

- pertenece al usuario y sesión;
- queda ligada al contenido exacto;
- caduca;
- no puede reutilizarse;
- autoriza una sola escritura;
- queda invalidada si cambia la propuesta;
- usa idempotencia;
- termina con una lectura de verificación.

## 14. Voz en tiempo real del agente (fase 8)

Esta fase añade conversación en tiempo real con ADK Live al servicio de Google ADK de las fases anteriores.

Decisión futura:

- push-to-talk;
- streaming de audio;
- transcripción progresiva;
- Google ADK Live mediante WebSocket bidireccional;
- respuesta de voz por fragmentos;
- estados visuales inmediatos;
- fallback completo a texto;
- ninguna escritura si se pierde la conexión.

Estados:

- `listening`
- `transcribing`
- `thinking`
- `speaking`
- `awaiting_confirmation`
- `success`
- `error`

Mide latencia desde Irlanda y prueba inglés, español, conexiones lentas, interrupciones y reconexión.

## 15. Facturación propia (fase 4)

La fase 4 completa el circuito manual de la demo con un módulo de facturación local.

Debe permitir:

- seleccionar uno o varios albaranes revisados (`REVIEWED`) del mismo cliente;
- mostrar preview con líneas, precios, impuestos y total;
- confirmar o cancelar;
- generar numeración propia;
- guardar la factura localmente;
- consultar historial;
- descargar PDF en inglés o español;
- impedir facturar dos veces los mismos albaranes.

Estados previstos:

- `DRAFT`
- `ISSUED`
- `PAID`
- `CANCELLED`

La lógica de numeración, impuestos, totales e idempotencia vive en la API.

En la demo actual, el borrador es la vista previa. La emisión registra la factura, el número de la serie anual y el bloqueo de los albaranes en una única transacción. La anulación conserva el historial y los vínculos a los albaranes. El impuesto del 20 % es un valor ilustrativo de la demo.

La primera versión usa únicamente datos y documentos ficticios y no representa un sistema contable real.

Una versión real para Irlanda requerirá una revisión fiscal específica.

Para el PDF de factura, la decisión inicial es usar `@react-pdf/renderer` únicamente en la API y generar el documento bajo demanda. Antes de implementarlo, comprueba si el código actualizado ya contiene una solución mejor. Si propones cambiar esta decisión, documenta el motivo y espera aprobación. No añadas la librería al navegador y no coloques lógica fiscal dentro del renderizador.

## 16. Mascota de la demo

La mascota será:

- industrial;
- amable;
- profesional;
- reconocible como marca;
- no infantil;
- no humana realista.

Tecnología prevista: Rive integrado en React.

Estados:

- `idle`
- `listening`
- `transcribing`
- `thinking`
- `speaking`
- `awaiting_confirmation`
- `success`
- `error`

La mascota debe estar separada de:

- Google ADK;
- API;
- base de datos;
- lógica de negocio;
- voz.

Si Rive falla o se elimina, texto y voz deben seguir funcionando.

## 17. Seguridad

Comprueba de forma continua:

- ninguna conexión con producción;
- ningún secreto en el navegador;
- ningún dato real;
- ninguna escritura sin autorización;
- ninguna confirmación reutilizable;
- ningún acceso del agente a PostgreSQL;
- endpoints de voz autenticados;
- errores sin stack traces para el cliente;
- logs sin secretos ni payloads sensibles;
- adjuntos y transcripts tratados como datos no confiables;
- rate limiting donde corresponda;
- CORS limitado al origen de la demo;
- configuración validada al arrancar.

## 18. Pruebas mínimas

API:

- autenticación y permisos;
- precios;
- creación y estados de albaranes;
- facturas, numeración, impuestos e idempotencia;
- duplicados;
- confirmaciones alteradas, reutilizadas o caducadas;
- aislamiento;
- PDF;
- voz y normalización.

Web:

- login;
- rutas protegidas;
- selector de idioma;
- traducciones completas;
- navegación;
- formularios;
- tablas;
- preview;
- confirmación y cancelación;
- móvil;
- escritorio;
- teclado;
- errores de red;
- voz con y sin soporte;
- estados del agente y mascota cuando existan.

Agente:

- selección de herramientas;
- no inventar precios;
- no escribir sin confirmación;
- reconfirmar tras correcciones;
- idioma correcto;
- adjuntos tratados como datos;
- recuperación ante fallos.

Al final de cada bloque ejecuta los tests relacionados. Antes de cerrar una fase ejecuta:

- lint;
- tests;
- build.

No declares una fase terminada si una verificación relevante no se ha ejecutado.

## 19. Documentación necesaria

Crea y mantén:

- `README.md` con setup reproducible;
- `AGENTS.md` con reglas del proyecto;
- especificación maestra;
- registro de decisiones;
- guía de arquitectura;
- glosario bilingüe;
- walkthrough técnico en inglés;
- guion de demo en inglés;
- pitch comercial en inglés;
- preguntas frecuentes de entrevista;
- instrucciones de despliegue;
- rollback;
- limitaciones conocidas.

Distingue siempre:

- implementado;
- probado;
- preparado;
- pendiente;
- desplegado.

## 20. Fases de trabajo

Fase 0 — Auditoría del código actualizado:
- inspeccionar arquitectura, ramas, tests y configuración;
- comprobar qué funciones ya existen;
- detectar conflictos con este brief;
- proponer un plan;
- no modificar archivos todavía.

Fase 1 — Aislamiento:
- configuración independiente;
- base propia;
- secretos propios;
- integraciones reales desactivadas;
- datos ficticios;
- cuenta privada;
- reset reproducible.

Fase 2 — Internacionalización:
- inglés y español;
- inglés inicial;
- selector;
- locales;
- traducciones;
- tests.

Fase 3 — Rediseño:
- identidad visual;
- navegación;
- dashboard;
- formularios;
- tablas;
- móvil;
- accesibilidad.

Fase 4 — Facturación propia (§15):
- módulo de facturación local;
- selección de albaranes revisados del mismo cliente;
- vista previa con líneas, precios, impuestos y total;
- confirmación o cancelación de la emisión;
- numeración propia, persistencia, historial y estados;
- idempotencia y protección contra la facturación duplicada;
- descarga de PDF en inglés o español.

Fase 5 — Dictado para albaranes con Google ADK (§12):
- captura de una intervención corta mediante pulsar y hablar;
- transcripción y extracción estructurada con el servicio Python de Google ADK;
- pre-relleno del formulario y campos pendientes cuando falten datos;
- revisión y guardado explícito por el usuario;
- pruebas en inglés y español y alternativa de entrada manual.

Fase 6 — Ampliación del agente Google ADK (§13):
- ampliar el servicio Python de la fase 5;
- herramientas;
- sesiones;
- propuestas;
- confirmaciones;
- evaluaciones.

Fase 7 — Mascota Rive:
- diseño;
- estados;
- integración desacoplada.

Fase 8 — Voz en tiempo real (§14):
- ADK Live;
- streaming;
- latencia;
- reconexión;
- fallback.

Fase 9 — Despliegue:
- servidor independiente;
- HTTPS;
- base y secretos propios;
- migraciones;
- datos ficticios;
- cuenta privada;
- pruebas externas;
- observabilidad;
- rollback.

## 21. Fuera de alcance inicial

- datos reales;
- contabilidad real;
- registro público;
- Telegram;
- escrituras automáticas;
- creación automática desde voz;
- avatar humano realista;
- conexión con producción.

## 22. Método de trabajo obligatorio

Para la auditoría inicial, empieza únicamente con la fase 0.

Durante esa auditoría, trabaja en solo lectura.

Primero entrégame:

1. evidencia del repositorio y commit de origen;
2. mapa de la arquitectura actual;
3. funciones existentes que podemos conservar;
4. diferencias con este brief;
5. riesgos;
6. propuesta de fases;
7. archivos que tocaría la primera fase;
8. pruebas que ejecutarías;
9. decisiones que necesitan mi aprobación.

Espera mi aprobación antes de implementar.

Cuando se apruebe una fase:

- trabaja solo en este repositorio;
- realiza cambios pequeños;
- explica cada paso;
- no copies código antiguo;
- no uses datos reales;
- no publiques;
- no despliegues;
- no hagas push sin permiso;
- conserva un rollback claro;
- documenta el resultado y lo pendiente.
