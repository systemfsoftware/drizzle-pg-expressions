import { bindIfParam, type Column, type GetColumnData, type SQL, sql } from 'drizzle-orm'
import type { ExtraConfigColumn } from 'drizzle-orm/pg-core'

export type TextColumn = Column & { readonly _: { readonly data: string } }

export type BytesColumn = Column & { readonly _: { readonly data: Buffer | Uint8Array } }

export type BooleanColumn = Column & { readonly _: { readonly data: boolean } }

export type TextOperand = TextColumn | ExtraConfigColumn | SQL<string>

export type OctetOperand = TextColumn | BytesColumn | ExtraConfigColumn | SQL<string>

export type BooleanOperand<T> = T extends BooleanColumn | ExtraConfigColumn ? T
  : T extends SQL<infer U> ? ([boolean] extends [U] ? T : never)
  : never

export type ColumnOperand<T extends Column> =
  | GetColumnData<T, 'raw'>
  | null
  | (Column & { readonly _: { readonly data: GetColumnData<T, 'raw'> } })
  | SQL<GetColumnData<T, 'raw'>>

export class PgExpressionError extends Error {
  override readonly name = 'PgExpressionError'
}

const postgresRegexFlags = new Set(['i'])

export function matchesRegex(expr: TextOperand, pattern: RegExp): SQL<boolean> {
  if (!(pattern instanceof RegExp)) {
    throw new PgExpressionError('matchesRegex takes a RegExp')
  }
  const flagsWithoutPostgresOperator = pattern.flags.split('').filter((flag) => !postgresRegexFlags.has(flag))
  if (flagsWithoutPostgresOperator.length > 0) {
    throw new PgExpressionError(
      `matchesRegex supports only the i flag; /${pattern.source}/${pattern.flags} has ${
        flagsWithoutPostgresOperator.join('')
      }`,
    )
  }
  const operator = pattern.ignoreCase ? sql.raw('~*') : sql.raw('~')
  return sql<boolean>`((${expr}) ${operator} ${pattern.source})`
}

export function charLength(expr: TextOperand): SQL<number> {
  return sql<number>`char_length(${expr})`
}

export function octetLength(expr: OctetOperand): SQL<number> {
  return sql<number>`octet_length(${expr})`
}

export function iff<L, R>(left: BooleanOperand<L>, right: BooleanOperand<R>): SQL<boolean> {
  return sql<boolean>`((${left}) = (${right}))`
}

export function isDistinctFrom<T extends Column>(left: T, right: ColumnOperand<T>): SQL<boolean>
export function isDistinctFrom<L, R>(left: BooleanOperand<L>, right: BooleanOperand<R>): SQL<boolean>
export function isDistinctFrom(left: Column | SQL, right: unknown): SQL<boolean> {
  return sql<boolean>`((${left}) is distinct from (${bindIfParam(right, left)}))`
}

export function isNotDistinctFrom<T extends Column>(left: T, right: ColumnOperand<T>): SQL<boolean>
export function isNotDistinctFrom<L, R>(left: BooleanOperand<L>, right: BooleanOperand<R>): SQL<boolean>
export function isNotDistinctFrom(left: Column | SQL, right: unknown): SQL<boolean> {
  return sql<boolean>`((${left}) is not distinct from (${bindIfParam(right, left)}))`
}
