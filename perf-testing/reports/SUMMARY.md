# Performance summary

Measurements from 2026-12-13 and 2026-12-14 UTC cover Mutative 2.1.0 and the benchmark harness at [`f6dc0872`](https://github.com/unadlib/mutative/commit/f6dc0872e824d65b39d8d0ad86a585259817bc19). Immer is pinned to 11.2.14 and Mitata to 1.0.34. The main comparison covers all 101 scenarios with Immer’s array-method plugin off. It also includes the pinned npm release of Mutative 1.3.0 and a hand-written reducer. A [separate comparison](#immer-with-enablearraymethods) enables Immer's `enableArrayMethods`. The [history](#history) covers earlier batches.

On the [81 selected workloads](#selected-workloads), Immer time divided by Mutative time had a geometric mean of **3.5×** with matched settings and **5.25×** with each library's defaults. The medians were 1.93× and 1.94×. Across all 101 workloads, the geometric means were 3.34× and 4.04×. The medians were 1.89× and 1.85×.

## Scope and method

Apple M1 Max, 64 GiB RAM, darwin/arm64 (kernel 27.0.0), Node 24.16.0, V8 13.6.233.17-node.49. Jobs ran sequentially with normal desktop activity.

- **Workloads.** 101 scenarios at 100 rows, of which 30 also ran at 1,000 and 10,000 rows. The [benchmark guide](../README.md#workloads-and-units) describes each one.
- **Libraries.** Mutative 2.1.0 built from the measured source, pinned npm Mutative 1.3.0, Immer 11.2.14, and the hand-written reducer that is every scenario's reference result. Each library runs both freeze modes and both patch modes, except that the hand-written reducer runs only without either, and patch application only without patch generation.
- **Timing.** Every scenario ran with every library in processes of its own (`--isolate`), three runs each, covering both freeze and patch modes in each process. Each benchmark first runs its workload for 30 ms on a throwaway fixture. The three main datasets hold 6,102 trials from 1,911 processes, and the fresh-return comparison 252 trials from 144 processes.
- **Isolation.** Each library and scenario runs in its own process. Both freeze modes and patch modes share a process. V8 optimizations, object shapes and other work on the machine can affect timings. Application workloads can differ substantially.
- **Memory.** 1,110 isolated workers for 13 scenarios at 100 rows and 8 at 1,000 and 10,000 rows.
- **Sparse arrays.** Immer 11.2.14 copies a frozen array with spread, which turns its holes into `undefined`. The `sparse-*` scenarios therefore run without Immer when auto-freeze is on. The matched matrix has 624 cells.

Each timing cell covers one scenario, size and mode. Mutative times below 95% of the comparator's count as faster, above 105% as slower, and all others as within 5%. A ratio above 1 favors Mutative. The geometric mean and the median give equal weight to each case.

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
| Matched, all modes | 451 / 36 / 9 of 496 | 3.5× | 1.93× |
| Matched, freeze off, patches off | 113 / 15 / 1 of 129 | 4.57× | 1.79× |
| Matched, freeze off, patches on | 116 / 4 / 0 of 120 | 2.70× | 2.32× |
| Matched, freeze on, patches off | 104 / 15 / 8 of 127 | 4.51× | 1.65× |
| Matched, freeze on, patches on | 118 / 2 / 0 of 120 | 2.61× | 2.00× |
| Each library's defaults | 123 / 2 / 2 of 127 | 5.25× | 1.94× |
| All 101 workloads, matched, all modes | 557 / 57 / 10 of 624 | 3.34× | 1.89× |
| All 101 workloads, each library's defaults | 148 / 6 / 5 of 159 | 4.04× | 1.85× |

With each library's defaults, Immer freezes the result, Mutative leaves auto-freeze off and neither generates patches. Freeze-on runs use pre-frozen inputs and payloads. For `return-replace`, this lets Immer skip a traversal that Mutative performs to find drafts. See [replacement returns](#replacement-returns-with-rawreturn-and-default-freeze-settings) and [cases where Immer was faster](#where-immer-was-faster).

At 100 rows, Mutative was faster in 284 of 312 cases, within 5% in 20 and slower in 8. The geometric mean was 2.88×. At 1,000 and 10,000 rows combined, Mutative was faster in 167 of 184 cases, within 5% in 16 and slower in 1. The geometric mean was 4.87×. Omitting `return-filter` as well leaves 484 selected matched cases, with a median of 1.98× and a geometric mean of 3.61×.

| Auto-freeze | Patches | Selected, 1,000 rows | Selected, 10,000 rows | Moves, 1,000 rows | Moves, 10,000 rows |
| --- | --- | ---: | ---: | ---: | ---: |
| off | off | 6.5× | 7.9× | 171× | 427× |
| off | on | 2.9× | 3.0× | 6.1× | 7.5× |
| on | off | 7.3× | 9.0× | 230× | 702× |
| on | on | 3.1× | 3.0× | 6.6× | 7.8× |

At each of the two larger sizes, these geometric means cover 24 selected scenarios, or 22 with patches because patch application runs only with patch generation off. The five [moves](#large-arrays) raise the average. Excluding them gives a geometric mean of 2.58× and a median of 1.80× across 436 selected matched cases over all three sizes.

## Full benchmark results

### Against Immer and Mutative 1.3.0

Each cell gives counts of faster / within 5% / slower, then the geometric mean of comparator time divided by Mutative time. The defaults row pairs Mutative without auto-freeze with Immer with auto-freeze, both without patches. The hand-written reducer runs only with both options off.

| Comparator | 100 rows | 1,000 and 10,000 rows | All |
| --- | ---: | ---: | ---: |
| Immer 11.2.14 | 346 / 37 / 9 of 392, 2.65 | 211 / 20 / 1 of 232, 4.93 | 557 / 57 / 10 of 624, 3.34 |
| Immer 11.2.14 with its defaults | 92 / 4 / 3 of 99, 3.46 | 56 / 2 / 2 of 60, 5.20 | 148 / 6 / 5 of 159, 4.04 |
| Pinned npm Mutative 1.3.0 | 383 / 8 / 3 of 394, 4.40 | 215 / 14 / 3 of 232, 8.75 | 598 / 22 / 6 of 626, 5.67 |
| Hand-written reducer | 7 / 0 / 91 of 98, 0.12 | 11 / 5 / 40 of 56, 0.14 | 18 / 5 / 131 of 154, 0.13 |

The next table breaks down matched comparisons against Immer by workload group, using the same order of counts and ratios.

| Group | 100 rows | 1,000 rows | 10,000 rows |
| --- | ---: | ---: | ---: |
| Upstream workloads | 75 / 8 / 1, 2.05 | — | — |
| Reads | 16 / 4 / 0, 1.26 | 9 / 3 / 0, 1.21 | 12 / 0 / 0, 1.57 |
| No-op producers | 8 / 0 / 0, 1.36 | — | — |
| Small state | 10 / 2 / 0, 1.30 | — | — |
| Sparse arrays | 1 / 1 / 0, 1.02 | — | — |
| Mutation density | 11 / 1 / 0, 1.54 | 4 / 0 / 0, 1.60 | 4 / 0 / 0, 1.41 |
| Array methods | 109 / 16 / 7, 4.44 | 20 / 0 / 0, 35.49 | 20 / 0 / 0, 64.87 |
| Moved elements | 4 / 0 / 0, 12.98 | 4 / 0 / 0, 37.65 | 4 / 0 / 0, 95.44 |
| Map and Set | 46 / 2 / 0, 2.39 | 24 / 4 / 0, 3.00 | 24 / 4 / 0, 2.91 |
| Object records | 10 / 2 / 0, 1.19 | 8 / 0 / 0, 2.53 | 8 / 0 / 0, 1.81 |
| Class instances | 6 / 1 / 1, 1.46 | 6 / 1 / 1, 2.34 | 6 / 2 / 0, 1.22 |
| Deep path | 4 / 0 / 0, 1.90 | — | — |
| Push and insert | 8 / 0 / 0, 2.28 | 4 / 0 / 0, 2.88 | 4 / 0 / 0, 3.73 |
| Patch application | 6 / 0 / 0, 3.35 | 4 / 0 / 0, 1.30 | 4 / 0 / 0, 1.30 |
| Returned values | 20 / 0 / 0, 3.42 | 9 / 3 / 0, 4.88 | 10 / 2 / 0, 7.54 |
| Searches | 12 / 0 / 0, 2.63 | 11 / 1 / 0, 4.04 | 12 / 0 / 0, 4.69 |

Within the 5% band, Mutative took less time in 35 of 57 cases. Small differences can vary between runs.

### Where Immer was faster

The table lists every case across the 101 workloads where Mutative took more than 5% longer. Matched rows use the same freeze setting in both libraries. With the defaults, only Immer auto-freezes. The last column uses the unrounded medians.

| Settings | Workload | Rows | Freeze | Patches | Mutative (µs) | Immer (µs) | Extra time (µs) |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| Matched | `array-fill-primitive` | 100 | on | off | 1.82 | 1.50 | 0.33 |
| Matched | `array-copyWithin-shallow` | 100 | on | off | 2.86 | 2.42 | 0.44 |
| Matched | `array-copyWithin-nested` | 100 | on | off | 2.78 | 2.44 | 0.34 |
| Matched | `array-copyWithin-primitive` | 100 | on | off | 2.12 | 1.90 | 0.22 |
| Matched | `array-push-primitive` | 100 | on | off | 1.69 | 1.52 | 0.17 |
| Matched | `class-update` | 100 | on | off | 2.29 | 2.08 | 0.21 |
| Matched | `array-pop-primitive` | 100 | on | off | 1.77 | 1.63 | 0.14 |
| Matched | `array-fill-shallow` | 100 | off | off | 1.68 | 1.57 | 0.11 |
| Matched | `class-update` | 1,000 | on | off | 2.44 | 2.30 | 0.14 |
| Matched | `sortById-reverse` | 100 | off | off | 61.1 | 57.9 | 3.19 |
| Defaults | `return-replace` | 10,000 | Immer only | off | 1,620 | 0.73 | 1,619 |
| Defaults | `return-replace` | 1,000 | Immer only | off | 163 | 0.73 | 162 |
| Defaults | `return-replace` | 100 | Immer only | off | 16.9 | 0.72 | 16.2 |
| Defaults | `array-push-nested` | 100 | Immer only | off | 2.85 | 1.73 | 1.12 |
| Defaults | `array-fill-nested` | 100 | Immer only | off | 3.25 | 1.97 | 1.27 |

### Replacement returns with `rawReturn()` and default freeze settings

For a replacement known to contain no drafts, `rawReturn()` skips the search through the value. We compare Mutative's `return-replace-raw` with auto-freeze off and Immer's ordinary `return-replace` with auto-freeze on. Patches and the array-method plugin are off.

Microseconds per call, using the same batch's medians of three independent-process means. Ratios and time reductions are calculated from the unrounded values.

| Rows | Mutative `rawReturn()`, freeze off | Immer ordinary return, freeze on | Immer/Mutative | Mutative time reduction |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.197 | 0.716 | 3.63 | 72.5% |
| 1,000 | 0.200 | 0.730 | 3.64 | 72.6% |
| 10,000 | 0.195 | 0.732 | 3.75 | 73.3% |

With ordinary returns at 10,000 rows and freezing off, Mutative took 1,620 µs and Immer took 3,773 µs. With freezing on, both libraries skipped the frozen value, taking 0.47 µs and 0.73 µs respectively. The [rawReturn documentation](https://mutative.js.org/docs/api-reference/rawreturn) explains when a replacement is safe to return this way.

### Fresh data returned with default freeze settings

`return-replace` reuses pre-built rows, frozen in freeze-on runs. Each call of `return-fresh` or `return-fresh-raw` allocates new rows as part of the timed work. These rows start unfrozen in both modes. The extra reports cover all three sizes. For the raw case, only Mutative uses `rawReturn()`.

Microseconds per call, medians of three runs:

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| return-fresh | 100 | off | 19.3 | 30.9 | 36.9 | 1.51 |
| return-fresh | 1,000 | off | 187 | 308 | 353 | 16.2 |
| return-fresh | 10,000 | off | 1,886 | 3,148 | 3,882 | 199 |
| return-fresh | 100 | on | 36.6 | 47.4 | 60.6 | — |
| return-fresh | 1,000 | on | 361 | 468 | 586 | — |
| return-fresh | 10,000 | on | 3,597 | 4,741 | 6,305 | — |
| return-fresh-raw | 100 | off | 2.04 | 2.22 | 36.9 | 1.52 |
| return-fresh-raw | 1,000 | off | 20.1 | 20.5 | 354 | 16.0 |
| return-fresh-raw | 10,000 | off | 234 | 235 | 3,826 | 200 |
| return-fresh-raw | 100 | on | 18.3 | 18.9 | 60.8 | — |
| return-fresh-raw | 1,000 | on | 179 | 183 | 586 | — |
| return-fresh-raw | 10,000 | on | 1,797 | 1,834 | 6,155 | — |

At 10,000 fresh rows with each library's defaults, Immer took 6,305 µs including freezing. Mutative took 1,886 µs including the search for drafts and 234 µs using `rawReturn()`.

### Large arrays

All 30 scaling scenarios ran at both larger sizes. Patch generation excludes patch application, leaving 28 scenarios. The five moves are `array-shift-nested`, `array-unshift-nested`, `array-splice-insert-nested`, `array-reverse-nested` and `array-reverse-primitive`.

| Rows | Freeze | Patches | All scenarios | Geometric mean | Moves, geometric mean | Moves, range |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | off | off | 25 / 5 / 0 | 6.92 | 171 | 67.5–394 |
| 1,000 | off | on | 25 / 3 / 0 | 3.45 | 6.1 | 4.9–6.7 |
| 1,000 | on | off | 27 / 2 / 1 | 6.04 | 230 | 119–435 |
| 1,000 | on | on | 26 / 2 / 0 | 2.87 | 6.6 | 4.9–7.3 |
| 10,000 | off | off | 27 / 3 / 0 | 8.93 | 427 | 186–1139 |
| 10,000 | off | on | 26 / 2 / 0 | 4.00 | 7.5 | 4.2–9.7 |
| 10,000 | on | off | 28 / 2 / 0 | 7.33 | 702 | 267–3030 |
| 10,000 | on | on | 27 / 1 / 0 | 2.87 | 7.8 | 4.3–9.9 |

For each move at 10,000 rows, the following columns give Immer time divided by Mutative time. The first switch is auto-freeze and the second is patches.

| Scenario | Off, off | Off, on | On, off | On, on |
| --- | ---: | ---: | ---: | ---: |
| array-shift-nested | 1139 | 7.3 | 3030 | 7.9 |
| array-unshift-nested | 512 | 9.5 | 851 | 9.9 |
| array-splice-insert-nested | 186 | 8.7 | 267 | 9.0 |
| array-reverse-nested | 647 | 9.7 | 853 | 9.7 |
| array-reverse-primitive | 202 | 4.2 | 291 | 4.3 |

Mutative moves elements natively on a copy. With the plugin off, Immer moves elements through the draft proxy. For the five moves with freeze off, the geometric mean at 10,000 rows was 427× without patches and 7.5× with them. Both libraries generate patches for moved indices.

### Freeze off, patches on

Mutative was faster in 143 of 152 cases. The other 9 were within 5%. The geometric mean of the Immer/Mutative ratios was 2.89× and the median was 2.04×.

The median of the per-case ratios of Mutative time with patches to time without patches was 1.23× at 100 rows, 1.01× at 1,000 and 1.01× at 10,000. Pushing a row and inserting one property at 10,000 rows took 71.6 µs with patches and 71.3 µs without. Moving every element can produce 10,000 patches in each direction.

The table shows microseconds per call for array methods on nested rows at 100 rows. The last two columns give the time ratios.

| Operation | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| push | 3.21 | 6.00 | 6.00 | 1.87 | 1.87 |
| pop | 1.69 | 6.12 | 4.00 | 3.62 | 2.37 |
| shift | 11.6 | 72.5 | 2,531 | 6.22 | 217.33 |
| unshift | 13.6 | 75.1 | 2,638 | 5.53 | 194.39 |
| splice, insert | 8.47 | 42.1 | 1,297 | 4.96 | 153.03 |
| splice, remove | 6.37 | 39.4 | 1,258 | 6.19 | 197.59 |
| splice, replace | 2.73 | 8.53 | 6.77 | 3.13 | 2.48 |
| fill | 3.80 | 6.81 | 7.30 | 1.79 | 1.92 |
| copyWithin | 2.68 | 5.30 | 82.2 | 1.98 | 30.64 |
| sort | 114 | 116 | 2,679 | 1.02 | 23.53 |
| reverse | 11.2 | 71.8 | 2,641 | 6.39 | 234.91 |

The same comparison covers these upstream array workloads at 100 rows.

| Scenario | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| add | 1.78 | 4.18 | 3.78 | 2.35 | 2.12 |
| remove | 11.8 | 75.7 | 3,418 | 6.43 | 290.27 |
| filter | 24.3 | 26.2 | 38.4 | 1.08 | 1.58 |
| concat | 0.82 | 1.07 | 1.15 | 1.29 | 1.40 |
| mapNested | 44.5 | 56.5 | 85.4 | 1.27 | 1.92 |
| sortById-reverse | 73.9 | 72.7 | 3,320 | 0.98 | 44.95 |
| reverse-array | 11.3 | 73.5 | 3,319 | 6.50 | 293.69 |
| update-multiple | 7.81 | 15.1 | 17.5 | 1.94 | 2.25 |
| remove-high | 21.5 | 43.1 | 678 | 2.00 | 31.45 |
| remove-reuse | 139 | 691 | 31,055 | 4.96 | 223.17 |
| mixed-sequence | 56.1 | 84.2 | 155 | 1.50 | 2.76 |

For larger moves, the last column gives Immer times with the array-method plugin in the corresponding plugin run.

| Scenario | Rows | Mutative | Immer | Mutative 1.3.0 | Immer + plugin |
| --- | ---: | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,000 | 112 | 713 | 29,745 | 110 |
| array-unshift-nested | 1,000 | 115 | 736 | 29,625 | 113 |
| array-splice-insert-nested | 1,000 | 59.6 | 399 | 14,840 | 62.8 |
| array-reverse-nested | 1,000 | 111 | 726 | 30,703 | 110 |
| array-reverse-primitive | 1,000 | 94.5 | 466 | 528 | 152 |
| array-shift-nested | 10,000 | 1,319 | 9,681 | 296,350 | 1,332 |
| array-unshift-nested | 10,000 | 1,138 | 10,759 | 290,096 | 1,280 |
| array-splice-insert-nested | 10,000 | 622 | 5,431 | 149,744 | 783 |
| array-reverse-nested | 10,000 | 1,210 | 11,703 | 313,999 | 1,195 |
| array-reverse-primitive | 10,000 | 1,241 | 5,160 | 5,948 | 1,797 |

#### Immer's array-method plugin

In the [separate plugin dataset](#immer-with-enablearraymethods), Mutative was faster in 172 of 328 cases, within 5% in 45 and slower in 111. The geometric mean of Immer/Mutative time was 1.06×.

In Immer 11.2.14, enabling the plugin changes how some callbacks and removed elements behave. A recipe that writes to an object returned by `shift`, `pop` or `splice` can modify the original state or throw on a frozen object. The [correctness audit](../../test/immer-array-methods.md) covers these cases.

### Searches of changed arrays

Each recipe finds the last row in an array of nested rows and updates it. `search-draft` searches the draft after an update to the first row. `search-current` searches a snapshot after the same update. `search-current-shifted` searches a snapshot after `shift()`. The tables below use microseconds per scenario.

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| search-draft | 100 | off | 22.9 | 39.9 | 25.1 | 0.16 | 1.10 |
| search-draft | 100 | on | 24.1 | 43.1 | 26.9 | — | 1.11 |
| search-current | 100 | off | 13.9 | 48.6 | 19.7 | 0.16 | 1.42 |
| search-current | 100 | on | 15.0 | 51.5 | 20.6 | — | 1.37 |
| search-current-shifted | 100 | off | 3.96 | 161 | 82.9 | 0.14 | 20.96 |
| search-current-shifted | 100 | on | 5.00 | 168 | 86.9 | — | 17.38 |
| search-draft | 1,000 | off | 226 | 375 | 235 | 1.00 | 1.04 |
| search-draft | 1,000 | on | 228 | 397 | 244 | — | 1.07 |
| search-current | 1,000 | off | 27.2 | 373 | 111 | 0.98 | 4.08 |
| search-current | 1,000 | on | 27.0 | 397 | 114 | — | 4.20 |
| search-current-shifted | 1,000 | off | 25.5 | 1,570 | 803 | 0.97 | 31.47 |
| search-current-shifted | 1,000 | on | 26.6 | 1,579 | 833 | — | 31.34 |
| search-draft | 10,000 | off | 2,151 | 3,785 | 2,377 | 70.5 | 1.10 |
| search-draft | 10,000 | on | 2,151 | 4,033 | 2,501 | — | 1.16 |
| search-current | 10,000 | off | 195 | 3,902 | 1,008 | 69.7 | 5.18 |
| search-current | 10,000 | on | 194 | 4,117 | 1,011 | — | 5.21 |
| search-current-shifted | 10,000 | off | 285 | 20,021 | 10,821 | 70.0 | 37.98 |
| search-current-shifted | 10,000 | on | 283 | 19,941 | 11,221 | — | 39.71 |

With freeze off, the draft search took 1.6×, 8.3× and 11.1× as long as a snapshot search at 100, 1,000 and 10,000 rows respectively. Each `current()` copies changed parts again, so reuse a snapshot for multiple reads if the draft has stayed the same.

### Map and Set values

The following workloads use 100 entries with patches and freeze off.

| Scenario | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Hand-written | Immer/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| map-update | 4.87 | 5.17 | 5.72 | 3.97 | 1.06 |
| map-read | 31.7 | 42.9 | 53.5 | 0.27 | 1.35 |
| map-forEach | 2.63 | 6.74 | 9.80 | 0.62 | 2.56 |
| map-set-beside | 8.51 | 15.3 | 18.3 | 4.63 | 1.79 |
| set-add | 0.62 | 5.99 | 7.31 | 0.49 | 9.71 |
| set-delete | 0.63 | 5.90 | 7.24 | 0.53 | 9.44 |
| set-read | 0.53 | 0.63 | 5.29 | 0.03 | 1.19 |
| set-update | 3.58 | 43.3 | 9.98 | 2.30 | 12.09 |

### Patch application

`apply-update-10pct` replaces a nested property of the first 10% of rows. `apply-array-ops` inserts, removes and replaces rows. `apply-reverse` replaces rows in reverse order. These workloads measure patch application with patch generation off.

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| apply-update-10pct | 100 | off | 8.11 | 21.9 | 11.2 | 1.38 |
| apply-array-ops | 100 | off | 2.92 | 127 | 81.0 | 27.72 |
| apply-reverse | 100 | off | 86.6 | 144 | 100 | 1.16 |
| apply-update-10pct | 100 | on | 11.0 | 26.3 | 14.2 | 1.29 |
| apply-array-ops | 100 | on | 4.21 | 129 | 85.5 | 20.31 |
| apply-reverse | 100 | on | 110 | 165 | 135 | 1.23 |
| apply-update-10pct | 1,000 | off | 77.4 | 204 | 111 | 1.43 |
| apply-update-10pct | 1,000 | on | 100 | 245 | 139 | 1.38 |
| apply-reverse | 1,000 | off | 850 | 1,447 | 1,007 | 1.19 |
| apply-reverse | 1,000 | on | 1,065 | 1,628 | 1,316 | 1.24 |
| apply-update-10pct | 10,000 | off | 816 | 2,091 | 1,141 | 1.40 |
| apply-update-10pct | 10,000 | on | 1,042 | 2,510 | 1,452 | 1.39 |
| apply-reverse | 10,000 | off | 9,413 | 15,873 | 11,307 | 1.20 |
| apply-reverse | 10,000 | on | 11,695 | 17,763 | 14,397 | 1.23 |

### Selected times

Microseconds per complete scenario, medians of three runs.

| Scenario | Rows | Freeze | Patches | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| small-object-update | 100 | off | off | 0.49 | 0.88 | 0.61 | 0.03 | 1.25 |
| read-index | 100 | off | off | 50.3 | 66.2 | 77.4 | 0.15 | 1.54 |
| rtkq-sequence | 100 | off | off | 1,107 | 2,103 | 1,199 | 390 | 1.08 |
| sortById-reverse | 100 | off | off | 61.1 | 100 | 57.9 | 1.27 | 0.95 |
| array-shift-nested | 100 | off | off | 0.73 | 85.8 | 56.5 | 0.06 | 77.29 |
| update-largeObject1 | 100 | off | off | 57.6 | 61.8 | 178 | 145 | 3.09 |
| update-largeObject1 | 100 | on | off | 70.2 | 171 | 182 | — | 2.60 |
| object-update | 100 | off | off | 3.44 | 6.73 | 3.64 | 2.35 | 1.06 |
| map-update | 100 | off | off | 4.87 | 5.72 | 5.17 | 3.97 | 1.06 |
| set-update | 100 | off | off | 3.58 | 9.98 | 43.3 | 2.30 | 12.09 |
| class-update | 100 | on | off | 2.29 | 5.78 | 2.08 | — | 0.91 |
| apply-array-ops | 100 | off | off | 2.92 | 127 | 81.0 | — | 27.72 |
| return-filter | 100 | off | off | 26.0 | 29.1 | 27.4 | 0.21 | 1.05 |
| return-fresh | 100 | off | off | 19.4 | 31.4 | 36.8 | 1.51 | 1.89 |
| return-fresh-raw | 100 | off | off | 2.57 | 2.66 | 37.2 | 1.52 | 14.46 |
| search-current | 100 | off | off | 13.9 | 48.6 | 19.7 | 0.16 | 1.42 |
| array-splice-insert-nested | 1,000 | off | off | 4.51 | 445 | 305 | 2.35 | 67.55 |
| object-update | 1,000 | off | off | 57.6 | 64.8 | 150 | 147 | 2.61 |
| class-wide-update | 1,000 | on | off | 22.9 | 473 | 251 | — | 10.97 |
| map-update | 1,000 | off | off | 44.3 | 45.3 | 44.9 | 42.5 | 1.01 |
| read-index | 10,000 | off | off | 6,037 | 7,381 | 12,140 | 77.0 | 2.01 |
| array-shift-nested | 10,000 | off | off | 8.00 | 11,156 | 9,108 | 1.68 | 1,138.52 |
| array-unshift-nested | 10,000 | off | off | 16.8 | 10,158 | 8,614 | 31.7 | 511.72 |
| array-reverse-nested | 10,000 | off | off | 15.0 | 11,331 | 9,725 | 10.7 | 647.00 |
| array-reverse-nested | 10,000 | off | on | 1,210 | 313,999 | 11,703 | — | 9.67 |
| set-update | 10,000 | off | off | 629 | 1,220 | 7,257 | 469 | 11.54 |
| object-update | 10,000 | off | off | 1,360 | 1,407 | 2,498 | 2,464 | 1.84 |
| apply-reverse | 10,000 | off | off | 9,413 | 15,873 | 11,307 | — | 1.20 |
| push-and-insert | 10,000 | off | on | 71.6 | 240 | 415 | — | 5.80 |
| return-replace | 10,000 | on | off | 0.47 | 2,905 | 0.73 | — | 1.54 |
| return-filter | 10,000 | off | off | 3,168 | 3,126 | 3,149 | 85.2 | 0.99 |
| search-current-shifted | 10,000 | off | off | 285 | 20,021 | 10,821 | 70.0 | 37.98 |

### Against a hand-written reducer

The hand-written reducer was faster in 131 of 154 cases, within 5% in 5 and slower in 18. The geometric mean of Mutative time divided by hand-written time was 7.7×. At 10,000 entries, adding to a Set took 50.3 µs in Mutative and 84.6 µs with the hand-written reducer. Updating one Map value took 616 µs and 612 µs respectively.

### Memory

Mutative 2.1.0 allocated less per iteration than 1.3.0 in 105 of 114 sampled cases. The remaining 9 were within 5%. Against Immer, it was lower in 78 of 114 cells, within 5% in 14 and higher in 22. The table shows KiB allocated per iteration with freezing off, using medians of three isolated workers.

| Scenario | Rows | Patches | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| read-index | 100 | off | 98.6 | 152.6 | 170.2 | 1.7 |
| push-and-insert | 100 | off | 112.7 | 1,367.6 | 64.6 | 19.8 |
| object-update | 1,000 | off | 112.2 | 1,315.1 | 15.0 | 11.3 |
| set-add | 10,000 | off | 329.6 | 2,877.1 | 1,612.2 | 325.5 |
| array-reverse-nested | 10,000 | off | 87.1 | 11,058.4 | 10,896.3 | 84.1 |
| array-reverse-nested | 10,000 | on | 2,890.6 | 268,850.3 | 13,757.0 | — |

With patches and freezing off, allocation includes work that can be collected right away. With patches on and freezing off, reversing 10,000 nested rows retained about 1,797 KiB per output in Mutative 2.1.0, 9,883 KiB in Mutative 1.3.0 and 1,797 KiB in Immer. Retained heap includes the result and patches held during measurement.

### Immer with `enableArrayMethods`

The plugin reports run only Mutative and Immer with `--library both --immer-array-methods` in separate processes. The three reports contain 1,968 timing trials from 504 processes. These results are separate from the main comparison.

| Comparator | Faster / within 5% / slower | Geometric mean Immer/Mutative |
| --- | ---: | ---: |
| Immer 11.2.14 with `enableArrayMethods`, all plugin cells | 172 / 45 / 111 of 328 | 1.06× |
| Array-method scenarios only | 79 / 40 / 53 of 172 | 1.08× |

| Scenario | Rows | Freeze | Patches | Mutative 2.1.0 | Immer + plugin | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| array-shift-nested | 10,000 | off | off | 8.02 | 2.87 | 0.36 |
| array-shift-nested | 10,000 | off | on | 1,309 | 1,332 | 1.02 |
| array-shift-nested | 10,000 | on | off | 3.28 | 3.08 | 0.94 |
| array-reverse-nested | 10,000 | off | off | 15.0 | 10.4 | 0.69 |
| array-reverse-nested | 10,000 | off | on | 1,203 | 1,195 | 0.99 |
| array-splice-insert-nested | 10,000 | off | off | 22.4 | 18.0 | 0.80 |
| array-splice-insert-nested | 10,000 | off | on | 616 | 783 | 1.27 |
| array-reverse-primitive | 10,000 | off | on | 1,228 | 1,797 | 1.46 |
| array-shift-nested | 1,000 | off | on | 113 | 110 | 0.98 |
| array-shift-nested | 100 | off | off | 0.74 | 0.64 | 0.87 |
| array-push-primitive | 100 | off | off | 1.07 | 0.72 | 0.67 |
| array-sort-nested | 100 | off | off | 100 | 6.96 | 0.07 |
| search-draft | 10,000 | off | off | 2,133 | 98.1 | 0.05 |
| read-missing | 10,000 | off | off | 1,987 | 108 | 0.05 |

In this dataset, sorting 100 nested rows took 100 µs in Mutative and 6.96 µs in Immer. Removing the first of 10,000 rows took 8.02 µs and 2.87 µs respectively, all with freezing and patches off. These recipes do not write to callback arguments or removed objects.

### Upgrading from 2.0.2

A separate local run compared this build with the [v2.0.2 tag](https://github.com/unadlib/mutative/tree/v2.0.2) using the [regression budgets](../README.md#ci-regression-budgets). It covered 38 workloads at 1,000 rows. For each build, the timing check takes the fastest of five runs per case. For memory it uses three pairs of runs.

All 146 latency, 38 allocation and 38 retained heap checks passed. Using the 5% bands from this report, 2.1.0 was faster in 90 timing cases, within 5% in 51 and slower in 5. The median of the 146 time ratios shows a drop of 7.8%. The largest relative slowdown was `search-current-shifted` with auto-freeze off and patches on, from 150.88 to 175.42 µs. The latency budget flags a case when the increase exceeds both 30% and 500 ns per call.

The table lists all five cases that took over 5% longer in 2.1.0 by the fastest-run measure. For `search-current-shifted` with freeze off, the medians of those same runs were within 5% (181.60 µs in 2.0.2 and 179.69 µs in 2.1.0).

| Workload | Freeze | Patches | 2.0.2 (µs) | 2.1.0 (µs) | Increase |
| --- | --- | --- | ---: | ---: | ---: |
| `search-current-shifted` | off | on | 150.883 | 175.420 | 16.26% |
| `class-wide-update` | off | off | 104.199 | 118.701 | 13.92% |
| `class-wide-update` | off | on | 107.201 | 118.533 | 10.57% |
| `search-current-shifted` | on | on | 167.115 | 176.645 | 5.70% |
| `deep-update` | off | on | 4.248 | 4.462 | 5.04% |

With the [README's browser bundle settings](../../README.md#performance), Brotli size for `create` grew from 8,293 to 8,701 bytes. With `apply`, `current` and `original` included it grew from 8,916 to 9,763 bytes.

#### First and repeated edits of frozen inputs

Production auto-freeze checks an externally frozen container for accessors or inherited elements that could supply fresh values. It can reuse those checks on subsequent edits. Benchmarks that reuse the same input can hide the cost of the first edit.

These additional measurements show microseconds per edit with auto-freeze on and patches off. Each recipe incremented `i` in the last row. The first two timings use the same frozen input twice. The last timing uses a separate sequence that starts with one untimed edit and feeds each output into the next call.

| Input | Version | First edit | Same input again | Edit previous result |
| --- | ---: | ---: | ---: | ---: |
| 10,000-row array | 2.0.2 | 174.90 | 171.92 | 168.09 |
| 10,000-row array | 2.1.0 | 469.85 | 5.85 | 5.56 |
| 1,000-property object | 2.0.2 | 103.76 | 102.79 | 101.44 |
| 1,000-property object | 2.1.0 | 149.75 | 60.90 | 64.18 |
| 1,000-property marked instance | 2.0.2 | 494.21 | 486.11 | 539.64 |
| 1,000-property marked instance | 2.1.0 | 307.63 | 23.28 | 166.09 |

For each input, freeze rows of the form `{ i }`, then freeze an array of those rows or an object with properties `field0` through `field999`. For the marked case, use an otherwise empty class with the same properties and mark its instances as `immutable`. Prebuild 64 containers with shared rows and a separate starting container for the sequence. After 15 warmup edits, time each call with `performance.now()` and take the median of 64 edits per column. The table gives the median of six such runs in separate Node processes, rotating the build order.

In a separate test, each recipe took the previous result as its input, with auto-freeze on and patches off. A `small-object-update` took about 0.74 µs in both versions. A `deep-update` took 5.27 µs in 2.0.2 and 4.79 µs in 2.1.0. Changing all 1,000 rows in each successive edit (`mutation-density-100pct`) took 818.80 µs in 2.0.2 and 929.68 µs in 2.1.0. Each process warmed up for 108 ms, then measured five 25 ms batches. These are medians of the batch medians across six processes per build. The upgrade measurements are separate from the comparisons with Immer above.

### Changes since the previous batch

The previous batch measured `94028be` on 2026-12-08. The three tables in [Freeze off, patches on](#freeze-off-patches-on) now use patch-enabled measurements for all 32 rows. The earlier report showed patch-disabled times there. This candidate preserves marked Map key identity for recognized patch keys, binds extracted collection methods to their drafts, and limits production freezing to changes reachable from the result. It also checks the descriptors of external frozen inputs before reusing that information. The benchmark does not include the first edit of every external input.

Immer 11.2.14, Mutative 1.3.0 and Mitata 1.0.34 stayed fixed. The matched geometric mean against Immer was 3.34× in this batch and 3.47× in the previous one. With the defaults it was 4.04× and 4.12× respectively. Separate batches are sensitive to machine load. Use the [paired regression checks](../README.md) to compare two Mutative revisions.

## Tradeoffs and limits

- Searching a returned value can dominate a whole-state replacement. `rawReturn()` requires a value that contains no drafts.
- A Set draft copies the Set on its first change and rebuilds order when a draft item changes. Its cost can grow with the number of items even for a single edit.
- Finding the original position of a moved element may require searching the original array, for example after `reverse()`. Editing such an element can cost more than reordering alone.
- Production auto-freeze can reuse information about verified frozen data properties. The first edit of an externally frozen array or wide object may need to check every descriptor. Accessors and inherited array elements can yield fresh values, so they still require checks.
- The optional Immer array-method plugin changes callback and removal semantics. A plugin timing alone cannot tell you whether the behavior is appropriate for your recipe.
- Across the 2,034 main timing cells for individual libraries, 55 had a slowest process mean more than 20% above their fastest. The largest ratio was 2.19× for `mutative-v1` on `class-wide-update` at 1,000 rows with freezing off and patches on. The tables use medians.
- The suite isolates libraries in separate processes on one machine and one Node.js version. Application code, JavaScript engines and data shapes can change relative performance.
- Freeze-on inputs are already frozen. The fresh-return workloads include the cost of creating and, when enabled, freezing the new payload. Allocation sampling and small retained heap differences can be noisy.
- With the [README's esbuild configuration](../../README.md#performance), a browser bundle exporting only `create` measured 8.7 kB after Brotli compression. Exporting `create`, `apply`, `current` and `original` measured 9.8 kB.

## Native array method contract

The fast paths target data arrays. On these arrays, values, own-property presence and patch replay match plain JavaScript operations on a copy. Drafts, strict mode and unchanged calls follow the same rules as the proxy path.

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

Commit [`f6dc0872`](https://github.com/unadlib/mutative/commit/f6dc0872e824d65b39d8d0ad86a585259817bc19) supplied both the Mutative 2.1.0 source and the benchmark harness. All process metadata records a clean Git worktree at that commit. The documentation update follows that measurement.

The benchmark records SHA-256 hashes. The source hash uses sorted paths and contents as in [`build.mjs`](../build.mjs). Production hashes cover the exact distributed JavaScript files loaded by the benchmark.

```text
Measured source:      89c6d5de889d42a82389f822fbf89dbf509d036ab462e2ac95743f3c838ef1f1
Measured production:  41245a143b55f4a4b4411cca0430f8a14eaf5e6b4488df642dea9219bc22c86a
Pinned v1 production: 15ad9df11178c64f80e66797ffe784a4eeedfb03759ca59ef61a64f4142fde41
Immer production:     e299680f75273662fd6a0bda63734ebba00b1e01b9375caf836bfc64a115db74
```

The pinned v1 and Immer hashes match the previous batch. To verify the candidate production file, run the following at the measured commit.

```sh
pnpm build
shasum -a 256 dist/mutative.cjs.production.min.js
```

## Reproduce

Use Node 24.16.0 and the frozen lockfile at `f6dc0872e824d65b39d8d0ad86a585259817bc19`. Run the commands sequentially from the repository root. The [benchmark guide](../README.md) explains options and workload semantics.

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

These commands ran in order without simultaneous tests or other benchmarks in this checkout. Raw reports were written under the ignored `perf-testing/results/2.1.0-f6dc0872/` directory. The commands above use shorter filenames in `perf-testing/results/`.

## History

Earlier versions of this summary in Git history describe each round. Cell counts list Mutative faster, within 5%, and slower, in that order.

- 2026-12-08, `main` at `94028be`, 101 workloads against Immer 11.2.14. With matched settings the result was 593 / 31 / 0 of 624 (geometric mean 3.47×). With the defaults it was 152 / 2 / 5 of 159 (4.12×). Across 81 selected workloads the ratios were 3.62× and 5.33× respectively.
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
