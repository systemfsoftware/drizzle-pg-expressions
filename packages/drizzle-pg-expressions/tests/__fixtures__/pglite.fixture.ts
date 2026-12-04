import { PGlite } from '@electric-sql/pglite'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api-postgres'
import type { PgTable } from 'drizzle-orm/pg-core'
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite'
import { Context, Data, Effect, Layer } from 'effect'

export class DatabaseFailed
  extends Data.TaggedError('DatabaseFailed')<{ readonly step: string; readonly cause: unknown }>
{}

export class Database extends Context.Service<Database, {
  readonly db: PgliteDatabase
  readonly ddl: ReadonlyArray<string>
}>()('drizzle-pg-expressions/tests/Database') {}

export const migratedDatabase = (tables: Record<string, PgTable>) =>
  Layer.effect(Database)(
    Effect.gen(function*() {
      const client = yield* Effect.acquireRelease(
        Effect.sync(() => new PGlite()),
        (pglite) => Effect.promise(() => pglite.close()),
      )
      const ddl = yield* Effect.tryPromise({
        try: async () => {
          const statements = await generateMigration(await generateDrizzleJson({}), await generateDrizzleJson(tables))
          for (const statement of statements) await client.exec(statement)
          return statements
        },
        catch: (cause) => new DatabaseFailed({ step: 'migrate', cause }),
      })
      return { db: drizzle({ client }), ddl }
    }).pipe(Effect.orDie),
  )

const violatedConstraint = /violates check constraint "([^"]+)"/

export const outcomeOf = (insert: (db: PgliteDatabase) => PromiseLike<unknown>) =>
  Effect.flatMap(Database, ({ db }) =>
    Effect.promise(async () => {
      try {
        await insert(db)
        return 'accepted'
      } catch (error) {
        const text = [error, error instanceof Error ? error.cause : undefined]
          .map((part) => (part instanceof Error ? part.message : ''))
          .join(' ')
        return violatedConstraint.exec(text)?.[1] ?? `failed: `
      }
    }))
