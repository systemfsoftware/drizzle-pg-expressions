import {
  charLength,
  iff,
  isDistinctFrom,
  isNotDistinctFrom,
  matchesRegex,
  octetLength,
} from '@systemfsoftware/drizzle-pg-expressions'
import { eq, isNotNull, type SQL, sql } from 'drizzle-orm'
import { boolean, bytea, check, integer, pgTable, text } from 'drizzle-orm/pg-core'

const row = pgTable('row', {
  label: text('label').notNull(),
  other: text('other'),
  secret: bytea('secret'),
  flag: boolean('flag').notNull(),
  count: integer('count').notNull(),
})

const word = sql<string>`'word'`
const number = sql<number>`1`
const predicate: SQL<unknown> = eq(row.label, 'x')

export const regex: SQL<boolean> = matchesRegex(row.label, /^a/)
export const regexOfExpression: SQL<boolean> = matchesRegex(word, /^a/i)
export const characters: SQL<number> = charLength(row.label)
export const bytes: SQL<number> = octetLength(row.secret)
export const textBytes: SQL<number> = octetLength(row.label)
export const equivalence: SQL<boolean> = iff(predicate, isNotNull(row.other))
export const flagEquivalence: SQL<boolean> = iff(row.flag, sql<boolean>`true`)
export const distinct: SQL<boolean> = isDistinctFrom(row.label, row.other)
export const distinctFromValue: SQL<boolean> = isDistinctFrom(row.count, 3)
export const notDistinctFromNull: SQL<boolean> = isNotDistinctFrom(row.other, null)
export const predicatesNotDistinct: SQL<boolean> = isNotDistinctFrom(predicate, row.flag)

export const inExtraConfig = pgTable('in_extra_config', { label: text('label').notNull() }, (t) => [
  check('label_shape', matchesRegex(t.label, /^a/)),
  check('label_length', iff(eq(charLength(t.label), 1), isNotNull(t.label))),
])

// @ts-expect-error a string is not a text operand
matchesRegex('label', /^a/)

// @ts-expect-error a string is not a pattern
matchesRegex(row.label, '^a')

// @ts-expect-error an integer column is not text
matchesRegex(row.count, /^a/)

// @ts-expect-error a number expression is not text
charLength(number)

// @ts-expect-error a string is not a text operand
charLength('label')

// @ts-expect-error a boolean column has no octet length
octetLength(row.flag)

// @ts-expect-error a string is not an octet operand
octetLength('label')

// @ts-expect-error a string is not a predicate
iff('label = 1', predicate)

// @ts-expect-error undefined is not a predicate
iff(predicate, undefined)

// @ts-expect-error a text column is not a predicate
iff(row.label, predicate)

// @ts-expect-error a number expression is not a predicate
iff(predicate, number)

// @ts-expect-error a text expression is not a predicate
iff(word, predicate)

// @ts-expect-error a text column does not compare with an integer column
isDistinctFrom(row.label, row.count)

// @ts-expect-error a text column does not compare with a number
isNotDistinctFrom(row.label, 3)

// @ts-expect-error a string is not a column
isDistinctFrom('label', row.label)

// @ts-expect-error a number expression is not a predicate
isNotDistinctFrom(number, predicate)

// @ts-expect-error a builder returns a boolean expression, not a number
export const notNumber: SQL<number> = matchesRegex(row.label, /^a/)

// @ts-expect-error a length is a number, not a string
export const notString: SQL<string> = charLength(row.label)
