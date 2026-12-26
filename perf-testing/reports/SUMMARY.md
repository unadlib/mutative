# Performance summary

Measurements from 2026-12-25 UTC cover Mutative 2.1.0 at [`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1) on Node.js 24.16.0. Immer is pinned to 11.2.26 and Mitata to 1.0.34. The main comparison runs all 103 workloads with Immer’s array-method plugin off. The [plugin comparison](#immer-with-enablearraymethods) uses separate processes. See [History](#history) for earlier batches.

Across all 103 workloads, the geometric mean of Immer time divided by Mutative time was **3.48×** with each library’s defaults and **2.94×** with matched settings. The medians were 1.66× and 1.35×, respectively. On the [83 selected workloads](#selected-workloads), the geometric means were 4.78× with defaults and 3.3× with matched settings, with medians of 1.76× and 1.52×.

## Scope and method

Apple M1 Max, 64 GiB RAM, darwin/arm64 (kernel 27.2.0), Node 24.16.0, V8 13.6.233.17-node.49. Jobs ran sequentially on one machine.

- **Workloads.** 103 scenarios at 100 rows, of which 32 also ran at 1,000 and 10,000 rows. The [benchmark guide](../README.md#workloads-and-units) describes each one.
- **Libraries.** Mutative 2.1.0 built from the measured source, pinned npm Mutative 1.3.0, Immer 11.2.26, and the hand-written reducer that is every scenario's reference result. Each library runs both freeze modes and both patch modes, except that the hand-written reducer runs only without either, and patch application only without patch generation.
- **Timing.** Each supported scenario and library combination ran in its own process (`--isolate`), three runs each, covering both freeze and patch modes in each process. Each benchmark first runs its workload for 30 ms on a throwaway fixture. The three main datasets hold 6,336 trials from 1,983 processes, and the fresh-return comparison 252 trials from 144 processes.
- **Isolation.** Each library and scenario runs in its own process. Both freeze modes and patch modes share a process. V8 optimizations, object shapes and other work on the machine can affect timings. Application workloads can differ substantially.
- **Memory.** 1,344 isolated workers for 15 scenarios at 100 rows and 10 at 1,000 and 10,000 rows.
- **Sparse arrays.** Immer 11.2.26 copies a frozen array with spread, which turns its holes into `undefined`. The two `sparse-*` scenarios therefore run without Immer when auto-freeze is on. Only Mutative 2.1.0 runs these scenarios with patch generation because the other libraries cannot replay the holes. This leaves 648 matched pairs and 165 default pairs across all sizes.

Each timing cell covers one scenario, size and mode. Mutative times below 95% of the comparator's count as faster, above 105% as slower, and all others as within 5%. A ratio above 1 favors Mutative. The geometric mean and the median give equal weight to each case.

## Selected workloads

Both libraries run production builds, as in the full suite, with Immer's array-method plugin off. The selection covers updates, reads, and patch application. It omits sorting, recipes that locate an item through `find` or `findIndex`, and whole-state replacements. Sorting and searching have their own workload results, and the cost of replacing state depends on how the replacement was built and frozen and whether it contains drafts.

| Recipes omitted | Scenario names |
| --- | --- |
| Sorting | `sortById-reverse`, `array-sort-primitive`, `array-sort-shallow`, `array-sort-nested` |
| Searching and updates that search | `read-missing`, `remove-high`, `remove-high-reuse`, `search-draft`, `search-current`, `search-current-shifted`, `update`, `update-high`, `update-multiple`, `update-reuse`, `update-high-reuse`, `mixed-sequence` |
| Whole-state replacement | `return-replace`, `return-replace-raw`, `return-fresh`, `return-fresh-raw` |

To reproduce these aggregates, use the three main isolated reports under [Reproduce](#reproduce). Take the per-library `medianMeanNs` from their `summary` entries and omit the scenario names above. For matched settings, pair entries at the same size, freeze mode, and patch mode. For defaults, pair freeze-off Mutative with freeze-on Immer at the same size, with patches off. Count only pairs that have a time for both libraries. Compute the geometric mean and median of the individual Immer/Mutative time ratios. The selection includes `return-filter`, whose output comes from the draft. The last two rows apply the same method to all 103 workloads, omitting none.

| Settings | Faster / within 5% / slower | Geometric mean | Median |
| --- | ---: | ---: | ---: |
| Matched, all modes | 386 / 77 / 57 of 520 | 3.3× | 1.52× |
| Matched, freeze off, patches off | 92 / 24 / 19 of 135 | 3.91× | 1.32× |
| Matched, freeze off, patches on | 100 / 16 / 10 of 126 | 2.72× | 1.61× |
| Matched, freeze on, patches off | 90 / 23 / 20 of 133 | 4.01× | 1.34× |
| Matched, freeze on, patches on | 104 / 14 / 8 of 126 | 2.71× | 1.58× |
| Each library's defaults | 114 / 10 / 9 of 133 | 4.78× | 1.76× |
| All 103 workloads, matched, all modes | 450 / 109 / 89 of 648 | 2.94× | 1.35× |
| All 103 workloads, each library's defaults | 131 / 18 / 16 of 165 | 3.48× | 1.66× |

With each library's defaults, Immer freezes the result, Mutative leaves auto-freeze off and neither generates patches. Freeze-on runs use pre-frozen inputs and prepared payloads. For `return-replace`, this lets Immer skip a traversal that Mutative performs to find drafts. See [replacement returns](#replacement-returns-with-rawreturn-and-default-freeze-settings) and [cases where Immer was faster](#where-immer-was-faster).

At 100 rows, Mutative was faster in 235 of 320 cases, within 5% in 47 and slower in 38 (geometric mean 2.74×). At 1,000 and 10,000 rows combined, Mutative was faster in 151 of 200 cases, within 5% in 30 and slower in 19 (geometric mean 4.45×).

| Auto-freeze | Patches | Selected, 1,000 rows | Selected, 10,000 rows | Moves, 1,000 rows | Moves, 10,000 rows |
| --- | --- | ---: | ---: | ---: | ---: |
| off | off | 5.4× | 6.1× | 173× | 360× |
| off | on | 3.1× | 3.0× | 15.7× | 18.9× |
| on | off | 6.1× | 6.9× | 232× | 600× |
| on | on | 3.4× | 3.1× | 16.8× | 19.7× |

At each larger size, the selected columns cover 26 scenarios, or 24 with patches because patch application runs only with patch generation off. Excluding the five [moves](#large-arrays) gives a geometric mean of 2.32× and a median of 1.34× across 460 selected matched cases over all three sizes.

## Full benchmark results

### Against Immer and Mutative 1.3.0

Each cell gives counts of faster / within 5% / slower, then the geometric mean of comparator time divided by Mutative time. The defaults row pairs Mutative without auto-freeze with Immer with auto-freeze, both without patches. The hand-written reducer runs only with both options off.

| Comparator | 100 rows | 1,000 and 10,000 rows | All |
| --- | ---: | ---: | ---: |
| Immer 11.2.26 | 281 / 67 / 52 of 400, 2.41 | 169 / 42 / 37 of 248, 4.06 | 450 / 109 / 89 of 648, 2.94 |
| Immer 11.2.26 with its defaults | 83 / 9 / 9 of 101, 3.06 | 48 / 9 / 7 of 64, 4.26 | 131 / 18 / 16 of 165, 3.48 |
| Pinned npm Mutative 1.3.0 | 389 / 10 / 3 of 402, 4.74 | 220 / 22 / 6 of 248, 8.52 | 609 / 32 / 9 of 650, 5.93 |
| Hand-written reducer | 7 / 0 / 93 of 100, 0.12 | 11 / 6 / 43 of 60, 0.15 | 18 / 6 / 136 of 160, 0.13 |

The next table breaks down matched comparisons against Immer by workload group, using the same order of counts and ratios.

| Group | 100 rows | 1,000 rows | 10,000 rows |
| --- | ---: | ---: | ---: |
| Upstream workloads | 57 / 17 / 10, 2.02 | — | — |
| Reads | 0 / 12 / 8, 0.97 | 0 / 7 / 5, 0.94 | 0 / 8 / 4, 0.99 |
| No-op producers | 4 / 4 / 0, 1.10 | — | — |
| Small state | 10 / 0 / 2, 1.23 | — | — |
| Sparse arrays | 0 / 1 / 1, 0.94 | — | — |
| Mutation density | 11 / 1 / 0, 1.32 | 4 / 0 / 0, 1.33 | 4 / 0 / 0, 1.35 |
| Array methods | 107 / 11 / 14, 4.53 | 20 / 0 / 0, 56.97 | 20 / 0 / 0, 94.71 |
| Moved elements | 4 / 0 / 0, 19.42 | 4 / 0 / 0, 61.15 | 4 / 0 / 0, 139.91 |
| Map and Set | 39 / 9 / 0, 2.31 | 17 / 11 / 0, 2.83 | 22 / 6 / 0, 2.67 |
| Object records | 9 / 3 / 0, 1.14 | 8 / 0 / 0, 2.56 | 8 / 0 / 0, 1.80 |
| Class instances | 6 / 0 / 2, 1.35 | 6 / 0 / 2, 2.19 | 6 / 0 / 2, 1.17 |
| Deep path | 4 / 0 / 0, 1.65 | — | — |
| Push and insert | 8 / 0 / 0, 2.26 | 4 / 0 / 0, 2.76 | 4 / 0 / 0, 2.66 |
| Patch application | 6 / 0 / 0, 3.35 | 4 / 0 / 0, 1.28 | 4 / 0 / 0, 1.28 |
| Returned values | 6 / 3 / 11, 1.44 | 4 / 1 / 7, 2.64 | 4 / 0 / 8, 3.82 |
| Searches | 4 / 4 / 4, 1.69 | 4 / 3 / 5, 2.12 | 6 / 2 / 4, 2.64 |
| Root assignments | 6 / 2 / 0, 1.23 | 6 / 2 / 0, 1.22 | 6 / 2 / 0, 1.21 |

Across the 44 read cases, 27 were within 5% and 17 favored Immer. The five large-array moves listed [below](#large-arrays) favored Mutative in all 40 matched cases at 1,000 and 10,000 rows.

### Where Immer was faster

The table lists every case across the 103 workloads where Mutative took more than 5% longer. Matched rows use the same freeze setting in both libraries. With the defaults, only Immer auto-freezes. The last column uses the unrounded medians.

| Settings | Workload | Rows | Freeze | Patches | Mutative (µs) | Immer (µs) | Extra time (µs) |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| Matched | `search-current` | 100 | off | off | 12.2 | 3.51 | 8.67 |
| Matched | `search-current` | 100 | on | off | 13.2 | 4.18 | 9.01 |
| Matched | `search-current` | 100 | off | on | 12.5 | 4.65 | 7.85 |
| Matched | `return-fresh` | 100 | on | off | 34.1 | 13.0 | 21.1 |
| Matched | `return-fresh` | 100 | on | on | 33.9 | 13.1 | 20.8 |
| Matched | `search-current` | 100 | on | on | 13.6 | 5.32 | 8.29 |
| Matched | `search-current` | 1,000 | off | off | 25.1 | 11.2 | 13.8 |
| Matched | `search-current` | 1,000 | off | on | 24.4 | 12.4 | 11.9 |
| Matched | `search-current` | 1,000 | on | off | 25.6 | 13.1 | 12.5 |
| Matched | `search-current` | 1,000 | on | on | 25.1 | 13.5 | 11.6 |
| Matched | `return-replace` | 1,000 | off | on | 153 | 97.8 | 55.3 |
| Matched | `return-replace` | 1,000 | off | off | 153 | 97.8 | 55.1 |
| Matched | `return-replace` | 100 | off | on | 15.9 | 10.4 | 5.50 |
| Matched | `return-replace` | 100 | off | off | 15.9 | 10.6 | 5.25 |
| Matched | `return-fresh` | 100 | off | off | 18.2 | 12.2 | 5.96 |
| Matched | `array-fill-nested` | 100 | off | off | 2.82 | 1.90 | 0.92 |
| Matched | `return-fresh` | 100 | off | on | 18.3 | 12.3 | 5.91 |
| Matched | `return-replace` | 10,000 | off | off | 1,552 | 1,073 | 479 |
| Matched | `return-replace` | 10,000 | off | on | 1,541 | 1,081 | 460 |
| Matched | `array-push-nested` | 100 | off | off | 2.54 | 1.82 | 0.73 |
| Matched | `return-replace` | 10,000 | on | off | 0.45 | 0.35 | 0.10 |
| Matched | `return-replace` | 100 | on | off | 0.45 | 0.35 | 0.10 |
| Matched | `return-fresh-raw` | 100 | on | off | 16.6 | 12.9 | 3.70 |
| Matched | `return-fresh-raw` | 100 | on | on | 16.7 | 13.1 | 3.54 |
| Matched | `search-current` | 10,000 | off | off | 182 | 146 | 36.2 |
| Matched | `search-current` | 10,000 | on | on | 182 | 147 | 34.6 |
| Matched | `search-current` | 10,000 | on | off | 181 | 147 | 34.2 |
| Matched | `search-current` | 10,000 | off | on | 181 | 147 | 34.0 |
| Matched | `return-replace` | 1,000 | on | off | 0.45 | 0.37 | 0.08 |
| Matched | `array-push-nested` | 100 | off | on | 2.76 | 2.26 | 0.50 |
| Matched | `mapNested` | 100 | off | off | 42.9 | 35.2 | 7.73 |
| Matched | `array-fill-primitive` | 100 | on | off | 1.64 | 1.35 | 0.29 |
| Matched | `return-filter` | 10,000 | off | off | 2,898 | 2,392 | 506 |
| Matched | `mapNested` | 100 | off | on | 43.0 | 35.8 | 7.21 |
| Matched | `class-update` | 100 | on | off | 2.09 | 1.76 | 0.33 |
| Matched | `mapNested` | 100 | on | off | 45.3 | 38.1 | 7.18 |
| Matched | `array-fill-nested` | 100 | off | on | 3.13 | 2.65 | 0.49 |
| Matched | `mapNested` | 100 | on | on | 45.4 | 38.4 | 6.95 |
| Matched | `array-copyWithin-shallow` | 100 | on | off | 2.57 | 2.20 | 0.37 |
| Matched | `return-filter` | 10,000 | off | on | 2,807 | 2,407 | 400 |
| Matched | `array-copyWithin-nested` | 100 | on | off | 2.56 | 2.21 | 0.35 |
| Matched | `read-forEach` | 1,000 | off | on | 376 | 324 | 51.6 |
| Matched | `read-forEach` | 1,000 | off | off | 377 | 326 | 51.4 |
| Matched | `sparse-append-gap` | 100 | off | off | 0.89 | 0.77 | 0.12 |
| Matched | `read-forEach` | 1,000 | on | on | 377 | 330 | 46.7 |
| Matched | `array-push-primitive` | 100 | on | off | 1.49 | 1.31 | 0.18 |
| Matched | `array-copyWithin-primitive` | 100 | on | off | 1.91 | 1.68 | 0.23 |
| Matched | `return-filter` | 10,000 | on | off | 2,874 | 2,544 | 330 |
| Matched | `read-forEach` | 100 | off | off | 37.1 | 32.8 | 4.22 |
| Matched | `read-forEach` | 1,000 | on | off | 376 | 334 | 41.4 |
| Matched | `return-filter` | 10,000 | on | on | 2,864 | 2,555 | 309 |
| Matched | `read-forEach` | 100 | off | on | 36.8 | 32.9 | 3.93 |
| Matched | `class-update` | 1,000 | on | off | 2.20 | 1.97 | 0.23 |
| Matched | `rtkq-sequence` | 100 | on | off | 1,419 | 1,274 | 145 |
| Matched | `array-fill-primitive` | 100 | off | off | 1.13 | 1.02 | 0.12 |
| Matched | `read-forEach` | 10,000 | off | off | 3,806 | 3,423 | 383 |
| Matched | `return-replace` | 100 | on | on | 0.46 | 0.42 | 0.05 |
| Matched | `return-replace` | 1,000 | on | on | 0.47 | 0.42 | 0.05 |
| Matched | `read-forEach` | 10,000 | off | on | 3,792 | 3,426 | 366 |
| Matched | `class-update` | 100 | off | off | 1.38 | 1.25 | 0.13 |
| Matched | `read-forEach` | 100 | on | on | 36.9 | 33.4 | 3.50 |
| Matched | `read-forEach` | 100 | on | off | 37.0 | 33.5 | 3.47 |
| Matched | `return-replace` | 10,000 | on | on | 0.48 | 0.44 | 0.04 |
| Matched | `class-update` | 10,000 | on | off | 3.74 | 3.42 | 0.32 |
| Matched | `read-iterator` | 100 | off | off | 37.4 | 34.2 | 3.12 |
| Matched | `read-iterator` | 100 | off | on | 37.4 | 34.4 | 3.06 |
| Matched | `array-copyWithin-shallow` | 100 | off | off | 1.99 | 1.84 | 0.16 |
| Matched | `small-array-1-update` | 100 | on | off | 1.30 | 1.20 | 0.10 |
| Matched | `concat` | 100 | on | off | 4.58 | 4.24 | 0.34 |
| Matched | `filter` | 100 | off | off | 23.5 | 21.8 | 1.74 |
| Matched | `return-filter` | 1,000 | off | off | 255 | 236 | 18.7 |
| Matched | `read-iterator` | 100 | on | off | 37.6 | 34.9 | 2.70 |
| Matched | `return-filter` | 1,000 | off | on | 254 | 236 | 18.1 |
| Matched | `read-forEach` | 10,000 | on | off | 3,798 | 3,529 | 269 |
| Matched | `read-iterator` | 100 | on | on | 37.5 | 34.9 | 2.61 |
| Matched | `small-array-10-update` | 100 | on | off | 1.29 | 1.21 | 0.09 |
| Matched | `filter` | 100 | off | on | 23.7 | 22.2 | 1.50 |
| Matched | `return-filter` | 1,000 | on | on | 263 | 247 | 16.5 |
| Matched | `return-filter` | 100 | off | off | 25.5 | 23.9 | 1.56 |
| Matched | `read-forEach` | 10,000 | on | on | 3,771 | 3,551 | 219 |
| Matched | `search-draft` | 1,000 | off | off | 218 | 205 | 12.6 |
| Matched | `array-pop-primitive` | 100 | on | off | 1.56 | 1.47 | 0.09 |
| Matched | `class-update` | 1,000 | off | off | 1.55 | 1.46 | 0.09 |
| Matched | `concat` | 100 | on | on | 4.66 | 4.40 | 0.26 |
| Matched | `array-copyWithin-nested` | 100 | off | off | 1.97 | 1.86 | 0.11 |
| Matched | `array-splice-replace-nested` | 100 | off | off | 2.32 | 2.19 | 0.13 |
| Matched | `filter` | 100 | on | off | 25.1 | 23.7 | 1.36 |
| Matched | `class-update` | 10,000 | off | off | 3.02 | 2.87 | 0.16 |
| Matched | `read-missing` | 1,000 | off | on | 192 | 183 | 9.23 |
| Defaults | `return-replace` | 10,000 | Immer only | off | 1,552 | 0.35 | 1,552 |
| Defaults | `return-replace` | 1,000 | Immer only | off | 153 | 0.37 | 153 |
| Defaults | `return-replace` | 100 | Immer only | off | 15.9 | 0.35 | 15.5 |
| Defaults | `search-current` | 100 | Immer only | off | 12.2 | 4.18 | 8.00 |
| Defaults | `search-current` | 1,000 | Immer only | off | 25.1 | 13.1 | 12.0 |
| Defaults | `array-fill-nested` | 100 | Immer only | off | 2.82 | 1.78 | 1.04 |
| Defaults | `array-push-nested` | 100 | Immer only | off | 2.54 | 1.61 | 0.93 |
| Defaults | `return-fresh` | 100 | Immer only | off | 18.2 | 13.0 | 5.21 |
| Defaults | `search-current` | 10,000 | Immer only | off | 182 | 147 | 35.1 |
| Defaults | `array-splice-replace-nested` | 100 | Immer only | off | 2.32 | 1.98 | 0.34 |
| Defaults | `return-filter` | 10,000 | Immer only | off | 2,898 | 2,544 | 354 |
| Defaults | `read-forEach` | 1,000 | Immer only | off | 377 | 334 | 42.7 |
| Defaults | `mapNested` | 100 | Immer only | off | 42.9 | 38.1 | 4.78 |
| Defaults | `read-forEach` | 100 | Immer only | off | 37.1 | 33.5 | 3.57 |
| Defaults | `read-forEach` | 10,000 | Immer only | off | 3,806 | 3,529 | 277 |
| Defaults | `read-iterator` | 100 | Immer only | off | 37.4 | 34.9 | 2.50 |

### Replacement returns with `rawReturn()` and default freeze settings

For a replacement known to contain no drafts, `rawReturn()` skips the search through the value. We compare Mutative's `return-replace-raw` with auto-freeze off and Immer's ordinary `return-replace` with auto-freeze on. Patches and the array-method plugin are off.

Microseconds per call, using the same batch's medians of three independent-process means. Ratios and time reductions are calculated from the unrounded values.

| Rows | Mutative `rawReturn()`, freeze off | Immer ordinary return, freeze on | Immer/Mutative | Mutative time reduction |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.18 | 0.35 | 1.89× | 47.2% |
| 1,000 | 0.19 | 0.37 | 1.99× | 49.7% |
| 10,000 | 0.19 | 0.35 | 1.87× | 46.4% |

With ordinary returns at 10,000 rows and freezing off, Mutative took 1,552 µs and Immer took 1,073 µs. With freezing on and pre-frozen data, they took 0.45 µs and 0.35 µs. See the [rawReturn documentation](https://mutative.js.org/docs/api-reference/rawreturn).

### Fresh data returned with default freeze settings

`return-replace` reuses pre-built rows, frozen in freeze-on runs. Each call of `return-fresh` or `return-fresh-raw` allocates new rows as part of the timed work. These rows start unfrozen in both modes. The extra reports cover all three sizes. For the raw case, only Mutative uses `rawReturn()`.

Microseconds per call, medians of three runs:

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| return-fresh | 100 | off | 18.0 | 29.0 | 11.8 | 1.41 |
| return-fresh | 1,000 | off | 175 | 284 | 116 | 14.9 |
| return-fresh | 10,000 | off | 1,804 | 2,942 | 1,245 | 188 |
| return-fresh | 100 | on | 34.3 | 44.4 | 13.0 | — |
| return-fresh | 1,000 | on | 331 | 431 | 128 | — |
| return-fresh | 10,000 | on | 3,401 | 4,442 | 1,290 | — |
| return-fresh-raw | 100 | off | 1.90 | 2.02 | 11.8 | 1.42 |
| return-fresh-raw | 1,000 | off | 18.8 | 18.7 | 116 | 14.9 |
| return-fresh-raw | 10,000 | off | 220 | 222 | 1,255 | 187 |
| return-fresh-raw | 100 | on | 16.8 | 17.5 | 13.0 | — |
| return-fresh-raw | 1,000 | on | 163 | 170 | 128 | — |
| return-fresh-raw | 10,000 | on | 1,677 | 1,730 | 1,282 | — |

At 10,000 fresh rows with each library’s defaults, Immer took 1,290 µs including freezing. Mutative took 1,804 µs including the search for drafts and 220 µs using `rawReturn()`.

### Root assignments

Both recipes assign an array to `draft.rows`. The prepared case reuses an array built outside timing and pre-frozen in freeze-on runs. The fresh case creates rows inside the recipe. The table gives microseconds per call at 10,000 rows.

| Scenario | Freeze | Patches | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Hand-written |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| assign-prepared | off | off | 0.31 | 0.35 | 0.53 | 0.02 |
| assign-prepared | off | on | 0.39 | 0.53 | 0.69 | — |
| assign-prepared | on | off | 0.44 | 0.55 | 0.61 | — |
| assign-prepared | on | on | 0.53 | 0.74 | 0.80 | — |
| assign-fresh | off | off | 220 | 219 | 220 | 189 |
| assign-fresh | off | on | 220 | 220 | 221 | — |
| assign-fresh | on | off | 1,701 | 2,278 | 1,727 | — |
| assign-fresh | on | on | 1,702 | 2,282 | 1,734 | — |

### Large arrays

All 32 scaling scenarios ran at both larger sizes. Patch generation excludes patch application, leaving 30 scenarios. The five moves are `array-shift-nested`, `array-unshift-nested`, `array-splice-insert-nested`, `array-reverse-nested` and `array-reverse-primitive`.

| Rows | Freeze | Patches | All scenarios | Geometric mean | Moves, geometric mean | Moves, range |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | off | off | 20 / 6 / 6 | 5.1 | 173 | 66.9–393 |
| 1,000 | off | on | 19 / 6 / 5 | 3.2 | 15.7 | 12.5–17.0 |
| 1,000 | on | off | 21 / 7 / 4 | 4.71 | 232 | 114–444 |
| 1,000 | on | on | 21 / 5 / 4 | 2.85 | 16.8 | 14.1–18.1 |
| 10,000 | off | off | 21 / 6 / 5 | 6.22 | 360 | 153–905 |
| 10,000 | off | on | 21 / 5 / 4 | 3.48 | 18.9 | 15.6–21.8 |
| 10,000 | on | off | 23 / 4 / 5 | 5.35 | 600 | 222–2437 |
| 10,000 | on | on | 23 / 3 / 4 | 2.71 | 19.7 | 16.6–22.4 |

For each move at 10,000 rows, the following columns give Immer time divided by Mutative time. The first switch is auto-freeze and the second is patches.

| Scenario | Off, off | Off, on | On, off | On, on |
| --- | ---: | ---: | ---: | ---: |
| array-shift-nested | 905 | 20.2 | 2437 | 21.2 |
| array-unshift-nested | 445 | 20.4 | 736 | 20.7 |
| array-splice-insert-nested | 153 | 17.1 | 222 | 18.3 |
| array-reverse-nested | 502 | 21.8 | 679 | 22.4 |
| array-reverse-primitive | 196 | 15.6 | 288 | 16.6 |

Mutative moves elements natively on a copy. With the plugin off, Immer moves elements through the draft proxy. Both libraries generate patches for moved indices.

### Freeze off, patches on

Across all workloads, Mutative was faster in 117 of 158 cases, within 5% in 23 and slower in 18. The geometric mean of the Immer/Mutative ratios was 2.68× and the median was 1.56×.

Pushing a row and inserting one property at 10,000 rows took 60.7 µs with patches and 61.2 µs without. Moving every element can produce 10,000 patches in each direction.

The table shows microseconds per call for array methods on nested rows at 100 rows. The last two columns give the time ratios.

| Operation | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| push | 2.76 | 2.26 | 5.66 | 0.82 | 2.05 |
| pop | 1.40 | 1.88 | 3.63 | 1.35 | 2.60 |
| shift | 4.59 | 68.1 | 2,288 | 14.84 | 498.47 |
| unshift | 6.26 | 69.2 | 2,421 | 11.06 | 386.64 |
| splice, insert | 4.40 | 35.9 | 1,202 | 8.17 | 273.31 |
| splice, remove | 2.72 | 34.9 | 1,201 | 12.85 | 442.12 |
| splice, replace | 2.44 | 2.57 | 6.36 | 1.05 | 2.61 |
| fill | 3.13 | 2.65 | 6.97 | 0.84 | 2.22 |
| copyWithin | 2.27 | 2.58 | 79.5 | 1.14 | 34.97 |
| sort | 101 | 115 | 2,504 | 1.14 | 24.88 |
| reverse | 4.51 | 69.9 | 2,372 | 15.51 | 526.22 |

The same comparison covers these upstream array workloads at 100 rows.

| Scenario | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| add | 1.45 | 1.77 | 3.59 | 1.22 | 2.48 |
| remove | 4.71 | 68.7 | 3,012 | 14.57 | 638.86 |
| filter | 23.7 | 22.2 | 36.1 | 0.94 | 1.52 |
| concat | 0.73 | 0.92 | 1.05 | 1.26 | 1.45 |
| mapNested | 43.0 | 35.8 | 79.1 | 0.83 | 1.84 |
| sortById-reverse | 65.2 | 74.3 | 2,986 | 1.14 | 45.77 |
| reverse-array | 4.60 | 70.2 | 3,070 | 15.25 | 666.64 |
| update-multiple | 6.73 | 11.5 | 16.3 | 1.71 | 2.41 |
| remove-high | 19.5 | 37.2 | 626 | 1.91 | 32.17 |
| remove-reuse | 50.9 | 655 | 27,980 | 12.88 | 550.22 |
| mixed-sequence | 52.4 | 63.6 | 140 | 1.22 | 2.68 |

For larger moves, the last column gives Immer times with the array-method plugin in the corresponding plugin run.

| Scenario | Rows | Mutative | Immer | Mutative 1.3.0 | Immer + plugin |
| --- | ---: | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,000 | 40.7 | 668 | 25,779 | 100 |
| array-unshift-nested | 1,000 | 43.5 | 700 | 25,551 | 102 |
| array-splice-insert-nested | 1,000 | 27.2 | 341 | 12,765 | 338 |
| array-reverse-nested | 1,000 | 41.4 | 703 | 27,063 | 99.5 |
| array-reverse-primitive | 1,000 | 27.6 | 465 | 488 | 141 |
| array-shift-nested | 10,000 | 382 | 7,723 | 276,615 | 978 |
| array-unshift-nested | 10,000 | 401 | 8,168 | 277,250 | 978 |
| array-splice-insert-nested | 10,000 | 225 | 3,850 | 136,818 | 4,193 |
| array-reverse-nested | 10,000 | 387 | 8,460 | 276,376 | 976 |
| array-reverse-primitive | 10,000 | 318 | 4,955 | 5,331 | 1,646 |

#### Immer's array-method plugin

In the [separate plugin dataset](#immer-with-enablearraymethods), Mutative was faster in 163 of 328 cases, within 5% in 24 and slower in 141. The geometric mean of Immer/Mutative time was 1.46×. The [correctness audit](../../test/immer-array-methods.md) covers the removal and reordering cases that now pass in Immer 11.2.26.

### Searches of changed arrays

Each recipe finds the last row in an array of nested rows and updates it. `search-draft` searches the draft after an update to the first row. `search-current` searches a snapshot after the same update. `search-current-shifted` searches a snapshot after `shift()`. The tables below use microseconds per scenario.

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| search-draft | 100 | off | 22.2 | 37.3 | 22.0 | 0.15 | 0.99 |
| search-draft | 100 | on | 23.3 | 40.2 | 23.2 | — | 1.00 |
| search-current | 100 | off | 12.2 | 44.5 | 3.51 | 0.15 | 0.29 |
| search-current | 100 | on | 13.2 | 46.8 | 4.18 | — | 0.32 |
| search-current-shifted | 100 | off | 3.65 | 148 | 71.3 | 0.13 | 19.54 |
| search-current-shifted | 100 | on | 4.51 | 152 | 77.6 | — | 17.20 |
| search-draft | 1,000 | off | 218 | 346 | 205 | 0.90 | 0.94 |
| search-draft | 1,000 | on | 219 | 367 | 213 | — | 0.97 |
| search-current | 1,000 | off | 25.1 | 341 | 11.2 | 0.93 | 0.45 |
| search-current | 1,000 | on | 25.6 | 364 | 13.1 | — | 0.51 |
| search-current-shifted | 1,000 | off | 24.1 | 1,424 | 705 | 0.91 | 29.20 |
| search-current-shifted | 1,000 | on | 24.9 | 1,447 | 730 | — | 29.29 |
| search-draft | 10,000 | off | 2,046 | 3,482 | 2,075 | 66.2 | 1.01 |
| search-draft | 10,000 | on | 2,039 | 3,709 | 2,151 | — | 1.06 |
| search-current | 10,000 | off | 182 | 3,563 | 146 | 22.8 | 0.80 |
| search-current | 10,000 | on | 181 | 3,742 | 147 | — | 0.81 |
| search-current-shifted | 10,000 | off | 269 | 16,722 | 8,620 | 65.9 | 32.02 |
| search-current-shifted | 10,000 | on | 264 | 17,035 | 8,983 | — | 34.02 |

Each call of `current()` copies changed parts again. Reuse a snapshot for multiple reads while the draft stays the same.

### Map and Set values

The following workloads use 100 entries with patches and freeze off.

| Scenario | Mutative 2.1.0 | Immer | Mutative 1.3.0 | Hand-written | Immer/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| map-update | 4.58 | 4.82 | 5.32 | 3.72 | 1.05 |
| map-read | 30.7 | 31.1 | 49.2 | 0.26 | 1.01 |
| map-forEach | 2.45 | 6.21 | 9.34 | 0.59 | 2.53 |
| map-set-beside | 7.90 | 14.3 | 17.1 | 4.41 | 1.81 |
| set-add | 0.58 | 5.55 | 6.80 | 0.45 | 9.54 |
| set-delete | 0.58 | 5.46 | 6.74 | 0.49 | 9.43 |
| set-read | 0.51 | 0.51 | 4.90 | 0.03 | 1.02 |
| set-update | 3.37 | 39.8 | 9.04 | 2.16 | 11.83 |

### Patch application

`apply-update-10pct` replaces a nested property of the first 10% of rows. `apply-array-ops` inserts, removes and replaces rows. `apply-reverse` replaces rows in reverse order. These workloads measure patch application with patch generation off.

| Scenario | Rows | Freeze | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| apply-update-10pct | 100 | off | 7.72 | 20.0 | 10.1 | 1.30 |
| apply-array-ops | 100 | off | 2.65 | 116 | 74.5 | 28.09 |
| apply-reverse | 100 | off | 77.9 | 135 | 104 | 1.33 |
| apply-update-10pct | 100 | on | 10.3 | 24.2 | 12.9 | 1.25 |
| apply-array-ops | 100 | on | 3.76 | 119 | 78.6 | 20.92 |
| apply-reverse | 100 | on | 98.5 | 153 | 110 | 1.12 |
| apply-update-10pct | 1,000 | off | 73.5 | 193 | 97.2 | 1.32 |
| apply-update-10pct | 1,000 | on | 94.0 | 229 | 123 | 1.31 |
| apply-reverse | 1,000 | off | 752 | 1,336 | 1,021 | 1.36 |
| apply-reverse | 1,000 | on | 955 | 1,510 | 1,099 | 1.15 |
| apply-update-10pct | 10,000 | off | 757 | 1,941 | 991 | 1.31 |
| apply-update-10pct | 10,000 | on | 965 | 2,305 | 1,249 | 1.29 |
| apply-reverse | 10,000 | off | 8,116 | 14,190 | 11,005 | 1.36 |
| apply-reverse | 10,000 | on | 10,120 | 16,127 | 11,807 | 1.17 |

### Selected times

Microseconds per complete scenario, medians of three runs.

| Scenario | Rows | Freeze | Patches | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| small-object-update | 100 | off | off | 0.47 | 0.82 | 0.56 | 0.02 | 1.19 |
| read-index | 100 | off | off | 48.5 | 62.8 | 49.1 | 0.15 | 1.01 |
| rtkq-sequence | 100 | off | off | 997 | 1,901 | 1,045 | 362 | 1.05 |
| sortById-reverse | 100 | off | off | 58.9 | 94.5 | 60.8 | 1.22 | 1.03 |
| array-shift-nested | 100 | off | off | 0.69 | 81.3 | 54.1 | 0.05 | 78.30 |
| update-largeObject1 | 100 | off | off | 52.0 | 55.9 | 156 | 131 | 3.01 |
| update-largeObject1 | 100 | on | off | 61.1 | 160 | 160 | — | 2.61 |
| object-update | 100 | off | off | 3.22 | 6.13 | 3.35 | 2.21 | 1.04 |
| map-update | 100 | off | off | 4.58 | 5.32 | 4.82 | 3.72 | 1.05 |
| set-update | 100 | off | off | 3.37 | 9.04 | 39.8 | 2.16 | 11.83 |
| class-update | 100 | on | off | 2.09 | 5.35 | 1.76 | — | 0.84 |
| apply-array-ops | 100 | off | off | 2.65 | 116 | 74.5 | — | 28.09 |
| return-filter | 100 | off | off | 25.5 | 26.7 | 23.9 | 0.19 | 0.94 |
| return-fresh | 100 | off | off | 18.2 | 29.0 | 12.2 | 1.41 | 0.67 |
| return-fresh-raw | 100 | off | off | 2.38 | 2.49 | 12.2 | 1.41 | 5.12 |
| search-current | 100 | off | off | 12.2 | 44.5 | 3.51 | 0.15 | 0.29 |
| array-splice-insert-nested | 1,000 | off | off | 4.11 | 401 | 275 | 2.10 | 66.88 |
| object-update | 1,000 | off | off | 52.1 | 56.1 | 135 | 132 | 2.59 |
| class-wide-update | 1,000 | on | off | 21.7 | 427 | 228 | — | 10.51 |
| map-update | 1,000 | off | off | 40.7 | 41.5 | 41.0 | 39.5 | 1.01 |
| read-index | 10,000 | off | off | 4,940 | 6,545 | 5,055 | 50.4 | 1.02 |
| array-shift-nested | 10,000 | off | off | 7.33 | 8,664 | 6,629 | 1.47 | 904.81 |
| array-unshift-nested | 10,000 | off | off | 15.3 | 8,371 | 6,795 | 29.0 | 445.24 |
| array-reverse-nested | 10,000 | off | off | 14.0 | 8,692 | 7,017 | 9.91 | 502.24 |
| array-reverse-nested | 10,000 | off | on | 387 | 276,376 | 8,460 | — | 21.84 |
| set-update | 10,000 | off | off | 565 | 1,069 | 5,862 | 416 | 10.38 |
| object-update | 10,000 | off | off | 1,191 | 1,231 | 2,182 | 2,178 | 1.83 |
| apply-reverse | 10,000 | off | off | 8,116 | 14,190 | 11,005 | — | 1.36 |
| push-and-insert | 10,000 | off | on | 60.7 | 220 | 173 | — | 2.84 |
| return-replace | 10,000 | on | off | 0.45 | 2,669 | 0.35 | — | 0.77 |
| return-filter | 10,000 | off | off | 2,898 | 2,673 | 2,392 | 79.9 | 0.83 |
| search-current-shifted | 10,000 | off | off | 269 | 16,722 | 8,620 | 65.9 | 32.02 |

### Against a hand-written reducer

The hand-written reducer was faster in 136 of 160 cases, within 5% in 6 and slower in 18. The geometric mean of Mutative time divided by hand-written time was 7.62×. At 10,000 entries, adding to a Set took 35.5 µs in Mutative and 68.2 µs with the hand-written reducer.

### Memory

Compared with Mutative 1.3.0, Mutative 2.1.0 allocated less in 120 of 138 cases, within 5% in 12 and more in 6.

Compared with Immer, Mutative 2.1.0 allocated less in 62 of 138 cases, within 5% in 34 and more in 42.

The table shows sampled KiB allocated per iteration with freezing off, using medians of three isolated workers.

| Scenario | Rows | Patches | Mutative 2.1.0 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| read-index | 100 | off | 97.9 | 151.2 | 112.3 | 1.9 |
| push-and-insert | 100 | off | 113.2 | 1,365.8 | 64.5 | 19.7 |
| object-update | 1,000 | off | 112.1 | 1,315.2 | 15.1 | 11.5 |
| set-add | 10,000 | off | 329.4 | 2,881.3 | 1,612.8 | 326.1 |
| array-reverse-nested | 10,000 | off | 87.1 | 11,055.6 | 9,228.2 | 84.0 |
| array-reverse-nested | 10,000 | on | 2,356.3 | 268,650.7 | 12,229.9 | — |
| assign-prepared | 10,000 | off | 9.5 | 10.9 | 9.5 | 6.2 |
| assign-fresh | 10,000 | off | 859.6 | 869.2 | 868.7 | 866.4 |

With patches on and freezing off, reversing 10,000 nested rows retained about 1,797 KiB per output in Mutative 2.1.0, 9,883 KiB in Mutative 1.3.0 and 1,797 KiB in Immer. Retained heap includes the result and patches held during measurement.

### Immer with `enableArrayMethods`

The plugin reports run only Mutative and Immer with `--library both --immer-array-methods` in separate processes. The three reports contain 1,968 timing trials from 504 processes. Across these 328 pairs, the median Immer/Mutative ratio was 1.04×. These results are separate from the main comparison.

| Comparator | Faster / within 5% / slower | Geometric mean Immer/Mutative |
| --- | ---: | ---: |
| Immer 11.2.26 with `enableArrayMethods`, all plugin cells | 163 / 24 / 141 of 328 | 1.46× |
| Array-method scenarios only | 97 / 13 / 62 of 172 | 1.99× |

| Scenario | Rows | Freeze | Patches | Mutative 2.1.0 | Immer + plugin | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| array-shift-nested | 10,000 | off | off | 7.36 | 5.44 | 0.74 |
| array-shift-nested | 10,000 | off | on | 384 | 978 | 2.55 |
| array-shift-nested | 10,000 | on | off | 2.83 | 5.77 | 2.04 |
| array-reverse-nested | 10,000 | off | off | 14.1 | 9.43 | 0.67 |
| array-reverse-nested | 10,000 | off | on | 389 | 976 | 2.51 |
| array-splice-insert-nested | 10,000 | off | off | 20.5 | 3,333 | 162.40 |
| array-splice-insert-nested | 10,000 | off | on | 225 | 4,193 | 18.64 |
| array-reverse-primitive | 10,000 | off | on | 316 | 1,646 | 5.22 |
| array-shift-nested | 1,000 | off | on | 40.3 | 100 | 2.48 |
| array-shift-nested | 100 | off | off | 0.69 | 0.86 | 1.24 |
| array-push-primitive | 100 | off | off | 1.01 | 0.60 | 0.59 |
| array-sort-nested | 100 | off | off | 95.0 | 6.43 | 0.07 |
| search-draft | 10,000 | off | off | 2,034 | 90.9 | 0.04 |
| read-missing | 10,000 | off | off | 1,845 | 95.7 | 0.05 |

The plugin passes base elements to optimized predicates and comparators. These recipes only read callback arguments. See the [array regression tests](../../test/immer-array-methods.md).

### Upgrading from 2.0.2

A separate local run compared this build with the [v2.0.2 tag](https://github.com/unadlib/mutative/tree/v2.0.2) using the [regression budgets](../README.md#ci-regression-budgets). It covered 39 workloads at 1,000 rows. For each build, the timing check takes the fastest of five runs per case. For memory it uses three pairs of runs.

All 150 latency, 38 allocation and 38 retained heap checks passed. Using the 5% bands, 2.1.0 was faster in 90 of 150 cases, within 5% in 45 and slower in 15. The median change in elapsed time was a 12.2% decrease. The table lists every case that took over 5% longer. A latency budget failure requires an increase over both 30% and 500 ns.

| Workload | Freeze | Patches | 2.0.2 (µs) | 2.1.0 (µs) | Increase |
| --- | --- | --- | ---: | ---: | ---: |
| `class-wide-update` | off | off | 97.358 | 108.404 | 11.35% |
| `class-wide-update` | off | on | 98.466 | 109.108 | 10.81% |
| `search-draft` | off | on | 209.399 | 231.092 | 10.36% |
| `search-draft` | off | off | 210.404 | 229.925 | 9.28% |
| `map-forEach` | on | off | 26.529 | 28.961 | 9.17% |
| `set-update` | off | off | 29.978 | 32.670 | 8.98% |
| `map-forEach` | on | on | 26.628 | 28.992 | 8.88% |
| `set-update` | off | on | 30.169 | 32.493 | 7.70% |
| `return-filter` | off | on | 244.085 | 261.016 | 6.94% |
| `return-filter` | on | on | 255.397 | 271.085 | 6.14% |
| `set-update-10pct` | on | off | 91.636 | 97.148 | 6.01% |
| `return-filter` | off | off | 244.503 | 258.761 | 5.83% |
| `return-filter` | on | off | 256.133 | 270.704 | 5.69% |
| `apply-update-10pct` | off | off | 86.973 | 91.466 | 5.17% |
| `deep-update` | off | off | 3.650 | 3.834 | 5.05% |

With the [README browser bundle settings](../../README.md#performance), Brotli size for `create` went from 8,293 to 8,801 bytes. With `apply`, `current` and `original` included, it went from 8,916 to 9,834 bytes.

#### First and repeated edits of frozen inputs

Production auto-freeze checks an externally frozen container for accessors or inherited elements that could supply fresh values. It can reuse those checks on subsequent edits. Benchmarks that reuse the same input can hide the cost of the first edit.

These additional measurements show microseconds per edit with auto-freeze on and patches off. Each recipe incremented `i` in the last row. The first two timings use the same frozen input twice. The last timing uses a separate sequence that starts with one untimed edit and feeds each output into the next call.

| Input | Version | First edit | Same input again | Edit previous result |
| --- | ---: | ---: | ---: | ---: |
| 10,000-row array | 2.0.2 | 166.89 | 162.05 | 161.58 |
| 10,000-row array | 2.1.0 | 451.69 | 6.27 | 6.09 |
| 1,000-property object | 2.0.2 | 174.93 | 174.41 | 99.69 |
| 1,000-property object | 2.1.0 | 243.17 | 107.55 | 71.84 |
| 1,000-property marked instance | 2.0.2 | 455.37 | 456.06 | 508.80 |
| 1,000-property marked instance | 2.1.0 | 280.57 | 26.28 | 135.61 |

For each input, freeze rows of the form `{ i }`, then freeze an array of those rows or an object with properties `field0` through `field999`. For the marked case, use an otherwise empty class with the same properties and mark its instances as `immutable`. Prebuild 64 containers with shared rows and a separate starting container for the sequence. After 15 warmup edits, time each call with `performance.now()` and take the median of 64 edits per column. The table gives the median of six such runs in separate Node processes, rotating the build order.

A separate sequence fed each result into the next edit with auto-freeze on and patches off. Each process warmed up for 108 ms and measured five 25 ms batches. The table shows microseconds per edit, using the median of the batch medians across six processes per build.

| Scenario | 2.0.2 | 2.1.0 |
| --- | ---: | ---: |
| small-object-update | 0.70 | 0.69 |
| deep-update | 4.99 | 4.39 |
| mutation-density-100pct (1,000 rows) | 776.51 | 885.14 |

### Changes since the previous batch

The December 13–14 batch used Immer 11.2.14 and Mutative at `f6dc0872`. The new batch uses Immer 11.2.26 and adds `assign-prepared` and `assign-fresh` at all three sizes to both latency and memory measurements. Both scenarios are included in the selected and full aggregates. Changes in the inputs and the two libraries limit comparisons between batches. Use the paired results above to compare Mutative versions.

## Tradeoffs and limits

- Searching a returned value can dominate a whole-state replacement. `rawReturn()` requires a value that contains no drafts.
- A Set draft copies the Set on its first change and rebuilds order when a draft item changes. Its cost can grow with the number of items even for a single edit.
- Finding the original position of a moved element may require searching the original array, for example after `reverse()`. Editing such an element can cost more than reordering alone.
- Production auto-freeze can reuse information about verified frozen data properties. The first edit of an externally frozen array or wide object may need to check every descriptor. Accessors and inherited array elements can yield fresh values, so they still require checks.
- Optimized callbacks in the optional Immer array-method plugin receive base values. Benchmark recipes only read callback arguments.
- Across the 2,112 main timing cells for individual libraries, 23 had a slowest process mean more than 20% above their fastest. The largest ratio was 2.96×. The tables use medians.
- The suite isolates libraries in separate processes on one machine and one Node.js version. Application code, JavaScript engines and data shapes can change relative performance.
- Freeze-on runs pre-freeze the input and prepared payloads. Fresh assignments and returns include the cost of creating and, when enabled, freezing the new payload. Allocation sampling and small retained heap differences can be noisy.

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


Commit [`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1) supplied the clean benchmark harness and production build. Its Mutative sources match `ef1a9e34`, the main branch before the Immer upgrade. The benchmark records SHA-256 hashes over the production inputs and sorted source paths and contents as in [build.mjs](../build.mjs).

