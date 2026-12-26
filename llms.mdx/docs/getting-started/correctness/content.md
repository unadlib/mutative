# Correctness (/docs/getting-started/correctness)

Check that an update preserves the original state, shares unchanged objects, and replays in both directions.

**Correctness first. Fast by default.** An optimization should preserve the documented behavior of a draft. You can check that behavior with the same assertions you use for a hand-written reducer.

## Move an item, then edit it [#move-an-item-then-edit-it]

Take the first task off a queue, mark it done, and move it to the end. The important detail is what `shift()` returns. If it handed you the original object, marking it done would also change the previous state.

```ts
import { apply, create, isDraft } from 'mutative';

const base = [
  { id: 'A', done: false },
  { id: 'B', done: false },
];

const [next, patches, inverse] = create(
  base,
  (draft) => {
    const task = draft.shift()!;
    expect(isDraft(task)).toBe(true);
    task.done = true;
    draft.push(task);
  },
  { enablePatches: true }
);

expect(base[0].done).toBe(false);
expect(next).toEqual([
  { id: 'B', done: false },
  { id: 'A', done: true },
]);
expect(next[0]).toBe(base[1]);
expect(next[1]).not.toBe(base[0]);
expect(apply(base, patches)).toEqual(next);
expect(apply(next, inverse)).toEqual(base);
```

Here `toBe` checks object identity. Task B moved without changing, so it keeps its reference. Task A changed, so the result contains a copy. The replay checks use `toEqual` because undo restores the data and can create new references.

By default, `create(base, recipe)` returns just the next state. Enable [patches](/docs/advanced-guides/patches) to get the three values shown here. [Auto-freeze](/docs/advanced-guides/auto-freeze) is a separate, optional way to catch later writes to the result.

## Which values become drafts? [#which-values-become-drafts]

With the default settings, removing a plain object from the original array gives you a draft. A date keeps its identity and a number stays a number. An object you insert during the recipe also keeps its original reference, so editing it would change the external object.

```ts
import { create, isDraft } from 'mutative';

const date = new Date(0);
const external = { id: 'B' };
const base = [{ id: 'A' }, date, 7];

create(base, (draft) => {
  expect(isDraft(draft.shift())).toBe(true);
  expect(draft.shift()).toBe(date);
  expect(draft.shift()).toBe(7);

  draft.push(external);
  expect(draft.shift()).toBe(external);
});
```

For an object that comes from outside the state, make the changes before inserting it or insert your own copy. See [Drafts](/docs/getting-started/concepts#drafts).

## How we check optimizations [#how-we-check-optimizations]

Mutative moves elements directly on a copy of a dense, plain array. It uses the proxy for operations such as `find()` with a callback, where your code may read or change a draft. Both paths run without installing a plugin.

The [array sequence tests](https://github.com/unadlib/mutative/blob/main/test/array-methods-sequences.test.ts) start with three items and try all **4,913 sequences** of three operations drawn from [17 operations](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods-cases.ts), including repeats. For each sequence the tests run ordinary JavaScript on an independent copy to get the expected data.

* Run the same sequence with native optimizations and with the proxy path, starting with frozen and unfrozen inputs, with auto-freeze on and off.
* Check the original state and compare the result with the reference, both with and without patch generation.
* Apply the forward patches to the original and the inverse patches to the result.

This covers the specified operations and starting data. [Additional tests](https://github.com/unadlib/mutative/blob/main/test/array-methods-parity.test.ts) compare return values and errors. The [benchmark suite](/docs/getting-started/performance#benchmark-suite) checks results against hand-written reducers before timing them.

## Regression cases [#regression-cases]

A bug report can become a test for both libraries. For example, the [array regression suite](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md) covers editing removed items and reordering arrays that contain nested drafts. Immer 11.2.26 passes these cases with its array-method plugin both on and off. We keep the tests to catch regressions. See [Comparison with Immer](/docs/extra-topics/comparison-with-immer) for differences that still matter when migrating.

## Where behavior differs [#where-behavior-differs]

* **Values outside the draft.** Newly assigned objects and values such as dates can still be shared with your code. Replace them or use a [mark](/docs/advanced-guides/mark) for supported classes. [Strict mode](/docs/advanced-guides/strict-mode) helps catch reads of non-draftable objects.
* **Shared references.** Two paths to the same object get independent drafts. [Assign the updated reference explicitly](/docs/extra-topics/shared-references) if both paths must follow the change.
* **Arrays and Maps.** Indexed getters on arrays can run a different number of times on the [optimized path](/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts). A [Map iteration](/docs/extra-topics/faq#can-a-recipe-change-a-map-draft-while-iterating-over-it) that starts on the base Map can still visit a deleted key and skip a newly added one.
* **Sets of objects.** Replaying an addition can create a new object that an inverse removal cannot match by identity. See [Sets of objects](/docs/advanced-guides/patches#sets-of-objects) before designing undo and redo.

## Run the checks [#run-the-checks]

From a checkout of [the repository](https://github.com/unadlib/mutative), run the array checks and the examples in the documentation.

```sh
pnpm install --frozen-lockfile
pnpm test test/array-methods-sequences.test.ts test/array-methods-parity.test.ts
pnpm test test/immer-array-methods.test.ts test/immer-non-support.test.ts test/docs.test.ts
```

To check the data produced by the performance workloads without measuring speed, run `pnpm benchmark:immer:check`.
