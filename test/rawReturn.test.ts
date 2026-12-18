/* eslint-disable symbol-description */
/* eslint-disable object-shorthand */
/* eslint-disable @typescript-eslint/no-empty-function */
/* eslint-disable no-unused-expressions */
/* eslint-disable arrow-body-style */
/* eslint-disable no-self-assign */
/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/ban-ts-comment */
import { create, isDraft, rawReturn } from '../src';

afterEach(() => {
  vi.clearAllMocks();
});

test('base', () => {
  const base = 3 as number | null;
  expect(create(base, () => 4)).toBe(4);
  expect(create(base, () => null)).toBe(null);
  expect(create(base, () => undefined)).toBe(3);
  expect(create(base, () => {})).toBe(3);
  expect(create(base, () => rawReturn(undefined))).toBe(undefined);

  expect(create({}, () => undefined)).toEqual({});
  expect(create({}, () => rawReturn(undefined))).toBe(undefined);
  expect(create(3, () => rawReturn(undefined))).toBe(undefined);

  expect(create(() => undefined)({})).toEqual({});
  expect(create(() => rawReturn(undefined))({})).toBe(undefined);
  expect(create(() => rawReturn(undefined))(3)).toBe(undefined);
});

test('base enableAutoFreeze: true', () => {
  create(
    { a: { b: 1 } },
    (draft) => {
      return {
        a: draft.a,
      };
    },
    { enableAutoFreeze: true }
  );
});

test('base enableAutoFreeze: true - with rawReturn()', () => {
  expect(() => {
    create(
      { a: { b: 1 } },
      (draft) => {
        return rawReturn({
          a: draft.a,
        });
      },
      { enableAutoFreeze: true }
    );
  }).toThrow();
});

describe.each([{ useRawReturn: true }, { useRawReturn: false }])(
  'check Primitive type $useRawReturn',
  ({ useRawReturn }) => {
    test(`useRawReturn ${useRawReturn}: check Primitive type with returning`, () => {
      [
        -1,
        1,
        0,
        NaN,
        BigInt(1),
        Infinity,
        '',
        'test',
        null,
        true,
        false,
        Symbol('foo'),
      ].forEach((value: any) => {
        expect(
          create(value, () => {
            return useRawReturn ? rawReturn(undefined) : '';
          })
        ).toBe(useRawReturn ? undefined : '');
      });
    });

    test(`useRawReturn ${useRawReturn}: check Primitive type with returning and patches`, () => {
      [
        -1,
        1,
        0,
        NaN,
        BigInt(1),
        Infinity,
        '',
        'test',
        null,
        true,
        false,
        undefined,
        Symbol('foo'),
      ].forEach((value: any) => {
        expect(
          create(
            value,
            () => {
              return useRawReturn ? rawReturn(undefined) : '';
            },
            {
              enablePatches: true,
            }
          )
        ).toEqual([
          useRawReturn ? undefined : '',
          [{ op: 'replace', path: [], value: useRawReturn ? undefined : '' }],
          [{ op: 'replace', path: [], value: value }],
        ]);
      });
    });

    test(`useRawReturn ${useRawReturn}: check Primitive type with returning, patches and freeze`, () => {
      [
        -1,
        1,
        0,
        NaN,
        BigInt(1),
        Infinity,
        '',
        'test',
        null,
        true,
        false,
        undefined,
        Symbol('foo'),
      ].forEach((value: any) => {
        expect(
          create(
            value,
            () => {
              return useRawReturn ? rawReturn(undefined) : '';
            },
            {
              enableAutoFreeze: true,
              enablePatches: true,
            }
          )
        ).toEqual([
          useRawReturn ? undefined : '',
          [{ op: 'replace', path: [], value: useRawReturn ? undefined : '' }],
          [{ op: 'replace', path: [], value: value }],
        ]);
      });
    });

    test(`useRawReturn ${useRawReturn}: check Primitive type with returning, patches, freeze and async`, async () => {
      for (const value of [
        -1,
        1,
        0,
        NaN,
        BigInt(1),
        Infinity,
        '',
        'test',
        null,
        true,
        false,
        undefined,
        Symbol('foo'),
      ]) {
        await expect(
          await create(
            value,
            async () => {
              return useRawReturn ? rawReturn(undefined) : '';
            },
            {
              enableAutoFreeze: true,
              enablePatches: true,
            }
          )
        ).toEqual([
          useRawReturn ? undefined : '',
          [{ op: 'replace', path: [], value: useRawReturn ? undefined : '' }],
          [{ op: 'replace', path: [], value: value }],
        ]);
      }
    });
  }
);

