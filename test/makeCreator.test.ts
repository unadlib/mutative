import { makeCreator } from '../src';

test('check makeCreator options', () => {
  [
    [],
    null,
    0,
    1,
    '',
    'str',
    true,
    false,
    new Map(),
    new Set(),
    Symbol(''),
    function () {
      //
    },
  ].forEach((arg) => {
    expect(() => {
      // @ts-expect-error
      makeCreator(arg);
    }).toThrow(`'options' should be an object.`);
  });
});

test('check enableAutoFreeze', () => {
  const create = makeCreator({
    enableAutoFreeze: true,
  });
  const baseState = { foo: { bar: 'str' }, arr: [] };
  const state = create(baseState, () => {
    //
  });
  expect(Object.isFrozen(state)).toBeTruthy();
});

test('check enableAutoFreeze - override', () => {
  const create = makeCreator({
    enableAutoFreeze: true,
  });
  const baseState = { foo: { bar: 'str' }, arr: [] };
  const state = create(
    baseState,
    () => {
      //
    },
    {
      enableAutoFreeze: false,
    }
  );
  expect(Object.isFrozen(state)).not.toBeTruthy();
});

test('check enablePatches', () => {
  const create = makeCreator({
    enablePatches: true,
  });
  const baseState = { foo: { bar: 'str' }, arr: [] };
  const state = create(baseState, () => {
    //
  });
  expect(Array.isArray(state)).toBeTruthy();
});

test('check enablePatches - override', () => {
  const create = makeCreator({
    enablePatches: true,
  });
  const baseState = { foo: { bar: 'str' }, arr: [] };
  const state = create(
    baseState,
    () => {
      //
    },
    {
      enablePatches: false,
    }
  );
  expect(Array.isArray(state)).not.toBeTruthy();
});

test('check strict', () => {
  const create = makeCreator({
    strict: true,
  });
  class C {
    x = 0;
  }
  const baseState = { foo: { bar: 'str' }, arr: [], c: new C() };
  expect(() => {
    create(baseState, (draft) => {
      draft.c.x = 1;
    });
  }).toThrow();
});

test('check strict - override', () => {
  const create = makeCreator({
    strict: true,
  });
  class C {
    x = 0;
  }
  const baseState = { foo: { bar: 'str' }, arr: [], c: new C() };
  expect(() => {
    create(
      baseState,
      (draft) => {
        draft.c.x = 1;
      },
      { strict: false }
    );
  }).not.toThrow();
});

test('check mark', () => {
  class C {
    x = 0;
  }
  const create = makeCreator({
    mark: (target, { immutable }) => {
      if (target instanceof C) {
        return immutable;
      }
    },
  });
  const baseState = { foo: { bar: 'str' }, arr: [], c: new C() };
  const state = create(baseState, (draft) => {
    draft.c.x = 1;
  });
  expect(state.c.x).toBe(1);
  expect(state.c).not.toBe(baseState.c);
});

test('check mark - override', () => {
  class C {
    x = 0;
  }
  const create = makeCreator({
    mark: (target, { immutable }) => {
      if (target instanceof C) {
        return immutable;
      }
    },
  });
  const baseState = { foo: { bar: 'str' }, arr: [], c: new C() };
  const state = create(
    baseState,
    (draft) => {
      draft.c.x = 1;
    },
    {
      mark: undefined,
    }
  );
  expect(state.c.x).toBe(1);
  expect(state.c).toBe(baseState.c);
});

test('makeCreator() uses the current defaults and lets each call override them', () => {
  const options = { enableAutoFreeze: false };
  const create = makeCreator(options);
  const base = { count: 0 };
  const increment = (draft: { count: number }) => {
    draft.count++;
  };
  const update = create(increment);

  expect(Object.isFrozen(update(base))).toBe(false);
  options.enableAutoFreeze = true;
  expect(Object.isFrozen(update(base))).toBe(true);
  const [state] = create(base, increment, { enablePatches: true });
  expect(Object.isFrozen(state)).toBe(true);
  expect(
    Object.isFrozen(create(base, increment, { enableAutoFreeze: false }))
  ).toBe(false);

  const [draft, finish] = create(base);
  options.enableAutoFreeze = false;
  draft.count++;
  expect(Object.isFrozen(finish())).toBe(true);
  expect(Object.isFrozen(create(base, increment))).toBe(false);
});

test('invalid options report a symbol at both creator and call sites', () => {
  const bad = Symbol('bad') as any;
  const message =
    "Invalid options: Symbol(bad), 'options' should be an object.";
  expect(() => makeCreator(bad)).toThrow(message);
  expect(() => makeCreator()({}, bad)).toThrow(message);
});
