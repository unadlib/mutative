/* eslint-disable @typescript-eslint/no-explicit-any */
import { apply, create, current, isDraft } from '../src';

describe('draft fast paths keep the original semantics', () => {
  test('Map methods keep their receiver when extracted or passed as callbacks', () => {
    const base = new Map([[1, 'one']]);
    let read!: typeof base.get;
    const [next, patches, inverse] = create(
      base,
      (draft) => {
        const { get, has, set, entries } = draft;
        read = get;
        expect([1, 2].map(get)).toEqual(['one', undefined]);
        expect([1, 2].filter(has)).toEqual([1]);
        expect(set(2, 'two')).toBe(draft);
        expect(Array.from(entries())).toEqual([
          [1, 'one'],
          [2, 'two'],
        ]);
        // The extracted method should see the copy created after extraction.
        expect(get(2)).toBe('two');
      },
      { enablePatches: true, enableAutoFreeze: true }
    );
    expect(Array.from(base)).toEqual([[1, 'one']]);
    expect(Array.from(next)).toEqual([
      [1, 'one'],
      [2, 'two'],
    ]);
    expect(Array.from(apply(base, patches))).toEqual(Array.from(next));
    expect(Array.from(apply(next, inverse))).toEqual(Array.from(base));
    expect(() => read(2)).toThrow(TypeError);
  });

  test('Set callbacks edit only the draft they came from and expire with it', () => {
    const base = { a: new Set([0]), b: new Set([1]) };
    let insert!: (value: number) => Set<number>;
    const [next, patches, inverse] = create(
      base,
      (draft) => {
        const { add, has, values } = draft.a;
        insert = add;
        [1, 2].forEach(add);
        [1].forEach(draft.b.delete);
        expect([1, 2, 3].filter(has)).toEqual([1, 2]);
        expect(Array.from(values())).toEqual([0, 1, 2]);
      },
      { enablePatches: true }
    );
    expect(base.a).toEqual(new Set([0]));
    expect(base.b).toEqual(new Set([1]));
    expect(next.a).toEqual(new Set([0, 1, 2]));
    expect(next.b).toEqual(new Set());
    expect(apply(base, patches)).toEqual(next);
    expect(apply(next, inverse)).toEqual(base);
    expect(() => insert(3)).toThrow(TypeError);
  });

  test('inherited push on a proxied array writes to the draft', () => {
    // Reactive arrays can return a method bound to their backing store.
    const values = new Proxy([1], {
      get(target, key, receiver) {
        return key === 'push'
          ? target.push.bind(target)
          : Reflect.get(target, key, receiver);
      },
    });
    const base = { values };
    const [next, patches, inverse] = create(
      base,
      (draft) => {
        draft.values.push(2);
      },
      { enablePatches: true }
    );
    expect(values).toEqual([1]);
    expect(next.values).not.toBe(values);
    expect(next.values).toEqual([1, 2]);
    expect(patches).toEqual([{ op: 'add', path: ['values', 1], value: 2 }]);
    expect(inverse).toEqual([
      { op: 'replace', path: ['values', 'length'], value: 1 },
    ]);
    expect(apply(base, patches)).toEqual(next);
    expect(apply(next, inverse)).toEqual(base);
  });

  test('current() snapshots a plain Set that contains drafts', () => {
    let snapshot: any;
    create({ a: { child: { x: 1 } } }, (draft: any) => {
      draft.a.child.x = 2;
      draft.a.s = new Set([draft.a.child]);
      snapshot = current(draft.a);
    });
    const [item] = [...snapshot.s];
    expect(isDraft(item)).toBe(false);
    expect(item).toEqual({ x: 2 });
  });

  test('current() keeps a plain Set without drafts by identity', () => {
    const inner = new Set([{ q: 1 }]);
    let snapshot: any;
    create({ a: { t: 0 } } as any, (draft: any) => {
      draft.a.s = inner;
      draft.a.t = 1;
      snapshot = current(draft.a);
    });
    expect(snapshot.s).toBe(inner);
  });

  test('a draft referenced from a plain Set and assigned elsewhere generates patches', () => {
    const base: any = { a: { child: {} }, b: {} };
    const [state, patches, inversePatches] = create(
      base,
      (draft: any) => {
        const a = draft.a;
        a.s = new Set([a.child]);
        draft.b.a = a;
      },
      { enablePatches: true }
    );
    expect(state.b.a).toBe(state.a);
    expect(state.a.s.has(state.a.child)).toBe(true);
    expect(apply(base, patches)).toEqual(state);
    expect(apply(state, inversePatches)).toEqual(base);
  });

  test('array copies keep holes', () => {
    // eslint-disable-next-line no-sparse-arrays
    const state = create([, 1] as any[], (draft) => {
      draft[1] = 2;
    });
    expect(0 in state).toBe(false);
    expect(Object.keys(state)).toEqual(['1']);
    // eslint-disable-next-line no-sparse-arrays
    const frozen = create(Object.freeze([, 1]) as any[], (draft) => {
      draft[1] = 2;
    });
    expect(0 in frozen).toBe(false);
  });

  test('array copies ignore an own Symbol.iterator', () => {
    const base: any = [1, 2, 3];
    base[Symbol.iterator] = function* () {
      yield 9;
    };
    const state = create(base, (draft: any) => {
      draft[0] = 7;
    });
    expect(Array.from(Array.prototype.values.call(state))).toEqual([7, 2, 3]);
  });

  test('array copies preserve subclasses', () => {
    class List extends Array<number> {}
    const state = create(List.from([1, 2]), (draft) => {
      draft[0] = 7;
    });
    expect(state).toBeInstanceOf(List);
    expect([...state]).toEqual([7, 2]);
    const frozen = create(Object.freeze(List.from([1, 2])), (draft) => {
      draft[0] = 7;
    });
    expect(frozen).toBeInstanceOf(List);
  });

  test('array copies keep the elements of an array that concat would not spread', () => {
    const base: any = [1, 2];
    base[Symbol.isConcatSpreadable] = false;
    const state = create(base, (draft: any) => {
      draft[0] = 9;
      draft.push(3);
    });
    expect(Array.from(state)).toStrictEqual([9, 2, 3]);
    expect(Array.from(base)).toStrictEqual([1, 2]);
    class Single extends Array<number> {
      get [Symbol.isConcatSpreadable]() {
        return false;
      }
    }
    const list = create(Single.from([1, 2]), (draft) => {
      draft[1] = 5;
    });
    expect(list).toBeInstanceOf(Single);
    expect(Array.from(list)).toStrictEqual([1, 5]);
    const frozen: any = [1, 2];
    frozen[Symbol.isConcatSpreadable] = false;
    Object.freeze(frozen);
    const next = create(
      frozen,
      (draft: any) => {
        draft[0] = 9;
      },
      { enableAutoFreeze: true }
    );
    expect(Array.from(next)).toStrictEqual([9, 2]);
  });

  test('reading a copied plain value does not re-invoke the original getter', () => {
    let calls = 0;
    const base = {
      other: 1,
      get g() {
        calls += 1;
        return 'v';
      },
    };
    create(base, (draft) => {
      draft.other = 2;
      expect(draft.g).toBe('v');
      expect(draft.g).toBe('v');
      expect(draft.g).toBe('v');
    });
    expect(calls).toBe(1);
    let reads = 0;
    const throwing = {
      other: 1,
      get g() {
        reads += 1;
        if (reads > 1) throw new Error('second read');
        return 'v';
      },
    };
    expect(
      create(throwing, (draft) => {
        draft.other = 2;
        expect(draft.g).toBe('v');
      }).other
    ).toBe(2);
  });

  test('accessors returning non-draftable objects are read once', () => {
    for (const make of [() => new Date(0), () => /x/]) {
      let reads = 0;
      const base = {
        count: 0,
        get value() {
          reads += 1;
          if (reads > 1) throw new Error('second read');
          return make();
        },
      };
      const next = create(base, (draft) => {
        draft.count = 1;
        expect(draft.value).toEqual(make());
      });
      expect(next.count).toBe(1);
      expect(reads).toBe(1);
    }
  });

  test('a fresh object from an accessor is not drafted on first access', () => {
    const base = {
      get item() {
        return { x: 1 };
      },
    };
    const next = create(base, (draft: any) => {
      draft.item.x = 2;
    });
    expect(next).toBe(base);
  });

  test('child draft cache follows the current value', () => {
    const base = { a: { v: 1 }, b: { v: 2 }, [Symbol.for('s')]: { v: 3 } };
    const next = create(base, (draft: any) => {
      const a = draft.a;
      expect(draft.a).toBe(a);
      // assigning the original back re-drafts on the next read
      draft.a = base.a;
      const again = draft.a;
      expect(again).not.toBe(a);
      expect(isDraft(again)).toBe(true);
      again.v = 10;
      // a child moved to another key is still a draft there
      draft.b = draft.a;
      expect(draft.b).toBe(draft.a);
      // symbol keys are cached too
      const s = draft[Symbol.for('s')];
      expect(draft[Symbol.for('s')]).toBe(s);
      s.v = 30;
      delete draft.b;
      expect(draft.b).toBeUndefined();
    });
    expect(next).toEqual({ a: { v: 10 }, [Symbol.for('s')]: { v: 30 } });
    expect(base.a).toEqual({ v: 1 });
  });

  test('a moved first child stays valid when its key is drafted again', () => {
    const base = { a: { v: 1 }, b: { v: 2 } };
    const next = create(base, (draft: any) => {
      const a = draft.a;
      draft.b = a;
      draft.a = base.a;
      const again = draft.a;
      expect(again).not.toBe(a);
      expect(isDraft(again)).toBe(true);
      expect(draft.b).toBe(a);
      again.v = 10;
      a.v = 20;
    });
    expect(next).toEqual({ a: { v: 10 }, b: { v: 20 } });
    expect(base).toEqual({ a: { v: 1 }, b: { v: 2 } });
  });

  test('array child draft cache survives reverse()', () => {
    const base = { arr: [{ v: 0 }, { v: 1 }, { v: 2 }] };
    const [next, patches, inversePatches] = create(
      base,
      (draft) => {
        const first = draft.arr[0];
        draft.arr.reverse();
        expect(draft.arr[2]).toBe(first);
        draft.arr[2].v = 9;
        draft.arr[0].v = 8;
      },
      { enablePatches: true }
    );
    expect(next.arr).toEqual([{ v: 8 }, { v: 1 }, { v: 9 }]);
    expect(base.arr).toEqual([{ v: 0 }, { v: 1 }, { v: 2 }]);
    expect(apply(base, patches)).toEqual(next);
    expect(apply(next, inversePatches)).toEqual(base);
  });

  test('a Set of array drafts can be iterated twice', () => {
    const base = { s: new Set([[1, 2], [3]]) };
    const next = create(base, (draft) => {
      for (const arr of draft.s) arr.push(0);
      let total = 0;
      for (const arr of draft.s) total += arr.length;
      expect(total).toBe(5);
    });
    expect([...next.s]).toEqual([
      [1, 2, 0],
      [3, 0],
    ]);
    expect([...base.s]).toEqual([[1, 2], [3]]);
  });

  test('wide object copies keep an own __proto__ key as a data property', () => {
    const base = JSON.parse('{"__proto__":{"polluted":1},"k":1}');
    for (let index = 0; index < 200; index += 1) base[`p${index}`] = index;
    const state = create(base, (draft: any) => {
      draft.k = 2;
    });
    expect(Object.getPrototypeOf(state)).toBe(Object.prototype);
    expect((state as any).polluted).toBeUndefined();
    const descriptor = Object.getOwnPropertyDescriptor(state, '__proto__');
    expect(descriptor && 'value' in descriptor).toBe(true);
  });
  test('wide object copies keep own enumerable symbols like a spread', () => {
    const visible = Symbol('visible');
    const hidden = Symbol('hidden');
    const base: any = { k: 1, [visible]: 'shown' };
    Object.defineProperty(base, hidden, { value: 'hidden', enumerable: false });
    for (let index = 0; index < 200; index += 1) base[`p${index}`] = index;
    const state: any = create(base, (draft: any) => {
      draft.k = 2;
    });
    expect(state.k).toBe(2);
    expect(state[visible]).toBe('shown');
    expect(Object.getOwnPropertySymbols(state)).toStrictEqual(
      Object.getOwnPropertySymbols({ ...base })
    );
    expect(Object.keys(state)).toStrictEqual(Object.keys(base));
  });

  test('marked instances keep writable properties that are not enumerable', () => {
    class Model {
      value = 1;
    }
    const base = new Model();
    Object.defineProperty(base, 'hidden', {
      value: 'kept',
      writable: true,
      enumerable: false,
      configurable: true,
    });
    const state: any = create(
      base,
      (draft) => {
        draft.value = 2;
      },
      {
        mark: (target, { immutable }) =>
          target instanceof Model ? immutable : undefined,
      }
    );
    expect(state).not.toBe(base);
    expect(state).toBeInstanceOf(Model);
    expect(state.value).toBe(2);
    expect(Object.getOwnPropertyDescriptor(state, 'hidden')).toStrictEqual({
      value: 'kept',
      writable: true,
      enumerable: false,
      configurable: true,
    });
  });

  test.each(['x', 'notAnArrayIndexKey'])(
    'arrays reject the non-index key %s at any length',
    (key) => {
      expect(() =>
        create({ list: [1] }, (draft: any) => {
          draft.list[key] = 1;
        })
      ).toThrow(
        "Only supports setting array indices and the 'length' property."
      );
    }
  );

  test('an unmodified draft added to a container created later is patched as its original', () => {
    const base = { a: { x: { v: 1 } }, b: [] as { v: number }[] };
    const [state, patches, inverse] = create(
      base,
      (draft) => {
        const x = draft.a.x;
        draft.b.push(x);
      },
      { enablePatches: true }
    );
    expect(state.b[0]).toBe(base.a.x);
    expect(patches).toStrictEqual([
      { op: 'add', path: ['b', 0], value: { v: 1 } },
    ]);
    expect(patches[0].value).toBe(base.a.x);
    expect(isDraft(patches[0].value)).toBe(false);
    expect(apply(base, patches)).toStrictEqual(state);
    expect(apply(state, inverse)).toStrictEqual(base);
  });

  test.each([false, true])(
    'copying marked own fields bypasses inherited setters and read-only properties (frozen %s)',
    (frozen) => {
      let reads = 0;
      class Model {
        set name(_value: string) {
          throw new Error('setter called');
        }
        get id() {
          throw new Error('prototype getter called');
        }
        count = 0;
      }
      const base = new Model();
      for (const key of ['name', 'id', '__proto__']) {
        Object.defineProperty(base, key, {
          value: key,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      Object.defineProperty(base, 'hidden', {
        get() {
          return ++reads;
        },
      });
      if (frozen) Object.freeze(base);
      const next = create(
        base,
        (draft) => {
          draft.name = 'Ada';
          draft.count++;
        },
        {
          mark: (value, { immutable }) =>
            value instanceof Model ? immutable : undefined,
        }
      );
      expect(next).toBeInstanceOf(Model);
      expect(next.name).toBe('Ada');
      expect(base.name).toBe('name');
      expect(next.id).toBe('id');
      expect(Object.getOwnPropertyDescriptor(next, '__proto__')?.value).toBe(
        '__proto__'
      );
      expect(Object.getOwnPropertyDescriptor(next, 'hidden')).toEqual({
        value: 1,
        writable: true,
        configurable: true,
        enumerable: false,
      });
      expect(reads).toBe(1);
    }
  );

  test('frozen and wide marked instances keep descriptors, prototype setters and symbols', () => {
    let setterCalls = 0;
    const sym = Symbol('tag');
    class WideModel {
      [key: string]: any;
      set a(_v: number) {
        setterCalls += 1;
      }
      set shadowed(_v: number) {
        setterCalls += 1;
      }
      constructor() {
        for (let i = 0; i < 160; i += 1) this[`f${i}`] = i;
        Object.defineProperty(this, 'shadowed', {
          value: 'own',
          enumerable: true,
          writable: true,
          configurable: true,
        });
        Object.defineProperty(this, 'sealed', {
          value: 'fixed',
          enumerable: true,
          writable: true,
          configurable: false,
        });
        Object.defineProperty(this, 'hidden', {
          value: 'secret',
          enumerable: false,
          writable: true,
          configurable: true,
        });
        (this as any)[sym] = 'sym-val';
      }
    }
    const frozen = Object.freeze(new WideModel());
    const next: any = create(
      frozen,
      (draft: any) => {
        draft.f50 = 999;
      },
      {
        enableAutoFreeze: true,
        mark: (target, { immutable }) =>
          target instanceof WideModel ? immutable : undefined,
      }
    );
    expect(setterCalls).toBe(0);
    expect(next).toBeInstanceOf(WideModel);
    expect(next.f50).toBe(999);
    expect(next.f0).toBe(0);
    expect(next.shadowed).toBe('own');
    expect(next.hidden).toBe('secret');
    expect(next[sym]).toBe('sym-val');
    expect(Object.isFrozen(next)).toBe(true);

    // Writable but non-configurable property stays non-configurable on unfrozen copy
    const nonFrozen = new WideModel();
    const copy: any = create(
      nonFrozen,
      (draft: any) => {
        draft.f0 = 10;
      },
      {
        mark: (target, { immutable }) =>
          target instanceof WideModel ? immutable : undefined,
      }
    );
    expect(setterCalls).toBe(0);
    expect(Object.getOwnPropertyDescriptor(copy, 'sealed')).toStrictEqual({
      value: 'fixed',
      enumerable: true,
      writable: true,
      configurable: false,
    });
    expect(Object.getOwnPropertyDescriptor(copy, 'hidden')?.enumerable).toBe(
      false
    );
  });
});
