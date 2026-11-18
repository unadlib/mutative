/* eslint-disable @typescript-eslint/no-explicit-any */
import { apply, create } from '../src';

const rows = (length: number) =>
  Array.from({ length }, (_, id) => ({ id, value: 0 }));

// Each move runs natively through the draft's method and on the proxy path
// through the borrowed method.
const moves: Record<string, (list: any[], native: boolean) => void> = {
  shift: (list, native) =>
    native ? list.shift() : Array.prototype.shift.call(list),
  unshift: (list, native) =>
    native
      ? list.unshift({ id: -1, value: 0 })
      : Array.prototype.unshift.call(list, { id: -1, value: 0 }),
  splice: (list, native) =>
    native ? list.splice(2, 1) : Array.prototype.splice.call(list, 2, 1),
  reverse: (list, native) =>
    native ? list.reverse() : Array.prototype.reverse.call(list),
};

// A repeated element is drafted under its last original index.
const layouts: Record<string, () => { id: number; value: number }[]> = {
  'one repeated element': () => {
    const list = rows(40);
    list[30] = list[5];
    return list;
  },
  'two alternating elements': () => {
    const [a, b] = rows(2);
    return Array.from({ length: 40 }, (_, index) => (index % 2 ? b : a));
  },
  'two alternating elements, then unique ones': () => {
    const [a, b] = rows(2);
    return rows(60).map((item, index) =>
      index < 40 ? (index % 2 ? b : a) : item
    );
  },
};

describe.each(
  Object.keys(moves).flatMap((name) =>
    Object.keys(layouts).flatMap((layout) => [
      [name, layout, false],
      [name, layout, true],
    ])
  )
)(
  '%s of %s, then edits of moved elements, frozen: %s',
  (name, layout, frozen) => {
    test.each([1, 8, 9, 40])('%i edits', (edits) => {
      const list = layouts[layout as string]();
      const base = { list };
      if (frozen) {
        list.forEach((item) => Object.freeze(item));
        Object.freeze(list);
        Object.freeze(base);
      }
      const before = JSON.stringify(base);
      const run = (native: boolean) =>
        create(
          base,
          (draft) => {
            moves[name as string](draft.list, native);
            for (let index = 0; index < edits; index += 1) {
              draft.list[(index * 7) % draft.list.length].value += 1;
            }
          },
          { enablePatches: true, enableAutoFreeze: frozen as boolean }
        );
      const [state, patches, inversePatches] = run(true);
      const [expected] = run(false);
      expect(state).toEqual(expected);
      expect(apply(base, patches)).toEqual(state);
      expect(apply(state, inversePatches)).toEqual(base);
      expect(JSON.stringify(base)).toBe(before);
    });
  }
);

test('an edit after a move does not index the original array', () => {
  const base = { list: rows(1000) };
  const set = vi.spyOn(Map.prototype, 'set');
  try {
    const state = create(base, (draft) => {
      draft.list.shift();
      draft.list[0].value = 1;
    });
    expect(state.list[0]).toEqual({ id: 1, value: 1 });
    expect(set.mock.calls.length).toBeLessThan(100);
  } finally {
    set.mockRestore();
  }
});

test.each([
  ['shift', 501],
  ['unshift', 499],
  ['splice', 501],
])(
  'an element that %s moved is found where it came from, without a backward search',
  (name, id) => {
    const list = Object.freeze(rows(1000));
    const base = Object.freeze({ list });
    const lastIndexOf = vi.spyOn(Array.prototype, 'lastIndexOf');
    try {
      const state = create(base, (draft) => {
        moves[name](draft.list, true);
        draft.list[500].value = 1;
      });
      expect(state.list[500]).toEqual({ id, value: 1 });
      expect(lastIndexOf).not.toHaveBeenCalled();
    } finally {
      lastIndexOf.mockRestore();
    }
  }
);

test('a moved element repeated many times is not searched for once per copy', () => {
  const [a, b] = rows(2);
  const list = Array.from({ length: 1000 }, (_, index) => (index % 2 ? b : a));
  const base = { list };
  const indexOf = vi.spyOn(Array.prototype, 'indexOf');
  const lastIndexOf = vi.spyOn(Array.prototype, 'lastIndexOf');
  const searches = (spy: typeof indexOf | typeof lastIndexOf) =>
    spy.mock.contexts.filter((context) => context === list).length;
  try {
    const state = create(base, (draft) => {
      draft.list.shift();
      for (let index = 0; index < 8; index += 1) {
        draft.list[index].value = index + 1;
      }
    });
    expect(state.list.slice(0, 9).map((item) => item.value)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 0,
    ]);
    // Each of the eight reads searches forward 17 times one copy after
    // another, then about once per doubling of its step up to 1,000, instead
    // of once per later copy, up to 499 of them, then backward once.
    expect(searches(indexOf)).toBeLessThanOrEqual(8 * (17 + 11));
    expect(searches(lastIndexOf)).toBe(8);
  } finally {
    indexOf.mockRestore();
    lastIndexOf.mockRestore();
  }
});

