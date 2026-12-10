# Immer array methods and patch correctness

This audit reproduces failures in the published **Immer 11.2.14** package, the npm `latest` version verified on 2026-11-29. It replaces the exploratory `check-immer` branch's Immer 11.1.3 dependency with the current package on a fresh branch based on Mutative `main` after PR #170. The dependency is pinned so a future Immer fix produces a visible test change.

Sources: [11.2.14 release](https://github.com/immerjs/immer/releases/tag/v11.2.14), [array methods API](https://immerjs.github.io/immer/api/), and the source shipped in the npm tarball. The separate vendored `test/immer` tree is not the package under investigation.

## Reproduce

```sh
pnpm install --frozen-lockfile
pnpm test test/immer-array-methods.test.ts

# Run correctness assertions as ordinary tests; a nonzero exit is expected.
IMMER_ARRAY_METHODS_REPRO=1 pnpm test test/immer-array-methods.test.ts

# Minimal root-array patch ordering example, with the plugin-off control.
IMMER_ARRAY_METHODS_REPRO=1 pnpm test test/immer-array-methods.test.ts \
  -t 'root array: forward patches'

# Reproduce the exhaustive 17 x 17 x 17 operation audit.
IMMER_ARRAY_METHODS_REPRO=1 pnpm test test/immer-array-methods.test.ts \
  -t 'all 4913'
```

The normal suite uses `test.fails` only for known broken correctness assertions. Those tests fail if Immer starts satisfying the contract, prompting an update to this report and the expectations. Positive assertions separately check production, native results, each replay direction, and the specific observed error. The environment flag removes expected-failure handling without changing the recipes or assertions.

The suite contains **six failing nested-array recipes, no failing root-array recipe, and five passing controls**. Each nested-array recipe runs with array methods enabled and disabled, auto-freeze on and off, and initially frozen and unfrozen input. Each also compares Mutative against the same native mutation oracle. Plugin configuration is isolated by re-importing Immer after `vi.resetModules()`; constructing another `Immer` instance does not disable a module-global plugin.

The exhaustive test composes 17 operations three times against a three-item array with auto-freeze disabled. It covers insertion, removal, reordering, direct and nested edits, drafting reads, and replacement. **All 4,913 sequences pass with the plugin disabled and, since Immer 11.2.14, also pass with the plugin enabled.** This count describes this deterministic matrix, not all possible JavaScript array operations.

## What fails

| Trigger | State production | Forward patches | Inverse patches |
| --- | --- | --- | --- |
| Edit an object returned by `shift`, `pop`, or `splice`, then reinsert it | Mutates an unfrozen base; throws for a frozen base | Replays the intended state when production succeeds | Restores already modified values instead of the original input |
| Insert a wrapper containing a moved draft, then reorder | Returns a revoked nested draft, or throws while finalizing it | Patch values also retain the revoked draft | The tested inverse patches restore the original input |

Turning auto-freeze on does not repair these failures. It freezes the result after the recipe runs. A base received from an earlier frozen result can instead make the same recipe throw during its attempted raw-object write.

The ordinary `produce` checks demonstrate that base corruption and incomplete finalization also happen without requesting patches.

## Root causes in 11.2.14

### 1. Removal methods return raw base objects

The plugin invokes mutating methods directly on the shallow copy and returns their native results. An object that was not drafted before removal remains a reference into the original base. Editing the removed object consequently changes the base before finalization and inverse patch generation. Drafting the object before removing it is included as a passing control.

See [`handleSimpleOperation` and the splice handler](https://github.com/immerjs/immer/blob/v11.2.14/src/plugins/arrayMethods.ts). This explains the original `check-immer` shift/splice failures and additionally covers `pop`. The problem occurs with either auto-freeze setting.

### 2. Nested finalization callbacks use stale insertion indices

The plugin registers nested cleanup for the index at which a wrapper was inserted. A subsequent `reverse` moves that wrapper. `handleCrossReference` checks the old position against the wrapper, then skips cleanup when it no longer matches. The nested draft remains in both the state and patch value after scope revocation, or finalization throws while reading the revoked proxy.

The negative `splice` index variant that this audit previously recorded was fixed in 11.2.14: insertion bookkeeping now normalizes against the original length. The remaining three fixtures delete the moved draft's original property before inserting the wrapper, preserving a tree-shaped final result without shared references.

See [the splice insertion bookkeeping](https://github.com/immerjs/immer/blob/v11.2.14/src/plugins/arrayMethods.ts) and [`handleCrossReference`](https://github.com/immerjs/immer/blob/v11.2.14/src/core/finalize.ts).

## Other 11.2.14 changes

The 11.2.14 release also fixed the failures this audit attributed to 11.1.18:

- Child patches no longer precede array additions, so the shifted-tail and root-array patch streams replay. All 4,913 three-operation sequences pass.
- Reordering now relocates assignment indices, so editing an original object at an inserted index no longer mutates the base or produces incorrect inverse patches.
- Negative `splice` insertion and deletion wrappers finalize correctly.
- `current()` no longer loops over a plain Set that holds drafts, and symbol-key patches replay.
- A plain Set that holds a draft is finalized without a revoked proxy, although its forward patches still lose the sibling child update.
- A Map entry keyed by an object cannot be patched: `applyPatches` throws `path doesn't resolve` for both forward and inverse patches. This is recorded in `immer-non-support.test.ts`; Mutative applies the same patches in both directions.

The plugin still hands raw base elements to callbacks and comparators. The benchmark callbacks only read, so these results are correct with the plugin; recipes that edit removed objects or callback arguments are not.

## Qualification and upgrade changes

The original array file of the exploratory `check-immer` branch has 15 recipes. Executing their state and replay assertions without comparing historical snapshots yields 15 passes with optimization disabled and five failures with optimization enabled, for both 11.1.3 and 11.1.18. The old helper computes its native expectation **after** production and compares inverse replay to the same potentially mutated base. The new suite saves both oracles before production, checks base preservation explicitly, and uses independent JSON patch replay. It adds no snapshot files.

Comparator and predicate callbacks are read-only in the new fixtures. The plugin documents that callbacks receive raw values. The report's remaining failures do not depend on mutating callback arguments, cyclic input, duplicate output references, or other unsupported graph shapes.

Upgrading from Immer 11.1.18 to 11.2.14 changes the expected failures in this suite from 234 to 96. The five historical assertions in `immer-non-support.test.ts` that were updated for 11.1.18 remain valid; the 11.2.14 upgrade adds the Set, `current()` and symbol-key fixes above and the object-keyed Map patch regression. The [selected production comparison](../perf-testing/reports/SUMMARY.md#selected-production-comparison) measures Immer 11.2.14 with the plugin off. The [plugin measurements](../perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods) use read-only callbacks.

Local validation on Node.js 24.16.0:

- The new suite: 1,726 passing assertions and 96 expected failures. With `IMMER_ARRAY_METHODS_REPRO=1`, those same 96 assertions fail as ordinary tests; every failure is in the plugin-enabled configuration.
- The complete suite: 5,802 passing assertions, 96 expected failures, and the existing eight skipped tests, across 77 test files.
- The new suite also has the same results with `NODE_ENV=production`.
- Type checking, lint, formatting, build, size, and packed-consumer checks pass.
