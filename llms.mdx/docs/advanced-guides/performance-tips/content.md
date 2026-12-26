# Performance tips (/docs/advanced-guides/performance-tips)

Write recipes that avoid needless drafts, searches, copies, freezing and patches.

Start with ordinary draft operations. Mutative optimizes common array operations by default. When a profile points to a bottleneck, [check the data and references your application relies on](/docs/getting-started/correctness) before and after changing the recipe. The timings below come from [production builds on Node.js 24](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md).

## Search large arrays in a snapshot [#search-large-arrays-in-a-snapshot]

When the base array holds plain objects, `draft.list.find()` creates a draft for each object it visits. Search [`current(draft.list)`](/docs/api-reference/current#searching-a-large-array), which holds plain values, and change the match through the draft:

```ts
import { create, current } from 'mutative';

const baseState = {
  list: Array.from({ length: 10_000 }, (_, id) => ({ id, done: false })),
};

const state = create(baseState, (draft) => {
  const index = current(draft.list).findIndex((item) => item.id === 9_999);
  draft.list[index].done = true;
});

expect(state.list[9_999].done).toBe(true);
```

Updating the first of 10,000 rows and then finding and updating the last one took 182 µs this way and 2,046 µs through the draft. Take one snapshot for a series of searches: each call of `current()` copies the changed parts of the draft again. To read the base state without drafts, use [`original()`](/docs/api-reference/original).

## Return new states with `rawReturn()` [#return-new-states-with-rawreturn]

For ordinary updates, change the draft directly. When replacing the whole state, use [`rawReturn()`](/docs/api-reference/rawreturn) if the replacement contains no drafts. With auto-freeze off, returning a state with 10,000 pre-built rows took 1,552 µs with a draft search and 0.19 µs with `rawReturn()`. A plain return can contain drafts, which Mutative resolves before producing the next state. See [whole-state replacement performance](/docs/api-reference/rawreturn#performance-compared-with-immer) for the effect of pre-frozen and fresh data.

## Let array methods move elements [#let-array-methods-move-elements]

`shift()`, `unshift()`, `splice()`, and `reverse()` can run natively on a copy of a dense, plain array. A loop that moves elements one by one goes through the draft for each element. Removing the first of 10,000 rows with `shift()` took 7.33 µs against 6,629 µs for Immer with its array-method plugin off. See [which array methods run natively](/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts).

## Make one update for related changes [#make-one-update-for-related-changes]

Each `create()` call copies the objects on the path from the root to its changes, so several changes in one recipe copy shared parents once, where one call per change copies them each time. Group the changes of an action or an event into one recipe.

## Turn on what you need [#turn-on-what-you-need]

* **Auto-freeze** freezes changes reachable from the result. Inserting a property into an object with 1,000 properties took 52.0 µs with freezing off and 61.1 µs with it on. This benchmark reuses a frozen input. The first update to an externally frozen array or wide object needs extra checks. See [Auto Freeze](/docs/advanced-guides/auto-freeze).
* **Patches** cost more when an update changes many paths. Pushing a row and inserting a property at 10,000 rows took 61.2 µs without patches and 60.7 µs with them. Removing the first row generated a patch per moved index and took 382 µs. Keep `arrayLengthAssignment` on unless you need JSON Patch operations. When shortening an array, one `replace` of `length` costs less than a `remove` per index.
* **Strict mode** inspects every value that a recipe reads, and sends array methods and `current()` through the draft for arrays that may hold objects. Enable it in development only; see [Strict Mode](/docs/advanced-guides/strict-mode).

## Keep large data out of drafts [#keep-large-data-out-of-drafts]

Data that recipes read but never change, such as a large lookup table in the state, is drafted object by object as recipes read it. Read it with `original()`, or keep it outside the state. A [mark](/docs/advanced-guides/mark) that returns `'mutable'` for it keeps it out of drafts altogether, but then a recipe that changes it changes it in place.