test('a moved element repeated at the start is not searched for from the end', () => {
  const [a, b] = rows(2);
  const list = rows(1000).map((item, index) =>
    index < 100 ? (index % 2 ? b : a) : item
  );
  const base = { list };
  const lastIndexOf = vi.spyOn(Array.prototype, 'lastIndexOf');
  try {
    const state = create(base, (draft) => {
      draft.list.shift();
      for (let index = 0; index < 8; index += 1) {
        draft.list[index].value = index + 1;
      }
    });
    expect(state.list.slice(0, 9).map((item) => item.value)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 0,
    ]);
    // Each backward search starts within twice the length of the repeated
    // rows instead of at the end of the array.
    const starts = lastIndexOf.mock.calls
      .filter((_, call) => lastIndexOf.mock.contexts[call] === list)
      .map(([, from]) => from);
    expect(starts).toHaveLength(8);
    for (const from of starts) expect(from).toBeLessThan(200);
  } finally {
    lastIndexOf.mockRestore();
  }
});

// Counts the absent indices that walks over arrays test while `callback`
// runs: testing one reaches past Array.prototype to the object behind it.
const countProbes = (callback: () => void) => {
  const prototype = Object.getPrototypeOf(Array.prototype);
  let probes = 0;
  Object.setPrototypeOf(
    Array.prototype,
    new Proxy(prototype, {
      has(target, key) {
        probes += 1;
        return Reflect.has(target, key);
      },
    })
  );
  try {
    callback();
  } finally {
    Object.setPrototypeOf(Array.prototype, prototype);
  }
  return probes;
};

test.each(Object.keys(moves))(
  '%s after reads at the end of a long array does not test each index before them',
  (name) => {
    const base = { list: rows(5000) };
    let state: any;
    const probes = countProbes(() => {
      state = create(base, (draft) => {
        const [a, b] = [draft.list[4998], draft.list[4999]];
        for (let count = 0; count < 10; count += 1) {
          moves[name](draft.list, true);
        }
        a.value = 1;
        b.value = 2;
      });
    });
    expect(state.list.slice(-2)).toEqual([
      { id: 4998, value: 1 },
      { id: 4999, value: 2 },
    ]);
    expect(probes).toBe(0);
  }
);

test.each([false, true])(
  'drafts read across a long array move along with its elements as on the proxy path, frozen: %s',
  (frozen) => {
    const list = rows(3000);
    const base = { list };
    if (frozen) {
      list.forEach((item) => Object.freeze(item));
      Object.freeze(list);
      Object.freeze(base);
    }
    const run = (native: boolean) =>
      create(
        base,
        (draft) => {
          // The first draft is kept inline; the others are registered by
          // index, as far apart as the array is long.
          const read = [0, 1, 1500, 2998, 2999].map(
            (index) => draft.list[index]
          );
          moves.shift(draft.list, native);
          read[1].value = 1;
          moves.unshift(draft.list, native);
          moves.splice(draft.list, native);
          read[2].value = 2;
          moves.reverse(draft.list, native);
          read[3].value = 3;
          moves.splice(draft.list, native);
          read[4].value = 4;
          draft.list[1].value += 10;
          draft.list[3].value = 5;
        },
        { enablePatches: true, enableAutoFreeze: frozen }
      );
    const [state, patches, inversePatches] = run(true);
    const [expected] = run(false);
    expect(state).toEqual(expected);
    expect(apply(base, patches)).toEqual(state);
    expect(apply(state, inversePatches)).toEqual(base);
  }
);

