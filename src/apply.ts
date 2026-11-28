import { Operation, DraftType } from './interface';
import type {
  Draft,
  Patches,
  ApplyImmutableOptions,
  ApplyMutableOptions,
  ApplyOptions,
  ApplyResult,
} from './interface';
import {
  deepClone,
  deepFreeze,
  getType,
  has,
  safeGetProxyDraft,
  unescapePath,
} from './utils';
import { create } from './create';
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
  const mutable = (applyOptions as ApplyMutableOptions)?.mutable;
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
    // Patch values are copied with the mark of the draft, which may make
    // objects draftable; its other options are for drafts, not for copies.
    const mark = mutable ? undefined : safeGetProxyDraft(draft)?.options.mark;
    const options = mark ? { mark } : undefined;
    patches.forEach((patch) => {
      const { path: _path, op } = patch;
      const path = unescapePath(_path);
      // Only an add or replace patch, handled above, can apply to the root.
      if (!path.length) die(ErrorCode.CannotApplyPatch, path);
      let base: any = draft;
      for (let index = 0; index < path.length - 1; index += 1) {
        const parentType = getTargetType(base);
        let key = path[index];
        // Map keys and Set positions retain their native identity/semantics.
        if (parentType <= DraftType.Array) {
          key = normalizePatchKey(key);
          if (
            key === '__proto__' ||
            key === 'constructor' ||
            (typeof base === 'function' && key === 'prototype')
          ) {
            die(ErrorCode.ReservedPatchAttribute);
          }
        }
        if (parentType === DraftType.Set) {
          // A Set item is found at its index in the array of the Set's items,
          // so that no other key, such as `__proto__`, reads a property that
          // the array inherits. No number names such a property. The key is
          // converted once, so that the check and the read use the same key.
          key = normalizePatchKey(key);
          base = Array.from(base);
          if (typeof key !== 'number' && !has(base, key))
            die(ErrorCode.CannotApplyPatch, path);
        }
        base = parentType === DraftType.Map ? base.get(key) : base[key];
        if (typeof base !== 'object' || base === null) {
          die(ErrorCode.CannotApplyPatch, path);
        }
      }

      const type = getTargetType(base);
      // ensure the original patch is not modified.
      const value = deepClone(patch.value, options);
      let key = path[path.length - 1];
      // The last segment is assigned, and an assignment to `__proto__` sets
      // the prototype of an object or array instead of a property, as one to
      // `prototype` sets the prototype of the instances of a function.
      if (type <= DraftType.Array) {
        // Array add/remove use splice indices, which follow ToNumber instead.
        if (type === DraftType.Object || op === Operation.Replace) {
          key = normalizePatchKey(key);
        }
        if (
          key === '__proto__' ||
          (typeof base === 'function' && key === 'prototype')
        ) {
          die(ErrorCode.ReservedPatchAttribute);
        }
      }
      switch (op) {
        case Operation.Replace:
          switch (type) {
            case DraftType.Map:
              return base.set(key, value);
            case DraftType.Set:
              return die(ErrorCode.ReplacePatchOnSet);
            default:
              return (base[key] = value);
          }
        case Operation.Add:
          switch (type) {
            case DraftType.Array:
              // If the "-" character is used to
              // index the end of the array (see [RFC6901](https://datatracker.ietf.org/doc/html/rfc6902)),
              // this has the effect of appending the value to the array.
              return key === '-'
                ? base.push(value)
                : base.splice(key as number, 0, value);
            case DraftType.Map:
              return base.set(key, value);
            case DraftType.Set:
              return base.add(value);
            default:
              return (base[key] = value);
          }
        case Operation.Remove:
          switch (type) {
            case DraftType.Array:
              return base.splice(key as number, 1);
            case DraftType.Map:
              return base.delete(key);
            case DraftType.Set:
              return base.delete(patch.value);
            default:
              return delete base[key];
          }
        default:
          die(ErrorCode.UnsupportedPatchOperation, op);
      }
    });
  };
  if (mutable) {
    if (__DEV__) {
      if (
        Object.keys(applyOptions!).filter((key) => key !== 'mutable').length
      ) {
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
    if ((applyOptions as ApplyImmutableOptions<F>)?.enableAutoFreeze) {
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
    ...(rootDraft?.options.mark ? { mark: rootDraft.options.mark } : undefined),
    enablePatches: false,
  }) as T as ApplyResult<T, F, A>;
}
