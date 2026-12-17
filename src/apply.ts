import { Operation, DraftType } from './interface';
import type {
  Draft,
  ProxyDraft,
  Patches,
  ApplyImmutableOptions,
  ApplyMutableOptions,
  ApplyOptions,
  ApplyResult,
} from './interface';
import {
  deepClone,
  deepFreeze,
  isDraftable,
  isObject,
  iterateSet,
  getType,
  latest,
  has,
  safeGetProxyDraft,
  unescapePath,
} from './utils';
import { arrayDraftKey } from './array';
import { create } from './create';
import { createDraft } from './draft';
import { die, ErrorCode } from './error';

// A draft knows its type, which `getType` would find only through the traps of
// its proxy. Any other value is typed as before.
function getPatchTargetType(value: any) {
  const proxyDraft = safeGetProxyDraft(value);
  return proxyDraft ? proxyDraft.type : getType(value);
}

function normalizePatchKey(key: any) {
  // Let JavaScript perform ToPropertyKey once, including a Symbol result.
  // Primitive keys cannot disguise a reserved name and need no conversion here.
  return typeof key === 'object' || typeof key === 'function'
    ? Reflect.ownKeys({ [key]: 0 })[0]
    : key;
}

// Look only at data properties. Accessors may return a different value on
// every read, and may have side effects even on otherwise untouched fields.
function dataValues(
  value: object,
  visit: (value: any) => void,
  payload = false
) {
  // Owners can hold a Map in any own field. In a payload, deepClone copies
  // only array indices, enumerable plain fields and all marked fields.
  const array = payload && Array.isArray(value);
  const plain = payload && Object.getPrototypeOf(value) === Object.prototype;
  for (const name of Reflect.ownKeys(value)) {
    if (!array || typeof arrayDraftKey(name) === 'number') {
      const desc = Reflect.getOwnPropertyDescriptor(value, name);
      if (desc && (!plain || desc.enumerable)) visit(desc.value);
    }
  }
}

function mapEntries(map: Map<any, any>) {
  try {
    return Map.prototype.entries.call(map);
  } catch {
    // Drafts and forwarding proxies have no Map internal slots.
    return map.entries();
  }
}

// A Map may be added after a patch selecting one of its keys. Index keys in
// the batch lazily, including Maps nested inside other patch values.
function makeKeyLookup(patches: Patches, options: ProxyDraft['options']) {
  const keys = new Set<object>();
  const values = new Set<object>();
  const visit = (value: unknown) => {
    if (isObject(value)) values.add(value);
  };
  const addKey = (key: unknown) => {
    if (isObject(key)) keys.add(key);
  };
  for (const { path, op, value } of patches) {
    if (op === Operation.Add || op === Operation.Replace) visit(value);
    if (Array.isArray(path)) path.forEach(addKey);
  }
  // Set.forEach also visits the values added while scanning a container.
  values.forEach((value) => {
    try {
      if (ArrayBuffer.isView(value) || !isDraftable(value, options)) return;
      if (value instanceof Map) {
        for (const [key, entry] of mapEntries(value)) {
          addKey(key);
          visit(entry);
        }
      } else if (value instanceof Set) {
        for (const entry of iterateSet(value)) visit(entry);
      } else dataValues(value, visit, true);
    } catch {
      // A proxy may reject inspection. Let the actual copy report any
      // failure reading the fields that it needs.
    }
  });

  // Groups are scoped to individual path owners. Never probe a sibling
  // Map through a user-defined has() or enumerate its entries.
  const byOwner = new Map<object, Map<any, any>[]>();
  const source = (owner: object) => {
    const draft = safeGetProxyDraft(owner);
    return draft ? latest(draft) : owner;
  };
  return (key: object, owners: object[]) => {
    if (keys.has(key)) return true;
    for (const owner of owners) {
      let maps = byOwner.get(owner);
      if (!maps) {
        const record = source(owner);
        maps = [];
        byOwner.set(owner, maps);
        const add = (value: any) => {
          try {
            if (value instanceof Map) maps!.push(source(value));
          } catch {
            // An opaque proxy may reject prototype inspection.
          }
        };
        if (getType(record) === DraftType.Object) dataValues(record, add);
        else add(record);
      }
      for (const map of maps) {
        try {
          if (Map.prototype.has.call(map, key)) return true;
        } catch {
          // Forwarding proxies can inherit Map.prototype without Map data.
        }
      }
    }
    return false;
  };
}

