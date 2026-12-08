# Performance summary

Measurements from 2026-12-06 and 2026-12-07 UTC of Mutative 2.0.2: the source of `main` at [`d14b6f1`](https://github.com/unadlib/mutative/commit/d14b6f128c751881c9defc973b5eb2a54bc7601c), with the benchmark harness of the same commit. This batch measures all 101 scenarios against **Immer 11.2.14**, the pinned npm Mutative 1.3.0, and a hand-written reducer. It replaces the 2026-12-06 batch, which measured Immer 11.1.18 and which the [history](#history) summarizes. Immer is pinned to 11.2.14 and Mitata to 1.0.34. The main comparison runs Immer without its array-method plugin; a separate dataset below enables `enableArrayMethods`.

Mutative's times are unchanged from the previous batch (within 1.3% on geometric mean), while Immer 11.2.14 is 1.48 times faster overall and 1.71 times faster with auto-freeze on. That release freezes each modified draft copy during finalization instead of walking the whole result, copies frozen arrays with spread, and gives `current()` structural sharing. The benchmark therefore reports a narrower lead than the previous batch, not a Mutative regression.

## Scope and method

Apple M1 Max, 64 GiB RAM, darwin/arm64 (kernel 27.0.0), Node 24.16.0, V8 13.6.233.17-node.49. Jobs ran sequentially with normal desktop activity.

- **Workloads.** 101 scenarios at 100 rows, of which 30 also ran at 1,000 and 10,000 rows. The [benchmark guide](../README.md#workloads-and-units) describes each one.
- **Libraries.** Mutative 2.0.2 built from the measured source, pinned npm Mutative 1.3.0, Immer 11.2.14, and the hand-written reducer that is every scenario's reference result. Each library runs both freeze modes and both patch modes, except that the hand-written reducer runs only without either, and patch application only without patch generation.
- **Timing.** Every scenario ran with every library in processes of its own (`--isolate`), three runs each, covering both freeze and patch modes in each process. Each benchmark first runs its workload for 30 ms on a throwaway fixture. The three main datasets hold 6,102 trials from 1,911 processes, and the fresh-return comparison 252 trials from 144 processes.
- **Isolation.** Code that ran earlier in a process changes how fast V8 runs a library. Copying objects with hundreds of properties took up to about 70 times as long after other code, and every library ran slower beside the others than alone. Isolated processes remove the influence of the other libraries and scenarios, not that of a real application's code.
- **Memory.** 1,110 isolated workers for 13 scenarios at 100 rows and 8 at 1,000 and 10,000 rows.
- **Sparse arrays.** Immer 11.2.14 copies a frozen array with spread, which turns its holes into `undefined`. The `sparse-*` scenarios therefore run without Immer when auto-freeze is on; the matched matrix has 624 cells rather than 626.

Each timing cell is one scenario, size, and mode. A time of Mutative below 95% of the comparator's counts as faster, above 105% as slower, and otherwise as within 5%. Geometric means are comparator time over Mutative time, so values above 1 favor Mutative. Scenario counts are not an application-weighted score.

## Results

### Against Immer and Mutative 1.3.0

Cells faster / within 5% / slower, and the geometric mean of comparator time over Mutative time. The Immer defaults row compares Mutative without auto-freeze with Immer with it, both without patches.

| Comparator | 100 rows | 1,000 and 10,000 rows | All |
| --- | ---: | ---: | ---: |
| Immer 11.2.14 | 282 / 40 / 70 of 392, 2.06 | 183 / 32 / 17 of 232, 3.42 | 465 / 72 / 87 of 624, 2.49 |
| Immer 11.2.14 with its defaults | 93 / 1 / 5 of 99, 3.17 | 53 / 5 / 2 of 60, 4.78 | 146 / 6 / 7 of 159, 3.70 |
| Pinned npm Mutative 1.3.0 | 352 / 40 / 2 of 394, 3.39 | 190 / 40 / 2 of 232, 6.15 | 542 / 80 / 4 of 626, 4.23 |
| Hand-written reducer | 7 / 0 / 91 of 98, 0.11 | 11 / 4 / 41 of 56, 0.13 | 18 / 4 / 132 of 154, 0.12 |

Against Immer by workload group, faster / within 5% / slower and geometric mean:

| Group | 100 rows | 1,000 rows | 10,000 rows |
| --- | ---: | ---: | ---: |
| Upstream workloads | 49 / 7 / 28, 1.25 | — | — |
| Reads | 18 / 2 / 0, 1.21 | 8 / 4 / 0, 1.23 | 12 / 0 / 0, 1.54 |
| No-op producers | 4 / 0 / 4, 1.05 | — | — |
| Small state | 11 / 1 / 0, 1.31 | — | — |
| Sparse arrays | 0 / 0 / 2, 0.87 | — | — |
| Mutation density | 10 / 0 / 2, 1.35 | 4 / 0 / 0, 1.59 | 4 / 0 / 0, 1.46 |
| Array methods | 102 / 15 / 15, 3.51 | 20 / 0 / 0, 18.30 | 20 / 0 / 0, 25.94 |
| Moved elements | 4 / 0 / 0, 11.14 | 4 / 0 / 0, 21.08 | 4 / 0 / 0, 32.49 |
| Map and Set | 33 / 8 / 7, 2.14 | 20 / 4 / 4, 2.63 | 20 / 4 / 4, 2.60 |
| Object records | 4 / 3 / 5, 0.95 | 8 / 0 / 0, 1.92 | 4 / 4 / 0, 1.33 |
| Class instances | 3 / 1 / 4, 1.11 | 3 / 1 / 4, 0.65 | 3 / 1 / 4, 0.42 |
| Deep path | 3 / 0 / 1, 1.24 | — | — |
| Push and insert | 6 / 0 / 2, 1.45 | 3 / 1 / 0, 1.77 | 2 / 1 / 1, 1.63 |
| Patch application | 5 / 1 / 0, 2.93 | 3 / 1 / 0, 1.16 | 2 / 2 / 0, 1.14 |
| Returned values | 18 / 2 / 0, 2.73 | 9 / 3 / 0, 3.88 | 8 / 4 / 0, 5.87 |
| Searches | 12 / 0 / 0, 2.54 | 10 / 2 / 0, 3.49 | 12 / 0 / 0, 3.87 |

Immer was faster in 87 cells. 76 have auto-freeze on, where its per-draft freezing wins small updates: `add` took 1.6 µs against 16.1 µs, `update` 2.0 µs against 14.0 µs, `update-reuse` 31.2 µs against 170.9 µs, `rtkq-sequence` 1,401 µs against 5,230 µs, `concat` 4.5 µs against 14.5 µs, and `class-update` 1.9 µs against 4.0 µs. The other 11 have auto-freeze off and are 5–21% wins in `noop-empty` (two patch modes), `add` without patches, both `sparse-*` scenarios, `array-fill-shallow`, `array-fill-nested`, `array-push-nested`, and `set-read` at three sizes. The 4 cells slower than Mutative 1.3.0, all with auto-freeze on, are `push-and-insert` at 100 rows (154 µs against 137 µs, both patch modes) and `object-delete` at 1,000 rows (116 µs against 104 µs and 120 µs against 107 µs). With each library's defaults, Mutative is slower in 7 cells: `return-replace` at all three sizes, where Immer skips the state it froze earlier (0.70 µs against 27.7 µs, 270 µs and 2.70 ms), and four small freeze-on cells: `noop-empty` (0.27 against 0.24 µs), `array-push-nested` (3.63 against 1.60 µs), `array-fill-nested` (3.85 against 1.93 µs) and `set-read` (0.65 against 0.61 µs).

### Replacement returns with `rawReturn()` and default freeze settings

For a replacement value that contains no drafts, Mutative's `rawReturn()` skips the search through that value. The following comparison uses each library's default freeze setting: Mutative `return-replace-raw` with auto-freeze off, and Immer `return-replace` with auto-freeze on. Both have patches off, and Immer's array-method plugin is off. Both recipes return a new root with replaced rows; only the Mutative recipe wraps it in `rawReturn()`.

Microseconds per call, using the same batch's medians of three independent-process means. Ratios and time reductions are calculated from the unrounded values.

| Rows | Mutative `rawReturn()`, freeze off | Immer ordinary return, freeze on | Immer/Mutative | Mutative time reduction |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.272 | 0.701 | 2.58 | 61.2% |
| 1,000 | 0.272 | 0.689 | 2.54 | 60.6% |
| 10,000 | 0.277 | 0.695 | 2.51 | 60.2% |

Mutative's time stays approximately constant as the payload grows because it skips the draft search. Ordinary `return-replace` with auto-freeze off takes 27.7 µs, 270 µs, and 2.70 ms at these sizes. `rawReturn()` requires the entire returned value to contain no drafts; it cannot replace ordinary returns that include draft references. Immer's inputs and payloads are pre-frozen, so its times exclude the first freeze of external data. Mutative's inputs and payloads are unfrozen.

### Fresh data returned with default freeze settings

The `return-*` scenarios return rows that the harness creates before it measures, and that it freezes with the base state when auto-freeze is on, so Immer's default auto-freeze finds them frozen and skips them. Data that arrives with an update, such as a response parsed from JSON, is not frozen yet. `return-fresh` returns the same new root with rows that each call creates, and `return-fresh-raw` wraps that root in `rawReturn()`; Immer has no equivalent and returns the plain root in both. The two scenarios ran at all three sizes with every library in processes of its own, three runs each, patches off.

Microseconds per call, medians of three runs:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| return-fresh | 100 | off | 29.8 | 29.4 | 34.9 | 1.44 |
| return-fresh | 1,000 | off | 299 | 295 | 337 | 15.4 |
| return-fresh | 10,000 | off | 3,035 | 3,012 | 3,599 | 189 |
| return-fresh | 100 | on | 47.1 | 45.3 | 57.8 | — |
| return-fresh | 1,000 | on | 467 | 444 | 560 | — |
| return-fresh | 10,000 | on | 4,734 | 4,525 | 5,862 | — |
| return-fresh-raw | 100 | off | 2.04 | 2.08 | 35.3 | 1.44 |
| return-fresh-raw | 1,000 | off | 19.3 | 19.3 | 337 | 15.4 |
| return-fresh-raw | 10,000 | off | 227 | 227 | 3,611 | 189 |
| return-fresh-raw | 100 | on | 17.9 | 17.8 | 57.7 | — |
| return-fresh-raw | 1,000 | on | 174 | 176 | 568 | — |
| return-fresh-raw | 10,000 | on | 1,752 | 1,757 | 5,899 | — |

With each library's defaults, Immer freezes the fresh rows and Mutative searches them for drafts, so Immer took 1.94, 1.87 and 1.93 times as long at 100, 1,000 and 10,000 rows, the reverse of `return-replace`, whose pre-frozen rows the controls returned in 0.69–0.72 µs for Immer with its default against 27.7 µs, 270 µs and 2.70 ms for Mutative without auto-freeze. `rawReturn()` returns the fresh rows in 1.20–1.42 times the time of the hand-written reducer, which only creates them; with auto-freeze it freezes them without searching them first, in 37–38% of the time of an ordinary return. Every time includes creating the rows. With auto-freeze, Mutative 2.0.2 took 3.8–5.2% longer than Mutative 1.3.0 in these cells; without it, the two took the same time within 2%.

### Large arrays

Against Immer without its array-method plugin, by size and mode, over the 30 scaling scenarios: cells faster / within 5% / slower, and geometric means of Immer time over Mutative time. The moves are `array-shift-nested`, `array-unshift-nested`, `array-splice-insert-nested`, `array-reverse-nested` and `array-reverse-primitive`.

| Rows | Freeze | Patches | All scenarios | Geometric mean | Moves, geometric mean | Moves, range |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1,000 | off | off | 24 / 5 / 1 | 6.45 | 153 | 54–369 |
| 1,000 | off | on | 24 / 4 / 0 | 3.29 | 5.9 | 4.8–6.5 |
| 1,000 | on | off | 23 / 3 / 4 | 2.66 | 23.1 | 13–28 |
| 1,000 | on | on | 21 / 4 / 3 | 1.97 | 5.4 | 4.6–5.8 |
| 10,000 | off | off | 25 / 4 / 1 | 8.25 | 355 | 156–887 |
| 10,000 | off | on | 25 / 3 / 0 | 3.70 | 7.1 | 3.9–8.5 |
| 10,000 | on | off | 21 / 4 / 5 | 2.66 | 29.2 | 16.7–40.9 |
| 10,000 | on | on | 20 / 5 / 3 | 1.93 | 6.2 | 3.7–7.4 |

Immer time over Mutative time for the moves at 10,000 rows, by freeze and patch mode:

| Scenario | Off, off | Off, on | On, off | On, on |
| --- | ---: | ---: | ---: | ---: |
| array-shift-nested | 887 | 8.5 | 40.9 | 7.3 |
| array-unshift-nested | 404 | 8.0 | 30.7 | 7.4 |
| array-splice-insert-nested | 156 | 8.1 | 16.7 | 6.1 |
| array-reverse-nested | 517 | 8.2 | 37.5 | 7.2 |
| array-reverse-primitive | 195 | 3.9 | 27.1 | 3.7 |

The gap widens with size. With freeze and patches off, the moves were 153 times faster at 1,000 rows and 355 times at 10,000 on geometric mean: Mutative moves elements natively on its copy, while Immer moves each element through its draft proxy. Removing the first of 10,000 rows took 7.74 µs against 6,864 µs. With patches, both libraries emit one patch per moved index, which bounds the gain to 4–9 times. With auto-freeze on, Immer's cheaper freezing closes part of the gap, but every move cell remains faster in Mutative. At these sizes Immer is faster in `class-wide-update` with freeze on (both patch modes at 1,000 and 10,000 rows), `object-delete` and `object-update` with freeze on, and a few patch-application cells; it is within 5% in Map updates with freeze off and Set reads.

### Freeze off, patches on

With patches on and freeze off, Mutative was faster than Immer in 135 of 152 cells, within 5% in 16 and slower only in `noop-empty` at 100 rows (2.74 geometric mean). It was faster than Mutative 1.3.0 in 132 and within 5% in 20 (4.58). In the 75 array-related cells, array methods, the update of a moved row, searches and the upstream array workloads at every size, it was faster than both in every cell: 3.22 times Immer and 11.44 times Mutative 1.3.0 on geometric mean.

Patches cost little when an update changes a few paths. They added a median 20% to Mutative's time at 100 rows, 1% at 1,000 and 2% at 10,000. The former `benchmark:base` workload, `push-and-insert` at 10,000 rows, took 65.2 µs without patches and 67.0 µs with them; Mutative 1.3.0 went from 70.0 µs to 218 µs, and Immer from 173 µs to 381 µs. Moving elements is the exception: both libraries emit one patch per moved index, so `shift` at 10,000 rows produces 10,000 forward and 10,000 inverse patches in each. Mutative's time grows from 7.74 µs to 1,115 µs, against 9,445 µs for Immer producing the same patches.

Array methods on nested rows at 100 rows, in µs per call. The primitive and shallow shapes behave alike; over all 33 cells Mutative is 5.81 times faster than Immer (0.9–72) and 8.00 times faster than Mutative 1.3.0 (1.1–114).

| Operation | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| push | 3.63 | 3.21 | 4.05 | 0.88 | 1.12 |
| pop | 1.30 | 3.08 | 1.92 | 2.37 | 1.48 |
| shift | 0.76 | 53.9 | 82.5 | 70.92 | 108.55 |
| unshift | 3.35 | 56.4 | 87.1 | 16.84 | 26.00 |
| splice, insert | 3.38 | 30.8 | 45.2 | 9.11 | 13.37 |
| splice, remove | 0.79 | 28.6 | 41.9 | 36.20 | 53.04 |
| splice, replace | 3.36 | 5.35 | 4.69 | 1.59 | 1.40 |
| fill | 3.85 | 3.38 | 4.59 | 0.88 | 1.19 |
| copyWithin | 1.95 | 1.90 | 3.55 | 0.97 | 1.82 |
| sort | 92.8 | 95.8 | 154 | 1.03 | 1.66 |
| reverse | 0.73 | 52.9 | 83.8 | 72.47 | 114.79 |

The array workloads of the upstream suite at 100 rows:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Immer/Mutative | 1.3.0/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| add | 1.57 | 1.49 | 2.07 | 0.95 | 1.32 |
| remove | 0.79 | 57.6 | 84.2 | 72.91 | 106.58 |
| filter | 23.2 | 24.5 | 36.4 | 1.06 | 1.57 |
| concat | 0.75 | 0.72 | 0.89 | 0.96 | 1.19 |
| mapNested | 41.9 | 51.9 | 79.6 | 1.24 | 1.90 |
| sortById-reverse | 55.1 | 54.8 | 95.6 | 0.99 | 1.74 |
| reverse-array | 0.72 | 53.0 | 85.0 | 73.61 | 118.06 |
| update-multiple | 5.68 | 7.52 | 11.4 | 1.32 | 2.01 |
| remove-high | 17.8 | 36.0 | 47.9 | 2.02 | 2.69 |
| remove-reuse | 7.85 | 497 | 771 | 63.31 | 98.22 |
| mixed-sequence | 49.9 | 59.9 | 96.7 | 1.20 | 1.94 |

Moving elements at 1,000 and 10,000 rows, with Immer's array-method plugin from the plugin datasets for reference:

| Scenario | Rows | Mutative | Immer | Mutative 1.3.0 | Immer + plugin |
| --- | ---: | ---: | ---: | ---: | ---: |
| array-shift-nested | 1,000 | 1.46 | 714 | 834 | 0.92 |
| array-unshift-nested | 1,000 | 4.78 | 719 | 830 | 3.66 |
| array-splice-insert-nested | 1,000 | 5.23 | 371 | 414 | 4.10 |
| array-reverse-nested | 1,000 | 2.00 | 709 | 838 | 1.48 |
| array-reverse-primitive | 1,000 | 1.99 | 417 | 382 | 1.44 |
| array-shift-nested | 10,000 | 7.93 | 6,864 | 9,569 | 2.40 |
| array-unshift-nested | 10,000 | 17.8 | 7,054 | 9,543 | 4.89 |
| array-splice-insert-nested | 10,000 | 22.8 | 4,466 | 4,537 | 17.0 |
| array-reverse-nested | 10,000 | 14.5 | 7,488 | 9,808 | 9.78 |
| array-reverse-primitive | 10,000 | 14.5 | 4,427 | 4,009 | 9.75 |

#### Immer's array-method plugin

Immer's opt-in `enableArrayMethods()` plugin is no longer slower. Across the separate 328-cell plugin dataset, Immer was faster in 133 cells, within 5% in 39 and slower in 156, 0.78 times Mutative time on geometric mean. At 100 rows it was faster in 71 of 204 cells (0.72 geometric mean), at 1,000 in 32 of 62 (0.89) and at 10,000 in 30 of 62 (0.88). It moves a first row of 10,000 in 2.40 µs against Mutative's 7.93 µs, reverses 10,000 rows in 9.78 µs against 14.5 µs, and sorts 100 rows in 6.61 µs against 93.2 µs; with patches, the moves are within 7% of Mutative in most cells, and `array-reverse-primitive` with patches is 1.3–1.4 times slower. See the plugin section below for the full table.

The main comparison nevertheless leaves the plugin off, because in Immer 11.2.14 it still breaks guarantees that Immer otherwise keeps: `shift`, `pop` and `splice` return raw base objects, so editing a removed object changes the previous state or throws for a frozen base, and a wrapper holding a moved draft can still leave a revoked draft after reordering. The 11.2.14 release fixed the patch-ordering and reordering failures that the previous audit recorded; [`test/immer-array-methods.md`](../../test/immer-array-methods.md) lists the six recipes that still fail.

### Searches of changed arrays

The `search-*` scenarios find the last row of an array of nested rows and update it after the producer changed the array: `search-draft` searches the draft after updating the first row, `search-current` searches a `current()` snapshot after the same update, and `search-current-shifted` searches a snapshot after `shift()`. Microseconds per scenario, medians of three runs, patches off:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| search-draft | 100 | off | 21.6 | 38.2 | 23.9 | 0.15 | 1.11 |
| search-draft | 100 | on | 24.1 | 41.0 | 25.4 | — | 1.05 |
| search-current | 100 | off | 12.2 | 45.4 | 18.3 | 0.15 | 1.49 |
| search-current | 100 | on | 14.6 | 48.3 | 19.4 | — | 1.33 |
| search-current-shifted | 100 | off | 3.72 | 151 | 78.0 | 0.14 | 20.96 |
| search-current-shifted | 100 | on | 5.95 | 155 | 83.9 | — | 14.10 |
| search-draft | 1,000 | off | 208 | 353 | 221 | 0.92 | 1.06 |
| search-draft | 1,000 | on | 227 | 376 | 230 | — | 1.01 |
| search-current | 1,000 | off | 25.4 | 346 | 105 | 0.93 | 4.14 |
| search-current | 1,000 | on | 44.4 | 368 | 107 | — | 2.41 |
| search-current-shifted | 1,000 | off | 23.4 | 1,456 | 743 | 0.90 | 31.73 |
| search-current-shifted | 1,000 | on | 42.1 | 1,475 | 788 | — | 18.71 |
| search-draft | 10,000 | off | 1,965 | 3,559 | 2,218 | 66.7 | 1.13 |
| search-draft | 10,000 | on | 2,124 | 3,799 | 2,300 | — | 1.08 |
| search-current | 10,000 | off | 182 | 3,580 | 956 | 66.6 | 5.25 |
| search-current | 10,000 | on | 361 | 3,837 | 962 | — | 2.66 |
| search-current-shifted | 10,000 | off | 263 | 17,515 | 9,448 | 66.8 | 35.93 |
| search-current-shifted | 10,000 | on | 442 | 17,780 | 9,804 | — | 22.18 |

A snapshot search was faster than the draft search at every size: 1.8 times at 100 rows, 8.2 times at 1,000 and 10.8 times at 10,000 with freeze off. The draft search drafts every row it visits, while `current()` copies the changed array from its current elements. Immer 11.2.14's structural sharing made `search-current` at 10,000 rows 25 times faster than in the previous batch, while `search-current-shifted` changed little (9,448 µs from 12,684 µs). Mutative remains 5.3 times faster than `search-current` at 10,000 rows, and 35.9 times faster after `shift()`.

### Map and Set values

Microseconds per scenario at 100 entries, patches off, freeze off:

| Scenario | Mutative 2.0.2 | Immer | Mutative 1.3.0 | Hand-written | Immer/Mutative |
| --- | ---: | ---: | ---: | ---: | ---: |
| map-update | 4.72 | 4.92 | 5.40 | 3.78 | 1.04 |
| map-read | 29.8 | 40.8 | 49.8 | 0.26 | 1.37 |
| map-forEach | 2.60 | 6.29 | 9.34 | 0.60 | 2.42 |
| map-set-beside | 9.15 | 14.5 | 17.4 | 4.45 | 1.58 |
| set-add | 0.72 | 5.67 | 6.87 | 0.46 | 7.88 |
| set-delete | 0.66 | 5.56 | 6.83 | 0.50 | 8.42 |
| set-read | 0.65 | 0.59 | 4.97 | 0.03 | 0.91 |
| set-update | 3.48 | 41.3 | 9.23 | 2.17 | 11.87 |

### Patch application

The `apply-*` scenarios time Mutative's `apply()` and Immer's `applyPatches()` on an array of nested rows. They replace the nested value of the first 10% of rows, insert, remove and replace rows, or replace every row with a detached copy of its mirror, as the forward patches of a reversal would. Both libraries deep-clone patch values while applying them. These scenarios run with patches off, and the hand-written reducer does not run them. Microseconds per patch application:

| Scenario | Rows | Freeze | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Immer/Mutative |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| apply-update-10pct | 100 | off | 7.46 | 20.4 | 10.7 | 1.43 |
| apply-array-ops | 100 | off | 3.13 | 119 | 77.3 | 24.70 |
| apply-reverse | 100 | off | 99.6 | 137 | 95.1 | 0.95 |
| apply-update-10pct | 100 | on | 11.6 | 24.6 | 13.7 | 1.18 |
| apply-array-ops | 100 | on | 5.63 | 122 | 80.5 | 14.30 |
| apply-reverse | 100 | on | 116 | 156 | 127 | 1.09 |
| apply-update-10pct | 1,000 | off | 74.4 | 193 | 104 | 1.40 |
| apply-update-10pct | 1,000 | on | 109 | 230 | 130 | 1.19 |
| apply-reverse | 1,000 | off | 960 | 1,341 | 943 | 0.98 |
| apply-reverse | 1,000 | on | 1,140 | 1,519 | 1,237 | 1.09 |
| apply-update-10pct | 10,000 | off | 777 | 1,950 | 1,068 | 1.37 |
| apply-update-10pct | 10,000 | on | 1,119 | 2,350 | 1,347 | 1.20 |
| apply-reverse | 10,000 | off | 10,678 | 14,512 | 10,359 | 0.97 |
| apply-reverse | 10,000 | on | 12,656 | 16,550 | 13,266 | 1.05 |

### Selected times

Microseconds per complete scenario, medians of three runs.

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| small-object-update | 100 | off | off | 0.53 | 0.83 | 0.58 | 0.03 | 1.10 |
| read-index | 100 | off | off | 47.7 | 64.4 | 89.6 | 0.15 | 1.88 |
| rtkq-sequence | 100 | off | off | 1,075 | 1,946 | 1,099 | 367 | 1.02 |
| sortById-reverse | 100 | off | off | 55.1 | 95.6 | 54.8 | 1.24 | 0.99 |
| array-shift-nested | 100 | off | off | 0.76 | 82.5 | 53.9 | 0.05 | 71.18 |
| update-largeObject1 | 100 | off | off | 54.9 | 53.4 | 153 | 128 | 2.79 |
| update-largeObject1 | 100 | on | off | 145 | 154 | 159 | — | 1.10 |
| object-update | 100 | off | off | 3.26 | 6.27 | 3.39 | 2.22 | 1.04 |
| map-update | 100 | off | off | 4.72 | 5.40 | 4.92 | 3.78 | 1.04 |
| set-update | 100 | off | off | 3.48 | 9.23 | 41.3 | 2.17 | 11.87 |
| class-update | 100 | on | off | 4.00 | 5.45 | 1.95 | — | 0.49 |
| apply-array-ops | 100 | off | off | 3.13 | 119 | 77.3 | — | 24.70 |
| return-filter | 100 | off | off | 24.9 | 26.9 | 25.8 | 0.20 | 1.04 |
| return-fresh | 100 | off | off | 30.1 | 29.5 | 35.2 | 1.44 | 1.17 |
| return-fresh-raw | 100 | off | off | 2.51 | 2.54 | 35.3 | 1.44 | 14.07 |
| search-current | 100 | off | off | 12.2 | 45.4 | 18.3 | 0.15 | 1.49 |
| array-splice-insert-nested | 1,000 | off | off | 5.20 | 419.6 | 282 | 2.14 | 54.23 |
| object-update | 1,000 | off | off | 53.1 | 53.3 | 131.8 | 127.1 | 2.48 |
| class-wide-update | 1,000 | on | off | 429 | 426 | 223 | — | 0.52 |
| map-update | 1,000 | off | off | 41.5 | 42.5 | 41.9 | 40.3 | 1.01 |
| read-index | 10,000 | off | off | 5,974 | 8,696 | 11,129 | 54.8 | 1.86 |
| array-shift-nested | 10,000 | off | off | 7.74 | 9,569 | 6,864 | 1.45 | 886.61 |
| array-unshift-nested | 10,000 | off | off | 17.5 | 9,543 | 7,054 | 29.9 | 404.00 |
| array-reverse-nested | 10,000 | off | off | 14.5 | 9,808 | 7,488 | 10.4 | 516.83 |
| array-reverse-nested | 10,000 | off | on | 1,091 | 274,653 | 8,929 | — | 8.19 |
| set-update | 10,000 | off | off | 566 | 1,104 | 6,244 | 427 | 11.03 |
| object-update | 10,000 | off | off | 1,275 | 1,243 | 2,203 | 2,209 | 1.73 |
| apply-reverse | 10,000 | off | off | 10,678 | 14,512 | 10,359 | — | 0.97 |
| push-and-insert | 10,000 | off | on | 67.0 | 218 | 381 | — | 5.69 |
| return-replace | 10,000 | on | off | 0.56 | 2,779 | 0.70 | — | 1.24 |
| return-filter | 10,000 | off | off | 2,873 | 2,759 | 2,886 | 81.2 | 1.00 |
| search-current-shifted | 10,000 | off | off | 263 | 17,515 | 9,448 | 66.8 | 35.93 |

### Against a hand-written reducer

The hand-written reducer is faster than Mutative in 132 of 154 cells, and across all 154 Mutative takes 8.3 times as long on geometric mean: the reducer copies only what each update changes and has no draft to create, track, or finalize. Mutative is faster in 18 cells, by 1.4–3.3 times. Fifteen copy wide objects: objects with 1,000 and 3,000 properties, records with 1,000 or 10,000 keys, and class instances with 100 or more fields. One inserts at the front of an array of 10,000 rows, where the reducer's spread copies every element and `unshift` runs natively on the draft's copy: 17.5 µs against 29.9 µs. Two add a number to a Set of 1,000 or 10,000 numbers, which Mutative copies with `Set.prototype.difference`, faster than the reducer's `new Set()`: 1.31 µs against 4.34 µs and 38.9 µs against 71.2 µs. The hand-written reducer is the same spread-based code that validates every scenario; faster hand-written code exists for many of them.

### Memory

Sampled allocation of Mutative was below Mutative 1.3.0 in 106 of 114 memory cells. The exceptions are `noop-empty` without patches, by 3% (4.2 against 4.1 KiB), `small-object-update` with patches, by 2%, `map-update` at 1,000 entries (by at most 2%) and at 10,000 entries with auto-freeze and patches, by 20% (3.78 MiB against 3.17 MiB), and `object-update` at 10,000 entries with auto-freeze and patches, by less than 0.1%. It was below Immer in 71 of 114 cells: lower for reads, array moves, Set additions, returned filters, and patch application; higher for the 1,000-key record (113 against 16 KiB), the push-and-insert fixture (1.2–2.7 times), Map drafts with auto-freeze (1.3–2.4 times), class instances with auto-freeze (1.3–1.8 times), and by a few KiB for no-op, small-object, record, and class-instance producers.

| Scenario | Rows | Patches | Mutative 2.0.2 | Mutative 1.3.0 | Immer | Hand-written |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| read-index | 100 | off | 101.0 | 150.8 | 165.8 | 1.7 |
| push-and-insert | 100 | off | 115.4 | 1,366.7 | 64.9 | 20.1 |
| object-update | 1,000 | off | 112.9 | 1,314.9 | 16.2 | 11.0 |
| set-add | 10,000 | off | 330.2 | 2,882.5 | 1,612.9 | 325.6 |
| array-reverse-nested | 10,000 | off | 89.0 | 11,110.3 | 10,917.9 | 84.0 |
| array-reverse-nested | 10,000 | on | 3,017.5 | 268,568.9 | 13,778.6 | — |

Sampled KiB allocated per iteration with freeze off, medians of three isolated workers. With patches, nested reverse at 10,000 rows retains about 1,760 KiB per output, against 9,650 KiB for Mutative 1.3.0 and 1,760 KiB for Immer.

### Immer with `enableArrayMethods`

The plugin datasets rerun the array-related scenarios with Immer's array-method plugin enabled, measuring only Mutative and Immer (`--library both --immer-array-methods`), each in processes of its own: 52 scenarios at 100 rows and 16 at 1,000 and 10,000 rows, in both freeze and patch modes, 1,968 trials in 504 processes. All trials pass the correctness checks. These scenarios only read in their callbacks, so the plugin's documented behavior, raw objects handed to callbacks and returned from removals, does not change their results; [`test/immer-array-methods.md`](../../test/immer-array-methods.md) records the failures it causes when they write.

| Comparator | Faster / within 5% / slower | Geometric mean Immer/Mutative |
| --- | ---: | ---: |
| Immer 11.2.14 with `enableArrayMethods`, all plugin cells | 133 / 39 / 156 of 328 | 0.78 |
| Array-method scenarios only | 56 / 27 / 89 of 172 | 0.76 |

| Scenario | Rows | Freeze | Patches | Mutative 2.0.2 | Immer + plugin | Immer/Mutative |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| array-shift-nested | 10,000 | off | off | 7.93 | 2.40 | 0.30 |
| array-shift-nested | 10,000 | off | on | 1,115 | 1,030 | 0.92 |
| array-shift-nested | 10,000 | on | off | 213 | 2.62 | 0.01 |
| array-reverse-nested | 10,000 | off | off | 14.5 | 9.78 | 0.68 |
| array-reverse-nested | 10,000 | off | on | 1,093 | 1,050 | 0.96 |
| array-splice-insert-nested | 10,000 | off | off | 22.7 | 17.0 | 0.75 |
| array-splice-insert-nested | 10,000 | off | on | 566 | 589 | 1.04 |
| array-reverse-primitive | 10,000 | off | on | 1,192 | 1,657 | 1.39 |
| array-shift-nested | 1,000 | off | on | 107 | 103 | 0.97 |
| array-shift-nested | 100 | off | off | 0.75 | 0.61 | 0.80 |
| array-push-primitive | 100 | off | off | 1.12 | 0.68 | 0.60 |
| array-sort-nested | 100 | off | off | 93.2 | 6.61 | 0.07 |
| search-draft | 10,000 | off | off | 1,958 | 93.1 | 0.05 |
| read-missing | 10,000 | off | off | 1,813 | 95.9 | 0.05 |

Immer with the plugin is faster in 133 cells. Most are scenarios where the plugin hands raw base elements to a callback or comparator, which Mutative never does: `find` in `read-missing` (19 times at 10,000 rows), `findIndex` in `remove-high`, `remove-high-reuse` and `search-draft` (up to 21 times), `filter` in `filter` and `return-filter`, and sorts of objects in `sortById-reverse`, `array-sort-shallow` and `array-sort-nested`. The plugin also removes the proxy cost of each moved element, so `shift`, `unshift`, `splice` and `reverse` are faster than Mutative at every size when patches are off, and within 4% with patches except `array-reverse-primitive`, which is 1.3–1.4 times slower. It is slower in `push` and `pop` with patches (2.3 and 2.2 times), and in a few small updates where Mutative's proxy path is already cheap.

### Changes since the previous batch

Only Immer changed: 11.1.18 became 11.2.14. Mutative's times are 1.3% faster on geometric mean over the same cells, Mutative 1.3.0's 1.2% and the hand-written reducer's 0.9%, all within run-to-run drift. Immer's times are 1.48 times faster overall, 1.71 times faster with auto-freeze on and 1.28 times faster with it off. The count of cells slower than Immer rose from 3 to 87, and the count slower than Mutative 1.3.0 from 2 to 4; both changes come from Immer's improvement, not from Mutative. The largest Immer gains are the freeze-on small updates (`add` 1.61 µs from 22.4 µs, `update` 1.96 µs from 22.8 µs, `rtkq-sequence` 1,401 µs from 5,918 µs), `search-current` at 10,000 rows (956 µs from 24,247 µs) and the array-method plugin (`array-shift-nested` at 10,000 rows 2.40 µs from 440 µs).

## Tradeoffs and limits

- Returned values: without auto-freeze, Mutative searches every object of a returned value for drafts, as Immer does: `return-replace` took 2.70 ms at 10,000 rows, against 3.50 ms for Immer without auto-freeze. Immer's default auto-freeze skips frozen values (0.70 µs), and so do production builds of Mutative with auto-freeze (0.56 µs). Wrapping the value in `rawReturn()` skips the search (0.28 µs). Immer's default only skips values that are already frozen: returning fresh rows made it freeze them, 5.86 ms at 10,000 rows against 3.03 ms for Mutative's search; see [fresh data returned with default freeze settings](#fresh-data-returned-with-default-freeze-settings).
- A Set draft copies the Set on its first change and rebuilds it in order once an item that the recipe read through an iterator changed: `set-update` took 566 µs at 10,000 items, against 427 µs for the hand-written reducer, which copies the Set once. With patches, a Set that added or deleted items compares every original item with its copy and every item of the copy with the original: `set-add` took 396 µs with patches at 10,000 items, against 38.9 µs without. Copying the Map dominates `map-update` at 10,000 entries in every library, about 557 µs.
- After `reverse()`, or after moves whose last offset does not lead back to an element, Mutative finds a moved row's original index by searching the original array from its end with `lastIndexOf`, which V8 runs about 15 times as slowly on frozen, sealed and non-extensible arrays. Editing the middle row of 10,000 frozen rows took 310 µs after `reverse()`, against 188 µs after `shift()`, measured outside the suite. An element with more than 16 later copies is searched for backward over at most the last doubled step of its forward searches, which a long run of copies makes long: `shift()` and eight reads of 10,000 rows whose first half holds two objects in turn took 655 µs on frozen input, against 330 µs when the lookups followed every copy forward.
- Auto-freeze: Immer 11.2.14 freezes each modified draft copy during finalization and skips the parts that are already frozen, so its freeze-on times are now 1.71 times faster than in the previous batch. The measured source still walked the result to freeze its unfrozen copies, which is why Immer wins 76 freeze-on cells and why Mutative's freeze-on cells are the bulk of its 87 losses; production builds of later commits freeze as Immer does. Mutative's default freeze-off remains faster in 146 of 159 default-setting cells.
- The array-method plugin changes both correctness and performance. It is often faster than Mutative on array methods, but `shift`, `pop` and `splice` return raw base objects, a wrapper holding a moved draft can leave a revoked draft after reordering, and an object-keyed Map entry cannot be patched; see [the audit](../../test/immer-array-methods.md).
- Even in processes of their own, some cells varied between processes of the same build by up to about 1.8 times, for example `remove-reuse` with freeze on and Immer's `read-forEach` at 10,000 rows. Medians of three processes absorb one outlier, not two; compare such cells through geometric means rather than one by one.
- Isolated processes measure each library without the other libraries and scenarios, not inside a real application, whose own code also changes V8's state; wide-object timings in particular depend on it, by up to about 70 times.
- Freeze-on inputs are already frozen, so freezing cold external data is excluded. Allocation is sampled, and small retained deltas are noisy. All measurements come from one machine and Node.js; browser engines may differ: in WebKit 26.4, `Object.freeze` of a 10,000-element array took about 2.4 ms and every scan of a frozen array was slow, so an update of 10,000 frozen rows took several milliseconds there with every build.
- Bundle size: as the README measures it with esbuild 0.28.2, importing only `create` bundles to 8.7 kB with Brotli against 4.1 kB for Immer's `produce`, and with patches, Map and Set support and array methods to 9.4 kB against 6.8 kB for Immer with its plugins. `size-limit` measures the production CJS artifact at 9.49 kB against its 9.6 kB cap (9,280 Brotli bytes), and the ESM consumers of `create` and of all exports at 8.27 kB and 9.34 kB against 8.4 kB and 9.5 kB.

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
Immer production:     e299680f75273662fd6a0bda63734ebba00b1e01b9375caf836bfc64a115db74
```

The Mutative source and production hashes are unchanged from the previous batch; the pinned v1 hash is unchanged. The Immer hash is the 11.2.14 production artifact. To check the built artifact:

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

The batch ran these commands in this order without other benchmark or test work concurrently. The raw reports remain in the ignored `perf-testing/results/2026-12-07-immer-11.2.14/` directory and are not archived.

## History

Earlier versions of this summary, in Git history, describe each round in detail. Cell counts compare the measured Mutative source with the named comparator: faster, within 5%, and slower.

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
