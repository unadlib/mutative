/* eslint-disable consistent-return */
/* eslint-disable no-self-assign */
/* eslint-disable no-lone-blocks */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable prefer-const */
/* eslint-disable no-plusplus */
/* eslint-disable no-shadow */
/* eslint-disable prefer-destructuring */
/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/ban-ts-comment */
import {
  create,
  apply,
  Patches,
  original,
  rawReturn,
  markSimpleObject,
} from '../src';
import { deepClone } from '../src/utils';

test('classic case', () => {
  const data = {
    a: {
      c: 1,
    },
    b: 2,
  };
  const [state, patches, inversePatches] = create(
    data,
    (draft) => {
      const a = draft.a;
      // @ts-expect-error
      delete draft.a;
      a.c = 2;
      // @ts-expect-error
      draft.a1 = a;
    },
    {
      enablePatches: true,
    }
  );
  const prevState = apply(state, inversePatches);
  expect(prevState).toEqual(data);
  const nextState = apply(data, patches);
  expect(nextState).toEqual(state);
});

function checkPatches<T>(data: T, fn: (checkPatches: T) => void) {
  const [state, patches, inversePatches] = create(data as any, fn, {
    enablePatches: true,
  }) as any;
  const mutatedResult = deepClone(data);
  fn(mutatedResult);
  expect(state).toEqual(mutatedResult);
  expect(patches).toMatchSnapshot();
  expect(inversePatches).toMatchSnapshot();
  const prevState = apply(state, inversePatches);
  expect(prevState).toStrictEqual(data);
  const nextState = apply(data as any, patches);
  expect(nextState).toStrictEqual(state);
}

test('array', () => {
  checkPatches([] as string[], (draft) => {
    draft.push('new str');
  });
});

test('object', () => {
  checkPatches(
    {
      foo: {
        bar: 'str',
      },
      foobar: {
        baz: 'str',
      },
    },
    (draft) => {
      draft.foo.bar = 'new str';
    }
  );
});

test('object - assign ref', () => {
  checkPatches(
    {
      foo: {
        bar: 'str',
      },
      foobar: {
        baz: 'str',
      },
      foobar1: {
        baz: 'str',
      },
    },
    (draft) => {
      // @ts-ignore
      draft.foo.bar1 = draft.foobar;
      // @ts-ignore
      draft.foobar = draft.foobar1;
    }
  );
});

test('object delete key', () => {
  checkPatches(
    {
      foo: {
        bar: 'str',
      },
      foobar: {
        baz: 'str',
      },
    } as any,
    (draft) => {
      delete draft.foo.bar;
    }
  );
});

test('object assign ref', () => {
  checkPatches(
    {
      foo: {
        bar: 'str',
      },
      foobar: {
        baz: 'str',
      },
    },
    (draft: any) => {
      draft.foobar.foo = draft.foo;
      draft.foo.bar = 'new str';
    }
  );
});

test('patches mutate', () => {
  checkPatches(
    {
      items: [] as number[],
    },
    (draft) => {
      draft.items = [];
    }
  );
});

test('array', () => {
  checkPatches(
    {
      arr: [1, 2, 3],
      arr1: [{ a: 1 }],
      arr2: ['a', 'b', 'c'],
      arr3: ['a', 'b', 'c'],
      arr4: [1, 2, 3],
      arr5: ['a', 'b', 'c'],
      arr6: ['a', 'b', 'c'],
      arr7: [2, 1, 3, 6],
      arr8: [1, 2, 3],
      arr9: [1, 2, 3],
      arr10: [1, 2],
      foobar: {
        baz: 'str',
      },
    },
    (draft) => {
      draft.arr.push(4);
      draft.arr.splice(2, 1, 7, 8, 9);
      draft.arr1[0].a = 0;
      draft.arr1.push({ a: 2 });
      draft.arr2.splice(3, 4, 'd');
      draft.arr3.pop();
      draft.arr4.unshift(0);
      draft.arr5.shift();
      draft.arr6.reverse();
      draft.arr7.sort();
      draft.arr8.length = 0;
      draft.arr9[10] = 10;
      delete draft.arr10[1];
    }
  );
});

test('enablePatches and assign/delete with ref object', () => {
  checkPatches({ a: { b: { c: 1 }, arr: [] } }, (draft: any) => {
    draft.x = draft.a.b;
    draft.x1 = draft.a.b;
    draft.a.arr.push(1);
    draft.a.b.c = 2;
    draft.a.b.c = 333;
    delete draft.a.b;
    draft.a.arr.push(2);
    draft.x1.c = 444;
    draft.a.b = { f: 1 };
  });
});

test('enablePatches and assign with ref object', () => {
  checkPatches({ a: { b: { c: 1 }, arr: [] } }, (draft: any) => {
    draft.x = draft.a.b;
    draft.x1 = draft.a.b;
    draft.a.arr.push(1);
    draft.a.b.c = 2;
    draft.a.b.c = 333;
    draft.a.arr.push(2);
  });
});

test('enablePatches and assign with ref array', () => {
  checkPatches(
    { a: { b: { c: 1 } }, arr0: [{ a: 1 }], arr1: [{ a: 1 }] },
    (draft: any) => {
      draft.arr0.push(draft.a.b);
      draft.arr0.push(draft.arr1);
      draft.a.b.c = 2;
      draft.a.b.c = 333;
      delete draft.a.b;
      draft.arr1[0].a = 222;
      draft.arr0[1].a = 333;
      draft.arr0[2][0].a = 444;
    }
  );
});

test('simple array', () => {
  checkPatches(
    { a: { b: { c: 1 } }, arr0: [{ a: 1 }], arr1: [{ a: 1 }] },
    (draft: any) => {
      draft.arr0.push(draft.arr1);
      draft.arr0.slice(-1)[0][0].a = 2;
      draft.arr0.pop();
    }
  );
});

test('array', () => {
  checkPatches(
    {
      arr0: [{ bar: 'str0' }, { bar: 'str0' }],
      arr1: [{ bar: 'str1' }, { bar: 'str1' }],
      arr2: [{ bar: 'str1' }, { bar: 'str1' }],
      arr3: [{ bar: 'str1' }, { bar: 'str1' }],
      arr4: [{ bar: 'str1' }, { bar: 'str1' }],
      arr5: [{ bar: 'str1' }, { bar: 'str1' }],
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.arr0.unshift({ bar: 'str' });
      draft.arr2.push(draft.arr1[0]);
      draft.arr2[2].bar = 'new str111';
      draft.arr1.shift();
      draft.arr3.length = 1;
      draft.arr4.length = 0;
      draft.arr2.splice(1, 4);
    }
  );
});

test('simple map', () => {
  checkPatches(
    {
      map: new Map<any, any>([
        ['a', { bar: 'str' }],
        ['c', { bar: 'str' }],
      ]),
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.map.set('b', { bar: 'str' });
      draft.map.values().next().value.bar = 'new str';
      draft.map.get('a').bar = 'new str';
    }
  );
});

test('map', () => {
  checkPatches(
    {
      map: new Map<any, any>([
        ['a', { bar: 'str' }],
        ['c', { bar: 'str' }],
      ]),
      map1: new Map<any, any>([
        ['a', { bar: 'str' }],
        ['c', { bar: 'str' }],
      ]),
      map2: new Map<any, any>([
        ['a', { bar: 'str' }],
        ['c', { bar: 'str' }],
      ]),
      map3: new Map<any, any>([
        ['a', { bar: 'str' }],
        ['c', { bar: 'str' }],
      ]),
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.map.set('b', { bar: 'str' });
      draft.map.values().next().value.bar = 'new str';
      draft.map1.clear();
      draft.map3.set('a', draft.map2.get('c'));
      draft.map2.get('c').bar = 'new str';
      draft.map2.delete('c');
    }
  );
});

test('simple set', () => {
  checkPatches(
    {
      set: new Set<any>([{ bar: 'str' }, { bar: 'str' }]),
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.set.add({ bar: 'str1' });
      draft.set.values().next().value.bar = 'new str0';
      Array.from(draft.set.keys())[1].bar = 'new str1';
    }
  );
});

test('set', () => {
  checkPatches(
    {
      set: new Set([{ bar: 'str1111' }, { bar: 'str222' }]),
      set1: new Set([{ bar: 'str' }, { bar: 'str' }]),
      set2: new Set([{ bar: 'str' }, { bar: 'str' }]),
      set3: new Set([{ bar: 'str' }, { bar: 'str' }]),
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.set.add({ bar: 'str' });
      draft.set.values().next().value!.bar = 'new str0';
      draft.set1.clear();
      const a = draft.set.values().next().value;
      draft.set3.add(a!);
      a!.bar = 'new str1';
      draft.set.delete(a!);
    }
  );
});

test('object with delete', () => {
  checkPatches(
    {
      foobar: {
        baz: 'str',
      } as any,
    },
    (draft) => {
      draft.foobar.baz = 'new str';
      const a = draft.foobar;
      delete draft.foobar;

      a.baz = 'new str1';
      // @ts-ignore
      draft.foobar1 = a;
      // @ts-ignore
      draft.foobar1.baz = 'new str2';
    }
  );
});

test('object with class', () => {
  class Bar {
    foo = 'str';
  }

  checkPatches(
    {
      foobar: {
        baz: 'str',
        bar: new Bar(),
      },
    },
    (draft) => {
      draft.foobar.baz = 'new str';
      draft.foobar.bar.foo = 'new str';
    },
    // @ts-ignore
    (target: any) => (target instanceof Bar ? 'immutable' : undefined)
  );
});

test('object with ref', () => {
  const f = {
    baz: 'str',
  };
  checkPatches(
    {
      foobar: f as any,
      f,
    },
    (draft) => {
      draft.foobar.baz = 'new str';
      const a = draft.foobar;
      delete draft.foobar;
      draft.f.baz = 'new str0';
      a.baz = 'new str1';
      // @ts-ignore
      draft.foobar1 = a;
      // @ts-ignore
      draft.foobar1.baz = 'new str2';
      draft.f.baz = 'new str3';
    }
  );
});

test('array with ref', () => {
  const f = {
    baz: 'str',
  };
  checkPatches(
    {
      foobar: [f] as any,
      f,
    },
    (draft) => {
      draft.foobar[0].baz = 'new str';
      const a = draft.foobar[0];
      draft.foobar.pop();
      draft.f.baz = 'new str0';
      a.baz = 'new str1';
      // @ts-ignore
      draft.foobar1 = a;
      // @ts-ignore
      draft.foobar1.baz = 'new str2';
      draft.f.baz = 'new str3';
    }
  );
});

test('array with ref', () => {
  checkPatches(
    {
      foobar: [] as any,
      f: {
        baz: 'str',
      },
    } as any,
    (draft) => {
      draft.f.baz = 'new str';
      const f = draft.f;
      draft.foobar.push({}, f);
      f.baz = 'new str0';
      delete draft.f;
    }
  );
});