```text
Measured source:      99c9806a69dabc337c1cfd14dc451a827a8424093a88d17950fc1eb9b6c7ee1f
Measured production:  5af1355700c92e897b62d5e0529e26b7c08978927d68e63ed820a58250f329e2
Pinned v1 production: 15ad9df11178c64f80e66797ffe784a4eeedfb03759ca59ef61a64f4142fde41
Immer production:     91954354b5a12938ea222ebe63268ec668bea9315b07ab092388b53b42b738bd
```

To verify the production file, run the following at the measured commit.

```sh
pnpm build
shasum -a 256 dist/mutative.cjs.production.min.js
```

## Reproduce

Use Node 24.16.0 and the frozen lockfile at `b7e0989f800a8f51329e53ac97b8c2c0f67986f1`. Run the commands sequentially from the repository root. The [benchmark guide](../README.md) explains options and workload semantics.

```sh
pnpm install --frozen-lockfile
pnpm benchmark:immer:check

SCALE='^(read-index|read-forEach|read-missing|mutation-density-100pct|array-shift-nested|array-unshift-nested|array-splice-insert-nested|array-reverse-nested|array-reverse-primitive|shift-and-update|map-update|map-read|map-forEach|map-set-beside|set-add|set-read|set-update|object-update|object-delete|class-update|class-wide-update|apply-update-10pct|apply-reverse|return-replace|return-replace-raw|return-filter|search-draft|search-current|search-current-shifted|push-and-insert|assign-fresh|assign-prepared)$'
MEMORY='^(small-object-update|noop-empty|read-index|mutation-density-100pct|array-reverse-primitive|array-reverse-nested|map-update|set-add|object-update|class-update|apply-update-10pct|return-filter|push-and-insert|assign-fresh|assign-prepared)$'
MEMORY_SCALE='^(read-index|mutation-density-100pct|array-reverse-primitive|array-reverse-nested|map-update|set-add|object-update|push-and-insert|assign-fresh|assign-prepared)$'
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

The original reports are under the ignored `perf-testing/results/2.1.0-ef1a9e34-immer-11.2.26/` directory. These commands use shorter output paths. To reproduce the paired budgets, build a separate checkout of `v2.0.2` with its frozen lockfile and run `pnpm benchmark:ci --base-dir /path/to/v2.0.2` here.

## History

Earlier versions of this summary in Git history describe each round. Cell counts list Mutative faster, within 5%, and slower, in that order.

- 2026-12-13 and 2026-12-14, [`f6dc0872` report](https://github.com/unadlib/mutative/blob/ef1a9e3436f467ff5983113bb44061165300d864/perf-testing/reports/SUMMARY.md), 101 workloads against Immer 11.2.14. Matched settings gave 557 / 57 / 10 of 624 (3.34×), defaults 148 / 6 / 5 of 159 (4.04×). The 81 selected workloads gave 3.5× and 5.25×.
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
