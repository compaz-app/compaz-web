# Reglas para cualquier IA que trabaje en Compaz

Las reglas completas del proyecto están en `CLAUDE.md`: léelo antes de cambiar código, aunque no seas Claude.

<!-- regla-pruebas:inicio (el mismo texto va en CLAUDE.md y AGENTS.md; la prueba 155 lo vigila) -->
## 0. Primero el ambiente de prueba, después main (obligatorio, decidido 2026-12-23)
Vale para toda persona y toda IA que trabaje aquí (Claude, Codex, ChatGPT, Trae, Cursor u otra). Si te piden publicar sin haber pasado por aquí, dilo antes de seguir.

1. Todo cambio se prueba primero en el ambiente de prueba. `main` es producción: lo que entra ahí se publica en micompaz.com.
2. Trabaja en una rama. Nunca subas a `main` por tu cuenta: solo cuando Juan o Luis lo ordena de forma expresa para ese cambio.
3. Las tablas y columnas nuevas se crean primero en la base de prueba (`qrhkzlzblaknzsxqfney`) y después, con el sí de Juan o Luis, en producción (`jizckcfuemgfbmopbhbh`). La migración va en producción ANTES de publicar el código que la usa, y solo agrega.
4. Antes de pedir el paso a `main`, corre `npx tsc --noEmit` y `node tests/run.mjs`, di qué probaste, qué no pudiste probar y si hay migraciones, y espera la respuesta.
5. En tu computador, `npm run dev` debe usar la base de prueba. Compruébalo antes de probar: `.env.development.local` debe apuntar a `qrhkzlzblaknzsxqfney`. Si no existe o apunta a producción, detente y avisa. Ese archivo nunca se sube al repositorio.
6. Las vistas previas de Netlify TODAVÍA usan la base de producción (comprobado el 2026-12-23): en ellas solo se mira, no se envían formularios ni se cambian datos.

Cómo preparar el ambiente: `docs/entorno-de-pruebas-y-respaldos.md`.
<!-- regla-pruebas:fin -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