test('array pop with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: [f] as any,
    },
    (draft: any) => {
      const f = draft.foobar[0];
      draft.foobar.pop();
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('array shift with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: [f] as any,
    },
    (draft: any) => {
      const f = draft.foobar[0];
      draft.foobar.shift();
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('array splice with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: [f] as any,
      bar: {
        baz: 'str',
      },
    },
    (draft: any) => {
      const f = draft.foobar[0];
      draft.foobar.splice(0, 1);
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('array length with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: [f] as any,
    },
    (draft: any) => {
      const f = draft.foobar[0];
      draft.foobar.length = 0;
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('array setter with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: [f] as any,
      bar: {
        baz: 'str',
      },
    },
    (draft: any) => {
      const f = draft.foobar[0];
      draft.foobar[0] = draft.bar;
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('object setter with ref', () => {
  const f = {
    baz: 'str',
  } as any;
  checkPatches(
    {
      foobar: { f } as any,
      bar: {
        baz: 'str',
      },
    },
    (draft: any) => {
      const { f } = draft.foobar;
      draft.foobar.f = draft.bar;
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('set with ref', () => {
  checkPatches(
    {
      foobar: new Set<any>([
        {
          baz: 'str0',
        },
      ]),
    },
    (draft: any) => {
      const f = draft.foobar.values().next().value;
      draft.foobar.delete(f);
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('map with ref', () => {
  checkPatches(
    {
      foobar: new Map<any, any>([
        [
          'a',
          {
            baz: 'str0',
          },
        ],
      ]),
    },
    (draft: any) => {
      const f = draft.foobar.values().next().value;
      draft.foobar.delete('a');
      f.baz = 'new str0';
      draft.f = f;
    }
  );
});

test('simple assignment - 1', () => {
  checkPatches({ x: 3 }, (d) => {
    d.x++;
  });
});

test('simple assignment - 2', () => {
  checkPatches({ x: { y: 4 } }, (d) => {
    d.x.y++;
  });
});

test('simple assignment - 3', () => {
  checkPatches({ x: [{ y: 4 }] }, (d) => {
    d.x[0].y++;
  });
});

test('simple assignment - 4', () => {
  checkPatches(new Map([['x', { y: 4 }]]), (d) => {
    // @ts-ignore
    d.get('x').y++;
  });
});

test('simple assignment - 5', () => {
  checkPatches({ x: new Map([['y', 4]]) }, (d) => {
    d.x.set('y', 5);
  });
});

test('simple assignment - 6', () => {
  checkPatches(new Map([['x', 1]]), (d) => {
    // Map.prototype.set should return the Map itself
    const res = d.set('x', 2);
    res.set('y', 3);
  });
});

test('simple assignment - 7', () => {
  const key1 = { prop: 'val1' };
  const key2 = { prop: 'val2' };
  checkPatches({ x: new Map([[key1, 4]]) }, (d) => {
    d.x.set(key1, 5);
    d.x.set(key2, 6);
  });
});

test('delete 1', () => {
  checkPatches({ x: { y: 4 } }, (d) => {
    // @ts-ignore
    delete d.x;
  });
});

test('delete 2', () => {
  checkPatches(new Map([['x', 1]]), (d) => {
    d.delete('x');
  });
});

test('delete 3', () => {
  checkPatches({ x: new Map([['y', 1]]) }, (d) => {
    d.x.delete('y');
  });
});

test('delete 5', () => {
  const key1 = { prop: 'val1' };
  const key2 = { prop: 'val2' };
  checkPatches(
    {
      x: new Map([
        [key1, 1],
        [key2, 2],
      ]),
    },
    (d) => {
      d.x.delete(key1);
      d.x.delete(key2);
    }
  );
});

test('delete 6', () => {
  checkPatches(new Set(['x', 1]), (d) => {
    d.delete('x');
  });
});

test('delete 7', () => {
  checkPatches({ x: new Set(['y', 1]) }, (d) => {
    d.x.delete('y');
  });
});

test('nested object (no changes)', () => {
  checkPatches({ a: { b: 1 } }, (d) => {
    // @ts-ignore
    d.x = d.a;
    // @ts-ignore
    delete d.a;
  });
});

test('nested change in object', () => {
  checkPatches(
    {
      a: { b: 1 },
    },
    (d) => {
      d.a.b++;
    }
  );
});

test('nested change in map', () => {
  checkPatches(new Map([['a', new Map([['b', 1]])]]), (d) => {
    // @ts-ignore
    d.get('a').set('b', 2);
  });
});

test('nested change in array', () => {
  checkPatches([[{ b: 1 }]], (d) => {
    d[0][0].b++;
  });
});

test('nested map (no changes)', () => {
  checkPatches(new Map([['a', new Map([['b', 1]])]]), (d) => {
    // @ts-ignore
    d.set('x', d.get('a'));
    d.delete('a');
  });
});

test('nested object (with changes)', () => {
  checkPatches({ a: { b: 1, c: 1 } }, (d) => {
    let a = d.a;
    a.b = 2; // change
    // @ts-ignore
    delete a.c; // delete
    // @ts-ignore
    a.y = 2; // add

    // rename
    // @ts-ignore
    d.x = a;
    // @ts-ignore
    delete d.a;
  });
});

test('nested map (with changes)', () => {
  checkPatches(
    new Map([
      [
        'a',
        new Map([
          ['b', 1],
          ['c', 1],
        ]),
      ],
    ]),
    (d) => {
      let a = d.get('a') as any;
      a.set('b', 2); // change
      a.delete('c'); // delete
      a.set('y', 2); // add

      // rename
      d.set('x', a);
      d.delete('a');
    }
  );
});

test('deeply nested object (with changes)', () => {
  checkPatches({ a: { b: { c: 1, d: 1 } } }, (d) => {
    let b = d.a.b;
    b.c = 2; // change
    // @ts-ignore
    delete b.d; // delete
    // @ts-ignore
    b.y = 2; // add

    // rename
    // @ts-ignore
    d.a.x = b;
    // @ts-ignore
    delete d.a.b;
  });
});

test('deeply nested map (with changes)', () => {
  checkPatches(
    new Map([
      [
        'a',
        new Map([
          [
            'b',
            new Map([
              ['c', 1],
              ['d', 1],
            ]),
          ],
        ]),
      ],
    ]),
    (d) => {
      let b = (d.get('a') as any).get('b') as any;
      b.set('c', 2); // change
      b.delete('d'); // delete
      b.set('y', 2); // add

      // rename
      d.get('a')!.set('x', b);
      d.get('a')!.delete('b');
    }
  );
});

test('minimum amount of changes', () => {
  checkPatches({ x: 3, y: { a: 4 }, z: 3 }, (d) => {
    d.y.a = 4;
    // @ts-ignore
    d.y.b = 5;
    Object.assign(d, { x: 4, y: { a: 2 } });
  });
});

test('arrays - prepend', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.unshift(4);
  });
});

test('arrays - multiple prepend', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.unshift(4);
    d.x.unshift(5);
    // 4,5,1,2,3
  });
});

test('arrays - splice middle', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.splice(1, 1);
  });
});

test('arrays - multiple splice', () => {
  checkPatches([0, 1, 2, 3, 4, 5, 0], (d) => {
    d.splice(4, 2, 3);
    // [0,1,2,3,3,0]
    d.splice(1, 2, 3);
    // [0,3,3,3,0]
    expect(d.slice()).toEqual([0, 3, 3, 3, 0]);
  });
});

test('arrays - modify and shrink', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x[0] = 4;
    d.x.length = 2;
    // [0, 2]
  });
});

test('arrays - prepend then splice middle', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.unshift(4);
    d.x.splice(2, 1);
    // 4, 1, 3
  });
});

test('arrays - splice middle then prepend', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.splice(1, 1);
    d.x.unshift(4);
    // [4, 1, 3]
  });
});

test('arrays - truncate', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.length -= 2;
  });
});

test('arrays - pop twice', () => {
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.pop();
    d.x.pop();
  });
});

test('arrays - push multiple', () => {
  // These patches were more optimal pre immer 7, but not always correct
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.push(4, 5);
  });
});

test('arrays - splice (expand)', () => {
  // These patches were more optimal pre immer 7, but not always correct
  checkPatches({ x: [1, 2, 3] }, (d) => {
    d.x.splice(1, 1, 4, 5, 6); // [1,4,5,6,3]
  });
});

test('arrays - splice (shrink)', () => {
  // These patches were more optimal pre immer 7, but not always correct
  checkPatches({ x: [1, 2, 3, 4, 5] }, (d) => {
    d.x.splice(1, 3, 6); // [1, 6, 5]
  });
});

test('arrays - delete', () => {
  checkPatches(
    {
      x: [
        { a: 1, b: 2 },
        { c: 3, d: 4 },
      ],
    },
    (d) => {
      delete d.x[1].c;
    }
  );
});

test('sets - add - 1', () => {
  checkPatches(new Set([1]), (d) => {
    d.add(2);
  });
});

test('sets - add, delete, add - 1', () => {
  checkPatches(new Set([1]), (d) => {
    d.add(2);
    d.delete(2);
    d.add(2);
  });
});

test('sets - add, delete, add - 2', () => {
  checkPatches(new Set([2, 1]), (d) => {
    d.add(2);
    d.delete(2);
    d.add(2);
  });
});

test('sets - mutate - 1', () => {
  const findById = (set: any, id: any) => {
    for (const item of set) {
      if (item.id === id) return item;
    }
  };
  checkPatches(
    new Set([
      { id: 1, val: 'We' },
      { id: 2, val: 'will' },
    ]),
    (d) => {
      const obj1 = findById(d, 1);
      const obj2 = findById(d, 2);
      obj1.val = 'rock';
      obj2.val = 'you';
    }
  );
});

test('arrays - splice should should result in remove op.', () => {
  // These patches were more optimal pre immer 7, but not always correct
  checkPatches([1, 2], (d) => {
    d.splice(1, 1);
  });
});

test('arrays - NESTED splice should should result in remove op.', () => {
  // These patches were more optimal pre immer 7, but not always correct
  checkPatches({ a: { b: { c: [1, 2] } } }, (d) => {
    d.a.b.c.splice(1, 1);
  });
});

test('same value replacement - 1', () => {
  checkPatches({ x: { y: 3 } }, (d) => {
    const a = d.x;
    d.x = a;
  });
});

test('same value replacement - 2', () => {
  checkPatches([1, { x: 1 }, 3], (d) => {
    const a = d[1];
    // @ts-ignore
    d[1] = 4;
    d[1] = a;
  });
});

test('set value and pop the value (array) - 2', () => {
  checkPatches([1, { x: 1 }, {}], (d) => {
    // @ts-ignore
    d.unshift(d[2]);
    d.pop();
  });
});

test('same value replacement(array) - 2', () => {
  checkPatches([1, { x: 1 }, 3], (d) => {
    const a = d[1];
    // @ts-ignore
    d[1] = 4;
    d[1] = a;
  });
});

test('same value replacement(array) - 2', () => {
  checkPatches([1, 2, { x: 1 }], (d) => {
    const a = d[2];
    // @ts-ignore
    d.pop();
    d.push(a);
  });
});

test('same value replacement(set) - 2', () => {
  checkPatches(new Set([1, 2, {}]), (d) => {
    const [a] = Array.from(d.keys()).slice(-1);
    // @ts-ignore
    d.delete(a);
    d.add(a);
  });
});

