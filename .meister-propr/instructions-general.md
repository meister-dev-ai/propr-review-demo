# ProPR Review Instructions

## Project Summary

This repository is a small static blog demo used for pull request review workflows.

- `content/` contains markdown source files and frontmatter.
- `scripts/build-content.ts` converts markdown into typed static data.
- `src/generated/content.ts` is generated output consumed by the app.
- `src/App.tsx` renders pages, sections, and articles from the generated content using hash-based routing.

## Review Priorities

Prioritize correctness, regressions, and maintainability over style nits.

Focus most on:

- content pipeline correctness
- route resolution and navigation behavior
- consistency between generated data and type definitions
- user-facing rendering issues
- changes that weaken safety around injected HTML

Avoid low-value comments about minor wording, formatting, or subjective style unless they affect behavior, clarity, or consistency.

## Important Repo Conventions

### Content Structure

- `content/index.md` maps to `/`.
- `content/<name>.md` maps to `/#/<name>`.
- `content/<section>/_index.md` defines a top-level section at `/#/<section>`.
- additional markdown files in `content/<section>/` become article pages at `/#/<section>/<article>`.

Reviewers should flag changes that break these conventions without updating the generator and app logic consistently.

### Generated File Rules

- `src/generated/content.ts` is generated and should normally not be edited by hand.
- if a PR changes `content/` or `scripts/build-content.ts`, check whether `src/generated/content.ts` also needs to change.
- if a PR directly edits `src/generated/content.ts` without a corresponding source change or justification, that is likely a problem.

### Sorting and Navigation Invariants

The current generator behavior is intentional:

- pages and sections are ordered by `order`, then `title`
- articles are ordered by `date` descending, then `order`, then `title`
- navigation is derived from generated pages and sections, not maintained separately

Flag PRs that accidentally change these ordering rules or introduce duplicated sources of truth.

### Routing Expectations

The app uses hash routing, not browser history routing.

- hashes are normalized to leading-slash paths
- trailing slashes are removed except for `/`
- page, section, and article lookup is done against generated content data

Be alert for regressions where route normalization, not-found behavior, or navigation highlighting stops matching the generated paths.

## Risk Areas Worth Extra Attention

### HTML Rendering

`src/App.tsx` uses `dangerouslySetInnerHTML` intentionally because markdown is pre-rendered to HTML during the build-content step.

Reviewers should scrutinize changes that:

- allow untrusted HTML from new sources
- bypass the markdown build pipeline
- expand HTML injection without a clear safety story

### Schema Drift

`scripts/build-content.ts`, `src/content-types.ts`, and `src/generated/content.ts` must stay aligned.

If a PR changes the content shape, verify that:

- the generator output still matches the declared types
- the app reads the updated shape correctly
- generated data was refreshed when needed

### Date Handling

Dates may come from frontmatter as strings or `Date` values and are normalized in the generator.

Flag changes that make article ordering unstable, display invalid dates, or mix formatted dates with raw values inconsistently.

## Good Review Questions

When relevant, ask yourself and analyze:

- Does this change preserve the content-to-route mapping rules?
- If source markdown changed, was generated content refreshed?
- If the generator changed, are type definitions and rendering logic still consistent?
- Does this introduce a second source of truth for navigation or routes?
- Does this change broaden the HTML safety surface?
- Does this alter article or navigation order unintentionally?

## Review Tone

Keep comments concrete and actionable. Prefer identifying:

- broken behavior
- mismatched types or data shape
- routing regressions
- maintainability risks from duplicated logic

Prefer not to comment on purely stylistic or syntactic choices unless they obscure intent or increase the chance of future mistakes.
