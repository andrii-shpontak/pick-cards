# Pick Cards — instructions for Claude Code

Read `SPEC.md` (in Ukrainian) before doing anything. It is the source of truth. Visual reference: `design/mockup.html`. Work plan and step status: `docs/PLAN.md` (update the step status when a step is done).

## Rules
- Stack: Vite + React + TypeScript (strict) + vite-plugin-pwa. Keep dependencies minimal.
- All UI text lives in `src/i18n` (`uk.ts` is the source, `en.ts` mirrors it). No hardcoded UI strings in components.
- Code comments and console/log messages: English only.
- No network requests besides loading the app itself. No analytics, no CDNs, no remote fonts.
- Vite `base` is `/pick-cards/`. Use hash routing.
- Work through the MVP order in SPEC.md section 14, one step at a time. After each step: run lint, tests and build, then commit with a clear message.
- Write Vitest tests for pure logic: barcode format guessing and checksum, share-link encode/decode, export/import, crypto round-trip.
- If something in SPEC.md is ambiguous, ask before implementing.

## Commands (expected)
- `npm run dev` / `npm run build` / `npm run preview`
- `npm run lint` / `npm test`