test('same value replacement(map) - 2', () => {
  checkPatches(
    new Map([
      [1, { x: 1 }],
      [2, { x: 1 }],
      [3, { x: 1 }],
    ]),
    (d) => {
      const a = d.get(1);
      // @ts-ignore
      d.set(1, 4);
      // @ts-ignore
      d.set(1, a);
    }
  );
});

test('same value replacement - 3', () => {
  checkPatches({ x: 3 }, (d) => {
    d.x = 3;
  });
});

test('same value replacement - 4', () => {
  checkPatches({ x: 3 }, (d) => {
    d.x = 4;
    d.x = 3;
  });
});

test('same value replacement - 4', () => {
  checkPatches({ x: 3 }, (d) => {
    d.x = 4;
    d.x = 3;
  });
});

test('same value replacement - 5', () => {
  checkPatches(new Map([['x', 3]]), (d) => {
    d.set('x', 4);
    d.set('x', 3);
  });
});

test('same value replacement - 6', () => {
  checkPatches(new Set(['x', 3]), (d) => {
    d.delete('x');
    d.add('x');
  });
});

test('simple delete', () => {
  checkPatches({ x: 2 }, (d) => {
    // @ts-ignore
    delete d.x;
  });
});

test('change then delete property', () => {
  checkPatches(
    {
      x: 1,
    },
    (d) => {
      d.x = 2;
      // @ts-ignore
      delete d.x;
    }
  );
});

test('#468', () => {
  const item = { id: 1 };
  const state = [item];
  checkPatches(state, (draft) => {
    draft[0].id = 2;
    draft[1] = item;
  });
});

test('#648 assigning object to itself should not change patches', () => {
  const input = {
    obj: {
      value: 200,
    },
  };
  checkPatches(input, (draft) => {
    draft.obj.value = 1;
    draft.obj = draft.obj;
  });
});

test('#876 Ensure empty patch set for atomic set+delete on Map', () => {
  {
    checkPatches(new Map([['foo', 'baz']]), (draft) => {
      draft.set('foo', 'bar');
      draft.delete('foo');
    });
  }

  {
    checkPatches(new Map(), (draft) => {
      draft.set('foo', 'bar');
      draft.delete('foo');
    });
  }
});

test('#879 delete item from array', () => {
  checkPatches([1, 2, 3], (draft) => {
    delete draft[1];
  });
});

test('#879 delete item from array - 2', () => {
  checkPatches([1, 2, 3], (draft) => {
    delete draft[2];
  });
});

test('#466 mapChangeBug', () => {
  checkPatches(
    {
      map: new Map([
        [
          'a',
          new Map([
            ['b', true],
            ['c', true],
            ['d', true],
          ]),
        ],
        ['b', new Map([['a', true]])],
        ['c', new Map([['a', true]])],
        ['d', new Map([['a', true]])],
      ]),
    },
    (draft) => {
      const aMap = draft.map.get('a');
      // @ts-ignore
      aMap.forEach((_, other) => {
        const otherMap = draft.map.get(other);
        // @ts-ignore
        otherMap.delete('a');
      });
    }
  );
});

test('undefined as a map key', () => {
  const a = undefined;
  const data = {
    foo: new Map([[a, { x: 1 }]]),
  };

  const [, patches] = create(
    data,
    (draft) => {
      draft.foo.get(a)!.x = 2;
    },
    {
      enablePatches: true,
    }
  );
  expect(patches).toEqual([
    { op: 'replace', path: ['foo', undefined, 'x'], value: 2 },
  ]);
});

test('patches issue', () => {
  checkPatches(
    {
      foo: {
        bar: {
          a: 1,
        },
      },
      f: {},
    },
    (draft) => {
      // @ts-ignore
      draft.e = { ffff: draft.foo.bar };
      // @ts-ignore
      delete draft.foo.bar;
      // @ts-ignore
      draft.e.ffff.a = 2;
    }
  );
});

test('different options - apply patches', () => {
  create(
    { a: { b: 1 } },
    (draft) => {
      expect(() => {
        apply(draft, [], {
          enableAutoFreeze: false,
        });
      }).toThrow(`Cannot apply patches with options to a draft.`);
    },
    { enableAutoFreeze: true }
  );
});

test('set - patches', () => {
  expect(() => {
    apply(new Set([0]), [{ op: 'replace', path: [0], value: 1 }]);
  }).toThrow(`Cannot apply replace patch to set.`);
});

test('array - patches', () => {
  const arr = apply([1, 2, 3], [{ op: 'remove', path: [0] }]);
  expect(arr).toEqual([2, 3]);
});

test('unexpected - patches', () => {
  expect(() => {
    apply({ a: {} }, [{ op: 'replace', path: ['__proto__', 'a'], value: 1 }]);
  }).toThrow(
    `Patching reserved attributes like __proto__ and constructor is not allowed.`
  );
  expect(() => {
    apply({ a: {} }, [{ op: 'replace', path: ['constructor', 'a'], value: 1 }]);
  }).toThrow(
    `Patching reserved attributes like __proto__ and constructor is not allowed.`
  );
});

test('a patch cannot set a prototype through the last segment of its path', () => {
  const paths = [['__proto__'], '/__proto__', ['user', '__proto__']];
  for (const options of [undefined, { mutable: true }]) {
    for (const path of paths) {
      const target: any = { role: 'reader', user: { role: 'reader' } };
      expect(() =>
        apply(
          target,
          [{ op: 'add', path, value: { admin: true } }] as Patches,
          options
        )
      ).toThrow(
        `Patching reserved attributes like __proto__ and constructor is not allowed.`
      );
      expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
      expect(Object.getPrototypeOf(target.user)).toBe(Object.prototype);
      expect(target.admin).toBeUndefined();
      expect(target.user.admin).toBeUndefined();
    }
  }
  // A Map key named `__proto__` is an ordinary key.
  const map = apply(new Map(), [{ op: 'add', path: ['__proto__'], value: 1 }]);
  expect(map.get('__proto__')).toBe(1);
});

test('a patch cannot reach a prototype through a Set position', () => {
  const constructor = Array.prototype.constructor;
  const cases: [string, string | number, unknown][] = [
    ['replace', 'injected', { admin: true }],
    ['add', 0, { admin: true }],
    ['replace', 'constructor', 'x'],
  ];
  for (const [op, last, value] of cases) {
    for (const nested of [false, true]) {
      for (const asString of [false, true]) {
        for (const options of [undefined, { mutable: true }]) {
          const state: any = nested
            ? { set: new Set([{ v: 1 }]) }
            : new Set([{ v: 1 }]);
          const keys = [...(nested ? ['set'] : []), '__proto__', last];
          const path = asString ? `/${keys.join('/')}` : keys;
          try {
            expect(() =>
              apply(state, [{ op, path, value }] as Patches, options)
            ).toThrow(`Cannot apply patch at '${keys.join('/')}'.`);
          } finally {
            // Undo a change of the prototype, so that other tests still work
            // if the check fails.
            delete (Array.prototype as any).injected;
            // eslint-disable-next-line no-extend-native
            Array.prototype.length = 0;
            // eslint-disable-next-line no-extend-native
            Array.prototype.constructor = constructor;
          }
          expect(([] as any).injected).toBeUndefined();
          expect(([] as any)[0]).toBeUndefined();
          expect(Array.prototype.length).toBe(0);
          expect([1].map((item) => item + 1)).toEqual([2]);
        }
      }
    }
  }
  // A position, also given as a string, still finds its item.
  for (const options of [undefined, { mutable: true }]) {
    const state = { set: new Set([{ v: 1 }, { v: 2 }]) };
    const result = apply(
      state,
      [
        { op: 'replace', path: ['set', 1, 'v'], value: 3 },
        { op: 'replace', path: '/set/0/v', value: 4 },
      ] as Patches,
      options
    );
    expect([...(result ?? state).set]).toEqual([{ v: 4 }, { v: 3 }]);
  }
});

test('a Set item of a patch path is found only at its index', () => {
  // Keys that convert to a number but are no index of an item find nothing,
  // as they do in an array.
  const keys: unknown[] = [
    '',
    ' ',
    '-0',
    '01',
    '1.0',
    '1e0',
    '0x1',
    '+1',
    null,
    false,
    true,
    [],
    'length',
  ];
  for (const key of keys) {
    for (const options of [undefined, { mutable: true }]) {
      const state = { set: new Set([{ v: 1 }, { v: 2 }]) };
      const path = ['set', key, 'v'];
      expect(() =>
        apply(state, [{ op: 'replace', path, value: 3 }] as Patches, options)
      ).toThrow(`Cannot apply patch at '${path.join('/')}'.`);
      expect([...state.set]).toEqual([{ v: 1 }, { v: 2 }]);
    }
  }
  // An empty segment of a string path is no index either.
  expect(() =>
    apply({ set: new Set([{ v: 1 }]) }, [
      { op: 'replace', path: '/set//v', value: 3 },
    ])
  ).toThrow(`Cannot apply patch at 'set//v'.`);
});

test('a key of a Set step in a patch path is converted once', () => {
  // A key that converts to another value on each call must not pass the check
  // of an index as one key and then be read as another.
  for (const second of ['__proto__', '1']) {
    for (const options of [undefined, { mutable: true }]) {
      let calls = 0;
      const key = {
        [Symbol.toPrimitive]() {
          calls += 1;
          return calls === 1 ? '0' : second;
        },
      };
      const state = { set: new Set<any>([{ v: 1 }, { v: 2 }]) };
      let polluted = false;
      try {
        const result = apply(
          state,
          [{ op: 'replace', path: ['set', key as any, 'probe'], value: true }],
          options
        );
        expect([...(result ?? state).set]).toEqual([
          { v: 1, probe: true },
          { v: 2 },
        ]);
      } finally {
        polluted = Object.prototype.hasOwnProperty.call(
          Array.prototype,
          'probe'
        );
        delete (Array.prototype as any).probe;
      }
      expect(polluted).toBe(false);
      expect(calls).toBe(1);
    }
  }
});

test.each([false, true])(
  'coercible terminal keys cannot set a prototype (mutable: %s)',
  (mutable) => {
    const keys = [
      ['__proto__'],
      Object('__proto__'),
      { [Symbol.toPrimitive]: () => '__proto__' },
      Object.assign(() => {}, { toString: () => '__proto__' }),
    ];
    for (const key of keys) {
      for (const child of [{ count: 0 }, [0]]) {
        const target = { child };
        const prototype = Object.getPrototypeOf(child);
        const patches = [
          { op: 'replace', path: ['child', key], value: { injected: true } },
        ] as unknown as Patches;
        expect(() => apply(target, patches, { mutable })).toThrow(
          'Patching reserved attributes like __proto__ and constructor is not allowed.'
        );
        expect(Object.getPrototypeOf(child)).toBe(prototype);
        expect((child as any).injected).toBeUndefined();
        expect(patches[0].path[1]).toBe(key);
      }
    }
  }
);