function cloneOptions(target: ProxyDraft, patches: Patches) {
  const owners: object[] = [];
  let isKey: ReturnType<typeof makeKeyLookup> | undefined;
  return {
    mark: target.options.mark,
    owners,
    draftKey(value: object) {
      if (!isKey) isKey = makeKeyLookup(patches, target.options);
      // Share untouched keys. Later writes edit a draft of the reference.
      if (!isKey(value, owners)) return;
      return createDraft(value, null, undefined, target.finalities, {
        ...target.options,
        enablePatches: false,
      });
    },
  };
}

/**
 * `apply(state, patches)` to apply patches to state
 *
 * ## Example
 *
 * ```ts
 * import { create, apply } from 'mutative';
 *
 * const baseState = { foo: { bar: 'str' }, arr: [] };
 * const [state, patches] = create(
 *   baseState,
 *   (draft) => {
 *     draft.foo.bar = 'str2';
 *   },
 *   { enablePatches: true }
 * );
 * expect(state).toEqual({ foo: { bar: 'str2' }, arr: [] });
 * expect(patches).toEqual([{ op: 'replace', path: ['foo', 'bar'], value: 'str2' }]);
 * expect(state).toEqual(apply(baseState, patches));
 * ```
 */
export function apply<
  T extends object,
  F extends boolean = false,
  _A extends ApplyOptions<boolean> | undefined = ApplyImmutableOptions<F>,
>(
  state: T,
  patches: Patches,
  applyOptions?: undefined
): ApplyResult<T, F, undefined>;
export function apply<
  T extends object,
  F extends boolean = false,
  A extends ApplyOptions<boolean> | undefined = ApplyImmutableOptions<F>,
>(state: T, patches: Patches, applyOptions: A): ApplyResult<T, F, A>;
// A wrapper may supply A explicitly while forwarding optional options. Keep
// undefined in its result, but prefer the exact overload above when present.
export function apply<
  T extends object,
  F extends boolean = false,
  A extends ApplyOptions<boolean> | undefined = ApplyImmutableOptions<F>,
>(
  state: T,
  patches: Patches,
  applyOptions?: A
): ApplyResult<T, F, A | undefined>;
// With an explicit T, A takes its default instead of being inferred. Keep
// mutable options available without making calls with no options return void.
export function apply<T extends object, F extends boolean = false>(
  state: T,
  patches: Patches,
  applyOptions: { mutable: true }
): ApplyResult<T, F, { mutable: true }>;
export function apply<T extends object, F extends boolean = false>(
  state: T,
  patches: Patches,
  applyOptions: ApplyMutableOptions | undefined
): ApplyResult<T, F, ApplyMutableOptions | undefined>;
export function apply<
  T extends object,
  F extends boolean = false,
  A extends ApplyOptions<boolean> | undefined = ApplyImmutableOptions<F>,
