/* eslint-disable no-shadow */
/* eslint-disable prefer-regex-literals */
/* eslint-disable no-unused-expressions */
/* eslint-disable consistent-return */
/* eslint-disable no-param-reassign */
import { create, unsafe } from '../src';

test('base with strict mode', () => {
  class Foobar {
    bar = 1;
  }

  const foobar = new Foobar();
  const foobar0 = new Foobar();
  const data = {
    foo: {
      bar: 'str',
    },
    foobar,
    foobar0,
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foobar.bar = 2;
      });
      draft.foo.bar = 'new str';
      const foobar0 = unsafe(() => draft.foobar0);
      foobar0.bar = 3;
    },
    {
      strict: true,
    }
  );
  expect(state).toEqual({
    foo: {
      bar: 'new str',
    },
    foobar,
    foobar0,
  });
  expect(state).not.toBe(data);
  expect(state.foo).not.toBe(data.foo);
  expect(state.foobar).toBe(foobar);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foobar.bar = 2;
      },
      {
        strict: true,
      }
    );
  }).toThrow();
});

test('base without strict mode', () => {
  class Foobar {
    bar = 1;
  }

  const foobar = new Foobar();
  const data = {
    foo: {
      bar: 'str',
    },
    foobar,
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foobar.bar = 2;
      });
      draft.foo.bar = 'new str';
    },
    {
      strict: false,
    }
  );
  expect(state).toEqual({
    foo: {
      bar: 'new str',
    },
    foobar,
  });
  expect(state).not.toBe(data);
  expect(state.foo).not.toBe(data.foo);
  expect(state.foobar).toBe(foobar);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foobar.bar = 2;
      },
      {
        strict: false,
      }
    );
  }).not.toThrow();
});

test('access primitive type and immutable object', () => {
  [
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
    // immutable object
    {},
    [],
    new Set(),
    new Map(),
  ].forEach((value) => {
    expect(() => {
      create(
        { value },
        (draft) => {
          draft.value;
        },
        {
          strict: true,
        }
      );
    }).not.toThrow();
  });
});

