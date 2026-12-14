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
  selectedWorkloads: 81,
};

/**
 * Geometric means, medians, and outcome counts for the selected workloads of
 * the performance summary.
 */
export const speedups = {
  /** Both libraries freezing or not, and both generating patches or not. */
  matched: {
    factor: 3.5,
    median: 1.93,
    faster: 451,
    within: 36,
    slower: 9,
    cases: 496,
  },
  /** Mutative without auto-freeze, and Immer with it, both without patches. */
  defaults: {
    factor: 5.25,
    median: 1.94,
    faster: 123,
    within: 2,
    slower: 2,
    cases: 127,
  },
};

/** The same figures over all workloads of the suite, omitting none. */
export const allSpeedups = {
  matched: {
    factor: 3.34,
    median: 1.89,
    faster: 557,
    within: 57,
    slower: 10,
    cases: 624,
  },
  defaults: {
    factor: 4.04,
    median: 1.85,
    faster: 148,
    within: 6,
    slower: 5,
    cases: 159,
  },
};

/** Rounded geometric means from the performance page's large-array table. */
export const arraySpeedups = [
  { freeze: false, patches: false, selected: [6.5, 7.9], moves: [171, 427] },
  { freeze: false, patches: true, selected: [2.9, 3.0], moves: [6.1, 7.5] },
  { freeze: true, patches: false, selected: [7.3, 9.0], moves: [230, 702] },
  { freeze: true, patches: true, selected: [3.1, 3.0], moves: [6.6, 7.8] },
] as const;

/** Selected rows of the performance page's patches-on, freeze-off table, in µs. */
export const patchWorkloads = [
  {
    name: 'Push a row and insert a property',
    rows: '10,000',
    mutative: 71.6,
    immer: 415,
    mutativeV1: 240,
  },
  {
    name: 'Remove the first row with shift',
    rows: '10,000',
    mutative: 1319,
    immer: 9681,
    mutativeV1: 296350,
  },
  {
    name: 'Update every row',
    rows: '10,000',
    mutative: 10636,
    immer: 19844,
    mutativeV1: 23491,
  },
  {
    name: 'Update one of 10,000 records',
    rows: '10,000',
    mutative: 1356,
    immer: 2514,
    mutativeV1: 1392,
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
 * Four workloads from the README, from small updates to large collections.
 */
export const chartWorkloads: ChartWorkload[] = [
  {
    name: '200 RTK Query-style updates',
    rows: '—',
    detail: '100 pending and 100 resolved requests',
    mutative: '1,107',
    immer: '1,199',
    immerAutoFreeze: '1,528',
  },
  {
    name: 'Update one field of a small object',
    rows: '—',
    detail: 'A tiny plain object',
    mutative: '0.49',
    immer: '0.61',
    immerAutoFreeze: '0.91',
  },
  {
    name: 'Add a number to a Set',
    rows: '10,000',
    detail: 'A Set of 10,000 numbers',
    mutative: '50.3',
    immer: '1,065',
    immerAutoFreeze: '1,119',
  },
  {
    name: 'Remove the first row',
    rows: '10,000',
    detail: 'An array of 10,000 rows, with shift()',
    mutative: '8.00',
    immer: '9,108',
    immerAutoFreeze: '9,976',
  },
];