test('error args', () => {
  expect(() =>
    // @ts-expect-error
    create(3, () => rawReturn(undefined, undefined))
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: rawReturn() must be called with one argument.]`
  );

  expect(() =>
    // @ts-expect-error
    create({}, () => rawReturn())
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: rawReturn() must be called with a value.]`
  );

  const logSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

  [
    -1,
    1,
    0,
    NaN,
    BigInt(1),
    Infinity,
    '',
    'test',
    null,
    false,
    true,
    Symbol('foo'),
  ].forEach((value: any) => {
    create({}, () => rawReturn(value));
    expect(logSpy).toHaveBeenCalledWith(
      'rawReturn() must be called with an object(including plain object, arrays, Set, Map, etc.) or `undefined`, other types do not need to be returned via rawReturn().'
    );
    logSpy.mockClear();
  });

  logSpy.mockReset();
});

test('check warning rawReturn() in strict mode', () => {
  class Foo {
    a?: any;
  }
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  [
    (draft: any) => {
      return rawReturn({
        a: draft.a,
      });
    },
    (draft: any) => {
      return rawReturn([draft.a]);
    },
    (draft: any) => {
      return rawReturn(
        new Map([
          [
            1,
            {
              a: draft.a,
            },
          ],
        ])
      );
    },
    (draft: any) => {
      return rawReturn(
        new Set([
          1,
          {
            a: draft.a,
          },
        ])
      );
    },
    (draft: any) => {
      const foo = new Foo();
      foo.a = draft.a;
      return rawReturn(foo);
    },
  ].forEach((callback: any) => {
    create({ a: { b: 1 } }, callback, {
      strict: true,
    });
    expect(warnSpy).toHaveBeenCalledWith(
      `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
    );
    warnSpy.mockClear();
  });
  warnSpy.mockReset();
});

test('rawReturn() values without drafts do not warn in strict mode', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: { b: 1 } };
  [
    () => rawReturn({ a: { b: 2 } }),
    () => rawReturn([baseState.a]),
    () => rawReturn(new Map([[1, baseState.a]])),
    () => rawReturn(new Set([1, baseState.a])),
    () => rawReturn(undefined),
  ].forEach((callback: any) => {
    create(baseState, callback, { strict: true });
  });
  expect(warn).not.toHaveBeenCalled();
  // A primitive gets only the warning of rawReturn() itself.
  create(baseState, () => rawReturn(1 as any), { strict: true });
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledWith(
    'rawReturn() must be called with an object(including plain object, arrays, Set, Map, etc.) or `undefined`, other types do not need to be returned via rawReturn().'
  );
  warn.mockRestore();
});

test('a draft returned with rawReturn() in strict mode gives its value', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: { b: 1 }, c: { d: 1 } };
  const recipe: any = (draft: typeof baseState) => rawReturn(draft.c);
  const state: any = create(baseState, recipe, { strict: true });
  expect(isDraft(state)).toBe(false);
  expect(state).toBe(baseState.c);
  expect(state.d).toBe(1);
  const root: any = (draft: typeof baseState) => rawReturn(draft);
  expect(create(baseState, root, { strict: true })).toBe(baseState);
  expect(warn).toHaveBeenCalledWith(
    `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
  );
  warn.mockRestore();
});

test('an unchanged child draft returned after reading a value with a copy function gives its value', () => {
  class Stamp {
    constructor(public value: number) {}
  }
  const mark = (value: unknown) =>
    value instanceof Stamp ? () => new Stamp(value.value) : undefined;
  const baseState = { stamp: new Stamp(1), a: { x: 1 }, other: { x: 1 } };
  const recipe: any = (draft: typeof baseState) => {
    expect(draft.stamp.value).toBe(1);
    return draft.other;
  };
  expect(create(baseState, recipe, { mark })).toBe(baseState.other);
  // Reading a copy-on-read value behaves consistently for plain returns too.
  const plain: any = (draft: typeof baseState) => {
    expect(draft.stamp.value).toBe(1);
    return rawReturn({ x: 2 });
  };
  expect(create(baseState, plain, { mark })).toEqual({ x: 2 });
  // An explicit mutation elsewhere still fails with MutateAndReturn.
  expect(() =>
    create(
      baseState,
      (draft: typeof baseState) => {
        expect(draft.stamp.value).toBe(1);
        draft.a.x = 2;
        return draft.other as any;
      },
      { mark }
    )
  ).toThrow(
    'Either the value is returned as a new non-draft value, or only the draft is modified without returning any value.'
  );
});

test('mutating an inner draft and returning an outer draft throws MutateAndReturn', () => {
  expect(() =>
    create({ outer: 1 }, (outer) => {
      create({ inner: 1 }, (inner) => {
        inner.inner = 2;
        return outer as any;
      });
    })
  ).toThrow(
    'Either the value is returned as a new non-draft value, or only the draft is modified without returning any value.'
  );
});

test('rawReturn() outside strict mode returns a revoked or rejecting proxy untouched', () => {
  const { proxy: revoked, revoke } = Proxy.revocable({}, {});
  revoke();
  expect(create({ a: 1 }, () => rawReturn(revoked as any))).toBe(revoked);

  const rejecting = new Proxy(
    {},
    {
      get() {
        throw new Error('rejected');
      },
    }
  );
  expect(create({ a: 1 }, () => rawReturn(rejecting as any))).toBe(rejecting);
});

test('returning a deep shared DAG replaces drafts without exponential traversal', () => {
  const base = { leaf: { value: 1 } };
  let searches = 0;
  const next: any = create(base, (draft) => {
    let node: any = {
      ref: draft.leaf,
      get searches() {
        searches += 1;
        return searches;
      },
    };
    for (let i = 0; i < 24; i += 1) {
      node = { left: node, right: node };
    }
    return node;
  });
  // Each of the 2^24 paths to the bottom object would search it again.
  expect(searches).toBeLessThan(2 ** 16);
  let cursor = next;
  for (let i = 0; i < 24; i += 1) {
    cursor = cursor.left;
  }
  expect(isDraft(cursor.ref)).toBe(false);
  expect(cursor.ref).toBe(base.leaf);
});

test('two different branches sharing descendants are searched in linear time', () => {
  let reads = 0;
  const base = { item: {} };
  const next: any = create(base, (draft) => {
    let a: any = {
      get count() {
        return ++reads;
      },
      ref: draft.item,
    };
    let b: any = { ref: draft.item };
    for (let i = 0; i < 20; ++i) {
      [a, b] = [
        { left: a, right: b },
        { left: b, right: a },
      ];
    }
    return { item: draft.item, a, b };
  });
  expect(reads).toBeLessThanOrEqual(2);
  expect(next.item).toBe(base.item);
  let a = next.a;
  let b = next.b;
  for (let i = 0; i < 20; ++i) {
    expect(a.left).toBe(b.right);
    expect(a.right).toBe(b.left);
    a = a.left;
    b = b.left;
  }
  expect(a.ref).toBe(base.item);
  expect(b.ref).toBe(base.item);
});

test('a repeated leaf is searched once while every draft reference is replaced', () => {
  const base = { value: { n: 1 } };
  let reads = 0;
  const leaf = {
    get n() {
      return ++reads;
    },
  };
  const next: any = create(base, (draft) => ({
    value: draft.value,
    again: draft.value,
    rows: Array(100_000).fill(leaf),
  }));
  expect(next.value).toBe(base.value);
  expect(next.again).toBe(base.value);
  expect(reads).toBe(1);
});

test('an unchanged child draft returned from an unchanged draft gives its value', () => {
  const baseState = { a: { b: 1 }, c: { d: 1 } };
  const recipe: any = (draft: typeof baseState) => {
    expect(draft.a.b).toBe(1);
    return draft.c;
  };
  expect(create(baseState, recipe)).toBe(baseState.c);
});

test('a returned Set is rebuilt once for the drafts it holds', () => {
  const baseState = { a: { v: 1 }, b: { v: 2 }, c: { v: 3 } };
  let reads = 0;
  const counted = {
    get value() {
      reads += 1;
      return 1;
    },
  };
  const recipe: any = (draft: typeof baseState) =>
    new Set<any>([draft.a, counted, draft.b, draft.c]);
  const state: Set<any> = create(baseState, recipe) as any;
  expect(reads).toBe(1);
  const items = [...state];
  expect(items).toHaveLength(4);
  expect(items[0]).toBe(baseState.a);
  expect(items[1]).toBe(counted);
  expect(items[2]).toBe(baseState.b);
  expect(items[3]).toBe(baseState.c);
});

test('return parent draft', () => {
  expect(
    create({ a: 1 }, (draft) => {
      const _draft = create({}, () => draft) as any;
      _draft.a = 2;
      return _draft;
    })
  ).toEqual({ a: 2 });
});

test('mix more type draft with rawReturn() and enable strict mode', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  [
    (draft: any) => ({
      a: {
        b: draft.a,
      },
    }),
    (draft: any) => [{ c: draft.a }],
    (draft: any) => new Map([[1, draft.a]]),
    (draft: any) => new Set([1, draft.a]),
  ].forEach((callback: any) => {
    warn.mockClear();
    expect(() => {
      let data: any = create(
        { a: { b: 1 } },
        (draft: any) => {
          return rawReturn(callback(draft));
        },
        {
          strict: true,
        }
      );
      if (data instanceof Set || data instanceof Map) {
        data = Array.from(data);
      }
      JSON.stringify(data);
    }).not.toThrow();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
    );
  });
  warn.mockRestore();
});