>(state: T, patches: Patches, applyOptions?: A): ApplyResult<T, F, A> {
  const mutable = applyOptions && (applyOptions as ApplyMutableOptions).mutable;
  const rootDraft = mutable ? null : safeGetProxyDraft(state);
  if (rootDraft && applyOptions !== undefined) {
    die(ErrorCode.ApplyOptionsToDraft);
  }
  let i: number;
  for (i = patches.length - 1; i >= 0; i -= 1) {
    const { value, op, path } = patches[i];
    // An empty path, an array or a JSON Pointer, is the root, which an add
    // patch replaces as a replace patch does.
    if (!path.length && (op === Operation.Replace || op === Operation.Add)) {
      // A mutable application changes the state in place and returns nothing,
      // so it cannot replace the state with another value.
      if (mutable && value !== state) die(ErrorCode.ReplaceMutableRoot);
      state = value;
      break;
    }
  }
  if (i > -1) {
    patches = patches.slice(i + 1);
  }
  // The objects that a mutable application changes in place are not drafts.
  const getTargetType = mutable ? getType : getPatchTargetType;
  const mutate = (draft: Draft<T> | T) => {
    const target = !mutable && safeGetProxyDraft(draft);
    const options =
      target && target.options.mark ? cloneOptions(target, patches) : undefined;
    patches.forEach((patch) => {
      const { path: _path, op } = patch;
      const path = unescapePath(_path);
      // Only an add or replace patch, handled above, can apply to the root.
      if (!path.length) die(ErrorCode.CannotApplyPatch, path);
      let base: any = draft;
      let key: string | number;
      let type: DraftType;
      for (let index = 0; ; index += 1) {
        // A root replacement may have left a primitive. A function at the
        // root still needs the reserved property checks below.
        if (!isObject(base) && (index !== 0 || typeof base !== 'function')) {
          die(ErrorCode.CannotApplyPatch, path);
        }
        type = getTargetType(base);
        if (options) options.owners[index] = base;
        key = path[index];
        const last = index === path.length - 1;
        // Map keys and Set positions retain their native semantics. Array
        // splice indices follow ToNumber, all other properties ToPropertyKey.
        if (type <= DraftType.Array) {
          if (!last || type === DraftType.Object || op === Operation.Replace) {
            key = normalizePatchKey(key);
          }
          if (
            key === '__proto__' ||
            (!last && key === 'constructor') ||
            (typeof base === 'function' && key === 'prototype')
          ) {
            die(ErrorCode.ReservedPatchAttribute);
          }
        }
        if (last) break;
        if (type === DraftType.Set) {
          // A Set item is found at its index in the array of the Set's items,
          // so that no other key, such as `__proto__`, reads a property that
          // the array inherits. No number names such a property. The key is
          // converted once, so that the check and the read use the same key.
          key = normalizePatchKey(key);
          base = Array.from(base);
          if (typeof key !== 'number' && !has(base, key))
            die(ErrorCode.CannotApplyPatch, path);
        }
        base = type === DraftType.Map ? base.get(key) : base[key];
      }

      if (op === Operation.Remove) {
        if (type === DraftType.Array) base.splice(key as number, 1);
        else if (type === DraftType.Map) base.delete(key);
        else if (type === DraftType.Set) base.delete(patch.value);
        else delete base[key];
        return;
      }
      if (op !== Operation.Add && op !== Operation.Replace) {
        die(ErrorCode.UnsupportedPatchOperation, op);
      }
      // Copy the payload before any subsequent patch can write through it.
      if (options) options.owners.length = path.length;
      const value = deepClone(patch.value, options);
      if (type === DraftType.Map) {
        base.set(key, value);
      } else if (type === DraftType.Set) {
        if (op === Operation.Replace) die(ErrorCode.ReplacePatchOnSet);
        base.add(value);
      } else if (type === DraftType.Array && op === Operation.Add) {
        // RFC 6902 uses "-" to append to the array.
        if (key === '-') base.push(value);
        else base.splice(key as number, 0, value);
      } else {
        base[key] = value;
      }
    });
  };
  if (mutable) {
    if (__DEV__) {
      if (Object.keys(applyOptions!).some((key) => key !== 'mutable')) {
        console.warn(
          'The "mutable" option is not allowed to be used with other options.'
        );
      }
    }
    mutate(state);
    return undefined as ApplyResult<T, F, A>;
  }
  // The value that the last patch replaced the root with is the result when
  // no patch follows, also a value that create() cannot draft, such as a
  // Date.
  if (i > -1 && !patches.length) {
    if (
      applyOptions &&
      (applyOptions as ApplyImmutableOptions<F>).enableAutoFreeze
    ) {
      deepFreeze(state);
    }
    return state as ApplyResult<T, F, A>;
  }
  if (rootDraft && i === -1) {
    mutate(state as Draft<T>);
    return state as ApplyResult<T, F, A>;
  }
  return create<T, F>(state, mutate, {
    ...(applyOptions as ApplyOptions<F>),
    ...(rootDraft && { mark: rootDraft.options.mark }),
    enablePatches: false,
  }) as T as ApplyResult<T, F, A>;
}
