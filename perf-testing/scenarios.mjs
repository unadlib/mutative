import {
  createActions,
  createInitialState,
  getValidId,
  getValidIndex,
  rtkqPending,
  rtkqResolved,
} from './workloads.mjs';
import { createAdditionalScenarios } from './additional-workloads.mjs';
import {
  createExtendedScenarios,
  pushAndInsert,
} from './extended-workloads.mjs';
import { deepFreeze } from './graph.mjs';

// Shared by benchmarks, correctness validation, and CPU profiling.
export function createScenarios(config, filter = '.*') {
  const actions = createActions(config);
  // kind 'apply' times patch application instead of a producer; mark is
  // Mutative's option for class instances; mapSet needs Immer's MapSet plugin;
  // holes marks producers that leave or fill array holes.
  const scenario = (
    name,
    steps,
    createBase = createInitialState,
    { kind = 'producer', mark, mapSet = false, holes = false } = {}
  ) => ({
    name,
    steps,
    createBase,
    kind,
    mark,
    mapSet,
    holes,
    operations: steps.length,
    execute(reducer, base) {
      let state = base;
      for (const action of steps) state = reducer(state, action);
      return state;
    },
    executeWithPatches(reducer, base, consume) {
      let state = base;
      for (const action of steps) {
        const result = reducer(state, action);
        consume(result);
        state = result[0];
      }
      return state;
    },
  });
  const scenarios = Object.entries(actions).map(([name, action]) =>
    // The upstream filter(0) discarded everything. Exercise 50% retention.
    scenario(name, [action(name === 'filter' ? 0.5 : 0)])
  );
  scenarios.push(
    ...createAdditionalScenarios(config).map((entry) =>
      scenario(entry.name, entry.steps, entry.createBase, entry)
    )
  );
  for (const name of [
    'update',
    'update-high',
    'remove',
    'remove-high',
    'update-largeObject1',
    'update-largeObject2',
  ]) {
    scenarios.push(
      scenario(
        `${name}-reuse`,
        Array.from({ length: config.reuseStateIterations }, (_, i) =>
          actions[name](i)
        )
      )
    );
  }
  scenarios.push(
    scenario('mixed-sequence', [
      actions.add(1),
      actions.update(getValidId(config.arraySize)),
      actions['update-high'](2),
      actions['update-multiple'](3),
      actions.remove(getValidIndex(config.arraySize)),
    ]),
    scenario('rtkq-sequence', [
      ...Array.from({ length: config.rtkqCount }, (_, i) => rtkqPending(i)),
      ...Array.from({ length: config.rtkqCount }, (_, i) => rtkqResolved(i)),
    ]),
    ...createExtendedScenarios(config).map((entry) =>
      scenario(entry.name, entry.steps, entry.createBase, entry)
    ),
    scenario('push-and-insert', [pushAndInsert(0)]),
    scenario(
      'push-and-insert-reuse',
      Array.from({ length: config.reuseStateIterations }, (_, i) =>
        pushAndInsert(i)
      )
    )
  );
  const pattern = new RegExp(filter);
  const selected = scenarios.filter(({ name }) => pattern.test(name));
  if (!selected.length) throw new Error(`No scenarios match ${filter}`);
  return selected;
}

// The hand-written reducer never freezes or generates patches, and patch
// application scenarios produce no patches of their own. The patches of Immer
// and Mutative v1 put `undefined` where holes were, so with patches, only the
// candidate runs the scenarios that leave or fill holes.
export function supportsMode(scenario, library, autoFreeze, enablePatches) {
  if (scenario.kind === 'apply' && enablePatches) return false;
  if (scenario.holes && enablePatches && library !== 'mutative') return false;
  // Immer 11.2.14 copies a frozen array with spread, which turns its holes
  // into undefined entries. The sparse scenarios cannot compare that result
  // with the plain-JavaScript reference, so Immer runs them unfrozen only.
  if (scenario.holes && autoFreeze && library === 'immer') return false;
  return (
    library !== 'vanilla' ||
    (!autoFreeze && !enablePatches && scenario.kind !== 'apply')
  );
}

export function prepareScenario(config, name, autoFreeze) {
  // Each trial gets its own graph and payloads; freezing never leaks to another.
  const scenario = createScenarios(config).find((entry) => entry.name === name);
  if (!scenario) throw new Error(`Unknown scenario: ${name}`);
  const base = scenario.createBase(config);
  if (autoFreeze) {
    deepFreeze(base);
    deepFreeze(scenario.steps);
  }
  return { ...scenario, base };
}