test('mix more type draft without rawReturn()', () => {
  [
    (draft: any) => ({
      a: {
        b: draft.a,
      },
    }),
    (draft: any) => [{ c: draft.a }],
    (draft: any) => new Map([[1, draft.a]]),
    (draft: any) => new Set([1, draft.a]),
  ].forEach((callback: any) => {
    expect(() => {
      let data: any = create({ a: { b: 1 } }, (draft: any) => {
        return callback(draft);
      });
      if (data instanceof Set || data instanceof Map) {
        data = Array.from(data);
      }
      JSON.stringify(data);
    }).not.toThrow();
  });
});

test('mix more type operated draft without rawReturn()', () => {
  [
    (draft: any) => ({
      a: {
        b: draft.a,
      },
    }),
    (draft: any) => [{ c: draft.a }],
    (draft: any) => new Map([[1, draft.a]]),
    (draft: any) => new Set([1, draft.a]),
  ].forEach((callback: any) => {
    expect(() => {
      create({ a: { b: 1 } }, (draft: any) => {
        draft.a.b += 1;
        return callback(draft);
      });
    }).toThrow(
      `Either the value is returned as a new non-draft value, or only the draft is modified without returning any value.`
    );
  });
});

test('mix more type draft with rawReturn()', () => {
  [
    (draft: any) =>
      rawReturn({
        a: {
          b: draft.a,
        },
      }),
    (draft: any) => rawReturn([{ c: draft.a }]),
    (draft: any) => rawReturn(new Map([[1, draft.a]])),
    (draft: any) => rawReturn(new Set([1, draft.a])),
  ].forEach((callback: any) => {
    expect(() =>
      expect(create({ a: { b: 1 } }, callback)).toEqual({})
    ).toThrow();
  });
});