test.each([false, true])(
  'moving index zero keeps its draft separate from the "-0" property, patches: %s',
  (patches) => {
    const extra = { id: -1, value: 0 };
    const base = Object.assign(rows(1025), { '-0': extra });
    const update = (draft: typeof base) => {
      expect(draft[1].id).toBe(1);
      const first = draft[0];
      expect(draft[1024].id).toBe(1024);
      // The initial shallow copy contains the indexed elements.
      draft['-0'] = extra;
      expect(draft['-0'].id).toBe(-1);
      draft.unshift(extra);
      draft.unshift(extra);
      first.value = 42;
    };
    const next = patches
      ? create(base, update, { enablePatches: true })[0]
      : create(base, update);
    expect(next[2]).toEqual({ id: 0, value: 42 });
    expect(next['-0']).toBe(extra);
    expect(base[0].value).toBe(0);
  }
);

test('an assignment to "-0" does not mark the moved element zero as assigned', () => {
  const extra = { id: -1, value: 0 };
  const base = Object.assign(rows(2), { '-0': extra });
  const next = create(base, (draft) => {
    draft['-0'] = { id: -2, value: 0 };
    draft.unshift(extra);
    draft[1].value = 42;
  });
  expect(base[0].value).toBe(0);
  expect(next[1]).toEqual({ id: 0, value: 42 });
  expect(next['-0'].id).toBe(-2);
});

test('moving a drafted row ignores a replaced iterator on the internal key list', () => {
  const base = rows(1500);
  const next = create(base, (draft) => {
    expect(draft[1].id).toBe(1);
    const last = draft[1499];
    const iterate = Array.prototype[Symbol.iterator];
    Reflect.set(Array.prototype, Symbol.iterator, function (this: unknown[]) {
      const isKeyList =
        this.length === 1 && (this[0] === '1499' || this[0] === 1499);
      return iterate.call(isKeyList ? [] : this);
    });
    try {
      draft.unshift({ id: -1, value: 0 });
    } finally {
      Reflect.set(Array.prototype, Symbol.iterator, iterate);
    }
    last.value = 42;
  });
  expect(next[1500]).toEqual({ id: 1499, value: 42 });
  expect(base[1499].value).toBe(0);
});

test('moves after reading every row do not enumerate the dense registry', () => {
  const base: ({ id: number; value: number } | number)[] = rows(3000);
  let enumeratedKeys = 0;
  const next = create(base, (draft) => {
    draft.forEach(() => {});
    const keys = Object.keys;
    const spy = vi.spyOn(Object, 'keys').mockImplementation((object) => {
      const result = keys(object);
      if (Array.isArray(object)) enumeratedKeys += result.length;
      return result;
    });
    try {
      for (let i = 0; i < 4; i += 1) {
        draft.splice(-1, 1, i);
      }
      draft.reverse();
      draft.reverse();
    } finally {
      spy.mockRestore();
    }
  });
  expect(next[0]).toBe(base[0]);
  expect(next[2999]).toBe(3);
  expect(enumeratedKeys).toBe(0);
});

test('rereading a replaced row and removing the inline child keeps each surviving draft at its index', () => {
  const base = rows(2048);
  const [next, patches, inverse] = create(
    base,
    (draft) => {
      expect(draft[0].id).toBe(0);
      const old = draft[1800];
      draft[1800] = base[1800];
      const current = draft[1800];
      const near = draft[2];
      draft.shift();
      draft.reverse();
      old.value = -1;
      current.value = 42;
      near.value = 7;
    },
    { enablePatches: true }
  );
  expect(next[247]).toEqual({ id: 1800, value: 42 });
  expect(next[2045]).toEqual({ id: 2, value: 7 });
  expect(next[246]).toBe(base[1801]);
  expect(apply(base, patches)).toEqual(next);
  expect(apply(next, inverse)).toEqual(base);
});

test('small splices preserve held rows across a later move and return the removed drafts', () => {
  const base = rows(1500);
  const [next, patches, inverse] = create(
    base,
    (draft) => {
      draft.forEach(() => {});
      const first = draft[0];
      const middle = draft[750];
      const last = draft[1499];
      expect(draft.splice(-1, 1)[0]).toBe(last);
      expect(draft.splice(750, 1, { id: -1, value: 1 })[0]).toBe(middle);
      draft.splice(draft.length, 0, middle);
      draft.reverse();
      first.value = 2;
      middle.value = 3;
      last.value = 4;
    },
    { enablePatches: true }
  );
  expect(next[0]).toEqual({ id: 750, value: 3 });
  expect(next[749]).toEqual({ id: -1, value: 1 });
  expect(next[1499]).toEqual({ id: 0, value: 2 });
  expect(base[1499].value).toBe(0);
  expect(apply(base, patches)).toEqual(next);
  expect(apply(next, inverse)).toEqual(base);
});