test('access mutable type', () => {
  [new Date(), new RegExp(''), new Error(), new ArrayBuffer(8)].forEach(
    (value) => {
      expect(() => {
        create(
          { value },
          (draft) => {
            unsafe(() => {
              draft.value;
            });
          },
          {
            strict: true,
          }
        );
      }).not.toThrow();
      expect(() => {
        create(
          { value },
          (draft) => {
            draft.value;
          },
          {
            strict: true,
          }
        );
      }).toThrow();
      expect(() => {
        create(
          { value },
          (draft) => {
            unsafe(() => {
              draft.value;
            });
            draft.value;
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      // array
      expect(() => {
        create(
          { value: [value] },
          (draft) => {
            unsafe(() => {
              draft.value[0];
            });
          },
          {
            strict: true,
          }
        );
      }).not.toThrow();

      expect(() => {
        create(
          { value: [value] },
          (draft) => {
            draft.value[0];
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      expect(() => {
        create(
          { value: [value] },
          (draft) => {
            unsafe(() => {
              draft.value[0];
            });
            draft.value[0];
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      // set
      expect(() => {
        create(
          { value: new Set([value]) },
          (draft) => {
            unsafe(() => {
              draft.value.values().next().value;
            });
          },
          {
            strict: true,
          }
        );
      }).not.toThrow();

      expect(() => {
        create(
          { value: new Set([value]) },
          (draft) => {
            draft.value.values().next().value;
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      expect(() => {
        create(
          { value: new Set([value]) },
          (draft) => {
            unsafe(() => {
              draft.value.values().next().value;
            });
            draft.value.values().next().value;
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      // map
      expect(() => {
        create(
          { value: new Map([[0, value]]) },
          (draft) => {
            unsafe(() => {
              draft.value.get(0);
            });
          },
          {
            strict: true,
          }
        );
      }).not.toThrow();

      expect(() => {
        create(
          { value: new Map([[0, value]]) },
          (draft) => {
            draft.value.get(0);
          },
          {
            strict: true,
          }
        );
      }).toThrow();

      expect(() => {
        create(
          { value: new Map([[0, value]]) },
          (draft) => {
            unsafe(() => {
              draft.value.get(0);
            });
            draft.value.get(0);
          },
          {
            strict: true,
          }
        );
      }).toThrow();
    }
  );
});

test('base with immutable mark in strict mode', () => {
  class Foobar {
    bar = 1;
  }

  const foobar = new Foobar();
  const data = {
    foo: {
      bar: 'str',
    },
    foobar,
  };

  const state = create(
    data,
    (draft) => {
      draft.foobar.bar = 2;
      draft.foo.bar = 'new str';
    },
    {
      strict: true,
      mark: (target, { immutable }) => {
        if (target instanceof Foobar) {
          return immutable;
        }
      },
    }
  );
  const foobar2 = new Foobar();
  foobar2.bar = 2;
  expect(state).toEqual({
    foo: {
      bar: 'new str',
    },
    foobar: foobar2,
  });
  expect(state).not.toBe(data);
  expect(state.foo).not.toBe(data.foo);
  expect(state.foobar).not.toBe(foobar);
});

test('object with mutable mark in strict mode', () => {
  const foo = {
    bar: 'str',
  };
  const data = {
    foo,
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foo.bar = 'new str';
      });
    },
    {
      strict: true,
      mark: (target, { mutable }) => {
        if (target === foo) {
          return mutable;
        }
      },
    }
  );
  expect(state).toBe(data);
  expect(state.foo).toBe(data.foo);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foo.bar = 'new str';
      },
      {
        strict: true,
        mark: (target, { mutable }) => {
          if (target === foo) {
            return mutable;
          }
        },
      }
    );
  }).toThrow();
});

test('array with mutable mark in strict mode', () => {
  const foo = {
    bar: 'str',
  };
  const data = {
    foo: [foo],
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foo[0].bar = 'new str';
      });
    },
    {
      strict: true,
      mark: (target, { mutable }) => {
        if (target === foo) {
          return mutable;
        }
      },
    }
  );
  expect(state).toBe(data);
  expect(state.foo).toBe(data.foo);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foo[0].bar = 'new str';
      },
      {
        strict: true,
        mark: (target, { mutable }) => {
          if (target === foo) {
            return mutable;
          }
        },
      }
    );
  }).toThrow();
});

test('set with mutable mark in strict mode', () => {
  const foo = {
    bar: 'str',
  };
  const data = {
    foo: new Set([foo]),
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foo.values().next().value!.bar = 'new str';
      });
    },
    {
      strict: true,
      mark: (target, { mutable }) => {
        if (target === foo) {
          return mutable;
        }
      },
    }
  );
  expect(state).toBe(data);
  expect(state.foo).toBe(data.foo);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foo.values().next().value!.bar = 'new str';
      },
      {
        strict: true,
        mark: (target, { mutable }) => {
          if (target === foo) {
            return mutable;
          }
        },
      }
    );
  }).toThrow();
});

test('map with mutable mark in strict mode', () => {
  const foo = {
    bar: 'str',
  };
  const data = {
    foo: new Map([[0, foo]]),
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.foo.get(0)!.bar = 'new str';
      });
    },
    {
      strict: true,
      mark: (target, { mutable }) => {
        if (target === foo) {
          return mutable;
        }
      },
    }
  );
  expect(state).toBe(data);
  expect(state.foo).toBe(data.foo);
  expect(() => {
    create(
      data,
      (draft) => {
        draft.foo.get(0)!.bar = 'new str';
      },
      {
        strict: true,
        mark: (target, { mutable }) => {
          if (target === foo) {
            return mutable;
          }
        },
      }
    );
  }).toThrow();
});