test(`safe returning with non-enumerable or symbolic properties`, () => {
  const component = {};
  Object.defineProperty(component, 'state', {
    value: { x: 1 },
    enumerable: false,
    writable: true,
    configurable: true,
  });

  const state = {
    x: 2,
  };

  const key = Symbol();
  const state2: any = create(
    state,
    (draft) => {
      return Object.assign(component, {
        [key]: draft,
      }) as any;
    },
    {
      enableAutoFreeze: true,
    }
  );

  expect(Object.isFrozen(state2)).toBeTruthy();
  // Do not auto freeze non-enumerable or symbolic properties
  expect(Object.isFrozen(state2.state)).toBeFalsy();
  expect(Object.isFrozen(state2[key])).toBeFalsy();

  // @ts-expect-error
  expect(state2.state).toBe(component.state);
  expect(state2[key]).toBe(state);
});

test('works with interweaved Immer instances with disable Freeze', () => {
  const base = {};
  const result = create(base, (s1) => {
    const f = create(
      { s1 },
      (s2) => {
        s2.s1 = s2.s1;
      },
      {
        enableAutoFreeze: false,
      }
    );
    return f;
  });
  // @ts-expect-error
  expect(result.s1).toBe(base);
});

test('deep draft', () => {
  const state = create({ a: { b: { c: 1 } } }, (draft) => {
    draft.a.b.c;
    return {
      a: draft.a,
    };
  });
  expect(state).toEqual({ a: { b: { c: 1 } } });
});

