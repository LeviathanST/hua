# AGENTS.md: hua

## Stack

- TypeScript on Bun 1.4.5. No external dependencies. YAML via `Bun.YAML.parse`.

## Layout

- `src/`: core modules (`pack-store.ts`, `manifest-compiler.ts`, `eval-runner.ts`), adapters (`adapters/dsh.ts`) and `cli.ts`.
- `tests/`: `bun test` suites with temp fixtures created per test.
- `docs/`: research, design, architecture, roadmap, story, decisions. Index: `docs/index.md`.
- `docs/integrations/`: harness requirements and per-harness assessments. Index: `docs/integrations/index.md`.
- `specs/`: feature specs for milestones. Index: `specs/index.md`.

## Commands

- Test: `bun test`
- Single test: `bun test tests/pack-store.test.ts`
- CLI: `bun run src/cli.ts pack <list|validate> [id]`, `agent <validate|compile>`, `eval run <suite-id>`

## Traps

- `docs/integrations/harness-requirements.md` owns R1 to R12; other docs reference it, do not copy the table.
- `docs/roadmap.md` owns MS-n IDs and exit gates; tick a milestone only when its exit gate has verified evidence.
- Harness-specific config syntax belongs only in `docs/integrations/`; other docs stay harness-agnostic.
- Stack decision and rejected options live in `docs/decisions/0001-stack-typescript-bun.md`.