test.each([false, true])(
  'property keys are converted once before checking and writing (mutable: %s)',
  (mutable) => {
    const calls: string[] = [];
    const key = {
      [Symbol.toPrimitive](hint: string) {
        calls.push(hint);
        return calls.length === 1 ? 'value' : '__proto__';
      },
    };
    const target = { value: 0 };
    const patches = [
      { op: 'replace', path: [key], value: 2 },
    ] as unknown as Patches;
    const result = apply(target, patches, { mutable });
    expect(calls).toEqual(['string']);
    const state = mutable ? target : result;
    expect(state).toEqual({ value: 2 });
    expect(Object.getPrototypeOf(state)).toBe(Object.prototype);
    expect(patches[0].path[0]).toBe(key);
  }
);

test.each([false, true])(
  'coercible symbol keys work at intermediate and terminal positions (mutable: %s)',
  (mutable) => {
    const symbol = Symbol('key');
    const key = Object(symbol);
    const target = { [symbol]: { [symbol]: 0 } };
    const patches = [
      { op: 'replace', path: [key, key], value: 1 },
    ] as unknown as Patches;
    const result = apply(target, patches, { mutable });
    expect(mutable ? target : result).toEqual({ [symbol]: { [symbol]: 1 } });
    expect(patches[0].path).toEqual([key, key]);
  }
);

test.each([false, true])(
  'terminal Map keys and array splice indices keep their native semantics (mutable: %s)',
  (mutable) => {
    const key = {
      [Symbol.toPrimitive]() {
        throw new Error('Map key must not be converted');
      },
    };
    const map = new Map([[key, 0]]);
    const mapped = apply(
      map,
      [{ op: 'replace', path: [key], value: 1 }] as unknown as Patches,
      {
        mutable,
      }
    );
    expect((mutable ? map : mapped)!.get(key)).toBe(1);

    const hints: string[] = [];
    const index = {
      [Symbol.toPrimitive](hint: string) {
        hints.push(hint);
        return hint === 'number' ? 1 : '__proto__';
      },
    };
    const array = [0, 1];
    const added = apply(
      array,
      [{ op: 'add', path: [index], value: 2 }] as unknown as Patches,
      {
        mutable,
      }
    );
    const state = mutable ? array : added!;
    expect(state).toEqual([0, 2, 1]);
    const removed = apply(
      state,
      [{ op: 'remove', path: [index] }] as unknown as Patches,
      {
        mutable,
      }
    );
    expect(mutable ? state : removed).toEqual([0, 1]);
    expect(hints).toEqual(['number', 'number']);
  }
);

test('type check', () => {
  let state: Record<string, unknown>;
  let patches: Patches | undefined;

  [state, patches] = create(
    {} as any,
    (draft) => {
      draft.a = 1;
      draft.b = draft.a;
    },
    {
      enablePatches: true,
    }
  );
  expect(state).toEqual({ a: 1, b: 1 });
  const key = patches![0].path;
  expect(Array.isArray(key)).toBeTruthy();
});

test('merge multiple patches', () => {
  const arr = [1];
  const [state, patches, inversePatches] = create(
    arr,
    (draft) => {
      draft.push(2);
      draft.push(999);
    },
    {
      enablePatches: true,
    }
  );
  const [state1, patches1, inversePatches1] = create(
    state,
    (draft) => {
      draft.push(3);
      draft.push(4);
    },
    {
      enablePatches: true,
    }
  );

  const [state2, patches2, inversePatches2] = create(
    state1,
    (draft) => {
      draft.shift();
      draft.push(4);
    },
    {
      enablePatches: true,
    }
  );

  const patches0 = [...patches, ...patches1, ...patches2];
  // !!! need to reverse patches
  const inversePatches0 = [
    ...inversePatches2,
    ...inversePatches1,
    ...inversePatches,
  ];

  const nextState = apply(arr, patches0);
  expect(nextState).toEqual(state2);
  const prevState = apply(state2, inversePatches0);
  expect(prevState).toEqual(arr);

  const errorPrevState = apply(state2, [
    ...inversePatches,
    ...inversePatches1,
    ...inversePatches2,
  ]);
  expect(errorPrevState).not.toEqual(arr);
});

test('#64 - Invalid inversePatches when array length changes', () => {
  checkPatches(
    [0, 1, 2, 3].map((id) => ({ id })),
    (draft) => {
      draft[3].id *= 10;
      draft.splice(0, 1);
    }
  );
});

test('modify deep object', () => {
  const a = { a: 1 };
  const b = { b: 2 };
  const c = { c: 3 };
  const set1 = new Set([a, b]);
  const set2 = new Set([c]);
  // @ts-ignore
  const map = new Map([
    ['set1', set1],
    ['set2', set2],
  ]);
  const base = { map };

  function first(set: any) {
    return Array.from(set.values())[0];
  }

  function second(set: any) {
    return Array.from(set.values())[1];
  }

  const fn = (draft: any) => {
    const v = first(draft.map.get('set1'));
    expect(original(v)).toBe(a);
    expect(v).toEqual(a);
    expect(v).not.toBe(a);
    // @ts-ignore
    v.a++;
  };

  const [state, patches, inversePatches] = create(base, fn, {
    enablePatches: true,
  });

  const prevState = apply(state, inversePatches);
  expect(prevState).toEqual(base);
  const nextState = apply(base, patches);
  expect(nextState).toEqual(state);

  expect(state).toMatchSnapshot();
  expect(patches).toMatchSnapshot();
  expect(inversePatches).toMatchSnapshot();

  expect(a.a).toBe(1);
  expect(base.map.get('set1')).toBe(set1);
  expect(first(base.map.get('set1'))).toBe(a);
  expect(state).not.toBe(base);
  expect(state.map).not.toBe(base.map);
  expect(state.map.get('set1')).not.toBe(base.map.get('set1'));
  expect(second(base.map.get('set1'))).toBe(b);
  expect(base.map.get('set2')).toBe(set2);
  expect(first(state.map.get('set1'))).toEqual({ a: 2 });
});

test('#70 - deep copy patches with Custom Set/Map', () => {
  class CustomSet<T> extends Set<T> {}
  class CustomMap<K, V> extends Map<K, V> {}
  const baseState = {
    map: new CustomMap<any, any>(),
    set: new CustomSet<any>(),
  };
  const [state, patches, inversePatches] = create(
    baseState,
    (draft) => {
      draft.map = new CustomMap<any, any>([[1, 1]]);
      draft.set = new CustomSet<any>([1]);
    },
    {
      enablePatches: true,
    }
  );
  const nextState = apply(baseState, patches);
  expect(patches[0].value).toBeInstanceOf(CustomMap);
  expect(patches[1].value).toBeInstanceOf(CustomSet);
  expect(nextState).toEqual(state);
  const prevState = apply(state, inversePatches);
  expect(inversePatches[0].value).toBeInstanceOf(CustomMap);
  expect(inversePatches[1].value).toBeInstanceOf(CustomSet);
  expect(prevState).toEqual(baseState);
});

test('array - update', () => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => ({ i })),
    o: { b: { c: 1 } },
  };
  checkPatches(obj, (d) => {
    d.a.splice(0, 1);
  });

  checkPatches(obj, (d) => {
    // d.o.b.c++;
    // @ts-ignore
    d.a.splice(0, 1, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    d.a.splice(0, 1, { i: -1 }, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.a.shift();
  });

  checkPatches(obj, (d) => {
    d.a.shift();
    d.a[0].i += 1;
    d.a[10].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    d.a.splice(0, 1);
    d.a[0].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    d.a.shift();
    d.a[0].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a.unshift({ i: -1 });
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    d.a.unshift({ i: -1 }, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    d.a.unshift({ i: -1 });
    d.a[2].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a.reverse();
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    d.a.reverse();
    d.a[2].i += 1;
  });

  checkPatches(obj, (d) => {
    const a = d.a[0];
    d.a.shift();
    d.a[10].i += 1;
    a.i += 1;
    d.a.push(a);
  });
});

test('array - update with prototype', () => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => ({ i })),
    o: { b: { c: 1 } },
  };
  checkPatches(obj, (d) => {
    Array.prototype.splice.call(d.a, 0, 1);
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    Array.prototype.splice.call(d.a, 0, 1, { i: -1 }, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    Array.prototype.shift.call(d.a);
  });

  checkPatches(obj, (d) => {
    Array.prototype.shift.call(d.a);
    d.a[0].i += 1;
    d.a[10].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    Array.prototype.splice.call(d.a, 0, 1);
    d.a[0].i += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    Array.prototype.shift.call(d.a);
    d.a[0].i += 1;
  });

  checkPatches(obj, (d) => {
    Array.prototype.unshift.call(d.a, { i: -1 });
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    Array.prototype.unshift.call(d.a, { i: -1 }, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    Array.prototype.unshift.call(d.a, { i: -1 });
    d.a[2].i += 1;
  });

  checkPatches(obj, (d) => {
    Array.prototype.reverse.call(d.a);
  });

  checkPatches(obj, (d) => {
    d.a[10].i += 1;
    Array.prototype.reverse.call(d.a);
    d.a[2].i += 1;
  });
});

test('array - update primitive', () => {
  const obj = {
    a: Array.from({ length: 20 }, (_, i) => i),
    o: { b: { c: 1 } },
  };
  checkPatches(obj, (d) => {
    d.a.splice(0, 1);
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    d.a.splice(0, 1, { i: -1 }, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.a.shift();
  });

  checkPatches(obj, (d) => {
    d.a.shift();
    d.a[0] += 1;
    d.a[10] += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10] += 1;
    d.a.splice(0, 1);
    d.a[0] += 1;
  });

  checkPatches(obj, (d) => {
    d.a[10] += 1;
    d.a.shift();
    d.a[0] += 1;
  });

  checkPatches(obj, (d) => {
    d.a.unshift(100);
  });

  checkPatches(obj, (d) => {
    d.o.b.c++;
    // @ts-ignore
    d.a.unshift(0, { i: d.o.b });
    // @ts-ignore
    delete d.o.b;
  });

  checkPatches(obj, (d) => {
    d.a[10] += 1;
    d.a.unshift(-1);
    d.a[2] += 1;
  });

  checkPatches(obj, (d) => {
    d.a.reverse();
  });

  checkPatches(obj, (d) => {
    d.a[10] += 1;
    d.a.reverse();
    d.a[2] += 1;
  });
});

test('base - mutate', () => {
  const baseState = {
    a: {
      c: 1,
    },
  };
  const [state, patches, inversePatches] = create(
    baseState,
    (draft) => {
      draft.a.c = 2;
    },
    {
      enablePatches: true,
    }
  );
  expect(state).toEqual({ a: { c: 2 } });
  expect({ patches, inversePatches }).toEqual({
    patches: [
      {
        op: 'replace',
        path: ['a', 'c'],
        value: 2,
      },
    ],
    inversePatches: [
      {
        op: 'replace',
        path: ['a', 'c'],
        value: 1,
      },
    ],
  });
  const nextState = apply(baseState, patches);
  expect(nextState).toEqual({ a: { c: 2 } });
  expect(baseState).toEqual({ a: { c: 1 } });

  const result = apply(baseState, patches, {
    mutable: true,
  });
  expect(baseState).toEqual({ a: { c: 2 } });
  expect(result).toBeUndefined();
});