test('case', () => {
  const baseState = { foo: 'bar' };
  const state = create(baseState as { foo: string } | undefined, () => {
    return rawReturn(undefined);
  });
  expect(state).toBe(undefined);
});

test('does not finalize upvalue drafts', () => {
  const baseState: {
    a: Record<string, any>;
    b: Record<string, any>;
    x?: any;
    c?: number;
  } = { a: {}, b: {} };
  create(baseState, (parent) => {
    expect(create({} as any, () => parent)).toBe(parent);
    parent.x; // Ensure proxy not revoked.
    expect(create({} as any, () => [parent])[0]).toBe(parent);
    parent.x; // Ensure proxy not revoked.
    expect(create({} as any, () => parent.a)).toBe(parent.a);
    parent.a.x; // Ensure proxy not revoked.
    // Modified parent test
    parent.c = 1;
    expect(create({} as any, () => [parent.b])[0]).toBe(parent.b);
    parent.b.x; // Ensure proxy not revoked.
  });
});

test('mixed draft', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: 1, b: { c: 1 } };
  const state = create(baseState, (draft) => {
    if (draft.b.c === 1) {
      return {
        ...draft,
        a: 2,
      };
    }
  });
  expect(state).toEqual({ a: 2, b: { c: 1 } });
  expect(isDraft(state.b)).toBeFalsy();
  expect(console.warn).toHaveBeenCalledTimes(0);
});

test('mixed draft with rawReturn()', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: 1, b: { c: 1 } };
  const state = create(baseState, (draft) => {
    if (draft.b.c === 1) {
      return rawReturn({
        ...draft,
        a: 2,
      });
    }
  });
  expect(() => {
    JSON.stringify(state);
  }).toThrow();
  expect(() => {
    isDraft(state.b);
  }).toThrow();
  expect(console.warn).toHaveBeenCalledTimes(0);
});

