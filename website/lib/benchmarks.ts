/**
 * Shared figures for the home and performance charts, from
 * `perf-testing/reports/SUMMARY.md` and the performance page's rounded tables.
 * Keep these figures and the documentation aligned when updating a run.
 */

/** The run that the figures come from. */
export const benchmarkRun = {
  machine: 'Apple M1 Max',
  node: '24.16.0',
  immer: '11.1.18',
  workloads: 101,
};

/**
 * Geometric means of Immer's time over Mutative's, rounded to one decimal, and
 * the measured cases in which Mutative was faster.
 */
export const speedups = {
  /** Both libraries freezing or not, and both generating patches or not. */
  matched: { factor: 3.6, faster: 604, within: 19, slower: 3, cases: 626 },
  /** Mutative without auto-freeze, and Immer with it, both without patches. */
  defaults: { factor: 6.6, faster: 158, within: 0, slower: 3, cases: 161 },
};

/** Rounded geometric means from the performance page's large-array table. */
export const arraySpeedups = [
  { freeze: false, patches: false, all: [8.6, 10.7], moves: [208, 471] },
  { freeze: false, patches: true, all: [4.2, 4.7], moves: [7.2, 8.9] },
  { freeze: true, patches: false, all: [4.0, 4.2], moves: [33, 40] },
  { freeze: true, patches: true, all: [2.8, 2.9], moves: [6.7, 7.8] },
] as const;

/** Selected rows of the performance page's patches-on, freeze-off table, in µs. */
export const patchWorkloads = [
  {
    name: 'Push a row and insert a property',
    rows: '10,000',
    mutative: 71.2,
    immer: 388,
    mutativeV1: 222,
  },
  {
    name: 'Remove the first row with shift',
    rows: '10,000',
    mutative: 1146,
    immer: 11389,
    mutativeV1: 285835,
  },
  {
    name: 'Update every row',
    rows: '10,000',
    mutative: 8870,
    immer: 22252,
    mutativeV1: 22332,
  },
  {
    name: 'Update one of 10,000 records',
    rows: '10,000',
    mutative: 1268,
    immer: 2270,
    mutativeV1: 1259,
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
    immer: '1,226',
    immerAutoFreeze: '5,918',
  },
  {
    name: 'Update one field of a small object',
    rows: '—',
    detail: 'A tiny plain object',
    mutative: '0.54',
    immer: '0.71',
    immerAutoFreeze: '0.95',
  },
  {
    name: 'Add a number to a Set',
    rows: '10,000',
    detail: 'A Set of 10,000 numbers',
    mutative: '39.0',
    immer: '974',
    immerAutoFreeze: '1,052',
  },
  {
    name: 'Remove the first row',
    rows: '10,000',
    detail: 'An array of 10,000 rows, with shift()',
    mutative: '7.93',
    immer: '9,145',
    immerAutoFreeze: '10,288',
  },
];