test('a mutable application cannot replace the root state', () => {
  const [, patches] = create({ old: 1 } as any, () => ({ n: 2 }), {
    enablePatches: true,
  });
  for (const root of [
    patches[0],
    { op: 'replace', path: '', value: { n: 2 } },
    { op: 'add', path: '', value: { n: 2 } },
  ] as Patches) {
    const state = { old: 1 };
    const value = root.value;
    expect(() =>
      apply(
        state,
        [root, { op: 'replace', path: ['n'], value: 3 }] as Patches,
        { mutable: true }
      )
    ).toThrow(
      'apply() with the mutable option changes the state in place, so a patch cannot replace the root state with another value.'
    );
    expect(state).toEqual({ old: 1 });
    expect(value).toEqual({ n: 2 });
  }
  // A replacement with the state itself changes nothing, as the patch of a
  // recipe that returns its base state, and the patches after it apply.
  const state = { n: 1 };
  const [, own] = create(state, () => state, { enablePatches: true });
  apply(state, [...own, { op: 'replace', path: ['n'], value: 2 }], {
    mutable: true,
  });
  expect(state).toEqual({ n: 2 });
  // Without the option, the patches replace the root state.
  expect(
    apply({ old: 1 } as any, [
      ...patches,
      { op: 'replace', path: ['n'], value: 3 },
    ])
  ).toEqual({ n: 3 });
});

describe('patches at the root and below missing values', () => {
  test('an add patch at the root replaces it, with either form of path', () => {
    for (const path of ['', []]) {
      const patches = [
        { op: 'add', path, value: { b: 2 } },
        { op: 'replace', path: ['c'], value: 3 },
      ] as Patches;
      expect(apply({ a: 1 } as any, patches)).toEqual({ b: 2, c: 3 });
      expect(apply({ a: 1 } as any, patches.slice(0, 1))).toEqual({ b: 2 });
    }
  });

  test('a remove patch cannot apply to the root', () => {
    for (const path of ['', []]) {
      for (const options of [undefined, { mutable: true }]) {
        const state = [1, 2, 3];
        expect(() =>
          apply(state, [{ op: 'remove', path }] as Patches, options)
        ).toThrow(`Cannot apply patch at ''.`);
        expect(state).toEqual([1, 2, 3]);
      }
    }
  });

  test('a patch below null fails as one below a primitive does', () => {
    for (const value of [null, 1]) {
      for (const options of [undefined, { mutable: true }]) {
        const state: any = { a: value };
        expect(() =>
          apply(
            state,
            [{ op: 'replace', path: ['a', 'b'], value: 1 }] as Patches,
            options
          )
        ).toThrow(`Cannot apply patch at 'a/b'.`);
        expect(state).toEqual({ a: value });
      }
    }
  });

  test.each([null, undefined, false, 42, 'text'])(
    'a root replaced with %s cannot have a child patch',
    (value) => {
      for (const op of ['add', 'replace'] as const) {
        for (const path of ['', []]) {
          const root = { op, path, value };
          expect(apply({}, [root])).toBe(value);
          for (const child of ['add', 'replace', 'remove'] as const) {
            for (const keys of [['x'], ['x', 'y']]) {
              const name = keys.join('/');
              const patch = {
                op: child,
                path: path === '' ? `/${name}` : keys,
                value: 1,
              };
              expect(() => apply({}, [root, patch])).toThrow(
                `Cannot apply patch at '${name}'.`
              );
            }
          }
        }
      }
    }
  );

  test('only the last root replacement determines the starting value', () => {
    expect(
      apply({}, [
        { op: 'replace', path: [], value: null },
        { op: 'remove', path: ['x'] },
        { op: 'add', path: '', value: { x: 1 } },
        { op: 'replace', path: '/x', value: 2 },
      ])
    ).toEqual({ x: 2 });
  });

  test('a root replaced by a value that cannot be drafted is the result', () => {
    const date = new Date(0);
    const base = { a: 1 };
    const recipe: any = () => rawReturn(date);
    const [state, patches, inversePatches] = create(base, recipe, {
      enablePatches: true,
    }) as [any, Patches, Patches];
    expect(state).toBe(date);
    expect(apply(base, patches)).toBe(date);
    expect(apply(base, patches, { enableAutoFreeze: true })).toBe(date);
    expect(Object.isFrozen(date)).toBe(true);
    expect(apply(state, inversePatches)).toEqual(base);
  });

  test('a root replacement keeps object Map keys and keeps Draft options rejected', () => {
    for (const enableAutoFreeze of [false, true]) {
      const selected = { id: 1 };
      const base = {
        selected,
        records: new Map([[selected, { label: 'a' }]]),
      };
      const [next, patches, inversePatches] = create(
        base,
        () => {
          const nextSelected = { id: 2 };
          return {
            selected: nextSelected,
            records: new Map([[nextSelected, { label: 'b' }]]),
          };
        },
        { enablePatches: true, enableAutoFreeze }
      );
      expect(next.records.get(next.selected)).toEqual({ label: 'b' });

      const replayed = apply(base, patches, { enableAutoFreeze });
      expect(replayed.records.get(replayed.selected)).toEqual({ label: 'b' });
      expect(Object.isFrozen(replayed)).toBe(enableAutoFreeze);

      const restored = apply(next, inversePatches, { enableAutoFreeze });
      expect(restored.records.get(restored.selected)).toEqual({ label: 'a' });
      expect(Object.isFrozen(restored)).toBe(enableAutoFreeze);
    }

    // Root replacement with a follow-up patch still uses copy-on-write without
    // mutating the caller's replacement value.
    const replacement = { nested: { v: 1 } };
    const updated = apply({ a: 1 } as any, [
      { op: 'replace', path: [], value: replacement },
      { op: 'replace', path: ['nested', 'v'], value: 2 },
    ]);
    expect(updated).toEqual({ nested: { v: 2 } });
    expect(replacement.nested.v).toBe(1);

    expect(() =>
      create({ a: 1 }, (draft) => {
        apply(draft, [{ op: 'replace', path: [], value: { b: 2 } }] as any, {
          enableAutoFreeze: true,
        });
      })
    ).toThrow('Cannot apply patches with options to a draft.');

    const date = new Date(0);
    expect(() =>
      create({ a: 1 } as any, (draft) => {
        apply(draft, [
          { op: 'replace', path: [], value: date },
          { op: 'replace', path: ['x'], value: 1 },
        ]);
      })
    ).toThrow();
    expect((date as any).x).toBeUndefined();

    class Box {
      constructor(public v: number) {}
    }
    const replacementBox = new Box(1);
    const nextBox = create(
      { a: 1 } as any,
      (draft) =>
        apply(draft, [
          { op: 'replace', path: [], value: replacementBox },
          { op: 'replace', path: ['v'], value: 2 },
        ]),
      { mark: (v) => (v instanceof Box ? 'immutable' : undefined) }
    );
    expect(nextBox).toBeInstanceOf(Box);
    expect(nextBox.v).toBe(2);
    expect(replacementBox.v).toBe(1);
  });

  test('a patch cannot replace the prototype of a function', () => {
    function Foo() {}
    const prototype = Foo.prototype;
    for (const path of [['prototype'], '/prototype']) {
      for (const op of ['replace', 'add']) {
        for (const options of [undefined, { mutable: true }]) {
          expect(() =>
            apply(
              Foo as any,
              [{ op, path, value: { polluted: true } }] as Patches,
              options
            )
          ).toThrow(
            'Patching reserved attributes like __proto__ and constructor is not allowed.'
          );
          expect(Foo.prototype).toBe(prototype);
        }
      }
    }
  });
});

