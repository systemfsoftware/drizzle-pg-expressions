# @systemfsoftware/drizzle-pg-expressions

Typed Postgres expressions that Drizzle's operators do not cover, for `CHECK` constraints and queries. Every builder takes columns, typed expressions and values; none takes SQL text, and the package exports no `sql` tag.

```sh
pnpm add @systemfsoftware/drizzle-pg-expressions drizzle-orm
```

```ts
import { charLength, iff, isDistinctFrom, matchesRegex, octetLength } from '@systemfsoftware/drizzle-pg-expressions'
import { and, eq, gte, isNotNull, lte } from 'drizzle-orm'
import { bytea, check, pgTable, text } from 'drizzle-orm/pg-core'

export const sessions = pgTable('sessions', {
  id: text('id').notNull(),
  label: text('label').notNull(),
  token: bytea('token').notNull(),
  outcome: text('outcome').notNull(),
  account: text('account'),
}, (t) => [
  check('id_is_ulid', matchesRegex(t.id, /^[0-9A-HJKMNP-TV-Z]{26}$/)),
  check('label_length', and(gte(charLength(t.label), 1), lte(charLength(t.label), 64))!),
  check('token_bytes', eq(octetLength(t.token), 32)),
  check('account_iff_signed_in', iff(eq(t.outcome, 'signed_in'), isNotNull(t.account))),
])
```

| Builder                          | Postgres                                     | Operands                                                                          |
| -------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------- |
| `matchesRegex(expr, pattern)`    | `expr ~ pattern`, `expr ~* pattern` with `i` | a text column or `SQL<string>`, and a `RegExp`                                    |
| `charLength(expr)`               | `char_length(expr)`                          | a text column or `SQL<string>`                                                    |
| `octetLength(expr)`              | `octet_length(expr)`                         | a text or `bytea` column, or `SQL<string>`                                        |
| `iff(left, right)`               | `((left) = (right))`                         | boolean columns or predicates                                                     |
| `isDistinctFrom(left, right)`    | `left IS DISTINCT FROM right`                | a column and a value, `null`, column or expression of its type; or two predicates |
| `isNotDistinctFrom(left, right)` | `left IS NOT DISTINCT FROM right`            | the same                                                                          |

Negate any of them with Drizzle's `not(...)`.

`matchesRegex` hands the pattern's source to Postgres as a POSIX regular expression, so write patterns in the syntax both engines share. It throws `PgExpressionError` for the flags `g`, `m`, `s`, `u`, `v`, `y` and `d`, which have no Postgres operator.

Inside a table's extra-config callback Drizzle types every column as an untyped `ExtraConfigColumn`, so the builders accept that column type there. Postgres still checks the column's type when the migration runs.

## License

Apache-2.0
