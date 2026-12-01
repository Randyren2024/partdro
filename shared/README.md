# shared/

Nuxt 4 auto-scans `shared/` and makes its contents available to **both** `app/`
(client) and `server/` (Nitro). Use it for code/types shared across the two layers.

## Conventions
- Put cross-layer types in `shared/types/` (e.g. `database.ts` for generated
  Supabase types, `content.ts` for content-model types).
- Import from the app/server side with the `#shared/*` alias (e.g.
  `import type { Product } from '#shared/types/content'`).
- Keep this layer framework-agnostic: no Vue, no Nitro, no Node-only APIs.

## Current state
- App-only types still live in `app/types/index.ts`. They can be moved here
  incrementally when a server route needs the same type (then update imports to
  `#shared/types/...`).
- No generated `database.ts` yet; if Supabase typed queries are introduced, run
  `supabase gen types --remote --schema public` and write the output to
  `shared/types/database.ts` (strip the CLI `Target:` status line first).