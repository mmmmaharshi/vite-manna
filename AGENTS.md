# Project

Bible reading app (manna) built with Vite+ and React 19. Offline-first: all data is stored locally in IndexedDB (Dexie); there is no backend.

## Design

Follow [DESIGN.md](./DESIGN.md) for all visual and interaction decisions. Do not modify `DESIGN.md`.

## Coding Standards (must follow)

- Follow the `$coding-standards` skill — required reading, must follow for every change. Load it before starting work.
- Code style is enforced by [Ultracite](https://www.ultracite.ai/): `bun run check` verifies it, `bun run fix` applies it.

For any code search that needs syntax or structure, use ast-grep. Use text search only when the user asks for it.

## Commands

- Run everything through the scripts in `package.json`.
- `vp` is the `vite-plus` runner behind those scripts (`bun run test` = `vp test run`).
- Verify types with the strict build-mode check: `bun run typecheck` (`tsc -b`). Plain `tsc --noEmit` is not sufficient.

## Branching

- Commit directly to `main`. No `dev` branch and no PR flow.
- Never push to the remote without the user's explicit consent.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical labels (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.
