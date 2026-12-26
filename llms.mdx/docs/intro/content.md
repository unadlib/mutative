# Introduction (/docs/intro)

Write immutable updates with ordinary JavaScript. See what changes, what stays shared, and how Mutative checks its optimizations.

**Correctness first. Fast by default.**

Mutative is a JavaScript library for immutable updates. Change a draft with everyday operations such as assignment and `push()`. Mutative tracks your edits and produces a new state that shares unchanged objects with the previous one.

Upgrading from 2.0.2? The [2.1.0 release notes](/docs/advanced-guides/migration-v2#mutative-210-release-notes) cover changes to patch paths, recipe returns and array writes.

## What is Mutative? [#what-is-mutative]

State that React, Redux and many other libraries compare by reference must not change in place: each update produces a new state, which copies the objects on the path to every change and shares all the others. Written by hand with spread syntax, such an update grows with the depth of the change, and a missed copy changes the previous state.

For example, take a state with a list, and mark its last item as done and add a new item, first by hand and then with Mutative:

```ts
import { create } from 'mutative';

const state = {
  list: [
    { text: 'Learn TypeScript', done: true },
    { text: 'Learn React', done: true },
    { text: 'Learn Redux', done: false },
  ],
};

// By hand, copying each level on the path to the changes:
const byHand = {
  ...state,
  list: [
    ...state.list.slice(0, 2),
    { ...state.list[2], done: true },
    { text: 'Learn Mutative', done: true },
  ],
};

// With Mutative, changing a draft:
const nextState = create(state, (draft) => {
  draft.list[2].done = true;
  draft.list.push({ text: 'Learn Mutative', done: true });
});

expect(nextState).toEqual(byHand);
// The unchanged items are shared, and the base state is unchanged.
expect(nextState.list[0]).toBe(state.list[0]);
expect(state.list[2].done).toBe(false);
```

The draft is a proxy of the state: Mutative copies an object the first time the recipe changes it, and the next state shares every object that the recipe left unchanged. See [Concepts](/docs/getting-started/concepts) for how it works.

## Features and Benefits [#features-and-benefits]

* Use ordinary JavaScript on drafts of objects, arrays, Maps and Sets. [Check the original state, shared references and patch replay](/docs/getting-started/correctness).
* Common array operations run natively on a copy without a plugin. See [performance across all 103 workloads](/docs/getting-started/performance).
* Enable [auto-freeze](/docs/advanced-guides/auto-freeze) to catch later writes to the result.
* [Patches](/docs/advanced-guides/patches) support the `add`, `remove` and `replace` operations of JSON Patch. Set `pathAsArray: false` and `arrayLengthAssignment: false` for JSON Patch format on objects and arrays.
* Use [marks](/docs/advanced-guides/mark) to choose which values to draft or supply a custom shallow copy for instances without changing their classes.
* [Strict mode](/docs/advanced-guides/strict-mode) makes reads of non-draftable objects explicit.
* Use [producers](/docs/advanced-guides/currying) as reducers in Redux and other state libraries. Recipes can also be async.

## Motivation [#motivation]

**Never trade correctness for performance.** An optimized operation should preserve the documented behavior of the draft. For example, Mutative can move items directly on a copy of a dense array, but when `draft.shift()` removes a plain object from the base state, it still returns a draft. Editing it leaves the original object untouched. The [correctness guide](/docs/getting-started/correctness) shows how to verify that behavior and where drafts differ from ordinary objects.

Mutative creates drafts on demand and reuses a draft's copy for subsequent writes. Across [all 103 benchmark workloads](/docs/getting-started/performance), the geometric mean of Immer 11.2.26 time divided by Mutative 2.1.0 time was **3.48x** with each library’s defaults and **2.94x** with matched settings. Only Immer auto-freezes by default. Check the [differences from Immer](/docs/extra-topics/comparison-with-immer) when migrating.

## Next steps [#next-steps]

<Cards>
  <Card title="Installation" href="/docs/getting-started/installation">
    Add Mutative to a project, or load it from a CDN.
  </Card>

  <Card title="Usages" href="/docs/getting-started/usages">
    Update objects, arrays, Maps and Sets with `create()`.
  </Card>

  <Card title="Concepts" href="/docs/getting-started/concepts">
    Drafts, structural sharing, patches and marks.
  </Card>

  <Card title="Correctness" href="/docs/getting-started/correctness">
    Verify a queue update and replay it in both directions.
  </Card>

  <Card title="Performance" href="/docs/getting-started/performance">
    Compare default and matched settings, including slower cases.
  </Card>

  <Card title="Migration from Immer" href="/docs/advanced-guides/migration">
    Replace Immer's APIs with their Mutative counterparts.
  </Card>
</Cards>

## Credits [#credits]

Mutative is inspired by [Immer](https://immerjs.github.io/immer/), which has helped many people write simpler immutable updates. Mutative is based on the same idea, with a different implementation and more features.
