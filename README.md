# Propr Review Demo

Minimal static blog scaffold for demonstrating review workflows on pull requests.

## Structure

- `src/` contains the React + TypeScript application.
- `content/` contains markdown content.
- `scripts/build-content.ts` compiles markdown into `src/generated/content.ts`.

## Content conventions

- `content/index.md` becomes the home page.
- `content/<name>.md` becomes a top-level page at `/#/<name>`.
- `content/<section>/_index.md` becomes a top-level section at `/#/<section>`.
- Additional markdown files in `content/<section>/` become article pages within that section.

## Commands

- `npm install`
- `npm run dev`
- `npm run build`
- `npm run preview`
