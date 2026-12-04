/** biome-ignore-all lint/style/useNamingConvention: Keep the naming conventions of Valibot, from which the code has been copied. */

import {
  _standardSchema,
  type BaseIssue,
  type BaseSchema,
  check,
  type InferInput,
  type InferIssue,
  type InferOutput,
  integer,
  never as neverInput,
  pipe,
  string as stringInput,
  toDate,
  toNumber,
  transform,
} from 'valibot';

type Default<TWrapped extends BaseSchema<unknown, unknown, BaseIssue<unknown>>> = InferOutput<TWrapped> | Readonly<InferOutput<TWrapped>>;

export interface CustomOptionalSchema<
  TWrapped extends BaseSchema<unknown, unknown, BaseIssue<unknown>>,
  TDefault extends Default<TWrapped> | undefined,
> extends BaseSchema<
    InferInput<TWrapped> | null | undefined,
    undefined extends TDefault
      ? InferOutput<TWrapped> | undefined
      : InferOutput<TWrapped>,
    InferIssue<TWrapped>
  > {
  readonly type: 'optional';
  readonly reference: typeof optional;
  readonly expects: `(${TWrapped['expects']} | null | undefined)`;
  readonly wrapped: TWrapped;
  readonly default: TDefault;
}

/**
 * Alternative to valibot `optional`, with two differences:
 * - The default value is defined with the output type and does not pass the validations/transformations of the schema.
 * - The input can be null or undefined, but a null input is converted to an undefined output.
 */
export function optional<
  const TWrapped extends BaseSchema<unknown, unknown, BaseIssue<unknown>>,
>(wrapped: TWrapped): CustomOptionalSchema<TWrapped, undefined>;
export function optional<
  const TWrapped extends BaseSchema<unknown, unknown, BaseIssue<unknown>>,
  const TDefault extends Default<TWrapped>,
>(wrapped: TWrapped, default_: TDefault): CustomOptionalSchema<TWrapped, TDefault>;
// @__NO_SIDE_EFFECTS__
export function optional(
  wrapped: BaseSchema<unknown, unknown, BaseIssue<unknown>>,
  default_?: unknown,
): CustomOptionalSchema<BaseSchema<unknown, unknown, BaseIssue<unknown>>, unknown> {
  return _standardSchema({
    'kind': 'schema',
    'type': 'optional',
    'reference': optional,
    'expects': `(${wrapped.expects} | null | undefined)`,
    'async': false,
    wrapped,
    'default': default_,
    '~run'(dataset, config) {
      if (dataset.value === null || dataset.value === undefined || dataset.value === default_) {
        return ({ typed: true, value: default_ });
      }
      return this.wrapped['~run'](dataset, config);
    },
  });
}

// nonBlank is necessary because toNumber converts '' or ' ' to 0
const _stringToInteger = pipe(stringInput(), nonBlank(), toNumber(), integer());
export function stringToInteger() {
  return _stringToInteger;
}

// Use toDate to restrict the min/max values of an epoch integer
// nonBlank is not necessary because toDate does not accept ''
const _stringToDate = pipe(stringInput(), toDate());
export function stringToDate() {
  return _stringToDate;
}

export function constant<T>(value: T) {
  return optional(pipe(neverInput(), transform(() => value)), value);
}

export function nonBlankString() {
  return pipe(stringInput(), nonBlank());
}

function nonBlank() {
  return check((value: string) => value.trim().length > 0, 'String should not be blank');
}