describe('array methods on the draft copy', () => {
  // Plain arrays run `shift`, `unshift`, `splice`, `reverse`, searches and
  // primitive sorts natively on the draft's copy: removed and moved elements
  // are drafted lazily and keep their original index as patch key. Besides the
  // snapshots of `checkPatches`, each scenario replays without length patches,
  // with string paths, and with auto-freeze, which take other patch and
  // finalization paths.
  function checkArrayPatches<T>(data: T, fn: (draft: T) => void) {
    checkPatches(data, fn);
    for (const options of [
      { enablePatches: { arrayLengthAssignment: false } },
      { enablePatches: { pathAsArray: false } },
      { enablePatches: true, enableAutoFreeze: true },
    ]) {
      const base = structuredClone(data);
      const [state, patches, inversePatches] = create(
        base as any,
        fn as any,
        options as any
      ) as any;
      const expected = deepClone(data);
      fn(expected);
      expect(state).toEqual(expected);
      expect(apply(base as any, patches)).toEqual(state);
      expect(apply(state, inversePatches)).toEqual(data);
    }
  }

  const row = (id: number) => ({ id, nested: { value: id }, tags: [id] });
  const rows = (length: number) => Array.from({ length }, (_, id) => row(id));

  test('drafts created before native moves are edited afterwards', () => {
    checkArrayPatches({ list: rows(12) }, (d) => {
      const fifth = d.list[5];
      const last = d.list[11];
      d.list.reverse();
      d.list.shift();
      d.list.splice(3, 0, row(-1));
      fifth.nested.value = 50;
      last.tags.push(110);
      d.list.unshift(last);
    });
  });

  test('removed elements are edited and re-inserted at other positions', () => {
    checkArrayPatches({ list: rows(8) }, (d) => {
      const first = d.list.shift()!;
      const [second, third] = d.list.splice(2, 2);
      first.nested.value = 100;
      third.tags.push(-1);
      d.list.splice(1, 0, third, first);
      d.list.push(second);
      second.id = 99;
    });
  });

  test('every element is shifted out and pushed back in reverse order', () => {
    checkArrayPatches({ list: rows(4) }, (d) => {
      const removed: ReturnType<typeof row>[] = [];
      while (d.list.length > 0) removed.push(d.list.shift()!);
      removed.reverse();
      removed[1].nested.value = 11;
      d.list.push(...removed);
    });
  });

  test('shared references are moved and edited through one path', () => {
    const shared = row(1);
    checkArrayPatches(
      { list: [shared, row(2), shared], other: shared },
      (d) => {
        d.list.unshift(row(0));
        d.list.forEach((item) => item.id);
        d.list[3].nested.value = 30;
        d.list.reverse();
        d.other.tags.push(10);
      }
    );
  });

  test('methods of two arrays interleave', () => {
    checkArrayPatches({ a: rows(5), b: rows(3) }, (d) => {
      d.a.unshift(d.b.shift()!);
      d.b.splice(1, 0, ...d.a.splice(2, 2));
      d.a[0].nested.value = 7;
      d.b.reverse();
      d.b[0].tags.push(8);
    });
  });

  test('native moves mixed with proxy-path methods', () => {
    checkArrayPatches({ list: rows(10) }, (d) => {
      d.list.unshift(row(20));
      d.list.sort((x, y) => y.id - x.id);
      d.list.splice(4, 1);
      d.list.copyWithin(0, 5, 7);
      d.list.fill(row(30), 8, 9);
      d.list.reverse();
      d.list[1].nested.value = -5;
    });
  });

  test('assignments past the end and length changes between native moves', () => {
    checkArrayPatches({ list: rows(4) as any[] }, (d) => {
      d.list.reverse();
      d.list[6] = row(6);
      d.list.reverse();
      d.list.length = 5;
      d.list.unshift(row(-1));
      d.list[4].nested.value = 22;
    });
  });

  test('undefined elements move natively', () => {
    checkArrayPatches(
      { list: [{ id: 0 }, undefined, { id: 2 }, undefined] as any[] },
      (d) => {
        d.list.reverse();
        d.list.splice(1, 1, undefined, { id: 5 });
        d.list.unshift(undefined);
        d.list[3].id = 20;
        d.list[5].id = 21;
      }
    );
  });

  test('nested arrays are moved inside moved rows', () => {
    checkArrayPatches(
      {
        grid: [
          [0, 1, 2],
          [3, 4],
          [5, 6, 7, 8],
        ],
      },
      (d) => {
        d.grid.reverse();
        d.grid[0].reverse();
        d.grid[1].splice(0, 1, 40, 41);
        d.grid.unshift([9]);
        d.grid[3].shift();
        d.grid[0].push(10);
      }
    );
  });

  test('a root array is moved and its elements edited', () => {
    checkArrayPatches(rows(6), (d) => {
      const third = d[2];
      d.reverse();
      d.splice(1, 2);
      third.nested.value = 30;
      d.unshift(d.pop()!);
    });
  });

  test('calls that change nothing are mixed with edits', () => {
    const shared = row(1);
    checkArrayPatches(
      { nums: [1, 2, 3], list: rows(3), palindrome: [shared, row(2), shared] },
      (d) => {
        d.nums.sort((x, y) => x - y);
        d.list.splice(1, 1, d.list[1]);
        d.list.reverse();
        d.list.reverse();
        d.list[1].nested.value = 10;
        d.palindrome.reverse();
        d.palindrome[0].id = 5;
        d.nums.unshift();
        d.nums.splice(1, 0);
      }
    );
  });

  test('searches drive removals after moves', () => {
    checkArrayPatches({ list: rows(8) }, (d) => {
      const item = d.list[3];
      d.list.reverse();
      d.list.splice(d.list.indexOf(item), 1);
      d.list.unshift(item);
      item.nested.value = 33;
      d.list.splice(d.list.lastIndexOf(d.list[5]), 1);
      expect(d.list.includes(item)).toBe(true);
    });
  });

  test('splice with negative and oversized arguments, then edit the tail', () => {
    checkArrayPatches({ list: rows(9) }, (d) => {
      d.list.splice(-3, 10, row(90), row(91));
      d.list.splice(-100, 1);
      d.list.splice(2, 0, ...d.list.splice(4, 2));
      d.list[d.list.length - 1].nested.value = 1;
      d.list.splice(1, 2, d.list[2], d.list[1]);
    });
  });

  test('arrays inside Map values move natively', () => {
    checkArrayPatches(
      {
        map: new Map([
          ['a', rows(4)],
          ['b', rows(2)],
        ]),
      },
      (d) => {
        const a = d.map.get('a')!;
        a.reverse();
        a[0].nested.value = 9;
        d.map.get('b')!.unshift(a.shift()!);
        d.map.set('c', a.splice(0, 1));
      }
    );
  });

  test('a draft moved into a wrapper and the array moved again', () => {
    checkArrayPatches({ list: rows(5) as any[] }, (d) => {
      const moved = d.list[3];
      d.list.splice(-2, 0, { id: 99, wrapped: moved });
      d.list.reverse();
      moved.nested.value = 30;
      d.list.push({ wrapped: d.list[0] });
      d.list.shift();
    });
  });

  test('a longer array is moved at both ends and edited in the middle', () => {
    checkArrayPatches({ list: rows(30) }, (d) => {
      d.list.splice(15, 1);
      d.list.shift();
      d.list.push(row(30));
      d.list[20].nested.value = -20;
      d.list.splice(5, 0, row(-5));
      d.list[3].tags.push(3);
      d.list.unshift(d.list.pop()!);
    });
  });

  test('primitive sorts between native moves', () => {
    checkArrayPatches(
      { nums: [5, 3, 9, 1, 7], words: ['b', undefined, 'a', 'c'] as any[] },
      (d) => {
        d.nums.unshift(4);
        d.nums.sort((x, y) => x - y);
        d.nums.splice(2, 1, 8, 6);
        d.nums.sort();
        d.nums.reverse();
        d.words.sort();
        d.words.shift();
        d.words.reverse();
      }
    );
  });
});