test('mixed draft with rawReturn() and strict mode', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: 1, b: { c: 1 } };
  const state = create(
    baseState,
    (draft) => {
      if (draft.b.c === 1) {
        return rawReturn({
          ...draft,
          a: 2,
        });
      }
    },
    {
      strict: true,
    }
  );
  expect(state).toEqual({ a: 2, b: { c: 1 } });
  expect(isDraft(state.b)).toBeFalsy();
  expect(console.warn).toHaveBeenCalledTimes(1);
  expect(console.warn).toHaveBeenCalledWith(
    `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
  );
  warn.mockRestore();
});

test('no mixed draft with strict mode', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const baseState = { a: 1, b: { c: 1 } };
  const state = create(
    baseState,
    (draft) => {
      if (draft.b.c === 1) {
        return {
          ...baseState,
          a: 2,
        };
      }
    },
    {
      strict: true,
    }
  );
  expect(state).toEqual({ a: 2, b: { c: 1 } });
  expect(isDraft(state.b)).toBeFalsy();
  expect(console.warn).toHaveBeenCalledTimes(1);
  expect(console.warn).toHaveBeenCalledWith(
    `The return value does not contain any draft, please use 'rawReturn()' to wrap the return value to improve performance.`
  );
});

test('returned frozen values are kept and drafts outside them are replaced', () => {
  let reads = 0;
  const payload = Object.freeze({
    get rows() {
      reads += 1;
      return [] as number[];
    },
  });
  const baseState = { a: { value: 1 }, payload, nested: { a: { value: 2 } } };
  const state = create(baseState, (draft) => ({
    a: draft.a,
    payload,
    nested: { a: draft.a },
  }));
  expect(state.payload).toBe(payload);
  expect(state.a).toBe(baseState.a);
  expect(state.nested.a).toBe(baseState.a);
  expect(isDraft(state.nested.a)).toBeFalsy();
  // Development builds search frozen values too, to report drafts in them.
  expect(reads).toBe(1);
});

test('a frozen cycle in a returned value does not prevent resolving sibling drafts', () => {
  const payload: Record<string, unknown> = {};
  payload.self = payload;
  Object.freeze(payload);
  const base = { payload, item: { value: 1 } };
  const state = create(base, (draft) => ({ payload, item: draft.item }), {
    enableAutoFreeze: true,
  });
  expect(state.payload).toBe(payload);
  expect(state.item).toBe(base.item);
});

test('development still detects a draft after a cycle below a frozen return value', () => {
  expect(() =>
    create(
      { item: {} },
      (draft) => {
        const child: Record<string, unknown> = {};
        child.self = child;
        child.item = draft.item;
        return Object.freeze({ item: child });
      },
      { enableAutoFreeze: true }
    )
  ).toThrow(/holds a draft in a frozen object or in a value it holds/);
});

test('development builds fail on drafts that frozen returned values hold', () => {
  const message = /holds a draft in a frozen object or in a value it holds/;
  const baseState = { a: { value: 1 }, held: {} as Record<string, unknown> };
  const options = { enableAutoFreeze: true };
  // A draft in a frozen object.
  expect(() =>
    create(
      baseState,
      (draft) => ({ a: draft.a, held: Object.freeze({ a: draft.a }) }),
      options
    )
  ).toThrow(message);
  // A draft in an unfrozen object that a frozen object holds.
  const holdInFrozen = (draft: typeof baseState) => {
    const inner: Record<string, unknown> = {};
    const held = Object.freeze({ inner });
    inner.a = draft.a;
    return { a: draft.a, held };
  };
  expect(() => create(baseState, holdInFrozen, options)).toThrow(message);
  // A draft in a frozen Map, whose entries can still change.
  expect(() =>
    create(
      baseState,
      (draft) => {
        const registry = Object.freeze(new Map<string, unknown>());
        registry.set('a', draft.a);
        return { a: draft.a, held: { registry } };
      },
      options
    )
  ).toThrow(message);
  // Without auto-freeze, frozen objects are searched as before.
  const state = create(baseState, holdInFrozen);
  expect((state.held as any).inner.a).toBe(baseState.a);
});

test('development builds fail on drafts under a frozen returned value', () => {
  const message = /holds a draft in a frozen object or in a value it holds/;
  const baseState = { a: { value: 1 }, held: {} as Record<string, unknown> };
  const options = { enableAutoFreeze: true };
  // A draft in the frozen returned value itself.
  expect(() =>
    create(
      baseState,
      (draft) => Object.freeze({ a: draft.a, held: {} }),
      options
    )
  ).toThrow(message);
  // A draft in an unfrozen object that the frozen returned value holds.
  const holdUnderFrozenRoot = (draft: typeof baseState) =>
    Object.freeze({ a: baseState.a, held: { a: draft.a } });
  expect(() => create(baseState, holdUnderFrozenRoot, options)).toThrow(
    message
  );
  // Without auto-freeze, the returned value is searched as before.
  const state = create(baseState, holdUnderFrozenRoot);
  expect(state.held.a).toBe(baseState.a);
  expect(isDraft(state.held.a)).toBeFalsy();
});

test('rawReturn() in strict mode returns its value for a base that mark() makes mutable', () => {
  const base = { a: { b: 1 } };
  const value = { a: base.a };
  const state = create(base, () => rawReturn(value), {
    strict: true,
    mark: (target, { mutable }) => {
      if (target === base) return mutable;
    },
  });
  expect(state).toBe(value);
});
