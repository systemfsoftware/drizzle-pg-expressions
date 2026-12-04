# Contributing

The library lives in [`packages/drizzle-pg-expressions`](packages/drizzle-pg-expressions). The repository root holds the workspace, the toolchain and the release configuration.

## Setup

The toolchain is pinned in `flake.nix`. With Nix installed:

```sh
nix develop
pnpm install
```

## Checks

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
```

The behaviour tests generate a migration from a Drizzle table whose `CHECK` constraints use every builder, apply it to PGlite (Postgres compiled to WebAssembly), and insert rows that each constraint must refuse or accept. They need no server.

`tests/__fixtures__/expressions.types.ts` holds the type tests. `pnpm typecheck` fails if any `@ts-expect-error` line there stops being an error, so a slot that starts admitting a string, a non-boolean predicate or a column of the wrong type fails the check.

## Changes and releases

Each change to the package carries a changeset intent in [`.changeset/`](.changeset/README.md). Pull requests merge through the merge queue once CI is green and the change is approved. The Release workflow turns pending intents into a version pull request, writes `CHANGELOG.md`, tags the release and publishes to npm through trusted publishing, with no npm token stored in the repository.
