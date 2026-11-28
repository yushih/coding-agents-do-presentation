# Worktree Review

A local review tool for uncommitted Git changes. Use Node.js 22.12 or newer and Git.

```sh
npm ci
npm run dev -- /absolute/path/to/repository
```

Open http://127.0.0.1:5173. Set PORT to choose another port. The server resolves the repository root from the supplied directory. Omitting the argument reviews the current directory.

Select a file in the explorer. Previous diff and Next diff navigate hunks across files. Select a line to send its path, revision side, line number and comment. The server acknowledges comments and discards them.

## Specification-driven development

Start changes in [the review specification](specs/review.md). Update [the shared Zod contract](api/contract.ts) for protocol changes, add acceptance coverage in [the integration tests](server/review.test.ts), then implement the server and UI.

The Node service runs repository reads as Effects. A connected browser receives an initial snapshot and replacement snapshots when a sequential polling pass detects a change. The starting implementation includes all changed patches in each snapshot. This favors small and medium worktrees. Git supplies rename detection and binary-file summaries.

Run `npm test` for Git and WebSocket integration checks and `npm run build` for strict TypeScript validation and the frontend bundle.
