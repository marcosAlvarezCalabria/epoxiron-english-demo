# Epoxiron Demo English

Demo local bilingüe de un taller de pintura industrial. El flujo empieza en
clientes y tarifas, sigue con la revisión de albaranes y termina con la
emisión de una factura local y su PDF. El acceso es privado y los datos de
ejemplo son ficticios.

Google ADK se usa actualmente para extraer los datos del dictado y rellenar
el formulario. El agente de taller que consultará datos y preparará propuestas
está previsto en la [fase 6](docs/specs/EPOXIRON_ENGLISH_DEMO_V2.md#13-ampliación-del-agente-google-adk-fase-6).

## Estructura

- api/: Node.js, TypeScript, Express, Prisma y PostgreSQL.
- web/: React, Vite y Tailwind.
- agent/: servicio Python de dictado con Google ADK.
- deploy/: contenedores e infraestructura.
- docs/: arquitectura, operación y especificaciones funcionales.

La documentación canónica comienza en [docs/README.md](docs/README.md).

## Reglas de arquitectura

- La lógica de precios vive exclusivamente en la API.
- La web lee y escribe a través de la API.
- La entrada por voz solo pre-rellena el formulario.
- Las escrituras requieren revisión y confirmación de la persona usuaria.

## Requisitos

- Node.js
- pnpm
- Docker

## Local demo checks

```sh
pnpm install --frozen-lockfile
pnpm --dir api prisma:generate
pnpm lint
pnpm test
pnpm build
```

The HTTP tests use loopback sockets. Prisma Client generation and TypeScript
compilation do not require a database.

## Local demo database

With Docker running and dependencies installed, run:

```sh
pnpm --dir api demo:db:setup
```

This generates independent credentials in the ignored `api/.env.demo.local`
file, starts the dedicated PostgreSQL container, applies committed migrations
and loads the fictional dataset. Subsequent runs reuse the local credentials
and the persistent Docker volume. The application connects as a non-superuser.
Stop the container with `pnpm --dir api demo:db:stop`. The volume survives a
stop and is reused by setup.

The web development server and preview bind to `127.0.0.1:15173`. The API
binds to `127.0.0.1:13001` and allows only the demo web origin. The API reads
`api/.env.demo.local` when run from the API package directory and accepts only
the dedicated PostgreSQL login and database on `127.0.0.1:15432`. The example
file shows the required formats. The database password and session signing key
must be generated independently and kept out of Git.

Use `pnpm --dir api prisma:migrate` to apply committed migrations separately
and `pnpm --dir api prisma:seed` to refill missing fictional records. Both
commands check the configured destination and verify the database, role and
schema. The seed preserves existing edits.

Run `pnpm --dir api prisma:seed` to populate the delivery-note queue. The eleven
fictional notes are numbered `DEMO-001` to `DEMO-011` and cover six fictional
customers. Use `DEMO-008` and `DEMO-011` to preview a combined invoice for
Bramblequay Railworks, and `DEMO-006` to practise reviewing a pending note.
Rerunning the seed refreshes
dates on untouched examples so today's queue has data. Existing lines, user
edits and invoiced notes are preserved. Invoices are created through the
confirmed invoice flow.

To erase the local demo's business records and restore the fictional dataset, run
`pnpm --dir api demo:db:reset --confirm=epoxiron_demo`. This clears changes to
customers, delivery notes and other business records in that local database.
The operation preserves credentials, migrations and the Docker volume.

## Start the local demo

With Docker Desktop running and dependencies installed, run
`pnpm run demo:start` from the repository root. It prepares the private account,
starts PostgreSQL, applies pending demo migrations and starts any missing app
servers. On first setup it loads the fictional dataset. Subsequent starts reuse
the database without reseeding it. If the command starts the API or web server,
keep its terminal open while using the demo.

Open `http://127.0.0.1:15173/login` and use the credentials saved in
`api/.env.demo.credentials.local`. Move the password into your password manager
and remove that file when it is no longer needed. The API reads only the separate
salted password hash file. Both files are ignored by Git. The private account
has a one-hour session and the login route applies rate limits.

Remote report automation is disabled in the demo.

## Interface languages

The demo opens in English. Use the language selector on the sign-in screen or
in the application header to switch to Spanish. The browser remembers the
choice. Dates, numbers and euros use Irish English or Spanish formatting.
Customer names, descriptions and job notes are kept as entered.

The browser sends the selected language to the API for dictation and invoices.
Downloaded invoices use that language for document labels, dates and amounts.

## Local invoicing demo

Apply the demo database migrations with `pnpm --dir api prisma:migrate` if
the database was set up before Phase 4. In Delivery notes, select one or
more reviewed notes for the same customer. Choose **Review invoice**, review
the amounts and confirm **Issue invoice**. The invoice appears in **Invoices**
and can be downloaded as a PDF in the selected interface language.

The API assigns a yearly demo number and saves the invoice and delivery note
locks in one PostgreSQL transaction. Retrying the same selection with a valid
confirmation returns the original invoice. Use the invoice history to mark an
issued invoice paid or cancelled. Cancellation retains its delivery note links.
The 20% example rate is fictional. Billing and PDF generation are local.

## Local dictation with Google ADK

Dictation is optional. The manual form works with the voice configuration absent.
To enable it, copy [the voice configuration example](agent/voice.env.example) to
`api/.env.demo.voice.local`. Fill in a Gemini API key dedicated to the demo and
a random 64-character hexadecimal token for the local bridge. Both processes read
this ignored file. Use fictional data in recordings and typed dictation.

In PowerShell, from the project root:

```powershell
python -m venv agent/.venv
& 'agent/.venv/Scripts/python.exe' -m pip install -r agent/requirements.txt
& 'agent/.venv/Scripts/python.exe' -m agent.dictation
```

Keep the Python process running and restart the API so it reads the voice
configuration. Use **Press to talk** in **New delivery note**. Finish the recording
to see the transcript and the proposal. Pick **Add to the form**, review the
highlighted missing details and explicitly save the draft when ready.

The authenticated Node API transcribes clips in the selected language. It sends
the transcript to the token-protected Python service on loopback. Google ADK
extracts structured fields in a disposable in-memory session. The API validates
the response and matches colour and measurement evidence to the transcript.
Customer and special piece matching happens in the browser against demo records.
Prices and persistence remain in the API. The default provider is Gemini
3.5 Flash-Lite, which supports audio input and structured responses.
[Gemini model documentation](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)

Run the Python tests with
`& 'agent/.venv/Scripts/python.exe' -m unittest agent.test_dictation -v`.
The tests exercise the real ADK runner using a fixture model.

## Comprobaciones

Antes de proponer un cambio:

       pnpm --dir api lint
       pnpm --dir api test
       pnpm --dir api build
       pnpm --dir web lint
       pnpm --dir web test
       pnpm --dir web build

Las comprobaciones pueden limitarse al área modificada durante el desarrollo, pero una
publicación debe cubrir todos los flujos afectados.

## Flujo de cambios

El VPS es un entorno de ejecución, no de desarrollo:

1. desarrollar y probar en local o en un entorno aislado;
2. crear el commit y publicarlo en GitHub;
3. revisar la revisión candidata;
4. actualizar el VPS con acceso de solo lectura;
5. construir o desplegar los servicios afectados;
6. comprobar el artefacto activo y el comportamiento público.

No se edita código, se crean commits ni se hace push desde producción. La guía completa
está en [docs/current/DEPLOYMENT.md](docs/current/DEPLOYMENT.md).

## Documentación

- [Arquitectura](docs/current/ARCHITECTURE.md)
- [Despliegue](docs/current/DEPLOYMENT.md)
- [Operación](docs/current/OPERATIONS.md)
- [Facturación local](docs/specs/FACTURACION_LOCAL.md)
- [Captura y revisión previa](docs/specs/CAPTURA_Y_PREFACTURA.md)
- [Seguridad](docs/specs/SEGURIDAD.md)
- [Entrada por voz](docs/specs/VOZ_ALBARAN.md)
