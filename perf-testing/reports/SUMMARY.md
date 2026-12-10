# Performance summary

Measurements from 2026-12-08 UTC of Mutative 2.0.2: the source of `main` at [`94028be`](https://github.com/unadlib/mutative/commit/94028bed6ba3c93b9dba95909ce7d6208461dcc0), with the benchmark harness of the same commit. This batch measures all 101 scenarios against **Immer 11.2.14**, the pinned npm Mutative 1.3.0, and a hand-written reducer. It replaces the 2026-12-06 and 2026-12-07 batch, which measured `main` at `d14b6f1` against Immer 11.2.14 and which the [history](#history) summarizes. Immer is pinned to 11.2.14 and Mitata to 1.0.34. The main comparison runs Immer without its array-method plugin; a separate dataset below enables `enableArrayMethods`.

Across the [81 selected workloads](#selected-workloads), the geometric mean of Immer time over Mutative time is **3.62×** with matched settings and **5.33×** with each library's defaults. The corresponding medians are **1.98×** and **1.88×**. Across all 101 workloads, the geometric means are 3.47× and 4.12×, and the medians 1.94× and 1.86×.

## Scope and method

Apple M1 Max, 64 GiB RAM, darwin/arm64 (kernel 27.0.0), Node 24.16.0, V8 13.6.233.17-node.49. Jobs ran sequentially with normal desktop activity.

- **Workloads.** 101 scenarios at 100 rows, of which 30 also ran at 1,000 and 10,000 rows. The [benchmark guide](../README.md#workloads-and-units) describes each one.
- **Libraries.** Mutative 2.0.2 built from the measured source, pinned npm Mutative 1.3.0, Immer 11.2.14, and the hand-written reducer that is every scenario's reference result. Each library runs both freeze modes and both patch modes, except that the hand-written reducer runs only without either, and patch application only without patch generation.
- **Timing.** Every scenario ran with every library in processes of its own (`--isolate`), three runs each, covering both freeze and patch modes in each process. Each benchmark first runs its workload for 30 ms on a throwaway fixture. The three main datasets hold 6,102 trials from 1,911 processes, and the fresh-return comparison 252 trials from 144 processes.
- **Isolation.** Code that ran earlier in a process changes how fast V8 runs a library. Copying objects with hundreds of properties took up to about 70 times as long after other code, and every library ran slower beside the others than alone. Isolated processes remove the influence of the other libraries and scenarios, not that of a real application's code.
- **Memory.** 1,110 isolated workers for 13 scenarios at 100 rows and 8 at 1,000 and 10,000 rows.
- **Sparse arrays.** Immer 11.2.14 copies a frozen array with spread, which turns its holes into `undefined`. The `sparse-*` scenarios therefore run without Immer when auto-freeze is on; the matched matrix has 624 cells rather than 626.

Each timing cell is one scenario, size, and mode. A time of Mutative below 95% of the comparator's counts as faster, above 105% as slower, and otherwise as within 5%. Geometric means are comparator time over Mutative time, so values above 1 favor Mutative. Scenario counts are not an application-weighted score.

## Selected workloads

Both libraries run production builds, as in the full suite, with Immer's array-method plugin off. The selection covers updates, reads, and patch application. It omits sorting, recipes that locate an item through `find` or `findIndex`, and whole-state replacements. Sorting and searching have their own workload results, and the cost of replacing state depends on how the replacement was built and frozen and whether it contains drafts.

| Recipes omitted | Scenario names |
| --- | --- |
| Sorting | `sortById-reverse`, `array-sort-primitive`, `array-sort-shallow`, `array-sort-nested` |
| Searching and updates that search | `read-missing`, `remove-high`, `remove-high-reuse`, `search-draft`, `search-current`, `search-current-shifted`, `update`, `update-high`, `update-multiple`, `update-reuse`, `update-high-reuse`, `mixed-sequence` |
| Whole-state replacement | `return-replace`, `return-replace-raw`, `return-fresh`, `return-fresh-raw` |

To reproduce these aggregates, use the three main isolated reports under [Reproduce](#reproduce). Take the per-library `medianMeanNs` from their `summary` entries and omit the scenario names above. For matched settings, pair entries at the same size, freeze mode, and patch mode. For defaults, pair freeze-off Mutative with freeze-on Immer at the same size, with patches off. Count only pairs that have a time for both libraries. Compute the geometric mean and median of the individual Immer/Mutative time ratios. The selection includes `return-filter`, whose output comes from the draft. The last two rows apply the same method to all 101 workloads, omitting none.

| Settings | Faster / within 5% / slower | Geometric mean | Median |
| --- | ---: | ---: | ---: |
| Matched, all modes | 475 / 21 / 0 of 496 | 3.62× | 1.98× |
| Matched, freeze off, patches off | 118 / 11 / 0 of 129 | 4.65× | 1.74× |
| Matched, freeze off, patches on | 116 / 4 / 0 of 120 | 2.72× | 2.31× |
| Matched, freeze on, patches off | 123 / 4 / 0 of 127 | 4.83× | 1.68× |
| Matched, freeze on, patches on | 118 / 2 / 0 of 120 | 2.73× | 2.50× |
| Each library's defaults | 123 / 2 / 2 of 127 | 5.33× | 1.88× |
| All 101 workloads, matched, all modes | 593 / 31 / 0 of 624 | 3.47× | 1.94× |
| All 101 workloads, each library's defaults | 152 / 2 / 5 of 159 | 4.12× | 1.86× |

With each library's defaults, Immer auto-freezes and Mutative leaves auto-freeze off. Both leave patches off. As in the full suite, inputs and payloads for freeze-on runs are pre-frozen. Mutative was slower on `array-push-nested` and `array-fill-nested` at 100 rows, taking 2.53 µs against 1.56 µs and 2.74 µs against 1.84 µs, or 1.63 and 1.49 times Immer's time, since Immer skips searching the pre-frozen items that these recipes insert. Across all 101 workloads, the three sizes of `return-replace` are slower as well; see [replacement returns](#replacement-returns-with-rawreturn-and-default-freeze-settings). Of the matched cases, the largest slowdown within the 5% band was 2.6% on `array-fill-shallow`.

At 100 rows, Mutative was faster in 304 of 312 matched cases, with a geometric mean of 3.12×. At 1,000 and 10,000 rows combined, it was faster in 171 of 184, with a geometric mean of 4.68×. All remaining cases stayed within 5%. Omitting `return-filter` as well leaves 484 matched cases, with a median of 2.05× and a geometric mean of 3.74×.

| Auto-freeze | Patches | Selected, 1,000 rows | Selected, 10,000 rows | Moves, 1,000 rows | Moves, 10,000 rows |
| --- | --- | ---: | ---: | ---: | ---: |
| off | off | 6.6× | 7.7× | 175× | 351× |
| off | on | 2.9× | 2.9× | 6.0× | 6.6× |
| on | off | 6.9× | 8.0× | 217× | 391× |
| on | on | 2.9× | 2.9× | 6.4× | 7.1× |

These are geometric means over the 24 selected scenarios measured at each of the two larger sizes, or 22 with patches, since patch application runs only without patch generation. The moves are the five scenarios listed under [Large arrays](#large-arrays). Large gains on moves raise the geometric mean above the median: without the five move scenarios, the selection's geometric means are 2.70× with matched settings and 3.42× with defaults, and its medians 1.79× and 1.77×. Immer's array-method plugin, which this comparison leaves off, also runs these methods on the draft's copy: with it, Immer removed the first of 10,000 rows in 2.28 µs against Mutative's 6.95 µs; see [Immer with `enableArrayMethods`](#immer-with-enablearraymethods).

## Full benchmark results

### Against Immer and Mutative 1.3.0

Cells faster / within 5% / slower, and the geometric mean of comparator time over Mutative time. The Immer defaults row compares Mutative without auto-freeze with Immer with it, both without patches.

| Comparator | 100 rows | 1,000 and 10,000 rows | All |
| --- | ---: | ---: | ---: |
| Immer 11.2.14 | 376 / 16 / 0 of 392, 2.86 | 217 / 15 / 0 of 232, 4.81 | 593 / 31 / 0 of 624, 3.47 |
| Immer 11.2.14 with its defaults | 96 / 0 / 3 of 99, 3.57 | 56 / 2 / 2 of 60, 5.21 | 152 / 2 / 5 of 159, 4.12 |
| Pinned npm Mutative 1.3.0 | 380 / 11 / 3 of 394, 4.71 | 210 / 17 / 5 of 232, 8.65 | 590 / 28 / 8 of 626, 5.90 |
| Hand-written reducer | 7 / 0 / 91 of 98, 0.13 | 11 / 6 / 39 of 56, 0.14 | 18 / 6 / 130 of 154, 0.13 |

Against Immer by workload group, faster / within 5% / slower and geometric mean:

| Group | 100 rows | 1,000 rows | 10,000 rows |
| --- | ---: | ---: | ---: |
| Upstream workloads | 80 / 4 / 0, 2.15 | — | — |
| Reads | 20 / 0 / 0, 1.29 | 10 / 2 / 0, 1.24 | 12 / 0 / 0, 1.56 |
| No-op producers | 8 / 0 / 0, 1.36 | — | — |
| Small state | 12 / 0 / 0, 1.50 | — | — |
| Sparse arrays | 1 / 1 / 0, 1.08 | — | — |
| Mutation density | 12 / 0 / 0, 1.65 | 4 / 0 / 0, 1.62 | 4 / 0 / 0, 1.80 |
| Array methods | 125 / 7 / 0, 5.03 | 20 / 0 / 0, 34.78 | 20 / 0 / 0, 50.37 |
| Moved elements | 4 / 0 / 0, 14.27 | 4 / 0 / 0, 37.18 | 4 / 0 / 0, 71.11 |
| Map and Set | 46 / 2 / 0, 2.52 | 24 / 4 / 0, 3.06 | 24 / 4 / 0, 2.91 |
| Object records | 10 / 2 / 0, 1.23 | 8 / 0 / 0, 2.56 | 8 / 0 / 0, 1.73 |
| Class instances | 8 / 0 / 0, 1.68 | 8 / 0 / 0, 1.67 | 8 / 0 / 0, 1.36 |
| Deep path | 4 / 0 / 0, 1.46 | — | — |
| Push and insert | 8 / 0 / 0, 2.17 | 4 / 0 / 0, 2.79 | 4 / 0 / 0, 3.70 |
| Patch application | 6 / 0 / 0, 3.61 | 4 / 0 / 0, 1.34 | 4 / 0 / 0, 1.32 |
| Returned values | 20 / 0 / 0, 3.67 | 9 / 3 / 0, 5.21 | 10 / 2 / 0, 7.85 |
| Searches | 12 / 0 / 0, 2.81 | 12 / 0 / 0, 4.15 | 12 / 0 / 0, 4.59 |

Mutative was within 5% of Immer in 31 of the 624 matched cells, with a slightly lower median time in 27 of those cells. It was more than 5% faster in the other 593. Freeze-on small updates that Immer won in the previous batch now favor Mutative. `add` took 1.21 µs against 1.55 µs, `update` 1.53 µs against 1.90 µs, `update-reuse` 24.2 µs against 29.7 µs, `rtkq-sequence` 1,147 µs against 1,339 µs, `concat` 4.05 µs against 4.47 µs, and `class-update` 1.55 µs against 1.86 µs at 100 rows and 3.00 µs against 3.50 µs at 10,000 rows. The 8 cells slower than Mutative 1.3.0 are `class-wide-update` with freeze off at all three sizes and both patch modes (5–13%, where `strictCopy` checks prototype shadowing per property), `sparse-fill-slots` with freeze on (68.4 µs against 46.9 µs, where Mutative 2.0.2 restores sparse holes after copying), and `return-filter` at 10,000 rows without freeze or patches (2,726 µs against 2,552 µs). The full defaults comparison adds three slower `return-replace` cells to the two slower cells of the selected workloads. Immer skips the replacement state it froze earlier, taking 0.67–0.68 µs against 13.5 µs, 132 µs and 1.32 ms.

### Replacement returns with `rawReturn()` and default freeze settings

For a replacement value that contains no drafts, Mutative's `rawReturn()` skips the search through that value. The following comparison uses each library's default freeze setting: Mutative `return-replace-raw` with auto-freeze off, and Immer `return-replace` with auto-freeze on. Both have patches off, and Immer's array-method plugin is off. Both recipes return a new root with replaced rows; only the Mutative recipe wraps it in `rawReturn()`.

Microseconds per call, using the same batch's medians of three independent-process means. Ratios and time reductions are calculated from the unrounded values.

| Rows | Mutative `rawReturn()`, freeze off | Immer ordinary return, freeze on | Immer/Mutative | Mutative time reduction |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.177 | 0.677 | 3.83 | 73.9% |
| 1,000 | 0.176 | 0.671 | 3.81 | 73.8% |
| 10,000 | 0.175 | 0.675 | 3.85 | 74.0% |

Mutative's time stays approximately constant as the payload grows because it skips the draft search. Ordinary `return-replace` with auto-freeze off takes 13.5 µs, 132 µs, and 1.32 ms at these sizes. `rawReturn()` requires the entire returned value to contain no drafts; it cannot replace ordinary returns that include draft references. Immer's inputs and payloads are pre-frozen, so its times exclude the first freeze of external data. Mutative's inputs and payloads are unfrozen.

### Fresh data returned with default freeze settings

The `return-*` scenarios return rows that the harness creates before it measures, and that it freezes with the base state when auto-freeze is on, so Immer's default auto-freeze finds them frozen and skips them. Data that arrives with an update, such as a response parsed from JSON, is not frozen yet. `return-fresh` returns the same new root with rows that each call creates, and `return-fresh-raw` wraps that root in `rawReturn()`; Immer has no equivalent and returns the plain root in both. The two scenarios ran at all three sizes with every library in processes of its own, three runs each, patches off.

Microseconds per call, medians of three runs:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| return-fresh | 100 | off | 15.6 | 28.4 | 33.9 | 1.40 |
| return-fresh | 1,000 | off | 154 | 281 | 326 | 14.7 |
| return-fresh | 10,000 | off | 1,558 | 2,872 | 3,489 | 184 |
| return-fresh | 100 | on | 30.9 | 43.7 | 56.1 | — |
| return-fresh | 1,000 | on | 303 | 428 | 541 | — |
| return-fresh | 10,000 | on | 3,041 | 4,352 | 5,628 | — |
| return-fresh-raw | 100 | off | 1.87 | 2.01 | 33.8 | 1.40 |
| return-fresh-raw | 1,000 | off | 18.3 | 18.7 | 324 | 14.8 |
| return-fresh-raw | 10,000 | off | 217 | 217 | 3,496 | 185 |
| return-fresh-raw | 100 | on | 15.7 | 17.4 | 56.2 | — |
| return-fresh-raw | 1,000 | on | 153 | 168 | 539 | — |
| return-fresh-raw | 10,000 | on | 1,540 | 1,693 | 5,661 | — |

With each library's defaults, Immer freezes the fresh rows and Mutative searches them for drafts, so Immer took 3.61, 3.52 and 3.61 times as long at 100, 1,000 and 10,000 rows, the reverse of `return-replace`, whose pre-frozen rows the controls returned in 0.70–0.74 µs for Immer with its default against 13.6 µs, 132 µs and 1.32 ms for Mutative without auto-freeze. `rawReturn()` returns the fresh rows in 1.18–1.34 times the time of the hand-written reducer, which only creates them; with auto-freeze it freezes them without searching them first, in 51% of the time of an ordinary return. Every time includes creating the rows. Faster `handleValue()` and `forEach()` traversal cut Mutative 2.0.2's `return-fresh` search time roughly in half compared with Mutative 1.3.0 (and made freeze-on `return-fresh` 29–30% faster than 1.3.0).

### Large arrays

Against Immer without its array-method plugin, by size and mode, over the 30 scaling scenarios: cells faster / within 5% / slower, and geometric means of Immer time over Mutative time. The moves are `array-shift-nested`, `array-unshift-nested`, `array-splice-insert-nested`, `array-reverse-nested` and `array-reverse-primitive`.

| Rows | Freeze | Patches | All scenarios | Geometric mean | Moves, geometric mean | Moves, range |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | off | off | 27 / 3 / 0 | 7.09 | 175 | 69.2–406 |
| 1,000 | off | on | 25 / 3 / 0 | 3.48 | 6.0 | 4.9–6.5 |
| 1,000 | on | off | 28 / 2 / 0 | 5.84 | 217 | 109–411 |
| 1,000 | on | on | 27 / 1 / 0 | 2.76 | 6.4 | 4.9–7.0 |
| 10,000 | off | off | 28 / 2 / 0 | 8.84 | 351 | 164–864 |
| 10,000 | off | on | 26 / 2 / 0 | 3.87 | 6.6 | 4.0–8.0 |
| 10,000 | on | off | 29 / 1 / 0 | 6.66 | 391 | 183–946 |
| 10,000 | on | on | 27 / 1 / 0 | 2.83 | 7.1 | 4.2–8.4 |

Immer time over Mutative time for the moves at 10,000 rows, by freeze and patch mode:

| Scenario | Off, off | Off, on | On, off | On, on |
| --- | ---: | ---: | ---: | ---: |
| array-shift-nested | 864 | 8.0 | 946 | 8.4 |
| array-unshift-nested | 424 | 6.9 | 503 | 8.0 |
| array-splice-insert-nested | 164 | 7.9 | 183 | 8.3 |
| array-reverse-nested | 445 | 7.4 | 501 | 7.7 |
| array-reverse-primitive | 199 | 4.0 | 208 | 4.2 |

The gap widens with size. With freeze and patches off, the moves were 175 times faster at 1,000 rows and 351 times at 10,000 on geometric mean: Mutative moves elements natively on its copy, while Immer moves each element through its draft proxy. Removing the first of 10,000 rows took 6.96 µs against 6,010 µs without auto-freeze, and 7.10 µs against 6,715 µs (946 times) with auto-freeze on, since selective production freezing skips the 9,999 already-frozen rows. With patches, both libraries emit one patch per moved index, which bounds the gain to 4–8.4 times. At 1,000 and 10,000 rows Immer is not faster in any cell; the remaining 15 within-5% cells are `map-update`, `return-filter`, and `read-missing` at 1,000 rows.

### Freeze off, patches on

With patches on and freeze off, Mutative was faster than Immer in 145 of 152 cells, within 5% in 7 and slower in none (2.93 geometric mean). It was faster than Mutative 1.3.0 in 137, within 5% in 12 and slower in 3 (`class-wide-update` across all three sizes, 4.89 geometric mean). In the 75 array-related cells, array methods, the update of a moved row, searches and the upstream array workloads at every size, it was faster than Immer in 71 and within 5% in 4 (0 slower): 3.36 times Immer and 11.89 times Mutative 1.3.0 on geometric mean.

Patches cost little when an update changes a few paths. They added a median 22% to Mutative's time at 100 rows, 1% at 1,000 and 0.6% at 10,000. The former `benchmark:base` workload, `push-and-insert` at 10,000 rows, took 61.2 µs without patches and 61.5 µs with them; Mutative 1.3.0 went from 63.9 µs to 203 µs, and Immer from 161 µs to 357 µs. Moving elements is the exception: both libraries emit one patch per moved index, so `shift` at 10,000 rows produces 10,000 forward and 10,000 inverse patches in each. Mutative's time grows from 6.96 µs to 1,013 µs, against 8,128 µs for Immer producing the same patches.

Array methods on nested rows at 100 rows, in µs per call. The primitive and shallow shapes behave alike; over all 33 cells Mutative is 6.82 times faster than Immer (1.0–85) and 9.37 times faster than Mutative 1.3.0 (1.5–134).

| Operation | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| push | 2.53 | 3.13 | 3.93 | 1.24 | 1.55 |
| pop | 1.15 | 3.00 | 1.82 | 2.60 | 1.58 |
| shift | 0.63 | 52.2 | 80.1 | 82.87 | 127.12 |
| unshift | 2.18 | 54.8 | 82.3 | 25.16 | 37.75 |
| splice, insert | 2.26 | 30.2 | 43.4 | 13.36 | 19.20 |
| splice, remove | 0.67 | 27.5 | 40.9 | 41.39 | 61.45 |
| splice, replace | 2.25 | 5.14 | 4.54 | 2.28 | 2.02 |
| fill | 2.74 | 3.30 | 4.48 | 1.20 | 1.64 |
| copyWithin | 1.75 | 1.84 | 3.45 | 1.05 | 1.97 |
| sort | 88.3 | 94.6 | 149 | 1.07 | 1.68 |
| reverse | 0.61 | 51.7 | 81.5 | 85.10 | 134.22 |

The array workloads of the upstream suite at 100 rows:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| add | 1.24 | 1.43 | 1.97 | 1.16 | 1.60 |
| remove | 0.66 | 53.1 | 82.1 | 79.96 | 123.47 |
| filter | 21.2 | 23.8 | 35.3 | 1.12 | 1.67 |
| concat | 0.61 | 0.69 | 0.86 | 1.14 | 1.42 |
| mapNested | 38.3 | 50.3 | 77.6 | 1.31 | 2.03 |
| sortById-reverse | 52.6 | 53.4 | 93.2 | 1.01 | 1.77 |
| reverse-array | 0.60 | 51.2 | 82.2 | 85.93 | 137.97 |
| update-multiple | 5.34 | 7.30 | 11.2 | 1.37 | 2.09 |
| remove-high | 17.0 | 34.7 | 46.7 | 2.04 | 2.74 |
| remove-reuse | 6.67 | 485 | 740 | 72.76 | 111.03 |
| mixed-sequence | 47.3 | 57.6 | 93.3 | 1.22 | 1.97 |

Moving elements at 1,000 and 10,000 rows, with Immer's array-method plugin from the plugin datasets for reference:

| Scenario | Rows | Mutative | Immer | Mutative 1.3.0 | Immer + plugin |
| --- | ---: | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,000 | 1.26 | 513 | 791 | 0.88 |
| array-unshift-nested | 1,000 | 3.48 | 517 | 793 | 3.47 |
| array-splice-insert-nested | 1,000 | 3.90 | 269 | 394 | 3.85 |
| array-reverse-nested | 1,000 | 1.82 | 508 | 805 | 1.40 |
| array-reverse-primitive | 1,000 | 1.81 | 256 | 370 | 1.39 |
| array-shift-nested | 10,000 | 6.96 | 6,010 | 8,596 | 2.28 |
| array-unshift-nested | 10,000 | 14.8 | 6,266 | 8,338 | 10.8 |
| array-splice-insert-nested | 10,000 | 19.7 | 3,234 | 4,150 | 15.7 |
| array-reverse-nested | 10,000 | 13.6 | 6,044 | 9,877 | 9.33 |
| array-reverse-primitive | 10,000 | 13.6 | 2,698 | 3,869 | 9.33 |

#### Immer's array-method plugin

Across the separate 328-cell plugin dataset, Mutative is now faster than Immer with its opt-in `enableArrayMethods()` plugin overall: faster in 200 cells, within 5% in 35 and slower in 93, 1.13 times Immer + plugin on geometric mean. At 100 rows Mutative was faster in 124 of 204 cells (1.06 geometric mean), at 1,000 in 37 of 62 (1.22) and at 10,000 in 39 of 62 (1.31). With patches off, the plugin still moves a first row of 10,000 in 2.28 µs against Mutative's 6.95 µs, reverses 10,000 rows in 9.33 µs against 13.5 µs, and sorts 100 rows in 6.45 µs against 87.6 µs (by passing raw base objects to comparators); with patches on, Mutative is faster on `array-reverse-nested` (1.20–1.25x), `array-reverse-primitive` (1.38–1.40x), `array-splice-insert-nested` (1.31–1.73x), `push` (1.54–2.08x) and `pop` (2.04–2.26x), and within 4% on `shift`. See the plugin section below for the full table.

The main comparison nevertheless leaves the plugin off, because in Immer 11.2.14 it still breaks guarantees that Immer otherwise keeps: `shift`, `pop` and `splice` return raw base objects, so editing a removed object changes the previous state or throws for a frozen base, and a wrapper holding a moved draft can still leave a revoked draft after reordering. The 11.2.14 release fixed the patch-ordering and reordering failures that the previous audit recorded; [`test/immer-array-methods.md`](../../test/immer-array-methods.md) lists the six recipes that still fail.

### Searches of changed arrays

The `search-*` scenarios find the last row of an array of nested rows and update it after the producer changed the array: `search-draft` searches the draft after updating the first row, `search-current` searches a `current()` snapshot after the same update, and `search-current-shifted` searches a snapshot after `shift()`. Microseconds per scenario, medians of three runs, patches off:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| search-draft | 100 | off | 20.4 | 36.9 | 23.2 | 0.15 | 1.14 |
| search-draft | 100 | on | 21.0 | 39.6 | 24.6 | — | 1.17 |
| search-current | 100 | off | 11.6 | 44.0 | 17.9 | 0.15 | 1.55 |
| search-current | 100 | on | 12.2 | 46.5 | 18.8 | — | 1.54 |
| search-current-shifted | 100 | off | 3.47 | 145 | 75.5 | 0.13 | 21.77 |
| search-current-shifted | 100 | on | 3.91 | 150 | 81.0 | — | 20.71 |
| search-draft | 1,000 | off | 198 | 345 | 214 | 0.88 | 1.08 |
| search-draft | 1,000 | on | 200 | 361 | 223 | — | 1.12 |
| search-current | 1,000 | off | 23.6 | 335 | 104 | 0.89 | 4.39 |
| search-current | 1,000 | on | 23.9 | 357 | 105 | — | 4.37 |
| search-current-shifted | 1,000 | off | 22.7 | 1,406 | 719 | 0.90 | 31.69 |
| search-current-shifted | 1,000 | on | 23.2 | 1,447 | 763 | — | 32.91 |
| search-draft | 10,000 | off | 1,855 | 3,365 | 2,137 | 22.5 | 1.15 |
| search-draft | 10,000 | on | 1,853 | 3,579 | 2,194 | — | 1.18 |
| search-current | 10,000 | off | 176 | 3,447 | 936 | 22.6 | 5.32 |
| search-current | 10,000 | on | 176 | 3,632 | 937 | — | 5.32 |
| search-current-shifted | 10,000 | off | 254 | 16,025 | 8,853 | 65.0 | 34.87 |
| search-current-shifted | 10,000 | on | 257 | 16,204 | 9,062 | — | 35.25 |

A snapshot search was faster than the draft search at every size: 1.8 times at 100 rows, 8.4 times at 1,000 and 10.5 times at 10,000 with freeze off. The draft search drafts every row it visits, while `current()` copies the changed array from its current elements. With selective production auto-freeze, freeze-on times match freeze-off times at 1,000 and 10,000 rows (`search-current` at 10,000 rows stays 176 µs instead of 361 µs in the previous batch, and `search-current-shifted` 257 µs instead of 442 µs). Mutative is 5.3 times faster than Immer on `search-current` at 10,000 rows, and 35 times faster after `shift()`.

### Map and Set values

Microseconds per scenario at 100 entries, patches off, freeze off:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Hand-written | Immer/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| map-update | 4.40 | 4.76 | 5.21 | 3.62 | 1.08 |
| map-read | 28.2 | 39.4 | 48.1 | 0.25 | 1.39 |
| map-forEach | 2.41 | 6.12 | 9.21 | 0.58 | 2.54 |
| map-set-beside | 7.68 | 14.0 | 16.8 | 4.27 | 1.83 |
| set-add | 0.53 | 5.55 | 6.67 | 0.43 | 10.41 |
| set-delete | 0.53 | 5.45 | 6.58 | 0.48 | 10.21 |
| set-read | 0.46 | 0.57 | 4.83 | 0.03 | 1.23 |
| set-update | 3.23 | 39.6 | 8.85 | 2.14 | 12.24 |

### Patch application

The `apply-*` scenarios time Mutative's `apply()` and Immer's `applyPatches()` on an array of nested rows. They replace the nested value of the first 10% of rows, insert, remove and replace rows, or replace every row with a detached copy of its mirror, as the forward patches of a reversal would. Both libraries deep-clone patch values while applying them. These scenarios run with patches off, and the hand-written reducer does not run them. Microseconds per patch application:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| apply-update-10pct | 100 | off | 7.11 | 19.9 | 10.3 | 1.45 |
| apply-array-ops | 100 | off | 2.60 | 115 | 73.1 | 28.13 |
| apply-reverse | 100 | off | 75.9 | 133 | 92.7 | 1.22 |
| apply-update-10pct | 100 | on | 9.61 | 23.8 | 13.2 | 1.37 |
| apply-array-ops | 100 | on | 3.22 | 119 | 77.7 | 24.13 |
| apply-reverse | 100 | on | 92.9 | 151 | 124 | 1.34 |
| apply-update-10pct | 1,000 | off | 71.8 | 188 | 101 | 1.41 |
| apply-update-10pct | 1,000 | on | 90.9 | 225 | 126 | 1.39 |
| apply-reverse | 1,000 | off | 739 | 1,300 | 912 | 1.24 |
| apply-reverse | 1,000 | on | 905 | 1,482 | 1,196 | 1.32 |
| apply-update-10pct | 10,000 | off | 743 | 1,896 | 1,030 | 1.39 |
| apply-update-10pct | 10,000 | on | 932 | 2,259 | 1,279 | 1.37 |
| apply-reverse | 10,000 | off | 7,941 | 13,847 | 9,792 | 1.23 |
| apply-reverse | 10,000 | on | 9,649 | 15,684 | 12,636 | 1.31 |

### Selected times

Microseconds per complete scenario, medians of three runs.

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| small-object-update | 100 | off | off | 0.43 | 0.81 | 0.57 | 0.02 | 1.35 |
| read-index | 100 | off | off | 45.3 | 61.8 | 71.6 | 0.15 | 1.58 |
| rtkq-sequence | 100 | off | off | 947 | 1,831 | 1,068 | 351 | 1.13 |
| sortById-reverse | 100 | off | off | 52.6 | 93.2 | 53.4 | 1.19 | 1.01 |
| array-shift-nested | 100 | off | off | 0.63 | 80.1 | 52.2 | 0.05 | 82.87 |
| update-largeObject1 | 100 | off | off | 52.5 | 50.6 | 147 | 126 | 2.80 |
| update-largeObject1 | 100 | on | off | 61.9 | 132 | 153 | — | 2.47 |
| object-update | 100 | off | off | 3.03 | 6.08 | 3.28 | 2.14 | 1.08 |
| map-update | 100 | off | off | 4.40 | 5.21 | 4.76 | 3.62 | 1.08 |
| set-update | 100 | off | off | 3.23 | 8.85 | 39.6 | 2.14 | 12.24 |
| class-update | 100 | on | off | 1.55 | 5.20 | 1.86 | — | 1.20 |
| apply-array-ops | 100 | off | off | 2.60 | 115 | 73.1 | — | 28.13 |
| return-filter | 100 | off | off | 23.7 | 26.4 | 25.1 | 0.19 | 1.06 |
| return-fresh | 100 | off | off | 15.8 | 28.9 | 34.4 | 1.40 | 2.18 |
| return-fresh-raw | 100 | off | off | 2.34 | 2.46 | 34.3 | 1.40 | 14.63 |
| search-current | 100 | off | off | 11.6 | 44.0 | 17.9 | 0.15 | 1.55 |
| array-splice-insert-nested | 1,000 | off | off | 3.90 | 394 | 269 | 2.03 | 69.17 |
| object-update | 1,000 | off | off | 50.5 | 50.8 | 129 | 124 | 2.55 |
| class-wide-update | 1,000 | on | off | 117 | 406 | 218 | — | 1.86 |
| map-update | 1,000 | off | off | 39.9 | 40.8 | 40.1 | 38.6 | 1.00 |
| read-index | 10,000 | off | off | 5,601 | 8,376 | 10,356 | 48.9 | 1.85 |
| array-shift-nested | 10,000 | off | off | 6.96 | 8,596 | 6,010 | 1.40 | 863.90 |
| array-unshift-nested | 10,000 | off | off | 14.8 | 8,338 | 6,266 | 28.5 | 424.18 |
| array-reverse-nested | 10,000 | off | off | 13.6 | 9,877 | 6,044 | 9.68 | 445.06 |
| array-reverse-nested | 10,000 | off | on | 1,025 | 272,072 | 7,536 | — | 7.35 |
| set-update | 10,000 | off | off | 542 | 1,065 | 5,929 | 412 | 10.94 |
| object-update | 10,000 | off | off | 1,197 | 1,194 | 2,135 | 2,114 | 1.78 |
| apply-reverse | 10,000 | off | off | 7,941 | 13,847 | 9,792 | — | 1.23 |
| push-and-insert | 10,000 | off | on | 61.5 | 203 | 357 | — | 5.81 |
| return-replace | 10,000 | on | off | 0.37 | 2,638 | 0.67 | — | 1.81 |
| return-filter | 10,000 | off | off | 2,726 | 2,552 | 2,694 | 78.5 | 0.99 |
| search-current-shifted | 10,000 | off | off | 254 | 16,025 | 8,853 | 65.0 | 34.87 |

### Against a hand-written reducer

The hand-written reducer is faster than Mutative in 130 of 154 cells, within 5% in 6, and across all 154 Mutative takes 7.6 times as long on geometric mean: the reducer copies only what each update changes and has no draft to create, track, or finalize. Mutative is faster in 18 cells, by 1.4–3.4 times. Fifteen copy wide objects: objects with 1,000 and 3,000 properties, records with 1,000 or 10,000 keys, and class instances with 100 or more fields. One inserts at the front of an array of 10,000 rows, where the reducer's spread copies every element and `unshift` runs natively on the draft's copy: 14.8 µs against 28.5 µs. Two add a number to a Set of 1,000 or 10,000 numbers, which Mutative copies with `Set.prototype.difference`, faster than the reducer's `new Set()`: 1.18 µs against 4.06 µs and 35.0 µs against 69.1 µs. The hand-written reducer is the same spread-based code that validates every scenario; faster hand-written code exists for many of them.

### Memory

Sampled allocation of Mutative was below Mutative 1.3.0 in 108 of 114 memory cells, within 5% in 6, and above in none. It was below Immer in 78 of 114 cells, within 5% in 26, and above in 10: lower for reads, array moves, Set additions, Map updates, returned filters, and patch application; higher for the 1,000-key record without patches (112 against 16 KiB, both freeze modes), the 100-key record without freeze or patches (7.8 against 6.7 KiB), `class-update` with auto-freeze without patches (8.0 against 7.4 KiB), and the `push-and-insert` fixture without patches across all three sizes (1.2–1.8 times).

| Scenario | Rows | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| read-index | 100 | off | 98.6 | 151.1 | 166.4 | 1.8 |
| push-and-insert | 100 | off | 113.2 | 1,364.3 | 64.1 | 19.5 |
| object-update | 1,000 | off | 111.9 | 1,315.7 | 16.2 | 11.2 |
| set-add | 10,000 | off | 329.2 | 2,890.3 | 1,613.0 | 325.8 |
| array-reverse-nested | 10,000 | off | 86.5 | 11,116.0 | 10,876.0 | 83.9 |
| array-reverse-nested | 10,000 | on | 3,004.8 | 268,358.6 | 13,782.2 | — |

Sampled KiB allocated per iteration with freeze off, medians of three isolated workers. With patches, nested reverse at 10,000 rows retains about 1,797 KiB per output, against 9,883 KiB for Mutative 1.3.0 and 1,797 KiB for Immer.

### Immer with `enableArrayMethods`

The plugin datasets rerun the array-related scenarios with Immer's array-method plugin enabled, measuring only Mutative and Immer (`--library both --immer-array-methods`), each in processes of its own: 52 scenarios at 100 rows and 16 at 1,000 and 10,000 rows, in both freeze and patch modes, 1,968 trials in 504 processes. All trials pass the correctness checks. These scenarios only read in their callbacks, so the plugin's documented behavior, raw objects handed to callbacks and returned from removals, does not change their results; [`test/immer-array-methods.md`](../../test/immer-array-methods.md) records the failures it causes when they write.

| Comparator | Faster / within 5% / slower | Geometric mean Immer/Mutative |
| --- | ---: | ---: |
| Immer 11.2.14 with `enableArrayMethods`, all plugin cells | 200 / 35 / 93 of 328 | 1.13 |
| Array-method scenarios only | 104 / 28 / 40 of 172 | 1.18 |

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Immer + plugin | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| array-shift-nested | 10,000 | off | off | 6.95 | 2.28 | 0.33 |
| array-shift-nested | 10,000 | off | on | 1,024 | 994 | 0.97 |
| array-shift-nested | 10,000 | on | off | 7.14 | 2.50 | 0.35 |
| array-reverse-nested | 10,000 | off | off | 13.5 | 9.33 | 0.69 |
| array-reverse-nested | 10,000 | off | on | 1,023 | 1,276 | 1.25 |
| array-splice-insert-nested | 10,000 | off | off | 19.8 | 15.7 | 0.80 |
| array-splice-insert-nested | 10,000 | off | on | 529 | 695 | 1.31 |
| array-reverse-primitive | 10,000 | off | on | 1,161 | 1,624 | 1.40 |
| array-shift-nested | 1,000 | off | on | 103 | 99.2 | 0.96 |
| array-shift-nested | 100 | off | off | 0.63 | 0.59 | 0.93 |
| array-push-primitive | 100 | off | off | 0.94 | 0.64 | 0.69 |
| array-sort-nested | 100 | off | off | 87.6 | 6.45 | 0.07 |
| search-draft | 10,000 | off | off | 1,858 | 90.3 | 0.05 |
| read-missing | 10,000 | off | off | 1,710 | 92.5 | 0.05 |

Mutative is faster in 200 of the 328 plugin cells, within 5% in 35 and slower in 93. Most of the 93 cells where the plugin wins are scenarios where it hands raw base elements to a callback or comparator, which Mutative never does: `find` in `read-missing` (18 times at 10,000 rows), `findIndex` in `remove-high`, `remove-high-reuse` and `search-draft` (up to 21 times), `filter` in `filter` and `return-filter`, and sorts of objects in `sortById-reverse`, `array-sort-shallow` and `array-sort-nested`. With patches off, the plugin also removes the proxy cost of each moved element on `shift`, `unshift`, `splice` and `reverse` (though with auto-freeze on, `array-splice-insert-nested` at 10,000 rows is 13 times faster in Mutative: 18.5 µs against 241 µs). With patches on, Mutative is faster on `array-reverse-nested` (1.20–1.25x), `array-reverse-primitive` (1.38–1.40x), `array-splice-insert-nested` (1.31–1.73x), `push` (1.54–2.08x) and `pop` (2.04–2.26x), and within 4% on `shift`.

### Changes since the previous batch

Production builds now freeze modified draft copies selectively bottom-up, fast-path frozen class instances in `strictCopy`, cache large dense frozen arrays in `copyLockedArray`, use lazy Sets and indexed loops in `handleValue` and `forEach`, streamline synchronous `create()`, and use O(1) dispatch tables for Map and Set drafts.

Only Mutative changed: `d14b6f1` became `94028be`, while Immer 11.2.14, pinned Mutative 1.3.0 and the hand-written reducer are unchanged. Across the same 630 cells, Mutative is 1.45 times faster overall on geometric mean, 1.84 times faster with auto-freeze on and 1.13 times faster with it off; the three unchanged comparators drifted 3.6–5.3% faster across the overnight run. The count of matched cells slower than Immer fell from 87 to 0, the matched geometric mean rose from 2.49 to 3.47, the default-setting geometric mean rose from 3.70 to 4.12 (slower cells down from 7 to 5), and the separate 328-cell plugin dataset flipped from 0.78 to 1.13 in Mutative's favor. The largest Mutative gains are freeze-on updates (`class-update` at 10,000 rows 3.00 µs from 179 µs, `array-shift-nested` at 10,000 rows 7.10 µs from 213 µs, `add` 1.21 µs from 16.1 µs, `update` 1.53 µs from 14.0 µs, `update-reuse` 24.2 µs from 171 µs, `rtkq-sequence` 1,147 µs from 5,230 µs, `class-wide-update` at 1,000 rows 117 µs from 429 µs) and returned-value searches (`return-replace` at 10,000 rows 1,315 µs from 2,700 µs and `return-fresh` 1,558 µs from 3,035 µs).

## Tradeoffs and limits

- Returned values: without auto-freeze, Mutative searches every object of a returned value for drafts, as Immer does: `return-replace` took 1.32 ms at 10,000 rows, against 3.35 ms for Immer without auto-freeze. Immer's default auto-freeze skips frozen values (0.67 µs), and so do production builds of Mutative with auto-freeze (0.37 µs). Wrapping the value in `rawReturn()` skips the search (0.18 µs). Immer's default only skips values that are already frozen: returning fresh rows made it freeze them, 5.63 ms at 10,000 rows against 1.56 ms for Mutative's search; see [fresh data returned with default freeze settings](#fresh-data-returned-with-default-freeze-settings).
- A Set draft copies the Set on its first change and rebuilds it in order once an item that the recipe read through an iterator changed: `set-update` took 542 µs at 10,000 items, against 412 µs for the hand-written reducer, which copies the Set once. With patches, a Set that added or deleted items compares every original item with its copy and every item of the copy with the original: `set-add` took 377 µs with patches at 10,000 items, against 35.0 µs without. Copying the Map dominates `map-update` at 10,000 entries in every library, about 536 µs.
- After `reverse()`, or after moves whose last offset does not lead back to an element, Mutative finds a moved row's original index by searching the original array from its end with `lastIndexOf`, which V8 runs about 15 times as slowly on frozen, sealed and non-extensible arrays. Editing the middle row of 10,000 frozen rows took 310 µs after `reverse()`, against 188 µs after `shift()`, measured outside the suite. An element with more than 16 later copies is searched for backward over at most the last doubled step of its forward searches, which a long run of copies makes long: `shift()` and eight reads of 10,000 rows whose first half holds two objects in turn took 655 µs on frozen input, against 330 µs when the lookups followed every copy forward.
- Auto-freeze: production builds of Mutative freeze each modified draft copy and the values assigned to it without walking unchanged frozen siblings or elements, matching Immer 11.2.14's per-draft model. As the [auto-freeze guide](../../website/content/docs/advanced-guides/auto-freeze.mdx) documents, a base state frozen shallowly with `Object.freeze()` keeps unchanged nested objects unfrozen in production builds while development builds freeze them; states produced by auto-freeze are frozen throughout in both. Mutative's default freeze-off remains faster in 152 of 159 default-setting cells.
- The array-method plugin changes both correctness and performance. It is still faster than Mutative on callback-heavy reads/sorts and unpatched large moves, though slower overall across the 328 plugin cells; `shift`, `pop` and `splice` return raw base objects, a wrapper holding a moved draft can leave a revoked draft after reordering, and an object-keyed Map entry cannot be patched; see [the audit](../../test/immer-array-methods.md).
- Even in processes of their own, some cells varied between processes of the same build by up to about 2–2.9 times (for example the hand-written `search-*` loops at 10,000 rows, Mutative 1.3.0's `class-wide-update`, and Immer's `map-read` at 10,000 rows). Medians of three processes absorb one outlier, not two; compare such cells through geometric means rather than one by one.
- Isolated processes measure each library without the other libraries and scenarios, not inside a real application, whose own code also changes V8's state; wide-object timings in particular depend on it, by up to about 70 times.
- Freeze-on inputs are already frozen, so freezing cold external data is excluded. Allocation is sampled, and small retained deltas are noisy. All measurements come from one machine and Node.js; browser engines may differ: in WebKit 26.4, `Object.freeze` of a 10,000-element array took about 2.4 ms and every scan of a frozen array was slow, so an update of 10,000 frozen rows took several milliseconds there with every build.
- Bundle size: as the README measures it with esbuild 0.28.2, importing only `create` bundles to 9.0 kB with Brotli against 4.1 kB for Immer's `produce`, and with patches, Map and Set support and array methods to 9.7 kB against 6.8 kB for Immer with its plugins. `size-limit` measures the production CJS artifact at 9.77 kB against its 9.9 kB cap (9,577 Brotli bytes), and the ESM consumers of `create` and of all exports at 8.59 kB and 9.63 kB against 8.7 kB and 9.8 kB.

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

The measured source is that of [`94028be`](https://github.com/unadlib/mutative/commit/94028bed6ba3c93b9dba95909ce7d6208461dcc0), the head of `main` when the batch ran, whose `package.json` says 2.0.2. This build is not a published npm package; the published 2.0.2 predates it. The harness is the one of the same commit, built in the current checkout. Every dataset reports the same source and production hashes.

SHA-256 identities (`source` uses the sorted path/content algorithm in [`build.mjs`](../build.mjs); `production` is `dist/mutative.cjs.production.min.js`):

```text
Measured source:      42705497fd648e6a197d41003f42f8076dd8dfd0f7bc4fa24c69ca13d4e21ad2
Measured production:  79d2f30a5593b3de7c042d589c528963f0df6d0a053dc3c35894ea5ee930ac66
Pinned v1 production: 15ad9df11178c64f80e66797ffe784a4eeedfb03759ca59ef61a64f4142fde41
Immer production:     e299680f75273662fd6a0bda63734ebba00b1e01b9375caf836bfc64a115db74
```

The pinned v1 and Immer 11.2.14 hashes are unchanged from the previous batch. To check the built artifact:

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

The batch ran these commands in this order without other benchmark or test work concurrently. The raw reports remain in the ignored `perf-testing/results/2026-12-09-post-opt/` directory and are not archived.

## History

Earlier versions of this summary, in Git history, describe each round in detail. Cell counts compare the measured Mutative source with the named comparator: faster, within 5%, and slower.

- 2026-12-06 and 2026-12-07, `main` at `d14b6f1`, 101 scenarios against Immer 11.2.14: 465 / 72 / 87 of 624 (geometric mean 2.49), 146 / 6 / 7 of 159 with each library's defaults (3.70), 542 / 80 / 4 against 1.3.0 (4.23), 18 / 4 / 132 of 154 against the hand-written reducer, and 156 / 39 / 133 of 328 against Immer 11.2.14 with `enableArrayMethods` (0.78).
- 2026-12-06, `main` at `d14b6f1`, 101 scenarios against Immer 11.1.18: 604 / 19 / 3 of 626 (geometric mean 3.62), 158 / 0 / 3 of 161 with each library's defaults (6.58), 541 / 83 / 2 against 1.3.0 (4.22), and 18 / 3 / 133 of 154 against the hand-written reducer.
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
