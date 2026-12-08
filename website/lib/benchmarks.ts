/**
 * Shared figures for the home and performance charts, from
 * `perf-testing/reports/SUMMARY.md` and the performance page's rounded tables.
 * Keep these figures and the documentation aligned when updating a run.
 */

/** The run that the figures come from. */
export const benchmarkRun = {
  machine: 'Apple M1 Max',
  node: '24.16.0',
  immer: '11.2.14',
  workloads: 101,
};

/**
 * Geometric means of Immer's time over Mutative's, rounded to one decimal, and
 * the measured cases in which Mutative was faster.
 */
export const speedups = {
  /** Both libraries freezing or not, and both generating patches or not. */
  matched: { factor: 3.5, faster: 593, within: 31, slower: 0, cases: 624 },
  /** Mutative without auto-freeze, and Immer with it, both without patches. */
  defaults: { factor: 4.1, faster: 152, within: 2, slower: 5, cases: 159 },
};

/** Rounded geometric means from the performance page's large-array table. */
export const arraySpeedups = [
  { freeze: false, patches: false, all: [7.1, 8.8], moves: [175, 351] },
  { freeze: false, patches: true, all: [3.5, 3.9], moves: [6.0, 6.6] },
  { freeze: true, patches: false, all: [5.8, 6.7], moves: [217, 391] },
  { freeze: true, patches: true, all: [2.8, 2.8], moves: [6.4, 7.1] },
] as const;

/** Selected rows of the performance page's patches-on, freeze-off table, in µs. */
export const patchWorkloads = [
  {
    name: 'Push a row and insert a property',
    rows: '10,000',
    mutative: 61.5,
    immer: 357,
    mutativeV1: 203,
  },
  {
    name: 'Remove the first row with shift',
    rows: '10,000',
    mutative: 1013,
    immer: 8128,
    mutativeV1: 264441,
  },
  {
    name: 'Update every row',
    rows: '10,000',
    mutative: 8629,
    immer: 19438,
    mutativeV1: 22323,
  },
  {
    name: 'Update one of 10,000 records',
    rows: '10,000',
    mutative: 1198,
    immer: 2138,
    mutativeV1: 1189,
  },
] as const;

/** A workload of the home page chart, as the README's table names it. */
export interface ChartWorkload {
  /** Its name in the README's table of selected results. */
  name: string;
  /** Its size, in the column of rows of that table; `—` for none. */
  rows: string;
  /** What the chart says about its state. */
  detail: string;
  /**
   * Microseconds per update, as that table rounds them: Mutative and Immer
   * without auto-freeze, and Immer with its default auto-freeze.
   */
  mutative: string;
  immer: string;
  immerAutoFreeze: string;
}

/**
 * Four workloads of the README's table, from those in which Mutative gains
 * least over Immer to those in which it gains most.
 */
export const chartWorkloads: ChartWorkload[] = [
  {
    name: '200 RTK Query-style updates',
    rows: '—',
    detail: '100 pending and 100 resolved requests',
    mutative: '947',
    immer: '1,068',
    immerAutoFreeze: '1,339',
  },
  {
    name: 'Update one field of a small object',
    rows: '—',
    detail: 'A tiny plain object',
    mutative: '0.43',
    immer: '0.57',
    immerAutoFreeze: '0.82',
  },
  {
    name: 'Add a number to a Set',
    rows: '10,000',
    detail: 'A Set of 10,000 numbers',
    mutative: '35.0',
    immer: '921',
    immerAutoFreeze: '973',
  },
  {
    name: 'Remove the first row',
    rows: '10,000',
    detail: 'An array of 10,000 rows, with shift()',
    mutative: '6.96',
    immer: '6,010',
    immerAutoFreeze: '6,715',
  },
];
