# Performance (/docs/getting-started/performance)

Compare all 103 workloads or a subset of 83, inspect individual timings, and reproduce the measurements.

Across all 103 workloads, the geometric mean of Immer 11.2.26 time divided by Mutative 2.1.0 time was **3.48x** with each library’s defaults and **2.94x** with matched settings. The median ratios were 1.66x and 1.35x. Large array moves account for some of the biggest differences.

## Benchmark suite [#benchmark-suite]

The [benchmark suite](https://github.com/unadlib/mutative/tree/main/perf-testing) checks every timed case against a hand-written reducer before timing it. For updates with patches, it also checks forward and inverse replay. See [Correctness](/docs/getting-started/correctness) for an example you can run.

A case combines a workload, input size and settings. Only cases with comparable results count. For example, the [two sparse array scenarios](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#scope-and-method) have no Immer comparison with auto-freeze or patch generation on.

## Mutative vs Immer [#mutative-vs-immer]

We measured production builds of Mutative 2.1.0 at [`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1) and Immer 11.2.26 with `enableArrayMethods()` off. By default, only Immer auto-freezes and both libraries leave patches off. Matched cases use the same auto-freeze and patch settings. Freeze-on runs use pre-frozen inputs and prepared payloads.

<PerformanceOverview />

Across all workloads, Mutative was faster in 131 of 165 default cases, within 5% in 18 and slower in 16. With matched settings, Mutative was faster in 450 of 648 cases, within 5% in 109 and slower in 89.

The [83 selected workloads](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#selected-workloads) omit sorting, recipes using `find` or `findIndex`, and whole-state replacements. For this subset the geometric mean ratios were **4.78x** with defaults and **3.3x** with matched settings. The [full results](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#full-benchmark-results) include the omitted cases.

### Where Immer was faster [#where-immer-was-faster]

Across 44 matched read cases, 27 were within 5% and Immer was faster in 17. At 10,000 rows, Immer returned a pre-frozen replacement in 0.35 µs under its defaults. Mutative searched an unfrozen replacement for drafts in 1.55 ms. For values known to contain no drafts, [`rawReturn()`](/docs/api-reference/rawreturn#performance-compared-with-immer) skipped that search and took 0.19 µs.

### Individual workloads [#individual-workloads]

Times below are microseconds per workload, using the median of three independent-process runs on an Apple M1 Max with Node.js 24.16.0. Patches are off. Mutative, the first Immer column, and the hand-written reducers run without auto-freeze. The second Immer column uses its default auto-freeze.

| Workload                            |   Rows | Mutative | Immer | Immer, auto-freeze | Hand-written |
| ----------------------------------- | -----: | -------: | ----: | -----------------: | -----------: |
| Update one field of a small object  |      — |     0.47 |  0.56 |               0.82 |         0.02 |
| 200 RTK Query-style updates         |      — |      997 | 1,045 |              1,274 |          362 |
| Read every row by index             | 10,000 |    4,940 | 5,055 |              5,166 |         50.4 |
| Remove the first row                | 10,000 |     7.33 | 6,629 |              6,886 |         1.47 |
| Update every row                    | 10,000 |    6,767 | 7,939 |             10,995 |          207 |
| Update one of 10,000 records        | 10,000 |    1,191 | 2,182 |              2,314 |        2,178 |
| Insert into a 1,000-property object |      — |     52.0 |   156 |                160 |          131 |
| Update a Map value                  | 10,000 |      542 |   542 |                548 |          540 |
| Add a number to a Set               | 10,000 |     35.5 |   928 |                993 |         68.2 |
| Update a class instance             | 10,000 |     3.02 |  2.87 |               3.42 |         1.50 |
| Update a value ten levels deep      |      — |     2.65 |  4.00 |               5.35 |         0.76 |
| Apply patches to 10% of rows        | 10,000 |      757 |   991 |              1,249 |            — |
| Assign a prepared array             | 10,000 |     0.31 |  0.35 |               0.55 |         0.02 |
| Build and assign a fresh array      | 10,000 |      220 |   219 |              2,278 |          189 |
| Return `draft.filter()`             | 10,000 |    2,898 | 2,392 |              2,544 |         79.9 |

## Large arrays [#large-arrays]

Across the selected workloads at 1,000 and 10,000 rows, Mutative was faster in 151 of 200 cases, within 5% in 30 and slower in 19. The geometric mean of Immer time divided by Mutative time was 4.45x.

<ArrayScalingChart />

| Auto-freeze | Patches | Selected, 1,000 rows | Selected, 10,000 rows | Moves, 1,000 rows | Moves, 10,000 rows |
| ----------- | ------- | -------------------: | --------------------: | ----------------: | -----------------: |
| off         | off     |                 5.4x |                  6.1x |              173x |               360x |
| off         | on      |                 3.1x |                  3.0x |             15.7x |              18.9x |
| on          | off     |                 6.1x |                  6.9x |              232x |               600x |
| on          | on      |                 3.4x |                  3.1x |             16.8x |              19.7x |

The table also breaks out `shift`, `unshift`, `splice` insertion, and `reverse`. Mutative moves elements natively on a copy. With the plugin off, Immer moves elements through its draft proxy. Removing the first of 10,000 rows took 7.33 µs in Mutative and 6,629 µs in Immer with freezing and patches off. With auto-freeze on, the same operation took 2.83 µs and 6,886 µs. See the [scenario breakdown](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#large-arrays).

## With patches [#with-patches]

With patches on and auto-freeze off, Mutative was faster in 100 of 126 cases, within 5% in 16 and slower in 10 across the selected workloads. The geometric mean of the time ratios was 2.72x. Pushing a row and inserting a property at 10,000 rows took 60.7 µs with patches and 61.2 µs without. Removing the first row generates 10,000 forward and 10,000 inverse patches.

Times below are microseconds per workload with patches on and auto-freeze off.

<PatchComparisonChart />

| Workload                           |   Rows | Mutative |  Immer | Mutative 1.3.0 |
| ---------------------------------- | -----: | -------: | -----: | -------------: |
| Push a row and insert a property   | 10,000 |     60.7 |    173 |            220 |
| 200 RTK Query-style updates        |      — |    1,119 |  1,316 |          2,179 |
| Remove the first row with `splice` |    100 |     4.71 |   68.7 |          3,012 |
| Insert a row in the middle         |    100 |     4.40 |   35.9 |          1,202 |
| Remove the first row with `shift`  | 10,000 |      382 |  7,723 |        276,615 |
| Reverse the rows                   | 10,000 |      387 |  8,460 |        276,376 |
| Update every row                   | 10,000 |    8,860 | 14,160 |         23,072 |
| Update one of 10,000 records       | 10,000 |    1,185 |  2,188 |          1,234 |

## Immer's array-method plugin [#immer-array-methods-plugin]

With Immer's optional `enableArrayMethods()` plugin, Immer was faster in 141 of 328 cases. The geometric mean of the Immer/Mutative time ratios was 1.46x. Sorting 100 nested rows with auto-freeze and patches off took 6.43 µs in Immer and 95.0 µs in Mutative.

The plugin passes base elements to optimized predicates and comparators. The [plugin benchmarks](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods) only read callback arguments. Immer 11.2.26 passes the [regression tests](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md) for editing removed objects and reordering nested drafts.

## Mutative vs hand-written reducers [#mutative-vs-hand-written-reducers]

A hand-written reducer was faster than Mutative in 136 of 160 cases. Copying cost depends on the data structure. Adding a number to a Set of 10,000 entries took 35.5 µs with Mutative and 68.2 µs with the hand-written reducer. For a single field on a small object, the times were 0.47 µs and 0.02 µs.

Spreads also become slow when code copies the same structure again and again. Mutative copies each object at most once per update, however many changes a recipe makes.

See [Performance tips](/docs/advanced-guides/performance-tips) for recipes that avoid needless drafts, searches, copies, freezing and patches.

## Upgrading from 2.0.2 [#upgrading-from-202]

A [separate comparison with Mutative 2.0.2](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#upgrading-from-202) covered 39 workloads at 1,000 rows. It used the fastest of five runs per case for each version. Across 150 cases, 2.1.0 was faster in 90, within 5% in 45, and slower in 15. The median change in elapsed time was a 12.2% decrease. The Brotli-compressed browser bundle for `create()` grew from 8,293 to 8,801 bytes.

With auto-freeze on, the first update to an externally frozen container can take longer because Mutative checks for accessors and inherited elements. Later updates can reuse those checks. In a separate test, each update incremented a field in the last row of a frozen 10,000-row array. Patches were off. Times are microseconds per update.

| Version | First edit | Same input again | Edit previous result |
| ------- | ---------: | ---------------: | -------------------: |
| 2.0.2   |     166.89 |           162.05 |               161.58 |
| 2.1.0   |     451.69 |             6.27 |                 6.09 |

If your app receives a new frozen input for every update, measure the first edit. If it passes each result into the next update, measure that sequence. See the [2.1.0 release notes](/docs/advanced-guides/migration-v2#mutative-210-release-notes) for behavior changes.

## Run the benchmarks [#run-the-benchmarks]

From a clone of the repository:

```sh
pnpm install --frozen-lockfile
pnpm benchmark:immer:check
pnpm benchmark:immer --isolate --patches both
```

The [benchmark guide](https://github.com/unadlib/mutative/blob/main/perf-testing/README.md) describes the workloads, options, memory measurements, and CI regression budgets. See [Reproduce](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#reproduce) for all sizes, plugin settings and memory runs.
