import {
  charLength,
  iff,
  isDistinctFrom,
  isNotDistinctFrom,
  matchesRegex,
  octetLength,
  PgExpressionError,
} from '@systemfsoftware/drizzle-pg-expressions'
import { Gherkin, Given, it, makeFeature, Then, When } from '@systemfsoftware/effect-gherkin-spec'
import { and, eq, gte, isNotNull, isNull, lte, not, or } from 'drizzle-orm'
import { boolean, bytea, check, pgTable, text } from 'drizzle-orm/pg-core'
import { Effect } from 'effect'
import { migratedDatabase, outcomeOf } from './__fixtures__/pglite.fixture.js'

const Feature = makeFeature({ it })

const ulid = '01J5K5J5K5J5K5J5K5J5K5J5KZ'

const sign = pgTable(
  'sign',
  {
    id: text('id').notNull(),
    code: text('code').notNull(),
    label: text('label').notNull(),
    secret: bytea('secret'),
    outcome: text('outcome').notNull(),
    account: text('account'),
    previous: text('previous'),
    current: text('current'),
    mirror: text('mirror'),
    flag: boolean('flag'),
    other: boolean('other'),
    inverse: boolean('inverse'),
  },
  (t) => [
    check('id_is_ulid', matchesRegex(t.id, /^[0-9A-HJKMNP-TV-Z]{26}$/)),
    check('code_starts_ab', matchesRegex(t.code, /^ab/i)),
    check('label_length', and(gte(charLength(t.label), 1), lte(charLength(t.label), 4))!),
    check('secret_bytes', or(isNull(t.secret), eq(octetLength(t.secret), 4))!),
    check('account_iff_signed_in', iff(eq(t.outcome, 'signed_in'), isNotNull(t.account))),
    check('current_changed', isDistinctFrom(t.previous, t.current)),
    check('mirror_matches', isNotDistinctFrom(t.mirror, t.current)),
    check('negation_differs', isDistinctFrom(not(t.flag), t.other)),
    check('inverse_matches', isNotDistinctFrom(t.inverse, not(t.flag))),
  ],
)

type SignRow = typeof sign.$inferInsert

const valid: SignRow = {
  id: ulid,
  code: 'AB-7',
  label: 'éé',
  secret: Buffer.from([1, 2, 3, 4]),
  outcome: 'signed_in',
  account: 'acct',
  previous: null,
  current: 'v2',
  mirror: 'v2',
  flag: null,
  other: true,
  inverse: null,
}

const outcomes = (rows: Record<string, Partial<SignRow>>) =>
  Effect.forEach(Object.entries(rows), ([name, change]) =>
    Effect.map(
      outcomeOf((db) => db.insert(sign).values({ ...valid, ...change })),
      (outcome) => [name, outcome] as const,
    )).pipe(Effect.map(Object.fromEntries))

const insertingRows = (rows: Record<string, Partial<SignRow>>) =>
  Gherkin.Do.pipe(
    Given('a table whose CHECK constraints are built from the expression builders')('setup', () => Effect.void),
    When('each row is inserted on its own')('seen', () => outcomes(rows)),
  )

const refusalOf = (flag: string) =>
  Effect.sync(() => {
    try {
      matchesRegex(sign.code, new RegExp('^ab', flag))
      return 'accepted'
    } catch (error) {
      return error instanceof PgExpressionError ? 'refused' : `threw `
    }
  })