test('change Date instance - custom shallow copy', () => {
  const data = {
    foo: {
      bar: 'str',
    },
    date: new Date(0),
  };

  const state = create(
    data,
    (draft) => {
      draft.date.setMilliseconds(42);
    },
    {
      strict: true,
      mark: (target) => {
        if (target instanceof Date) return () => new Date(target.getTime());
      },
    }
  );
  expect(data).not.toBe(state);
  expect(data.foo).toBe(state.foo);
  expect(data.date).not.toBe(state.date);
  expect(state.date.getTime()).toBe(42);
  expect(data.date.getTime()).not.toBe(42);
});

test('change Date instance', () => {
  const data = {
    foo: {
      bar: 'str',
    },
    date: new Date(0),
  };

  const state = create(
    data,
    (draft) => {
      unsafe(() => {
        draft.date.setMilliseconds(42);
      });
    },
    {
      strict: true,
    }
  );
  expect(data).toBe(state);
  expect(data.foo).toBe(state.foo);
  expect(data.date).toBe(state.date);
  expect(state.date.getTime()).toBe(42);
});

test('a nested unsafe() keeps the access of the outer call', () => {
  const base = { date: new Date(0), list: [new Date(1)] };
  create(
    base,
    (draft) => {
      unsafe(() => {
        expect(unsafe(() => draft.date)).toBe(base.date);
        expect(draft.date).toBe(base.date);
        try {
          unsafe(() => {
            throw new Error('inner');
          });
        } catch {
          // The outer call can still read mutable data.
        }
        expect(draft.list[0]).toBe(base.list[0]);
      });
      expect(() => draft.date).toThrow(
        `Strict mode: Mutable data cannot be accessed directly, please use 'unsafe(callback)' wrap.`
      );
    },
    { strict: true }
  );
});

test('strict mode checks a mutable value that a prototype getter of a draft returns', () => {
  const config = { level: 1 };
  class Store {
    get config() {
      return config;
    }
  }
  const data = { store: new Store() };
  expect(() =>
    create(
      data,
      (draft) => {
        draft.store.config;
      },
      {
        strict: true,
        mark: (target, { immutable, mutable }) => {
          if (target instanceof Store) return immutable;
          if (target === config) return mutable;
        },
      }
    )
  ).toThrow();
  const state = create(
    data,
    (draft) => {
      expect(unsafe(() => draft.store.config)).toBe(config);
    },
    {
      strict: true,
      mark: (target, { immutable, mutable }) => {
        if (target instanceof Store) return immutable;
        if (target === config) return mutable;
      },
    }
  );
  expect(state).toBe(data);
});

test('strict reads reuse children marked by the identity of the original', () => {
  class Row {
    count = 0;
  }
  const rows = [new Row(), new Row(), new Row(), new Row()];
  const marked = new WeakSet(rows);
  const base = {
    first: rows[0],
    second: rows[1],
    alias: null as Row | null,
    array: rows.slice(0, 2),
    map: new Map([['entry', rows[2]]]),
    set: new Set([rows[3]]),
    unmarked: new Row(),
  };
  const next = create(
    base,
    (draft) => {
      const { first, second, array, map, set } = draft;
      expect(draft.first).toBe(first);
      expect(draft.second).toBe(second);
      draft.alias = second;
      expect(draft.alias).toBe(second);
      const [a, b] = array;
      expect(array[0]).toBe(a);
      expect(array[1]).toBe(b);
      const entry = map.get('entry')!;
      expect(map.get('entry')).toBe(entry);
      expect([...map.values()][0]).toBe(entry);
      const [item] = set;
      expect([...set][0]).toBe(item);
      first.count++;
      b.count++;
      entry.count++;
      item.count++;
      expect(() => draft.unmarked).toThrow(/Strict mode/);
      expect(unsafe(() => draft.unmarked)).toBe(base.unmarked);
    },
    {
      strict: true,
      mark: (value, { immutable }) =>
        marked.has(value) ? immutable : undefined,
    }
  );
  expect(next.first.count).toBe(1);
  expect(next.array[1].count).toBe(1);
  expect(next.map.get('entry')!.count).toBe(1);
  expect([...next.set][0].count).toBe(1);
  expect(rows.map((row) => row.count)).toEqual([0, 0, 0, 0]);
});
