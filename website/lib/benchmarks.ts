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
  matched: { factor: 2.5, faster: 465, within: 72, slower: 87, cases: 624 },
  /** Mutative without auto-freeze, and Immer with it, both without patches. */
  defaults: { factor: 3.7, faster: 146, within: 6, slower: 7, cases: 159 },
};

/** Rounded geometric means from the performance page's large-array table. */
export const arraySpeedups = [
  { freeze: false, patches: false, all: [6.5, 8.3], moves: [153, 355] },
  { freeze: false, patches: true, all: [3.3, 3.7], moves: [5.9, 7.1] },
  { freeze: true, patches: false, all: [2.7, 2.7], moves: [23, 29] },
  { freeze: true, patches: true, all: [2.0, 1.9], moves: [5.4, 6.2] },
] as const;

/** Selected rows of the performance page's patches-on, freeze-off table, in µs. */
export const patchWorkloads = [
  {
    name: 'Push a row and insert a property',
    rows: '10,000',
    mutative: 67.0,
    immer: 381,
    mutativeV1: 218,
  },
  {
    name: 'Remove the first row with shift',
    rows: '10,000',
    mutative: 1115,
    immer: 9445,
    mutativeV1: 278908,
  },
  {
    name: 'Update every row',
    rows: '10,000',
    mutative: 9097,
    immer: 17821,
    mutativeV1: 21224,
  },
  {
    name: 'Update one of 10,000 records',
    rows: '10,000',
    mutative: 1251,
    immer: 2202,
    mutativeV1: 1237,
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
    mutative: '1,075',
    immer: '1,099',
    immerAutoFreeze: '1,401',
  },
  {
    name: 'Update one field of a small object',
    rows: '—',
    detail: 'A tiny plain object',
    mutative: '0.53',
    immer: '0.58',
    immerAutoFreeze: '0.84',
  },
  {
    name: 'Add a number to a Set',
    rows: '10,000',
    detail: 'A Set of 10,000 numbers',
    mutative: '38.9',
    immer: '955',
    immerAutoFreeze: '1,014',
  },
  {
    name: 'Remove the first row',
    rows: '10,000',
    detail: 'An array of 10,000 rows, with shift()',
    mutative: '7.74',
    immer: '6,864',
    immerAutoFreeze: '7,528',
  },
];
