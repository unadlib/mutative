import { create, isDraft } from '../src';

test('shift', () => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => ({ i })),
    o: { b: { c: 1 } },
  };
  const state = create(obj, (draft) => {
    const a = draft.a.shift()!;
    a.i++;
    draft.a.push(a);
    expect(isDraft(a)).toBeTruthy();
  });
  // !!! check draft proxy array leakage
  expect(obj.a[0] === state.a.slice(-1)[0]).toBe(false);
});

test('splice', () => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => ({ i })),
    o: { b: { c: 1 } },
  };
  const state = create(obj, (draft) => {
    const [a] = draft.a.splice(0, 1)!;
    a.i++;
    draft.a.push(a);
    expect(isDraft(a)).toBeTruthy();
  });
  // !!! check draft proxy array leakage
  expect(obj.a[0] === state.a.slice(-1)[0]).toBe(false);
});

test('shift with mark', () => {
  class Test {
    constructor(public i: number) {}
  }
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => new Test(i)),
    o: { b: { c: 1 } },
  };
  const state = create(
    obj,
    (draft) => {
      const a = draft.a.shift()!;
      a.i++;
      draft.a.push(a);
      expect(isDraft(a)).toBeTruthy();
    },
    {
      mark: (value) => (value instanceof Test ? 'immutable' : undefined),
    }
  );
  // !!! check draft proxy array leakage
  expect(obj.a[0] === state.a.slice(-1)[0]).toBe(false);
});

test('splice with mark', () => {
  class Test {
    constructor(public i: number) {}
  }
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => new Test(i)),
    o: { b: { c: 1 } },
  };
  const state = create(
    obj,
    (draft) => {
      const [a] = draft.a.splice(0, 1)!;
      a.i++;
      draft.a.push(a);
      expect(isDraft(a)).toBeTruthy();
    },
    {
      mark: (value) => (value instanceof Test ? 'immutable' : undefined),
    }
  );
  // !!! check draft proxy array leakage
  expect(obj.a[0] === state.a.slice(-1)[0]).toBe(false);
});

test.each(['shift', 'splice'] as const)('%s with custom copy', (method) => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => new Date(i)),
    o: { b: { c: 1 } },
  };
  const state = create(
    obj,
    (draft) => {
      // The first read gives the copy itself, the only object that the
      // methods of a Date work on; see the custom shallow copies of mark.
      draft.a[0].setMilliseconds(42);
      const a = method === 'shift' ? draft.a.shift()! : draft.a.splice(0, 1)[0];
      expect(isDraft(a)).toBeTruthy();
      draft.a.push(a);
    },
    {
      mark: (target) => {
        if (target instanceof Date) return () => new Date(target.getTime());
      },
    }
  );
  // !!! check draft proxy array leakage
  expect(obj.a[0] === state.a.slice(-1)[0]).toBe(false);
  expect(isDraft(state.a[19])).toBe(false);
  expect(state.a[19].getMilliseconds()).toBe(42);
  expect(state.a[0]).toEqual(obj.a[1]);
  expect(obj.a[0].getMilliseconds()).toBe(0);
});
