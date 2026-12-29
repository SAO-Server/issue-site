# issue-site - Agent Guide

## Project Scope

`issue-site` hosts the static GitHub Pages issue triage dashboard (`https://issue.saooath.com`) for `SAO-Server` maintainers (`index.html`, `app.js`, `style.css`, `logo.webp`, `CNAME`).

## Branches & Integration

- Create task branches from `dev`, run `mise run check`, and merge verified changes back into `dev`.
- `main` serves GitHub Pages directly (protected against force-push and branch deletion). Merge `dev` into `main` only when authorized, then merge `main` back into `dev`.

## Constraints & Verification

- Pure static site with no build step; keep `CNAME` (`issue.saooath.com`) and local asset references in `index.html` valid.
- Never commit personal access tokens, credentials, or private player data (browser tokens stay in client `sessionStorage` by default, or opt-in `localStorage` only).
- Run `mise run check` from the repository root before merging.
