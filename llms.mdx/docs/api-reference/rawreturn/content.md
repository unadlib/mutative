# rawReturn() (/docs/api-reference/rawreturn)

Return a value from a recipe as it is, without searching it for drafts, or return undefined.

`rawReturn(value)` wraps the value that a recipe returns, so that `create()` makes it the next state as it is, without searching it for drafts. It also makes `undefined` the next state, which a recipe that returns nothing cannot.

```ts
rawReturn<T extends object | undefined>(value: T): T
```

## Usage [#usage]

```ts
import { create, rawReturn } from 'mutative';

const baseState = { id: 'test' };

const state = create(baseState as { id: string } | undefined, () => {
  return rawReturn(undefined);
});

expect(state).toBe(undefined);
```

A recipe can return a new state instead of changing the draft. Mutative searches such a value for drafts and replaces each one with its value, so that a returned value can hold drafts, as `{ ...draft, a: 2 }` does:

```ts
import { create, isDraft } from 'mutative';

const baseState = { a: 1, b: { c: 1 } };

const state = create(baseState, (draft) => {
  return {
    ...draft,
    a: 2,
  };
});

expect(state).toEqual({ a: 2, b: { c: 1 } });
expect(isDraft(state.b)).toBe(false);
expect(state.b).toBe(baseState.b);
```

That search visits every object of the returned value, which takes time for large values. `rawReturn()` skips it for a value that holds no drafts, such as a state built from scratch or an earlier state:

```ts
import { create, rawReturn } from 'mutative';

const initialState = { todos: [] as string[] };
const baseState = { todos: ['learn'] };

// A reducer that resets the state.
const state = create(baseState, () => rawReturn(initialState));

expect(state).toBe(initialState);
```

With auto-freeze off, returning a state containing 10,000 pre-built rows took 1.55 ms with the draft search and 0.19 µs with `rawReturn()`. Development builds suggest `rawReturn()` when a returned object holds no drafts.

## Performance compared with Immer [#performance-compared-with-immer]

The [whole-state replacement benchmarks](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#replacement-returns-with-rawreturn-and-default-freeze-settings) measure pre-built data separately from the comparison on selected workloads. Under each library's defaults, Immer skipped the pre-frozen replacement and took 0.35 µs at 10,000 rows. Mutative searched the unfrozen replacement for drafts and took 1.55 ms. With matched settings and ordinary returns, Mutative took 1.55 ms against 1.07 ms with auto-freeze off and 0.45 µs against 0.35 µs with it on. With auto-freeze enabled, both production builds skip frozen values in this benchmark.

When each call creates 10,000 fresh rows, Immer spends 1.29 ms with its default auto-freeze. Mutative takes 1.80 ms with a draft search and 0.22 ms with `rawReturn()`, including the cost of creating the rows. The [fresh data benchmark](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#fresh-data-returned-with-default-freeze-settings) shows both freeze modes.

## Rules [#rules]

* Never wrap a value that holds drafts. Without strict mode, Mutative does not search it, so the next state keeps those drafts, which are revoked when the recipe ends and throw when they are read. In [strict mode](/docs/advanced-guides/strict-mode), Mutative still searches a value that `rawReturn()` wraps and replaces its drafts, and development builds warn: `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
* Call it with exactly one argument; it throws otherwise.
* Wrap only objects and `undefined`. A recipe can return a primitive as it is, since a primitive holds no drafts, and development builds warn when `rawReturn()` receives one.
* With auto-freeze, production builds do not search frozen objects in a returned value or the values they hold, so returning an earlier, frozen state, or state built from one, costs little even without `rawReturn()`. Development builds still search them and throw when they find a draft there, so never put a draft in a frozen object or in a value it holds.

<Callout type="idea">
  Enable strict mode in development when you use `rawReturn()`, for example with `strict: process.env.NODE_ENV !== 'production'`, so that a wrapped value that holds drafts is reported.
</Callout>