Feature('CHECK constraints built from the expression builders hold in Postgres', { timeout: 120_000 })
  .live('PGlite, Postgres compiled to WebAssembly, running the generated migration')
  .withScenarioLayer(migratedDatabase({ sign }))
  .body(({ scenario }) => {
    scenario(
      'matchesRegex refuses a value off the pattern and honours the i flag',
      insertingRows({
        valid: {},
        notUlid: { id: 'not-a-ulid' },
        excludedLetter: { id: `I` },
        lowerCasePrefix: { code: 'ab' },
        prefixNotAtStart: { code: 'xab' },
      }).pipe(
        Then('the off-pattern rows are refused by their constraint and the rest accepted')((scope, expect) =>
          expect(scope.seen).toEqual({
            valid: 'accepted',
            notUlid: 'id_is_ulid',
            excludedLetter: 'id_is_ulid',
            lowerCasePrefix: 'accepted',
            prefixNotAtStart: 'code_starts_ab',
          })
        ),
      ),
    )

    scenario(
      'charLength counts characters and octetLength counts bytes',
      insertingRows({
        empty: { label: '' },
        fourAccented: { label: 'éééé' },
        fiveAccented: { label: 'ééééé' },
        threeBytes: { secret: Buffer.from([1, 2, 3]) },
        noSecret: { secret: null },
      }).pipe(
        Then('a label of four two-byte characters passes and only the wrong lengths are refused')((scope, expect) =>
          expect(scope.seen).toEqual({
            empty: 'label_length',
            fourAccented: 'accepted',
            fiveAccented: 'label_length',
            threeBytes: 'secret_bytes',
            noSecret: 'accepted',
          })
        ),
      ),
    )

    scenario(
      'iff ties the account to the signed-in outcome in both directions',
      insertingRows({
        signedInWithAccount: {},
        signedInWithoutAccount: { account: null },
        signedOutWithAccount: { outcome: 'signed_out' },
        signedOutWithoutAccount: { outcome: 'signed_out', account: null },
      }).pipe(
        Then('only the rows where both sides agree are accepted')((scope, expect) =>
          expect(scope.seen).toEqual({
            signedInWithAccount: 'accepted',
            signedInWithoutAccount: 'account_iff_signed_in',
            signedOutWithAccount: 'account_iff_signed_in',
            signedOutWithoutAccount: 'accepted',
          })
        ),
      ),
    )

    scenario(
      'isDistinctFrom and isNotDistinctFrom treat two nulls as equal',
      insertingRows({
        firstValue: { previous: null, current: 'v1', mirror: 'v1' },
        unchanged: { previous: 'v2' },
        bothNull: { previous: null, current: null, mirror: null },
        mirrorDiffers: { mirror: 'v1' },
        mirrorNullOnly: { mirror: null },
      }).pipe(
        Then('null against a value is distinct, and null against null is not')((scope, expect) =>
          expect(scope.seen).toEqual({
            firstValue: 'accepted',
            unchanged: 'current_changed',
            bothNull: 'current_changed',
            mirrorDiffers: 'mirror_matches',
            mirrorNullOnly: 'mirror_matches',
          })
        ),
      ),
    )

    scenario(
      'A negated predicate on either side of IS DISTINCT FROM keeps its own scope',
      insertingRows({
        nullNegationAgainstTrue: {},
        falseNegationAgainstFalse: { flag: true, other: false, inverse: false },
        trueNegationAgainstFalse: { flag: false, other: false, inverse: true },
        inverseNotNegation: { flag: true, other: true, inverse: true },
        inverseSetWhileNegationNull: { inverse: false },
      }).pipe(
        Then('the negation is compared as a whole, so a null flag negates to null')((scope, expect) =>
          expect(scope.seen).toEqual({
            nullNegationAgainstTrue: 'accepted',
            falseNegationAgainstFalse: 'negation_differs',
            trueNegationAgainstFalse: 'accepted',
            inverseNotNegation: 'inverse_matches',
            inverseSetWhileNegationNull: 'inverse_matches',
          })
        ),
      ),
    )

    scenario(
      'Each flag other than i is refused before any SQL is built',
      Gherkin.Do.pipe(
        Given('a text column')('setup', () => Effect.void),
        When('a pattern carries each JavaScript flag')(
          'seen',
          () =>
            Effect.forEach(
              ['i', 'g', 'm', 's', 'u', 'v', 'y', 'd'],
              (flag) => Effect.map(refusalOf(flag), (outcome) => [flag, outcome] as const),
            ).pipe(Effect.map(Object.fromEntries)),
        ),
        Then('only i is accepted')((scope, expect) =>
          expect(scope.seen).toEqual({
            i: 'accepted',
            g: 'refused',
            m: 'refused',
            s: 'refused',
            u: 'refused',
            v: 'refused',
            y: 'refused',
            d: 'refused',
          })
        ),
      ),
    )
  })