describe('patch values that apply() copies', () => {
  class Key {
    constructor(public id: number) {}
  }
  class Entry {
    records: Map<object, string>;
    constructor(public selected: object) {
      this.records = new Map([[selected, 'Ada']]);
    }
  }
  const markKey = (v: unknown) =>
    v instanceof Key || v instanceof Entry ? ('immutable' as const) : undefined;

  test('a removed Set item does not supply Map keys for other patch values', () => {
    const key = new Key(1);
    const removed = new Entry(key);
    const base = { entries: new Set([removed]), selected: null as Key | null };
    const next = apply(
      base,
      [
        { op: 'replace', path: ['selected'], value: key },
        { op: 'remove', path: ['entries', 0], value: removed },
      ],
      { mark: markKey }
    );
    expect(next.entries.size).toBe(0);
    expect(base.entries.has(removed)).toBe(true);
    expect(next.selected).toBeInstanceOf(Key);
    expect(next.selected).toEqual(key);
    expect(next.selected).not.toBe(key);
  });

  test('looking for marked keys stops at non-draftable patch values', () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    const inspect = vi.fn(() => {
      throw new Error('inspected an opaque value');
    });
    class Box {
      data = new Proxy({}, { ownKeys: inspect });
      map = Object.assign(new Map(), { entries: inspect });
      hidden = proxy;
    }
    const box = new Box();
    const key = new Key(1);
    const base = { box: null as Box | null, selected: null as Key | null };
    const [, patches, inverse] = create(
      base,
      (draft) => {
        draft.box = box;
        draft.selected = key;
      },
      { mark: markKey, enablePatches: true }
    );
    for (const batch of [patches, patches.slice().reverse()]) {
      const replay = apply(base, batch, { mark: markKey });
      expect(replay.box).toBe(box);
      expect(replay.selected).not.toBe(key);
      expect(replay.selected!.id).toBe(1);
      expect(apply(replay, inverse, { mark: markKey })).toEqual(base);
    }
    expect(inspect).not.toHaveBeenCalled();
  });

  test('the key lookup ignores fields omitted from the copy', () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    const key = new Key(1);
    const ignored = { records: new Map([[key, 1]]), proxy };
    const object = Object.defineProperty({}, 'hidden', { value: ignored });
    const list = Object.assign([1], { extra: ignored });
    const next: any = apply(
      {},
      [
        { op: 'add', path: ['selected'], value: key },
        { op: 'add', path: ['body'], value: { object, list } },
      ],
      { mark: markKey }
    );
    expect(next.selected).not.toBe(key);
    expect(next.body.object).not.toHaveProperty('hidden');
    expect(next.body.list).not.toHaveProperty('extra');
  });

  test('the lookup retains keys in copied symbol, index and marked fields', () => {
    const symbol = Symbol('records');
    const key = new Key(1);
    const list = Object.defineProperty([], '0', {
      value: { [symbol]: new Map([[key, 'Ada']]) },
    });
    const payload = Object.defineProperty(new Key(2), 'hidden', {
      value: list,
    });
    const next: any = apply(
      {},
      [
        { op: 'add', path: ['selected'], value: key },
        { op: 'add', path: ['body'], value: payload },
      ],
      { mark: markKey }
    );
    expect(next.selected).toBe(key);
    expect(next.body.hidden[0][symbol].get(next.selected)).toBe('Ada');
  });

  test('optional key inspection can fail but errors from copying still propagate', () => {
    const list = new Proxy([1], {
      ownKeys() {
        throw new Error('cannot enumerate');
      },
    });
    const patches: Patches = [
      { op: 'add', path: ['selected'], value: new Key(1) },
      { op: 'add', path: ['list'], value: list },
    ];
    expect(apply({}, patches, { mark: markKey })).toEqual({
      selected: new Key(1),
      list: [1],
    });
    const value = {
      get required() {
        throw new Error('cannot copy');
      },
    };
    expect(() =>
      apply({}, [...patches, { op: 'add', path: ['body'], value }], {
        mark: markKey,
      })
    ).toThrow('cannot copy');
  });

  test('key lookup and copying do not call collection overrides twice', () => {
    for (const selectFirst of [true, false]) {
      const key = new Key(1);
      const map = new Map([[key, 'Ada']]);
      const set = new Set([map]);
      const entries = vi.spyOn(map, 'entries');
      const iterate = vi.spyOn(set, Symbol.iterator);
      const patches: Patches = [
        { op: 'add', path: ['selected'], value: key },
        { op: 'add', path: ['items'], value: set },
      ];
      const next: any = apply({}, selectFirst ? patches : patches.reverse(), {
        mark: markKey,
      });
      expect(next.selected).toBe(key);
      expect([...next.items][0].get(next.selected)).toBe('Ada');
      expect(entries.mock.calls.length).toBeLessThanOrEqual(1);
      expect(iterate.mock.calls.length).toBeLessThanOrEqual(1);
    }
  });

  for (const enableAutoFreeze of [false, true]) {
    test.each([false, true])(
      `a marked patch value keeps its Map key identity (freeze ${enableAutoFreeze}, array path %s)`,
      (pathAsArray) => {
        const key = new Key(1);
        const other = new Key(1);
        const base = {
          selected: null as Key | null,
          records: new Map([
            [key, 'Ada'],
            [other, 'Bob'],
          ]),
        };
        const options = { mark: markKey, enableAutoFreeze };
        const [state, forward, inverse] = create(
          base,
          (draft) => {
            draft.selected = key;
          },
          { ...options, enablePatches: { pathAsArray } }
        );
        const result = apply(base, forward, options);
        expect(result.selected).toBe(state.selected);
        expect(result.records.get(result.selected!)).toBe('Ada');
        expect(result.records.get(other)).toBe('Bob');
        const undone = apply(result, inverse, options);
        expect(undone.selected).toBeNull();
        expect(apply(undone, forward, options).selected).toBe(key);
      }
    );
  }

  test('a marked patch object can contain both a key and its Map', () => {
    const key = { id: 1 };
    const entry = new Entry(key);
    const base = { entry: null as Entry | null };
    const result = apply(
      base,
      [{ op: 'replace', path: ['entry'], value: entry }],
      { mark: markKey }
    );
    expect(result.entry).not.toBe(entry);
    expect(result.entry!.records).not.toBe(entry.records);
    expect(result.entry!.records.get(result.entry!.selected)).toBe('Ada');
    expect(result.entry!.records.has(key)).toBe(true);
  });

  test('plain data and a key found at the root leave unrelated branches alone', () => {
    let scans = 0;
    const untouched = new Proxy(
      {},
      {
        ownKeys() {
          scans++;
          return [];
        },
      }
    );
    const row = { id: 1 };
    const result = apply(
      { untouched, row: null as typeof row | null },
      [{ op: 'replace', path: ['row'], value: row }],
      { mark: markKey }
    );
    expect(result.row).toEqual(row);
    expect(result.row).not.toBe(row);
    const key = new Key(1);
    const next = apply(
      {
        untouched,
        records: new Map([[key, 'Ada']]),
        selected: null as Key | null,
      },
      [{ op: 'replace', path: ['selected'], value: key }],
      { mark: markKey }
    );
    expect(next.records.get(next.selected!)).toBe('Ada');
    expect(scans).toBe(0);
  });

  test.each([true, false])(
    'a marked patch value never calls unrelated Map or Set methods (freeze %s)',
    (enableAutoFreeze) => {
      let calls = 0;
      class Names extends Map<string, number> {
        has(name: string) {
          calls++;
          return super.has(name.toLowerCase());
        }
      }
      class Counter extends Map {
        reads = 0;
        has(key: unknown) {
          this.reads++;
          return super.has(key);
        }
      }
      const flags = new Set([1]);
      const codes = new Map();
      const method = {
        get() {
          calls++;
          throw new Error('unrelated method');
        },
      };
      Object.defineProperty(codes, 'has', method);
      Object.defineProperty(flags, 'forEach', method);
      const base = {
        names: new Names([['a', 1]]),
        counter: new Counter(),
        codes,
        flags,
        selected: null as Key | null,
      };
      const item = new Key(1);
      const options = { mark: markKey, enableAutoFreeze };
      const [, changes, undo] = create(
        base,
        (draft) => {
          draft.selected = item;
        },
        { ...options, enablePatches: true }
      );
      const next = apply(base, changes, options);
      expect(next.selected).toEqual(item);
      expect(next.selected).not.toBe(item);
      expect(next.counter).toBe(base.counter);
      expect(base.counter.reads).toBe(0);
      expect(apply(next, undo, options).selected).toBeNull();
      expect(calls).toBe(0);
    }
  );

  test('a marked non-key does not traverse unrelated state or enumerate sibling collections', () => {
    let visits = 0;
    const touched = () => {
      visits++;
      throw new Error('unexpected access');
    };
    const row = new Proxy({}, { ownKeys: touched });
    const records = new Map([['a', 1]]);
    const flags = new Set([1]);
    Object.defineProperty(records, Symbol.iterator, { get: touched });
    Object.defineProperty(flags, Symbol.iterator, { get: touched });
    const base = {
      records,
      flags,
      hidden: row,
      opaque: new Proxy(
        {},
        {
          getPrototypeOf() {
            throw new Error('opaque proxy');
          },
        }
      ),
      rows: new Proxy(Array(10000).fill(row), {
        ownKeys: touched,
        getOwnPropertyDescriptor: touched,
      }),
      proxyMap: new Proxy(new Map(), {}),
      proxySet: new Proxy(new Set(), {}),
      selected: null as Key | null,
    };
    const item = new Key(1);
    const result = apply(
      base,
      [{ op: 'replace', path: ['selected'], value: item }],
      { mark: markKey }
    );
    expect(result.selected).toBeInstanceOf(Key);
    expect(result.selected).not.toBe(item);
    expect(result.rows).toBe(base.rows);
    expect(visits).toBe(0);
  });

  test('a sibling Map uses native key identity even when has is overridden', () => {
    const key = new Key(1);
    const other = new Key(1);
    class Registry extends Map<Key, string> {
      has(): boolean {
        throw new Error('custom has');
      }
    }
    const records = new Registry([[key, 'Ada']]);
    const result = apply(
      { records, list: [] as Key[] },
      [{ op: 'replace', path: ['list'], value: [other, key] }],
      { mark: markKey }
    );
    expect(result.list[0]).not.toBe(other);
    expect(result.records.get(result.list[1])).toBe('Ada');
    expect(result.list[1]).toBe(key);
  });

  test('a patch sees sibling Maps at each record on its path and copies non-keys', () => {
    const a = new Key(1);
    const b = new Key(2);
    const other = new Key(1);
    const base = {
      first: new Map([[a, 'Ada']]),
      nested: { second: new Map([[b, 'Bob']]), list: [] as Key[] },
    };
    const result = apply(
      base,
      [{ op: 'replace', path: ['nested', 'list'], value: [a, b, other, a] }],
      { mark: markKey }
    );
    const { list } = result.nested;
    expect(result.first.get(list[0])).toBe('Ada');
    expect(result.nested.second.get(list[1])).toBe('Bob');
    expect(list[2]).not.toBe(other);
    expect(list[3]).toBe(a);
  });

  test('a Map in another branch never changes how an unrelated patch is copied', () => {
    const key = new Key(1);
    const base = {
      nested: {
        records: new Map([[key, 'Ada']]),
        selected: null as Key | null,
      },
      selected: null as Key | null,
    };
    const patches: Patches = [
      { op: 'replace', path: ['nested', 'selected'], value: key },
      { op: 'replace', path: ['selected'], value: key },
    ];
    for (const changes of [patches, patches.slice().reverse()]) {
      const next = apply(base, changes, { mark: markKey });
      expect(next.nested.records.get(next.nested.selected!)).toBe('Ada');
      expect(next.selected).not.toBe(key);
      expect(next.selected).toEqual(key);
      expect(next.nested.records).toBe(base.nested.records);
    }
  });

  test('keys in another patch and nested containers keep their identity in either order', () => {
    const key = new Key(1);
    const records = new Map([[key, 'Ada']]);
    const patches: Patches = [
      { op: 'add', path: ['selected'], value: key },
      { op: 'add', path: ['list'], value: [new Set([records])] },
    ];
    for (const order of [patches, patches.slice().reverse()]) {
      const replay: any = apply({}, order, { mark: markKey });
      const [map] = replay.list[0];
      expect(map).not.toBe(records);
      expect(map.get(replay.selected)).toBe('Ada');
      expect(replay.selected).toBe(key);
    }
  });

  test('apply on a draft sees new Map keys without evaluating unrelated getters', () => {
    const key = new Key(1);
    const base = {
      records: new Map<Key, string>(),
      selected: null as Key | null,
      untouched: {
        get value(): never {
          throw new Error('unrelated getter');
        },
      },
    };
    const next = create(
      base,
      (draft) => {
        draft.records.set(key, 'Ada');
        apply(draft, [{ op: 'replace', path: ['selected'], value: key }]);
      },
      { mark: markKey }
    );
    expect(next.records.get(next.selected!)).toBe('Ada');
    expect(next.untouched).toBe(base.untouched);
  });

  test('keys in draft and forwarding collections supplied as patch values', () => {
    const key = new Key(1);
    const records = new Map([[key, 'Ada']]);
    const proxy = new Proxy(records, {
      get(target, prop) {
        const value = Reflect.get(target, prop);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    const base = {
      records,
      group: new Set([records]),
      selected: null as Key | null,
      copies: [] as Map<Key, string>[],
      groups: new Set<Map<Key, string>>(),
    };
    const result = create(
      base,
      (draft) => {
        apply(draft, [
          { op: 'replace', path: ['selected'], value: key },
          { op: 'replace', path: ['copies'], value: [proxy, draft.records] },
          { op: 'replace', path: ['groups'], value: draft.group },
        ]);
      },
      { mark: markKey }
    );
    expect(result.selected).toBe(key);
    for (const map of [...result.copies, ...result.groups]) {
      expect(map).not.toBe(records);
      expect(map.get(result.selected!)).toBe('Ada');
    }
  });

  test('a key used in a Map path keeps its identity in either patch order', () => {
    const key = new Key(1);
    const base = {
      selected: null as Key | null,
      records: new Map<Key, string>(),
    };
    const [state, patches] = create(
      base,
      (draft) => {
        draft.selected = key;
        draft.records.set(key, 'Ada');
      },
      { mark: markKey, enablePatches: true }
    );
    for (const order of [patches, patches.slice().reverse()]) {
      const replay = apply(base, order, { mark: markKey });
      expect(replay.selected).toBe(state.selected);
      expect(replay.records.get(key)).toBe('Ada');
      expect(replay.records.get(replay.selected!)).toBe('Ada');
    }
  });

  test('a patch through a Set detaches only the edited reference to a key', () => {
    const key = new Key(1);
    const records = new Map([[key, 'Ada']]);
    const base = { records, values: new Set<Key>() };
    const result = apply(
      base,
      [
        { op: 'add', path: ['values', 0], value: key },
        { op: 'add', path: ['values', 1], value: new Key(2) },
        { op: 'replace', path: ['values', 0, 'id'], value: 3 },
      ],
      { mark: markKey }
    );
    expect([...result.values].map((item) => item.id)).toEqual([3, 2]);
    expect(result.records.has(key)).toBe(true);
    expect(key.id).toBe(1);
  });

  test.each(['patch', 'recipe'])(
    'editing a selected key in a later %s on the same draft leaves the Map key untouched',
    (edit) => {
      const key = new Key(1);
      const base = {
        selected: null as Key | null,
        records: new Map([[key, 'Ada']]),
      };
      const select: Patches = [
        { op: 'replace', path: ['selected'], value: key },
      ];
      const [next, forward, inverse] = create(
        base,
        (draft) => {
          apply(draft, select);
          if (edit === 'recipe') draft.selected!.id = 2;
          else
            apply(draft, [
              { op: 'replace', path: ['selected', 'id'], value: 2 },
            ]);
        },
        { mark: markKey, enablePatches: true }
      );
      expect(key.id).toBe(1);
      expect(next.records.get(key)).toBe('Ada');
      expect(next.selected!.id).toBe(2);
      expect(next.selected).not.toBe(key);
      // The edit belongs to the containing assignment, never the root.
      expect(forward).toEqual([
        { op: 'replace', path: ['selected'], value: new Key(2) },
      ]);
      expect(apply(base, forward, { mark: markKey })).toEqual(next);
      expect(apply(next, inverse, { mark: markKey })).toEqual(base);
    }
  );

  test('a later patch editing a selected key leaves the original Map and patches intact', () => {
    const key = new Key(1);
    const base = {
      selected: null as Key | null,
      records: new Map([[key, 'Ada']]),
    };
    const patches: Patches = [
      { op: 'replace', path: ['selected'], value: key },
      { op: 'replace', path: ['selected', 'id'], value: 2 },
    ];
    const result = apply(base, patches, { mark: markKey });
    expect(result.selected!.id).toBe(2);
    expect(result.selected).not.toBe(key);
    expect(result.records.get(key)).toBe('Ada');
    expect(key.id).toBe(1);
    expect(patches[0].value).toBe(key);
  });

  test('own symbol keys are copied', () => {
    const key = Symbol('key');
    const flag = Symbol('flag');
    const empty = Symbol('empty');
    const base: any = { item: null };
    const [state, patches] = create(
      base,
      (draft: any) => {
        draft.item = { [key]: { deep: 1 }, [flag]: true, [empty]: null, x: 1 };
      },
      { enablePatches: true }
    );
    const next = apply(base, patches);
    expect(next.item[key]).toStrictEqual({ deep: 1 });
    expect(next.item[key]).not.toBe(state.item[key]);
    expect(next.item[flag]).toBe(true);
    expect(next.item[empty]).toBeNull();
    expect(next).toStrictEqual(state);
  });

  test('an own __proto__ key stays a data property', () => {
    const value = JSON.parse('{"__proto__":{"flag":1},"x":2}');
    const base: any = { item: null };
    const [state, patches] = create(
      base,
      (draft: any) => {
        draft.item = value;
      },
      { enablePatches: true }
    );
    const next = apply(base, patches);
    expect(Object.getPrototypeOf(next.item)).toBe(Object.prototype);
    expect(next.item.flag).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(next.item, '__proto__')).toEqual({
      value: { flag: 1 },
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(next.item).not.toBe(state.item);
    expect(next.item.x).toBe(2);
  });

  test('nested values are copied, not shared', () => {
    const base: any = { item: null };
    const [state, patches] = create(
      base,
      (draft: any) => {
        draft.item = {
          list: [{ id: 1 }],
          map: new Map([['a', { v: 1 }]]),
          set: new Set([1]),
          date: new Date(0),
        };
      },
      { enablePatches: true }
    );
    const next = apply(base, patches);
    expect(next).toStrictEqual(state);
    expect(next.item.list[0]).not.toBe(state.item.list[0]);
    expect(next.item.map.get('a')).not.toBe(state.item.map.get('a'));
    expect(next.item.set).not.toBe(state.item.set);
    expect(next.item.date).toBe(state.item.date);
  });

  test('a value that the mark copies with a function is copied with auto-freeze', () => {
    class Stamp {
      constructor(public value: number) {}
    }
    const mark = (value: unknown) =>
      value instanceof Stamp ? () => new Stamp(value.value) : undefined;
    const stamp = new Stamp(1);
    const next: any = apply(
      { list: [] } as any,
      [{ op: 'add', path: ['list', 0], value: stamp }] as Patches,
      { enableAutoFreeze: true, mark }
    );
    expect(next.list[0]).toBeInstanceOf(Stamp);
    expect(next.list[0]).not.toBe(stamp);
    expect(next.list[0].value).toBe(1);
  });

  test('the values that a marked object inherits stay on its prototype', () => {
    class Config {
      x = { n: 1 };
    }
    const shared = { n: 2 };
    Object.assign(Config.prototype, { shared });
    const mark = (value: unknown) =>
      value instanceof Config ? ('immutable' as const) : undefined;
    const value = new Config();
    const next: any = apply(
      { list: [] } as any,
      [{ op: 'add', path: ['list', 0], value }] as Patches,
      { mark }
    );
    expect(next.list[0]).toBeInstanceOf(Config);
    expect(next.list[0].x).toEqual({ n: 1 });
    expect(next.list[0].x).not.toBe(value.x);
    expect(Object.prototype.hasOwnProperty.call(next.list[0], 'shared')).toBe(
      false
    );
    expect(next.list[0].shared).toBe(shared);
  });

  test('objects that the mark makes draftable are copied with their prototype', () => {
    class Point {
      constructor(
        public x: number,
        public y: number
      ) {}
    }
    const mark = (value: unknown) =>
      value instanceof Point ? ('immutable' as const) : markSimpleObject(value);
    const point = new Point(1, 2);
    const simple = Object.assign(Object.create(null), { nested: { n: 1 } });
    const patches = [
      { op: 'add', path: ['point'], value: point },
      { op: 'replace', path: ['point', 'x'], value: 3 },
      { op: 'add', path: ['simple'], value: simple },
      { op: 'replace', path: ['simple', 'nested', 'n'], value: 2 },
    ] as Patches;
    const check = (next: any) => {
      expect(next.point).toBeInstanceOf(Point);
      expect(next.point).not.toBe(point);
      expect({ ...next.point }).toEqual({ x: 3, y: 2 });
      expect(Object.getPrototypeOf(next.simple)).toBeNull();
      expect(next.simple.nested).toEqual({ n: 2 });
      // The values of the patches stay as they were.
      expect({ ...point }).toEqual({ x: 1, y: 2 });
      expect(simple.nested).toEqual({ n: 1 });
      expect(patches[0].value).toBe(point);
    };
    check(apply({} as any, patches, { mark }));
    // Applied to a draft, the patches follow the mark of its producer.
    check(
      create(
        {} as any,
        (draft) => {
          apply(draft, patches);
        },
        { mark }
      )
    );
  });

  test('marked copies clone non-enumerable own objects and tolerate readonly/getter properties', () => {
    class Secret {
      constructor(secret: { n: number }) {
        Object.defineProperty(this, 'secret', {
          value: secret,
          enumerable: false,
          writable: true,
          configurable: true,
        });
      }
    }
    const inner = { n: 1 };
    const secretInst: any = new Secret(inner);
    const nextSecret: any = apply(
      { s: null } as any,
      [{ op: 'replace', path: ['s'], value: secretInst }],
      { mark: (v) => (v instanceof Secret ? 'immutable' : undefined) }
    );
    expect(nextSecret.s).toBeInstanceOf(Secret);
    expect(nextSecret.s.secret).toEqual({ n: 1 });
    expect(nextSecret.s.secret).not.toBe(inner);

    class ReadonlyBox {
      constructor() {
        Object.defineProperty(this, 'meta', {
          value: { n: 1 },
          enumerable: true,
          writable: false,
        });
        Object.defineProperty(this, 'computed', {
          enumerable: true,
          get() {
            return { n: 2 };
          },
        });
      }
    }
    const nextBox: any = apply(
      { b: null } as any,
      [{ op: 'replace', path: ['b'], value: new ReadonlyBox() }],
      {
        mark: (v) =>
          v instanceof ReadonlyBox ? () => new ReadonlyBox() : undefined,
      }
    );
    expect(nextBox.b).toBeInstanceOf(ReadonlyBox);
    expect(nextBox.b.meta).toEqual({ n: 1 });
  });

  test('Map and Set subclasses requiring an iterable constructor argument replay cleanly', () => {
    class StrictMap<K, V> extends Map<K, V> {
      initialSize: number;
      constructor(entries: Iterable<readonly [K, V]>) {
        const list: [K, V][] = [];
        for (const pair of entries) list.push([pair[0], pair[1]]);
        super(list);
        this.initialSize = list.length;
      }
    }
    class StrictSet<T> extends Set<T> {
      initialSize: number;
      constructor(items: Iterable<T>) {
        const list = [...items];
        super(list);
        this.initialSize = list.length;
      }
    }
    for (const enableAutoFreeze of [false, true]) {
      const base: {
        m?: StrictMap<string, { n: number }>;
        s?: StrictSet<{ n: number }>;
      } = {};
      const item = { n: 1 };
      const [next, patches] = create(
        base,
        (draft) => {
          draft.m = new StrictMap([['a', item]]);
          draft.s = new StrictSet([{ n: 2 }]);
        },
        { enablePatches: true, enableAutoFreeze }
      );
      const replayed = apply(base, patches, { enableAutoFreeze });
      expect(replayed.m).toBeInstanceOf(StrictMap);
      expect((replayed.m as StrictMap<string, { n: number }>).initialSize).toBe(
        1
      );
      expect(replayed.m!.get('a')).toEqual({ n: 1 });
      expect(replayed.m!.get('a')).not.toBe(item);
      expect(replayed.s).toBeInstanceOf(StrictSet);
      expect((replayed.s as StrictSet<{ n: number }>).initialSize).toBe(1);
      expect([...replayed.s!]).toEqual([{ n: 2 }]);
      expect(replayed).toEqual(next);
    }
  });
});

test('a Map key that is an array stays one path segment', () => {
  const key = ['key'];
  const nested = ['nested'];
  const gone = ['gone'];
  const base = new Map<string[], any>([
    [key, 1],
    [nested, { v: 1 }],
    [gone, 3],
  ]);
  const [state, patches, inversePatches] = create(
    base,
    (draft) => {
      draft.get(nested).v = 2;
      draft.set(key, 2);
      draft.delete(gone);
    },
    { enablePatches: true }
  );
  expect(patches).toStrictEqual([
    { op: 'replace', path: [nested, 'v'], value: 2 },
    { op: 'replace', path: [key], value: 2 },
    { op: 'remove', path: [gone] },
  ]);
  const next = apply(base, patches);
  expect([...next]).toStrictEqual([...state]);
  expect(next.get(key)).toBe(2);
  expect(next.has(gone)).toBe(false);
  const previous = apply(state, inversePatches);
  expect([...previous]).toStrictEqual([...base]);
  expect(previous.get(key)).toBe(1);
  expect(previous.get(gone)).toBe(3);
});

test('a patch path keeps Map keys that are objects as they are', () => {
  let conversions = 0;
  const keys = [
    Object.create(null),
    {
      [Symbol.toPrimitive]: () => {
        conversions += 1;
        return 'key';
      },
    },
  ];
  for (const key of keys) {
    const base = new Map<object, { value: number }>([[key, { value: 0 }]]);
    const [state, patches, inversePatches] = create(
      base,
      (draft) => {
        draft.get(key)!.value = 1;
      },
      { enablePatches: true }
    );
    expect(patches).toStrictEqual([
      { op: 'replace', path: [key, 'value'], value: 1 },
    ]);
    expect(apply(base, patches).get(key)).toEqual({ value: 1 });
    expect(apply(state, inversePatches).get(key)).toEqual({ value: 0 });
  }
  expect(conversions).toBe(0);
});

// The limit that the patches guide describes for Sets of objects.
test('Set patches remove object elements by identity', () => {
  const base = new Set<any>();
  const [state, patches, inversePatches] = create(
    base,
    (draft) => {
      draft.add({ x: 1 });
    },
    { enablePatches: true }
  );
  const undone = apply(state, inversePatches);
  expect(undone.size).toBe(0);
  const redone = apply(undone, patches);
  expect([...redone]).toStrictEqual([{ x: 1 }]);
  expect([...redone][0]).not.toBe([...state][0]);
  expect(apply(redone, inversePatches).size).toBe(1);
  const numbers = create(
    new Set([1]),
    (draft) => {
      draft.add(2);
    },
    { enablePatches: true }
  );
  const replayed = apply(new Set([1]), numbers[1]);
  expect([...apply(replayed, numbers[2])]).toStrictEqual([1]);
});

describe('objects of the application on a patch path', () => {
  // A proxy of the application that rejects reading symbol keys.
  const rejectSymbols = <T extends object>(value: T) =>
    new Proxy(value, {
      get(target, key, receiver) {
        if (typeof key === 'symbol') throw new Error('Unsupported symbol');
        return Reflect.get(target, key, receiver);
      },
    });

  test('are changed in place by a mutable application', () => {
    const root = rejectSymbols({ value: 1 });
    apply(root, [{ op: 'replace', path: ['value'], value: 2 }], {
      mutable: true,
    });
    expect(root.value).toBe(2);
    const item = rejectSymbols({ value: 1 });
    apply({ item }, [{ op: 'replace', path: ['item', 'value'], value: 2 }], {
      mutable: true,
    });
    expect(item.value).toBe(2);
  });

  test('are changed in place under a mutable mark', () => {
    const item = rejectSymbols({ value: 1 });
    const state = apply(
      { item },
      [{ op: 'replace', path: ['item', 'value'], value: 2 }],
      { mark: (value, { mutable }) => (value === item ? mutable : undefined) }
    );
    expect(state.item).toBe(item);
    expect(item.value).toBe(2);
  });
});
