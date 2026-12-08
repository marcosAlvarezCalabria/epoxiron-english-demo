# Epoxiron Agent Instructions

## Project

Monorepo con:

- `api/`: Node.js + TypeScript + Express + Prisma
- `web/`: React + Vite + Tailwind
- `deploy/`: infraestructura y operacion
- `docs/`: specs y documentacion auxiliar

## Business Rules

- La logica de precios vive solo en la API.
- Las escrituras requieren confirmacion explicita del usuario.
- La entrada por voz solo pre-rellena el formulario; no crea albaranes automaticamente.
- El futuro agente de taller solo podra crear despues de mostrar una propuesta y recibir confirmacion explicita a traves de la API.
- La UI y el servicio de dictado no acceden directamente a PostgreSQL.

## Conventions

- TypeScript `strict: true` en API y web.
- Arquitectura limpia por capas.
- Sin `any` salvo justificacion explicita.
- Tests minimos para logica critica.
- Las rutas bajo `/api/*` usan `authMiddleware`, salvo excepciones registradas de forma explicita.

## Current Structure

### API

- `api/src/application/use-cases/`
- `api/src/domain/`
- `api/src/infrastructure/repositories/`
- `api/src/infrastructure/services/`
- `api/src/routes/`
- `api/src/controllers/`
- `api/src/schemas/`
- `api/src/config/env.ts`

### Voice Flow

- `api/src/routes/voice.routes.ts`
- `api/src/controllers/VoiceController.ts`
- `api/src/application/use-cases/parseVoiceAlbaran.ts`
- `api/src/application/use-cases/parseVoiceAlbaranAudio.ts`
- `api/src/infrastructure/services/VoiceAlbaranParserFactory.ts`
- `web/src/components/VoiceAlbaranButton.tsx`
- `web/src/features/voice/voiceAlbaran.ts`
- `web/src/pages/DeliveryNotesPage.tsx`

### Dictado con Google ADK

- `agent/dictation.py`
- `api/src/config/demoVoice.ts`
- `api/src/infrastructure/services/AdkVoiceAlbaranParser.ts`

## Notes

- La documentacion funcional de voz vive en `docs/specs/VOZ_ALBARAN.md`.
- El alcance previsto del agente de taller se describe en la fase 6 de `docs/specs/EPOXIRON_ENGLISH_DEMO_V2.md`.
