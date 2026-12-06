# Performance summary

Measurements from 2026-12-06 UTC of Mutative 2.0.2: the source of `main` at [`d14b6f1`](https://github.com/unadlib/mutative/commit/d14b6f128c751881c9defc973b5eb2a54bc7601c), with the benchmark harness of the same commit. This is the first batch that measures every one of the suite's 101 scenarios, including the two sparse-array and two fresh-return scenarios added after the previous batch. It compares Mutative with Immer 11.1.18, the pinned npm Mutative 1.3.0, and a hand-written reducer. Immer is pinned to 11.1.18 and Mitata to 1.0.34. The main comparison runs Immer without its array-method plugin; a separate dataset below enables `enableArrayMethods`.

This batch remeasures every scenario with the method of the previous one: every timing below comes from processes that each run one scenario with one library. It replaces the batch of 2026-10-12, which the [history](#history) summarizes. The raw reports remain in the ignored `perf-testing/results/2026-12-06/` directory and are not archived.

## Scope and method

Apple M1 Max, 64 GiB RAM, darwin/arm64 (kernel 27.0.0), Node 24.16.0, V8 13.6.233.17-node.49. Jobs ran sequentially with normal desktop activity.

- **Workloads.** 101 scenarios at 100 rows, of which 30 also ran at 1,000 and 10,000 rows. The [benchmark guide](../README.md#workloads-and-units) describes each one.
- **Libraries.** Mutative 2.0.2 built from the measured source, pinned npm Mutative 1.3.0, Immer 11.1.18, and the hand-written reducer that is every scenario's reference result. Each library runs both freeze modes and both patch modes, except that the hand-written reducer runs only without either, and patch application only without patch generation.
- **Timing.** Every scenario ran with every library in processes of its own (`--isolate`), three runs each, covering both freeze and patch modes in each process. Each benchmark first runs its workload for 30 ms on a throwaway fixture. The three main datasets hold 6,108 trials from 1,911 processes, and the fresh-return comparison 252 trials from 144 processes.
- **Isolation.** Code that ran earlier in a process changes how fast V8 runs a library. Copying objects with hundreds of properties took up to about 70 times as long after other code, and every library ran slower beside the others than alone. Isolated processes remove the influence of the other libraries and scenarios, not that of a real application's code.
- **Memory.** 1,110 isolated workers for 13 scenarios at 100 rows and 8 at 1,000 and 10,000 rows.

Each timing cell is one scenario, size, and mode. A time of Mutative below 95% of the comparator's counts as faster, above 105% as slower, and otherwise as within 5%. Geometric means are comparator time over Mutative time, so values above 1 favor Mutative. Scenario counts are not an application-weighted score.

## Results

### Against Immer and Mutative 1.3.0

Cells faster / within 5% / slower, and the geometric mean of comparator time over Mutative time. The Immer defaults row compares Mutative without auto-freeze with Immer with it, both without patches.

| Comparator | 100 rows | 1,000 and 10,000 rows | All |
| --- | ---: | ---: | ---: |
| Immer 11.1.18 | 382 / 11 / 1 of 394, 3.08 | 222 / 8 / 2 of 232, 4.76 | 604 / 19 / 3 of 626, 3.62 |
| Immer 11.1.18 with its defaults | 100 / 0 / 1 of 101, 6.18 | 58 / 0 / 2 of 60, 7.32 | 158 / 0 / 3 of 161, 6.58 |
| Pinned npm Mutative 1.3.0 | 353 / 40 / 1 of 394, 3.38 | 188 / 43 / 1 of 232, 6.17 | 541 / 83 / 2 of 626, 4.22 |
| Hand-written reducer | 7 / 0 / 91 of 98, 0.11 | 11 / 3 / 42 of 56, 0.13 | 18 / 3 / 133 of 154, 0.12 |

Against Immer by workload group, faster / within 5% / slower and geometric mean:

| Group | 100 rows | 1,000 rows | 10,000 rows |
| --- | ---: | ---: | ---: |
| Upstream workloads | 83 / 1 / 0, 2.07 | — | — |
| Reads | 20 / 0 / 0, 1.57 | 12 / 0 / 0, 1.58 | 12 / 0 / 0, 1.61 |
| No-op producers | 4 / 4 / 0, 1.62 | — | — |
| Small state | 12 / 0 / 0, 1.64 | — | — |
| Sparse arrays | 3 / 0 / 1, 1.31 | — | — |
| Mutation density | 12 / 0 / 0, 2.11 | 4 / 0 / 0, 1.89 | 4 / 0 / 0, 1.84 |
| Array methods | 132 / 0 / 0, 5.76 | 20 / 0 / 0, 23.94 | 20 / 0 / 0, 33.83 |
| Moved elements | 4 / 0 / 0, 14.63 | 4 / 0 / 0, 27.77 | 4 / 0 / 0, 43.91 |
| Map and Set | 45 / 3 / 0, 2.34 | 25 / 3 / 0, 2.68 | 25 / 3 / 0, 2.49 |
| Object records | 11 / 1 / 0, 1.25 | 8 / 0 / 0, 2.38 | 8 / 0 / 0, 1.61 |
| Class instances | 6 / 2 / 0, 1.73 | 6 / 0 / 2, 1.61 | 6 / 2 / 0, 1.65 |
| Deep path | 4 / 0 / 0, 1.52 | — | — |
| Push and insert | 8 / 0 / 0, 1.95 | 4 / 0 / 0, 2.49 | 4 / 0 / 0, 3.46 |
| Patch application | 6 / 0 / 0, 4.06 | 4 / 0 / 0, 1.61 | 4 / 0 / 0, 1.57 |
| Returned values | 20 / 0 / 0, 4.11 | 12 / 0 / 0, 5.50 | 12 / 0 / 0, 8.92 |
| Searches | 12 / 0 / 0, 5.04 | 12 / 0 / 0, 8.27 | 12 / 0 / 0, 9.56 |

The 3 cells slower than Immer all have auto-freeze on: `sparse-fill-slots` at 100 rows took 46.5 µs against 36.0 µs, and `class-wide-update` at 1,000 rows 443 µs against 253 µs without patches and 437 µs against 256 µs with them. The 2 cells slower than Mutative 1.3.0 are `update-largeObject1-reuse` at 100 rows, 853 µs against 812 µs, and `return-filter` at 10,000 rows, 2,945 µs against 2,778 µs. With each library's defaults, Mutative is slower only in `return-replace`, at every size: without auto-freeze it searches the returned state for drafts, which Immer's auto-freeze skips because the state is frozen (28.0 µs, 271 µs and 2.69 ms against 0.82 µs).

### Replacement returns with `rawReturn()` and default freeze settings

For a replacement value that contains no drafts, Mutative's `rawReturn()` skips the search through that value. The following comparison uses each library's default freeze setting: Mutative `return-replace-raw` with auto-freeze off, and Immer `return-replace` with auto-freeze on. Both have patches off, and Immer's array-method plugin is off. Both recipes return a new root with replaced rows; only the Mutative recipe wraps it in `rawReturn()`.

Microseconds per call, using the same batch's medians of three independent-process means. Ratios and time reductions are calculated from the unrounded values.

| Rows | Mutative `rawReturn()`, freeze off | Immer ordinary return, freeze on | Immer/Mutative | Mutative time reduction |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.278 | 0.819 | 2.95 | 66.1% |
| 1,000 | 0.274 | 0.812 | 2.96 | 66.3% |
| 10,000 | 0.279 | 0.828 | 2.97 | 66.3% |

Mutative's time stays approximately constant as the payload grows because it skips the draft search. Ordinary `return-replace` with auto-freeze off takes 28.0 µs, 271 µs, and 2.69 ms at these sizes. `rawReturn()` requires the entire returned value to contain no drafts; it cannot replace ordinary returns that include draft references. Immer's inputs and payloads are pre-frozen, so its times exclude the first freeze of external data. Mutative's inputs and payloads are unfrozen.

### Fresh data returned with default freeze settings

The `return-*` scenarios return rows that the harness creates before it measures, and that it freezes with the base state when auto-freeze is on, so Immer's default auto-freeze finds them frozen and skips them. Data that arrives with an update, such as a response parsed from JSON, is not frozen yet. `return-fresh` returns the same new root with rows that each call creates, and `return-fresh-raw` wraps that root in `rawReturn()`; Immer has no equivalent and returns the plain root in both. The two scenarios ran at all three sizes with every library in processes of its own, three runs each, patches off.

Microseconds per call, medians of three runs:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| return-fresh | 100 | off | 30.2 | 29.6 | 62.0 | 1.45 |
| return-fresh | 1,000 | off | 299 | 294 | 605 | 15.4 |
| return-fresh | 10,000 | off | 3,057 | 3,030 | 6,841 | 191 |
| return-fresh | 100 | on | 47.1 | 45.5 | 89.0 | — |
| return-fresh | 1,000 | on | 473 | 444 | 868 | — |
| return-fresh | 10,000 | on | 4,747 | 4,572 | 9,086 | — |
| return-fresh-raw | 100 | off | 2.52 | 2.55 | 61.3 | 1.45 |
| return-fresh-raw | 1,000 | off | 19.6 | 19.4 | 597 | 15.4 |
| return-fresh-raw | 10,000 | off | 227 | 227 | 6,837 | 191 |
| return-fresh-raw | 100 | on | 17.9 | 18.1 | 88.7 | — |
| return-fresh-raw | 1,000 | on | 175 | 176 | 852 | — |
| return-fresh-raw | 10,000 | on | 1,754 | 1,760 | 9,086 | — |

With each library's defaults, Immer freezes the fresh rows and Mutative searches them for drafts, so Immer took 2.95, 2.90 and 2.97 times as long at 100, 1,000 and 10,000 rows, the reverse of `return-replace`, whose pre-frozen rows the controls of the same runs returned in 0.82–0.83 µs for Immer with its default against 28.0 µs, 271 µs and 2.69 ms for Mutative without auto-freeze. `rawReturn()` returns the fresh rows in 1.19–1.43 times the time of the hand-written reducer, which only creates them; with auto-freeze it freezes them without searching them first, in 37–38% of the time of an ordinary return. Every time includes creating the rows. With auto-freeze, Mutative 2.0.2 took 3.6–6.5% longer than Mutative 1.3.0 in these cells; without it, the two took the same time within 3%.

### Large arrays

Against Immer without its array-method plugin, by size and mode, over the 30 scaling scenarios: cells faster / within 5% / slower, and geometric means of Immer time over Mutative time. The moves are `array-shift-nested`, `array-unshift-nested`, `array-splice-insert-nested`, `array-reverse-nested` and `array-reverse-primitive`.

| Rows | Freeze | Patches | All scenarios | Geometric mean | Moves, geometric mean | Moves, range |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | off | off | 29 / 1 / 0 | 8.57 | 208 | 71–489 |
| 1,000 | off | on | 27 / 1 / 0 | 4.22 | 7.2 | 6.2–8.0 |
| 1,000 | on | off | 28 / 1 / 1 | 3.96 | 32.5 | 19.1–42.0 |
| 1,000 | on | on | 27 / 0 / 1 | 2.78 | 6.7 | 6.0–7.2 |
| 10,000 | off | off | 29 / 1 / 0 | 10.67 | 471 | 196–1,153 |
| 10,000 | off | on | 27 / 1 / 0 | 4.68 | 8.9 | 5.2–10.9 |
| 10,000 | on | off | 28 / 2 / 0 | 4.21 | 40.2 | 23.1–50.6 |
| 10,000 | on | on | 27 / 1 / 0 | 2.89 | 7.8 | 5.2–10.3 |

Immer time over Mutative time for the moves at 10,000 rows, by freeze and patch mode:

| Scenario | Off, off | Off, on | On, off | On, on |
| --- | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,153 | 9.9 | 47.5 | 8.0 |
| array-unshift-nested | 536 | 10.9 | 50.6 | 10.3 |
| array-splice-insert-nested | 196 | 9.4 | 23.1 | 7.1 |
| array-reverse-nested | 627 | 10.4 | 43.1 | 9.6 |
| array-reverse-primitive | 305 | 5.2 | 43.9 | 5.2 |

The gap widens with size. With freeze and patches off, the moves were 208 times faster at 1,000 rows and 471 times at 10,000 on geometric mean: Mutative moves elements natively on its copy, while Immer moves each element through its draft proxy. Removing the first of 10,000 rows took 7.93 µs against 9,145 µs. With patches, both libraries emit one patch per moved index, which bounds the gain to 5–11 times. At these sizes Immer was faster only in `class-wide-update` with freeze on at 1,000 rows, in both patch modes, which the limits below discuss, and within 5% in Map updates without freezing, the remaining freeze-on cell of `class-wide-update` at 10,000 rows, and two cells of `set-read`, where both libraries only read the Set.

### Freeze off, patches on

With patches on and freeze off, Mutative was faster than Immer in 148 of 152 cells and within 5% in the other 4 (3.38). It was faster than Mutative 1.3.0 in 129 and within 5% in 23 (4.57). In the 75 array-related cells, array methods, the update of a moved row, searches and the upstream array workloads at every size, it was faster than both in every cell: 4.38 times Immer and 11.39 times Mutative 1.3.0 on geometric mean.

Patches cost little when an update changes a few paths. They added a median 1% to Mutative's time at 1,000 and 10,000 rows and 20% at 100 rows. The former `benchmark:base` workload, `push-and-insert` at 10,000 rows, took 71.0 µs without patches and 71.2 µs with them; Mutative 1.3.0 went from 73.2 µs to 222 µs, and Immer from 182 µs to 388 µs. Moving elements is the exception: both libraries emit one patch per moved index, so `shift` at 10,000 rows produces 10,000 forward and 10,000 inverse patches in each. Mutative's time grows from 7.93 µs to 1,146 µs, against 11,389 µs for Immer producing the same patches.

Array methods on nested rows at 100 rows, in µs per call. The primitive and shallow shapes behave alike; over all 33 cells Mutative is 7.98 times faster than Immer (1.2–98) and 8.02 times faster than Mutative 1.3.0 (1.1–115).

| Operation | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| push | 3.72 | 4.75 | 4.14 | 1.28 | 1.11 |
| pop | 1.32 | 3.56 | 1.97 | 2.70 | 1.50 |
| shift | 0.77 | 72.2 | 82.8 | 93.85 | 107.51 |
| unshift | 3.32 | 76.8 | 87.8 | 23.14 | 26.44 |
| splice, insert | 3.40 | 41.6 | 45.7 | 12.22 | 13.43 |
| splice, remove | 0.79 | 37.7 | 42.6 | 47.96 | 54.15 |
| splice, replace | 3.36 | 7.16 | 4.73 | 2.13 | 1.41 |
| fill | 3.83 | 5.13 | 4.71 | 1.34 | 1.23 |
| copyWithin | 1.96 | 2.68 | 3.55 | 1.37 | 1.81 |
| sort | 93.5 | 122 | 155 | 1.31 | 1.66 |
| reverse | 0.74 | 72.3 | 84.8 | 98.20 | 115.08 |

The array workloads of the upstream suite at 100 rows:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| add | 1.59 | 1.87 | 2.07 | 1.18 | 1.30 |
| remove | 0.79 | 73.0 | 86.2 | 92.16 | 108.84 |
| filter | 23.6 | 32.2 | 36.9 | 1.36 | 1.56 |
| concat | 0.76 | 0.79 | 0.90 | 1.04 | 1.18 |
| mapNested | 42.6 | 61.1 | 81.8 | 1.43 | 1.92 |
| sortById-reverse | 55.4 | 72.3 | 96.4 | 1.31 | 1.74 |
| reverse-array | 0.73 | 71.3 | 85.9 | 97.33 | 117.30 |
| update-multiple | 5.76 | 9.35 | 11.5 | 1.62 | 2.00 |
| remove-high | 18.0 | 45.8 | 48.5 | 2.54 | 2.69 |
| remove-reuse | 7.90 | 666 | 781 | 84.29 | 98.85 |
| mixed-sequence | 50.5 | 76.4 | 97.7 | 1.51 | 1.93 |

Moving elements at 1,000 and 10,000 rows, with Immer's array-method plugin from the plugin datasets for reference:

| Scenario | Rows | Mutative | Immer | Mutative 1.3.0 | Immer + plugin |
| --- | ---: | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,000 | 1.46 | 714 | 834 | 26 |
| array-unshift-nested | 1,000 | 4.78 | 719 | 830 | 30 |
| array-splice-insert-nested | 1,000 | 5.23 | 371 | 414 | 31 |
| array-reverse-nested | 1,000 | 2.00 | 709 | 838 | 26 |
| array-reverse-primitive | 1,000 | 1.99 | 417 | 382 | 23 |
| array-shift-nested | 10,000 | 7.93 | 9,145 | 9,680 | 440 |
| array-unshift-nested | 10,000 | 17.8 | 9,525 | 9,690 | 443 |
| array-splice-insert-nested | 10,000 | 22.8 | 4,466 | 4,537 | 447 |
| array-reverse-nested | 10,000 | 14.6 | 9,124 | 10,202 | 442 |
| array-reverse-primitive | 10,000 | 14.5 | 4,427 | 4,009 | 393 |

#### Why Immer's array-method plugin is not the main comparator

Immer's optional `enableArrayMethods()` also runs array methods on the draft's copy, and with patches it comes within 1.2–2.3 times of Mutative on the moves above. The comparisons nevertheless run Immer without it, because in Immer 11.1.18 the plugin breaks guarantees that its other configurations and Mutative keep. [`test/immer-array-methods.md`](../../test/immer-array-methods.md) reproduces four root causes:

- `shift`, `pop` and `splice` return raw base objects. Editing a removed object changes the previous state, or throws when that state is frozen.
- `reverse` and `sort` can expose original objects at inserted indices as raw values, with the same effect; inverse patches then restore the modified values instead of the original ones.
- After an insertion, edits to the shifted tail emit child patches before the array additions, so the forward patches cannot be replayed.
- Reordering a wrapper that holds a moved draft, or a negative `splice` index, leaves revoked drafts in the result and in patch values.

Of 4,913 three-step operation sequences, 123 violate at least one of these contracts with the plugin and none without it. The plugin also hands raw base elements to callbacks and comparators, which is why it beats Mutative in `find`, `findIndex`, `filter` and object `sort` cells: the callback reads the base without drafting it. The benchmark callbacks only read, so these results are correct with the plugin; recipes that edit removed objects or callback arguments are not.

### Searches of changed arrays

The `search-*` scenarios find the last row of an array of nested rows and update it after the producer changed the array: `search-draft` searches the draft after updating the first row, `search-current` searches a `current()` snapshot after the same update, and `search-current-shifted` searches a snapshot after `shift()`. Microseconds per scenario, medians of three runs, patches off:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| search-draft | 100 | off | 21.6 | 38.5 | 30.9 | 0.15 | 1.43 |
| search-draft | 100 | on | 24.1 | 41.3 | 39.2 | — | 1.63 |
| search-current | 100 | off | 13.7 | 45.6 | 246 | 0.15 | 17.95 |
| search-current | 100 | on | 16.0 | 48.4 | 36.2 | — | 2.26 |
| search-current-shifted | 100 | off | 3.78 | 152 | 100 | 0.14 | 26.46 |
| search-current-shifted | 100 | on | 6.00 | 156 | 109 | — | 18.17 |
| search-draft | 1,000 | off | 213 | 359 | 286 | 0.95 | 1.34 |
| search-draft | 1,000 | on | 229 | 378 | 361 | — | 1.58 |
| search-current | 1,000 | off | 25.6 | 353 | 2,398 | 0.94 | 93.67 |
| search-current | 1,000 | on | 43.5 | 376 | 269 | — | 6.18 |
| search-current-shifted | 1,000 | off | 23.6 | 1,488 | 971 | 0.92 | 41.14 |
| search-current-shifted | 1,000 | on | 42.6 | 1,505 | 1,049 | — | 24.62 |
| search-draft | 10,000 | off | 1,962 | 3,582 | 2,919 | 67.1 | 1.49 |
| search-draft | 10,000 | on | 2,135 | 3,810 | 3,678 | — | 1.72 |
| search-current | 10,000 | off | 182 | 3,637 | 24,247 | 67.4 | 133.23 |
| search-current | 10,000 | on | 362 | 3,855 | 2,558 | — | 7.07 |
| search-current-shifted | 10,000 | off | 268 | 17,667 | 12,684 | 67.4 | 47.30 |
| search-current-shifted | 10,000 | on | 445 | 17,923 | 13,293 | — | 29.87 |

A snapshot search was faster than the draft search at every size: 1.6 times at 100 rows, 8.3 times at 1,000 and 10.8 times at 10,000 with freeze off. The draft search drafts every row it visits, while `current()` copies the changed array from its current elements. After `shift()`, the search at 10,000 rows took 268 µs. Immer's `current()` walks every unfrozen object, so with freeze off its snapshot searches are slower than its draft search.

### Map and Set values

Microseconds per scenario at 100 entries, patches off, freeze off:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Hand-written | Immer/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| map-update | 4.72 | 5.11 | 5.42 | 3.80 | 1.08 |
| map-read | 29.8 | 47.1 | 49.9 | 0.26 | 1.58 |
| map-forEach | 2.62 | 3.28 | 9.49 | 0.60 | 1.25 |
| map-set-beside | 9.21 | 23.5 | 17.6 | 4.49 | 2.55 |
| set-add | 0.73 | 6.04 | 6.93 | 0.46 | 8.27 |
| set-delete | 0.65 | 5.98 | 6.90 | 0.51 | 9.20 |
| set-read | 0.65 | 0.69 | 5.01 | 0.03 | 1.06 |
| set-update | 3.53 | 43.9 | 9.33 | 2.17 | 12.42 |

### Patch application

The `apply-*` scenarios time Mutative's `apply()` and Immer's `applyPatches()` on an array of nested rows. They replace the nested value of the first 10% of rows, insert, remove and replace rows, or replace every row with a detached copy of its mirror, as the forward patches of a reversal would. Both libraries deep-clone patch values while applying them. These scenarios run with patches off, and the hand-written reducer does not run them. Microseconds per patch application:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| apply-update-10pct | 100 | off | 7.45 | 20.5 | 12.6 | 1.69 |
| apply-array-ops | 100 | off | 3.15 | 120 | 105 | 33.15 |
| apply-reverse | 100 | off | 98.6 | 138 | 138 | 1.40 |
| apply-update-10pct | 100 | on | 11.7 | 25.0 | 23.2 | 1.98 |
| apply-array-ops | 100 | on | 5.63 | 123 | 112 | 19.89 |
| apply-reverse | 100 | on | 117 | 156 | 168 | 1.44 |
| apply-update-10pct | 1,000 | off | 75.1 | 195 | 123 | 1.64 |
| apply-update-10pct | 1,000 | on | 110 | 233 | 218 | 1.98 |
| apply-reverse | 1,000 | off | 968 | 1,357 | 1,371 | 1.42 |
| apply-reverse | 1,000 | on | 1,147 | 1,539 | 1,674 | 1.46 |
| apply-update-10pct | 10,000 | off | 786 | 1,983 | 1,246 | 1.58 |
| apply-update-10pct | 10,000 | on | 1,115 | 2,357 | 2,222 | 1.99 |
| apply-reverse | 10,000 | off | 10,757 | 14,637 | 14,804 | 1.38 |
| apply-reverse | 10,000 | on | 12,789 | 16,696 | 17,706 | 1.38 |

### Selected times

Microseconds per complete scenario, medians of three runs.

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| small-object-update | 100 | off | off | 0.54 | 0.84 | 0.71 | 0.03 | 1.31 |
| read-index | 100 | off | off | 47.7 | 64.4 | 89.6 | 0.15 | 1.88 |
| rtkq-sequence | 100 | off | off | 1,075 | 1,975 | 1,226 | 374 | 1.14 |
| sortById-reverse | 100 | off | off | 55.4 | 96.4 | 72.3 | 1.24 | 1.31 |
| array-shift-nested | 100 | off | off | 0.77 | 82.8 | 72.2 | 0.05 | 93.85 |
| update-largeObject1 | 100 | off | off | 57.7 | 56.0 | 160 | 133 | 2.77 |
| update-largeObject1 | 100 | on | off | 128 | 148 | 251 | — | 1.97 |
| object-update | 100 | off | off | 3.29 | 6.27 | 3.63 | 2.25 | 1.10 |
| map-update | 100 | off | off | 4.72 | 5.42 | 5.11 | 3.80 | 1.08 |
| set-update | 100 | off | off | 3.53 | 9.33 | 43.9 | 2.17 | 12.42 |
| class-update | 100 | on | off | 3.99 | 5.43 | 9.54 | — | 2.39 |
| apply-array-ops | 100 | off | off | 3.15 | 120 | 105 | — | 33.15 |
| return-filter | 100 | off | off | 25.1 | 27.2 | 34.3 | 0.20 | 1.37 |
| return-fresh | 100 | off | off | 30.2 | 29.6 | 62.0 | 1.45 | 2.05 |
| return-fresh-raw | 100 | off | off | 2.52 | 2.55 | 61.3 | 1.45 | 24.34 |
| search-current | 100 | off | off | 13.7 | 45.6 | 246 | 0.15 | 17.95 |
| array-splice-insert-nested | 1,000 | off | off | 5.23 | 414 | 371 | 2.16 | 70.98 |
| object-update | 1,000 | off | off | 57.4 | 57.9 | 138 | 134 | 2.41 |
| class-wide-update | 1,000 | on | off | 443 | 440 | 253 | — | 0.57 |
| map-update | 1,000 | off | off | 41.9 | 42.7 | 42.4 | 40.6 | 1.01 |
| array-shift-nested | 10,000 | off | off | 7.93 | 9,680 | 9,145 | 1.43 | 1,153.01 |
| array-unshift-nested | 10,000 | off | off | 17.8 | 9,690 | 9,525 | 30.2 | 535.88 |
| array-reverse-nested | 10,000 | off | off | 14.6 | 10,202 | 9,124 | 10.5 | 626.66 |
| array-reverse-nested | 10,000 | off | on | 1,116 | 292,386 | 11,557 | — | 10.35 |
| read-index | 10,000 | off | off | 5,471 | 8,793 | 10,157 | 56.6 | 1.86 |
| set-update | 10,000 | off | off | 574 | 1,109 | 6,597 | 429 | 11.48 |
| object-update | 10,000 | off | off | 1,279 | 1,270 | 2,231 | 2,222 | 1.74 |
| apply-reverse | 10,000 | off | off | 10,757 | 14,637 | 14,804 | — | 1.38 |
| push-and-insert | 10,000 | off | on | 71.2 | 222 | 388 | — | 5.46 |
| return-replace | 10,000 | on | off | 0.56 | 2,811 | 0.83 | — | 1.47 |
| return-filter | 10,000 | off | off | 2,945 | 2,778 | 4,721 | 81.4 | 1.60 |
| search-current-shifted | 10,000 | off | off | 268 | 17,667 | 12,684 | 67.4 | 47.30 |

### Against a hand-written reducer

The hand-written reducer is faster than Mutative in 133 of 154 cells, and across all 154 Mutative takes 8.3 times as long on geometric mean: the reducer copies only what each update changes and has no draft to create, track, or finalize. Mutative is faster in 18 cells, by 1.5–3.3 times. Fifteen copy wide objects: objects with 1,000 and 3,000 properties, records with 1,000 or 10,000 keys, and class instances with 100 or more fields. One inserts at the front of an array of 10,000 rows, where the reducer's spread copies every element and `unshift` runs natively on the draft's copy: 17.8 µs against 30.2 µs. Two add a number to a Set of 1,000 or 10,000 numbers, which Mutative copies with `Set.prototype.difference`, faster than the reducer's `new Set()`: 1.33 µs against 4.35 µs and 39.0 µs against 71.3 µs. The hand-written reducer is the same spread-based code that validates every scenario; faster hand-written code exists for many of them.

### Memory

Sampled allocation of Mutative was below Mutative 1.3.0 in 108 of 114 memory cells. The exceptions are `noop-empty` in three modes, by 2–13% (at most 4.4 KiB against 4.2 KiB), `map-update` at 1,000 entries with patches in both freeze modes, by less than 2%, and `map-update` at 10,000 entries with auto-freeze and patches, by 20% (3.78 MiB against 3.14 MiB). It was below Immer in 79 of 114 cells: lower for reads, array moves, Set additions, returned filters, and patch application; higher for Map drafts (up to 2.4 times at 1,000 and 10,000 entries with auto-freeze), the push-and-insert fixture (1.1–2.6 times), the 1,000-key record (113 against 16 KiB), class instances with auto-freeze (1.4–1.6 times), and by a few KiB for no-op, small-object, record, and class-instance producers.

| Scenario | Rows | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| read-index | 100 | off | 100.0 | 154.0 | 194.0 | 1.7 |
| push-and-insert | 100 | off | 115.0 | 1,366.6 | 66.4 | 19.8 |
| object-update | 1,000 | off | 112.8 | 1,317.4 | 16.1 | 11.0 |
| set-add | 10,000 | off | 331.1 | 2,875.4 | 1,613.0 | 325.4 |
| array-reverse-nested | 10,000 | off | 89.1 | 11,075.4 | 12,898.6 | 83.6 |
| array-reverse-nested | 10,000 | on | 3,001.4 | 268,300.8 | 15,082.0 | — |

Sampled KiB allocated per iteration with freeze off, medians of three isolated workers. With patches, nested reverse at 10,000 rows retains about 1,760 KiB per output, against 9,650 KiB for Mutative 1.3.0 and 1,760 KiB for Immer.

### Immer with `enableArrayMethods`

The plugin datasets rerun the array-related scenarios with Immer's array-method plugin enabled, measuring only Mutative and Immer (`--library both --immer-array-methods`), each in processes of its own: 52 scenarios at 100 rows and 16 at 1,000 and 10,000 rows, in both freeze and patch modes, 1,968 trials in 504 processes. All trials pass the correctness checks. These scenarios only read in their callbacks, so the plugin's documented behavior, raw objects handed to callbacks and returned from removals, does not change their results; [`test/immer-array-methods.md`](../../test/immer-array-methods.md) records the failures it causes when they write. The [freeze-off, patches-on section](#why-immers-array-method-plugin-is-not-the-main-comparator) explains why the main comparison leaves the plugin off.

| Comparator | Faster / within 5% / slower | Geometric mean Immer/Mutative |
| --- | ---: | ---: |
| Immer 11.1.18 with `enableArrayMethods`, all plugin cells | 264 / 4 / 60 of 328 | 1.89 |
| Array-method scenarios only | 158 / 1 / 13 of 172 | 2.38 |

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Immer + plugin | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| array-shift-nested | 10,000 | off | off | 7.93 | 440 | 55.03 |
| array-shift-nested | 10,000 | off | on | 1,128 | 1,530 | 1.36 |
| array-shift-nested | 10,000 | on | off | 213 | 1,166 | 5.49 |
| array-reverse-nested | 10,000 | off | off | 14.6 | 442 | 30.35 |
| array-reverse-nested | 10,000 | off | on | 1,107 | 1,502 | 1.36 |
| array-splice-insert-nested | 10,000 | off | off | 22.5 | 447 | 19.93 |
| array-reverse-primitive | 10,000 | off | off | 14.5 | 393 | 27.20 |
| array-shift-nested | 1,000 | off | on | 107 | 131 | 1.22 |
| array-shift-nested | 100 | off | off | 0.76 | 2.67 | 3.50 |
| array-push-primitive | 100 | off | off | 1.14 | 0.81 | 0.71 |
| array-sort-nested | 100 | off | off | 94.0 | 8.74 | 0.09 |
| search-draft | 10,000 | off | off | 1,977 | 94.6 | 0.05 |
| read-missing | 10,000 | off | off | 1,824 | 72.8 | 0.04 |

Immer with the plugin is faster in 60 cells. Most are scenarios where the plugin hands raw base elements to a callback or comparator, which Mutative never does: `find` in `read-missing` (25 times at 1,000 and 10,000 rows), `findIndex` in `remove-high`, `remove-high-reuse` and `search-draft` (up to 24 times at 10,000 rows), `filter` in `filter` and `return-filter`, and sorts of objects in `sortById-reverse`, `array-sort-shallow` and `array-sort-nested`. The others are `push` and `pop` on 100 rows with freeze and patches off, which Mutative leaves on the proxy path: 1.1–1.3 µs against 0.7–1.0 µs, and `add`, which pushes a row. Every `shift`, `unshift`, `splice` and `reverse` cell is faster than Immer with the plugin; at 10,000 rows by 20–55 times with freeze and patches off, 5.5–9.3 times with freeze on, and 1.4–2.3 times with patches on. So is every cell of `shift-and-update`, by 1.3–3.4 times.

### Changes since the previous batch

Against the same 614 cells of the previous batch, this batch's Mutative times are 3.8% longer on geometric mean. The unchanged comparators drifted too: Immer's times are 5.0% longer, Mutative 1.3.0's 5.5%, and the hand-written reducer's 7.0%. Since neither comparator changed code or harness, this is an environmental shift between the two batches, not a Mutative regression; the ratios above compare libraries measured together. At 100 rows Mutative's times are 3.0% longer on geometric mean, at 1,000 rows 4.2% and at 10,000 rows 6.4%.

The cells that changed most are listed without attribution, because this batch did not A/B the source commits: `map-read` at 10,000 entries took 4.56 ms instead of 3.41 ms and at 1,000 entries 322 µs instead of 305 µs; `set-add` at 10,000 items took 39.0 µs instead of 29.5 µs; and `read-forEach` at 10,000 rows took 4.53 ms instead of 3.83 ms. Some cells moved the other way: with patches, `set-add` at 1,000 entries took 18.8 µs instead of 29.7 µs, and `array-splice-insert-nested` at 10,000 rows 568 µs instead of 713 µs. The number of cells slower than Immer fell from 6 to 3, and the number slower than Mutative 1.3.0 from 9 to 2.

## Tradeoffs and limits

- Returned values: without auto-freeze, Mutative searches every object of a returned value for drafts, as Immer does: `return-replace` took 2.69 ms at 10,000 rows, against 6.50 ms for Immer without auto-freeze. Immer's default auto-freeze skips frozen values (0.83 µs), and so do production builds of Mutative with auto-freeze (0.56 µs). Wrapping the value in `rawReturn()` skips the search (0.28 µs). Immer's default only skips values that are already frozen: returning fresh rows made it freeze them, 9.09 ms at 10,000 rows against 3.06 ms for Mutative's search; see [fresh data returned with default freeze settings](#fresh-data-returned-with-default-freeze-settings).
- A Set draft copies the Set on its first change and rebuilds it in order once an item that the recipe read through an iterator changed: `set-update` took 574 µs at 10,000 items, against 429 µs for the hand-written reducer, which copies the Set once. With patches, a Set that added or deleted items compares every original item with its copy and every item of the copy with the original: `set-add` took 397 µs with patches at 10,000 items, against 39.0 µs without. Copying the Map dominates `map-update` at 10,000 entries in every library, about 565 µs.
- After `reverse()`, or after moves whose last offset does not lead back to an element, Mutative finds a moved row's original index by searching the original array from its end with `lastIndexOf`, which V8 runs about 15 times as slowly on frozen, sealed and non-extensible arrays. Editing the middle row of 10,000 frozen rows took 310 µs after `reverse()`, against 188 µs after `shift()`, measured outside the suite. An element with more than 16 later copies is searched for backward over at most the last doubled step of its forward searches, which a long run of copies makes long: `shift()` and eight reads of 10,000 rows whose first half holds two objects in turn took 655 µs on frozen input, against 330 µs when the lookups followed every copy forward.
- With auto-freeze, Immer updates class instances with many fields faster: one with 1,000 fields in 253 µs against 443 µs, and ones with 100 or 10,000 fields within 5% without patches. Without freezing Mutative is faster, 106 µs against 222 µs at 1,000 fields, so the difference lies in freezing Mutative's copy, which it makes property by property with descriptors where Immer 11 uses `Object.assign`.
- Even in processes of their own, some cells varied between processes of the same build by up to about 1.8 times, for example `remove-reuse` with freeze on and Immer's `read-forEach` at 10,000 rows. `class-wide-update` without freezing at 1,000 rows took either about 100 µs or about 200 µs, and the hand-written reducer's searches at 10,000 rows either about 23 µs or about 67 µs. The freeze-on upstream workloads at 100 rows vary most among Mutative's cells. Medians of three processes absorb one outlier, not two; compare such cells through geometric means rather than one by one.
- Isolated processes measure each library without the other libraries and scenarios, not inside a real application, whose own code also changes V8's state; wide-object timings in particular depend on it, by up to about 70 times.
- Freeze-on inputs are already frozen, so freezing cold external data is excluded. Allocation is sampled, and small retained deltas are noisy. All measurements come from one machine and Node.js; browser engines may differ: in WebKit 26.4, `Object.freeze` of a 10,000-element array took about 2.4 ms and every scan of a frozen array was slow, so an update of 10,000 frozen rows took several milliseconds there with every build.
- Bundle size: as the README measures it with esbuild 0.28.2, importing only `create` bundles to 8.7 kB with Brotli against 3.6 kB for Immer's `produce`, and with patches, Map and Set support and array methods to 9.4 kB against 6.4 kB for Immer with its plugins. `size-limit` measures the production CJS artifact at 9.49 kB against its 9.6 kB cap (9,280 Brotli bytes), and the ESM consumers of `create` and of all exports at 8.27 kB and 9.34 kB against 8.4 kB and 9.5 kB.

## Native array method contract

The fast paths are made for data arrays. On them, values, own-property presence and patch replay match plain JS on a copy, and drafts, strict mode and unchanged calls behave as on the proxy path:

- `shift`, `unshift`, `splice` and `reverse` run natively on the draft's copy of a plain array without holes. Elements that are `undefined` are ordinary values and move natively. A hole reads as `undefined`, so an array in which the `includes` builtin finds no `undefined` has none; only arrays that hold `undefined` are checked index by index with the `in` operator, the HasProperty check of the native algorithms. The result is cached per draft until a length change or an assignment past the end.
- `indexOf`, `lastIndexOf` and `includes` run natively on the current array and give the proxy path's results, comparing elements as a read returns them. Drafts, values assigned in the recipe, non-draftable objects and primitives are found. An object of the base state is drafted on read and never found, whether or not it was read before, unless the recipe assigned or inserted it and it is not at its original index; search `original(draft)` to compare original objects. A native hit on such an object is skipped and the search continues past it. A hit on an inherited element, or on a base element of an array with holes, is decided by the proxy path. The search never reads a property of the value it is given.
- In strict mode, outside `unsafe()`, optimized calls on an array that may hold objects take the proxy path unchanged, so reading a non-draftable element fails exactly where it always did. Arrays of primitives, recognized with `typeof`, keep the native paths.
- Elements are moved and compared without being inspected. The proxy path inspects each element it reads, so an element that is itself a Proxy may see fewer calls to its internal methods on the native paths, never more and never at other times; for example, a revoked Proxy element that a native search passes over does not throw.
- `sort` and `join` run natively on arrays of primitives.
- Removed elements are returned as drafts, patches replay in both directions, and a call that changes nothing keeps the state. Calls that cannot change the array (`unshift()` without arguments, `reverse()` of one element, an empty `splice`) are settled before any element is read or copied, and a `splice` that replaces elements with equal values reads only the replaced range.
- A method recognizes its receiver by identity: the array whose method was read last, or an array of a live producer registered when another array's method was read after it. A borrowed method called on any other object runs the native method on it without reading a property first. The reference to the last array is released when its producer ends, by any path, and drafts of `create` without a recipe are only registered weakly.
- Sparse arrays, array subclasses, an own `constructor` or `Symbol.isConcatSpreadable`, arrays under a custom `mark`, every method with a callback, `at`, `slice`, `fill` and `copyWithin` use the proxy path. An argument that can run user code is converted on the proxy path, so a conversion that changes the array is observed as the native methods do.
- Index accessors are outside the contract: their values are read as data, and the number and order of getter calls, their re-entrant effects on the draft, and the identity of objects they return are not guaranteed to match element-by-element execution through the proxy. Plain JS on a copy is the reference for every supported input; the proxy path itself is not, because it turns `delete` into an `undefined` assignment.

## Source and artifact identity

The measured source is that of [`d14b6f1`](https://github.com/unadlib/mutative/commit/d14b6f128c751881c9defc973b5eb2a54bc7601c), the head of `main` when the batch ran, whose `package.json` says 2.0.2. This build is not a published npm package; the published 2.0.2 predates it. The harness is the one of the same commit, built in the current checkout. Every dataset reports the same source and production hashes.

SHA-256 identities (`source` uses the sorted path/content algorithm in [`build.mjs`](../build.mjs); `production` is `dist/mutative.cjs.production.min.js`):

```text
Measured source:      5d2d8920f20201a71e5dd0e398a6d353e6bcc111001eb7e3e65170cd2ca155c2
Measured production:  663592e3c93ed5f6a1f13e6b73ceddd225e7e4383c8c5a58c07315934e46b9e9
Pinned v1 production: 15ad9df11178c64f80e66797ffe784a4eeedfb03759ca59ef61a64f4142fde41
Immer production:     30fec64eb16c235f5fe771ed7e4be08eb0f67cb46c44917424a6e643f3d677b9
```

The pinned v1 and Immer hashes are unchanged from the previous batch. To check the built artifact:

```sh
pnpm build
shasum -a 256 dist/mutative.cjs.production.min.js
```

## Reproduce

Use Node 24.16.0 and the frozen lockfile. Run the following sequentially from the repository root; timings will vary. The [benchmark guide](../README.md) explains workload semantics and options.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm benchmark:immer:build

SCALE='^(read-index|read-forEach|read-missing|mutation-density-100pct|array-shift-nested|array-unshift-nested|array-splice-insert-nested|array-reverse-nested|array-reverse-primitive|shift-and-update|map-update|map-read|map-forEach|map-set-beside|set-add|set-read|set-update|object-update|object-delete|class-update|class-wide-update|apply-update-10pct|apply-reverse|return-replace|return-replace-raw|return-filter|search-draft|search-current|search-current-shifted|push-and-insert)$'
MEMORY='^(small-object-update|noop-empty|read-index|mutation-density-100pct|array-reverse-primitive|array-reverse-nested|map-update|set-add|object-update|class-update|apply-update-10pct|return-filter|push-and-insert)$'
MEMORY_SCALE='^(read-index|mutation-density-100pct|array-reverse-primitive|array-reverse-nested|map-update|set-add|object-update|push-and-insert)$'
PLUGIN='^(array-|shift-and-update|sortById-reverse|reverse-array|add$|remove$|remove-high$|update-multiple|concat|filter|mapNested|remove-reuse|remove-high-reuse|apply-array-ops|apply-reverse|return-filter|search-|push-and-insert$)'
PLUGIN_SCALE='^(read-index|read-forEach|read-missing|mutation-density-100pct|array-shift-nested|array-unshift-nested|array-splice-insert-nested|array-reverse-nested|array-reverse-primitive|shift-and-update|apply-reverse|return-filter|search-draft|search-current|search-current-shifted|push-and-insert)$'

node perf-testing/run-benchmarks.mjs --isolate --runs 3 --patches both --output perf-testing/results/isolated-default.json
node perf-testing/run-benchmarks.mjs --isolate --runs 3 --patches both --array-size 1000 --filter "$SCALE" --output perf-testing/results/isolated-1000.json
node perf-testing/run-benchmarks.mjs --isolate --runs 3 --patches both --array-size 10000 --filter "$SCALE" --output perf-testing/results/isolated-10000.json
for rows in 100 1000 10000; do
  node perf-testing/run-benchmarks.mjs --isolate --runs 3 --library all --freeze both --patches off --filter '^return-(replace|fresh)(-raw)?$' --array-size "$rows" --output "perf-testing/results/return-fresh-$rows.json"
done
node perf-testing/run-benchmarks.mjs --isolate --runs 3 --patches both --library both --immer-array-methods --filter "$PLUGIN" --output perf-testing/results/isolated-plugin-default.json
for rows in 1000 10000; do
  node perf-testing/run-benchmarks.mjs --isolate --runs 3 --patches both --array-size "$rows" --library both --immer-array-methods --filter "$PLUGIN_SCALE" --output "perf-testing/results/isolated-plugin-$rows.json"
done
node perf-testing/run-memory.mjs --runs 3 --patches both --memory-iterations 32 --filter "$MEMORY" --output perf-testing/results/memory-default.json
for rows in 1000 10000; do
  iterations=16
  if [ "$rows" = 10000 ]; then iterations=8; fi
  node perf-testing/run-memory.mjs --runs 3 --patches both --array-size "$rows" --memory-iterations "$iterations" --filter "$MEMORY_SCALE" --output "perf-testing/results/memory-$rows.json"
done
```

The batch ran these commands in this order without other benchmark or test work concurrently.

## History

Earlier versions of this summary, in Git history, describe each round in detail. Cell counts compare the measured Mutative source with the named comparator: faster, within 5%, and slower.

- 2026-10-13: the `return-fresh` and `return-fresh-raw` scenarios return rows that each call creates, which are not frozen yet. With each library's defaults, Immer, which freezes them, took about three times as long as Mutative 2.0.0, which searches them, at every size.
- 2026-10-12, PR #204, the source of `main` after PR #198, 97 scenarios with every library in processes of its own: 595 / 13 / 6 of 614 cells against Immer (geometric mean 3.58), 154 / 0 / 3 of 157 with each library's defaults (6.63), 535 / 70 / 9 against 1.3.0 (4.27), and 18 / 3 / 129 of 150 against the hand-written reducer.
- 2026-10-11, PR #202: a lookup of a moved array element follows 16 later copies of a repeated element one after another, then searches forward with doubling steps and backward only from the first step past its last copy, instead of once per later copy since PR #200. Against `main` before it, outside the suite, `shift()` and eight reads near the start of 10,000 rows of two objects in turn took 13.6 µs instead of 581 µs (10.3 µs before PR #200), and of 100,000 rows 145 µs instead of 5,840 µs; arrays without repeated objects, with few copies of each, or with copies in their first 100 rows kept their time, and 10,000 rows whose first half holds two objects in turn took 655 µs instead of 330 µs on frozen input. The production CJS artifact grew from 8,449 to 8,472 Brotli bytes.
- 2026-10-10, PR #200: an array draft looks up the original index of a moved element first where the offset of the last move puts it, and searches forward from there, instead of searching the original array from its end, which V8 runs about 15 times as slowly on frozen arrays. Against `main` before it, Mutative alone, `shift-and-update` took 0.82 of the time over its 12 cells and 0.56–0.77 without patches at 1,000 and 10,000 rows, and eight edits of moved rows of 10,000 frozen rows 208 µs instead of 2,050 µs. With its cells measured again: 596 / 16 / 2 of 614 against Immer (geometric mean 3.59), 154 / 0 / 3 of 157 with each library's defaults (6.66), and 538 / 73 / 3 against 1.3.0 (4.29). The production CJS artifact grew from 8,367 to 8,439 Brotli bytes.
- 2026-10-09 and 2026-10-10, PR #199, the source of `main` after PR #198, 97 scenarios with every library in processes of its own: 596 / 16 / 2 of 614 cells against Immer (geometric mean 3.58), 154 / 0 / 3 of 157 with each library's defaults (6.62), 538 / 73 / 3 against 1.3.0 (4.27), and 18 / 3 / 129 of 150 against the hand-written reducer; in shared processes the same cells gave 603 / 11 / 0 against Immer (3.79). Against the cells it replaced, Mutative's time changed by less than 1% on geometric mean. PR #200 later measured `shift-and-update` again, as its entry describes.
- 2026-10-09, PR #198: the scenarios `set-read`, `map-forEach`, `shift-and-update` and `map-set-beside` cover improvements of PRs #183 and #184 that only micro-benchmarks had measured, and CI budgets them. Measured with every library in processes of its own at 100, 1,000 and 10,000 rows, their cells join the results: 595 / 16 / 3 of 614 against Immer (geometric mean 3.59), 153 / 1 / 3 of 157 with each library's defaults (6.66), 543 / 70 / 1 against 1.3.0 (4.28), and 18 / 3 / 129 against the hand-written reducer. Built from the commit before the improvement it covers, each scenario took at least 2.3 times as long in one or more modes, and `set-read` 62–65 times as long in every mode.
- 2026-10-09, PR #196: `apply()` reads the type of each draft on a patch path from its state instead of asking its proxy twice per step. Against `main` before it, Mutative alone, the PR took 0.68 of the time over 14 patch application cells, and `apply-update-10pct` 0.49–0.61 of it. The patch application scenarios, measured again with every library in processes of its own, replace the earlier cells: 551 / 12 / 3 of 566 against Immer (geometric mean 3.66), 142 / 0 / 3 of 145 with each library's defaults (6.76), and 495 / 70 / 1 against 1.3.0 (3.88). The production CJS artifact grew from 8,334 to 8,367 Brotli bytes.
- 2026-10-09, PR #195: Set drafts add and delete items in their copy, map only the items that drafts stand for and are rebuilt once, by their own producer, drafts of Set subclasses keep their items in order, and a Set draft that left its key keeps its changes, which 1.3.0 also lost. Against `main` before it, Mutative alone, the PR took 0.28 of the time over 32 Set cells; `set-add` at 10,000 items took 33.2 µs instead of 987 µs. The Set scenarios, measured again with every library in processes of its own, replace the earlier cells: 548 / 12 / 6 of 566 against Immer (geometric mean 3.62), 142 / 0 / 3 of 145 with each library's defaults (6.62), 495 / 70 / 1 against 1.3.0 (3.84), and 18 / 2 / 118 against the hand-written reducer. The production CJS artifact grew from 8,201 to 8,334 Brotli bytes.
- 2026-10-06 and 2026-10-07, the source of `main` after PR #189, 93 scenarios with every library in processes of its own for the first time: 536 / 21 / 9 of 566 cells against Immer (geometric mean 3.37), 141 / 1 / 3 of 145 with each library's defaults (5.98), 470 / 95 / 1 against 1.3.0 (3.57), and 16 / 2 / 120 of 138 against the hand-written reducer; in shared processes the same cells gave 551 / 12 / 3 against Immer (3.50). Against the shared-process matrices of 2026-10-03 and 2026-10-04, Mutative's time fell by 11% on geometric mean over 530 cells. PRs #195, #196 and #198 later measured cells again or added them, as their entries describe.
- 2026-10-05, PR #184 review fixes: the source with the fixes against `main`, Mutative only, all 93 scenarios at 100 rows in both freeze and patch modes, three runs each: fixed/main geometric mean 0.982 over 366 cells, 42 cells more than 5% faster and 6 more than 5% slower; the slower wide-object cells measured 0.77–1.02 in isolated processes. Map iteration with the iterator lifetime checks took 1–2.4% longer than without them and about 70% less than `main` for primitive entries. An update beside an unchanged frozen 10,000-entry Map or Set took 0.44 µs instead of 66.7 µs and 26.1 µs. The production CJS artifact grew from 8,079 to 8,106 Brotli bytes.
- 2026-10-04, PR #180: `current()` copies changed array drafts from their current array and leaves moved base elements as they are, and strict mode warns once in development builds when a recipe leaves 1,000 or more drafts unchanged. The three `search-*` scenarios were added: a `current()` snapshot search at 10,000 rows took 209 µs instead of 3,262 µs, and 772 µs instead of 7,490 µs after `shift()`. Gate 48 of 48. The production CJS artifact grew from 8,031 to 8,104 Brotli bytes against `main`.
- 2026-10-03 and 2026-10-04, the source of `main` after PR #75 with the harness of PR #177, 90 scenarios at 100 rows and 23 at 1,000 and 10,000, in shared processes except for the wide-object scenarios: 508 / 11 / 11 of 530 cells against Immer (geometric mean 3.07), 133 / 0 / 3 of 136 with each library's defaults (6.01), 417 / 111 / 2 against pinned 1.3.0 (3.16), and 18 / 2 / 109 of 129 against the hand-written reducer (0.17). Immer was faster in `return-replace` with freeze on (2.9 ms against 0.9 µs at 10,000 rows), `apply-update-10pct` and `class-wide-update` with freeze on at 1,000 rows. With Immer's `enableArrayMethods`, 229 / 5 / 46 of 280 cells (1.63). Allocation below 1.3.0 in 104 of 114 memory cells; gate 48 of 48.
- 2026-10-03, PR #75, 67 scenarios: 339 / 1 / 0 of 340 cells against Immer with the plugin off (geometric mean 3.77; 6.21 over the array cells, 1.58 elsewhere), 335 / 4 / 1 against pinned 1.3.0 (5.48), 140 / 191 / 9 against the PR #174 archive (2.24). With Immer's `enableArrayMethods`, 211 / 1 / 36 cells (1.68). Allocation below 1.3.0 in 55 of 56 memory cells; gate 48 of 48. Three review rounds followed before the merge: search results that match the proxy path, strict-mode calls on the proxy path and no element inspection the proxy path does not make, and release of the receiver cache when a producer ends. Harness A/B comparisons put each round within 2% of the previous source, except a search that meets an unread base object, which now checks the array for holes (about 9 µs at 10,000 rows). Between that measurement and the merge, the size baseline of the production CJS artifact grew from 7,799 to 8,041 Brotli bytes, and its `size-limit` cap rose from 6.5 kB to 6.7 kB.
- 2026-10-02, an earlier source of PR #75: 340 / 0 / 0 cells against Immer (3.78), 335 / 5 / 0 against pinned 1.3.0 (5.50). That source excluded arrays holding `undefined` from the native path and matched a draft's original object in searches; the contract above replaced both.
- 2026-10-02 and 2026-10-03, local revisions of PR #75 that were never pushed: eligibility checks through property descriptors made 10,000-row moves slower than Immer with its plugin, and a per-element `in` scan and a WeakSet entry per array added 0.2–0.9 µs to 100-row operations. Later commits of the PR removed both costs.
- 2026-10-01, PR #174 (draft fast paths) and 2026-09-30 baseline: see the [archive index](./README.md).
