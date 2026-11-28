# Worktree Review

A local review tool for uncommitted Git changes. Use Node.js 22.12 or newer and Git.

```sh
npm ci
npm run dev -- /absolute/path/to/repository
```

Open http://127.0.0.1:5173. Set PORT to choose another port. The server resolves the repository root from the supplied directory. Omitting the argument reviews the current directory.

Select a file in the explorer. Previous diff and Next diff navigate hunks across files. Select a line to send its path, revision side, line number and comment. The server acknowledges comments and discards them.

## Specification-driven development

Start with the [repository guide for agents and contributors](AGENTS.md). It identifies the source of truth for each kind of change and the checks to run before handoff. The [review specification](specs/review.md) defines acceptance scenarios. The [architecture guide](docs/architecture.md) explains component ownership and design decisions. The [shared Zod contract](api/contract.ts) defines the wire interface.

Click a diff line or select source text to update the URL. Copy the address to reopen that selection in the same repository. See [selection link examples](specs/review.md#selection-links) for whole-line and column ranges.
