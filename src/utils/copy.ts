import {
  DraftType,
  FrozenData,
  type Options,
  type ProxyDraft,
} from '../interface';
import { dataTypes } from '../constant';
import {
  getType,
  getValue,
  isDraft,
  isObject,
  isDraftable,
  iterateSet,
} from './draft';
import { frozenData } from './deepFreeze';
import { hasOwn, isPlainArray } from './proto';
import { die, ErrorCode } from '../error';

export function strictCopy(target: any) {
  const proto = Object.getPrototypeOf(target);
  const copy = Object.create(proto);
  Reflect.ownKeys(target).forEach((key) => {
    const desc = Reflect.getOwnPropertyDescriptor(target, key)!;
    // Assignment must not run a prototype setter or write through __proto__.
    if (
      desc.writable &&
      desc.enumerable &&
      desc.configurable &&
      key !== '__proto__' &&
      !(key in copy)
    ) {
      copy[key] = desc.value;
    } else {
      // Materialize accessors once and make frozen fields editable.
      Reflect.defineProperty(
        copy,
        key,
        desc.writable
          ? desc
          : {
              configurable: true,
              writable: true,
              enumerable: desc.enumerable,
              value: 'value' in desc ? desc.value : target[key],
            }
      );
    }
  });
  return copy;
}

const propIsEnum = Object.prototype.propertyIsEnumerable;

/**
 * Plain objects with at most this many own enumerable string keys are copied
 * with object spread, which V8 clones in one step. Wider objects are copied
 * key by key into a dictionary-mode object: a map transition per key is far
 * slower there, and whether V8 stays in fast mode depends on transitions that
 * other code may have created for the same key sequence.
 */
const SPREAD_KEY_LIMIT = 128;

// A frozen enumerable data field cannot become an accessor. For a wide
// marked input, keep a plain template so spread can copy its fields without
// invoking prototype setters. Later edits can copy the result directly.
function copyObject(
  original: Record<PropertyKey, any>,
  strict: boolean,
  node?: ProxyDraft
) {
  const keys = !strict && Object.keys(original);
  if (!__DEV__ && node && node.finalities.canAutoFreeze) {
    // With at most eight fields, checking the copy during freezing costs
    // less than inserting every row of a bulk update into the weak map.
    // Marked instances still need their descriptors and prototype.
    if (keys && keys.length <= 8) return { ...original };
    const previous = frozenData.get(original);
    let data = previous;
    if (!data && Object.isFrozen(original)) {
      const ownKeys = Reflect.ownKeys(original);
      if (
        ownKeys.every((key) => {
          const desc = Reflect.getOwnPropertyDescriptor(original, key)!;
          return desc.enumerable && 'value' in desc;
        })
      ) {
        data =
          ownKeys.length <= SPREAD_KEY_LIMIT
            ? FrozenData.Data
            : strict
              ? { ...original }
              : FrozenData.CacheCopy;
        frozenData.set(original, data);
      }
    }
    if (data) {
      // Cache the first result and carry the check along successive edits.
      // A reused narrow input can produce many independent results. Leave
      // those out of the cache until a recipe actually edits one of them.
      node.frozenData =
        previous === FrozenData.Data ? FrozenData.Data : FrozenData.CacheCopy;
      if (isObject(data))
        return Object.setPrototypeOf(
          { ...data },
          Object.getPrototypeOf(original)
        );
      if (strict)
        return { __proto__: Object.getPrototypeOf(original), ...original };
    }
  }
  if (!keys) return strictCopy(original);
  if (keys.length <= SPREAD_KEY_LIMIT) return { ...original };
  // Fill the dictionary without a prototype, so inherited setters (including
  // __proto__) cannot intercept a key or create untracked child properties.
  const copy = Object.create(null);
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    copy[key] = original[key];
  }
  for (const key of Object.getOwnPropertySymbols(original)) {
    if (propIsEnum.call(original, key)) {
      copy[key] = original[key];
    }
  }
  return Object.setPrototypeOf(copy, Object.prototype);
}

// Copies an array with `concat`, which keeps holes and creates the copy
// through `Symbol.species`. `concat` puts an array whose
// `Symbol.isConcatSpreadable` is false into the copy as one element instead,
// so such an array is copied with `slice`.
function concatCopy(original: any[]) {
  const copy = Array.prototype.concat.call(original);
  return copy.length === 1 && copy[0] === original
    ? Array.prototype.slice.call(original)
    : copy;
}

const arrayValues = Array.prototype[Symbol.iterator];
const arrayIterator = Object.getPrototypeOf(arrayValues.call([]));
const arrayIteratorNext = arrayIterator.next;

/**
 * `concat` leaves V8's fast path for frozen, sealed and non-extensible arrays
 * and takes about ten times as long as a spread there. A spread copies a
 * plain array the same way when none of the iterators it calls has been
 * replaced, and any holes it turned into `undefined` are restored from the
 * original.
 */
function copyLockedArray(original: any[], node?: ProxyDraft) {
  if (
    Array.prototype[Symbol.iterator] !== arrayValues ||
    arrayIterator.next !== arrayIteratorNext ||
    !isPlainArray(original) ||
    hasOwn.call(original, Symbol.iterator)
  ) {
    return concatCopy(original);
  }
  const copy = [...original];
  if (!__DEV__ && node) {
    if (frozenData.has(original)) {
      node.frozenData = FrozenData.CacheCopy;
      return copy;
    }
    if (Object.isFrozen(original)) {
      let dense = true;
      let i = 0;
      for (; i < original.length; i++) {
        const desc = Reflect.getOwnPropertyDescriptor(original, i);
        // A getter or inherited element can yield a fresh value on each copy.
        if (desc ? desc.get : i in original) break;
        if (!desc) dense = false;
      }
      if (i === original.length) {
        if (dense) frozenData.set(original, FrozenData.CacheCopy);
        node.frozenData = dense ? FrozenData.CacheCopy : FrozenData.Sparse;
      }
    }
  }
  const firstUndefined = copy.indexOf(undefined);
  if (firstUndefined === -1) return copy;
  for (let index = firstUndefined; index < original.length; index += 1) {
    if (copy[index] === undefined && !(index in original)) {
      delete copy[index];
    }
  }
  return copy;
}

// Use the prototype constructor even if the collection shadows it.
export function copyCollection(target: any, iterable: Iterable<any>) {
  return new (Object.getPrototypeOf(target).constructor)(iterable);
}

export function shallowCopy(
  original: any,
  options?: Options<any, any>,
  node?: ProxyDraft
) {
  let markResult: any;
  if (Array.isArray(original)) {
    // With auto-freeze, the arrays of a state are frozen; otherwise checking
    // for that would cost more than it saves.
    return options && options.enableAutoFreeze && !Object.isExtensible(original)
      ? copyLockedArray(original, node)
      : concatCopy(original);
  } else if (original instanceof Set) {
    if (Object.getPrototypeOf(original) !== Set.prototype) {
      const copy = copyCollection(original, original.values());
      // The copy of a Set draft holds the original items in their order,
      // whatever the subclass's constructor or `add` does with them.
      Set.prototype.clear.call(copy);
      for (const item of iterateSet(original))
        Set.prototype.add.call(copy, item);
      return copy;
    }
    // The Set draft of an outer create() call has no Set internals.
    return !isDraft(original) && Set.prototype.difference
      ? Set.prototype.difference.call(original, new Set())
      : new Set(original.values());
  } else if (original instanceof Map) {
    return copyCollection(original, original);
  } else if (
    options &&
    options.mark &&
    ((markResult = options.mark(original, dataTypes)),
    markResult !== undefined) &&
    markResult !== dataTypes.mutable
  ) {
    if (markResult === dataTypes.immutable) {
      return copyObject(original, true, node);
    } else if (typeof markResult === 'function') {
      if (__DEV__ && (options.enablePatches || options.enableAutoFreeze)) {
        throw new Error(
          `You can't use mark and patches or auto freeze together.`
        );
      }
      return markResult();
    }
    die(ErrorCode.UnsupportedMarkResult, markResult);
  } else if (
    typeof original === 'object' &&
    Object.getPrototypeOf(original) === Object.prototype
  ) {
    return copyObject(original, false, node);
  } else {
    die(ErrorCode.InvalidMark);
  }
}

export function ensureShallowCopy(target: ProxyDraft) {
  if (target.copy) return;
  target.copy = shallowCopy(target.original, target.options, target)!;
}

type CloneOptions = Options<any, any> & {
  draftKey: (value: object) => object | undefined;
};

function deepClone<T>(target: T, options?: CloneOptions, inMarked?: boolean): T;
function deepClone(target: any, options?: CloneOptions, inMarked = false): any {
  if (!isDraftable(target, options)) return getValue(target);
  const type = getType(target);
  const plain = Object.getPrototypeOf(target) === Object.prototype;
  const marked = inMarked || (!plain && type === DraftType.Object);
  if (marked && options) {
    const draft = options.draftKey(target);
    if (draft) return draft;
  }
  // Keep the prototype of marked instances and the own enumerable keys
  // of plain objects, including symbols and a data property named __proto__.
  if (plain) {
    const copy: Record<PropertyKey, any> = { ...target };
    for (const key in copy) {
      if (hasOwn.call(copy, key) && isObject(copy[key]))
        copy[key] = deepClone(copy[key], options, marked);
    }
    for (const key of Object.getOwnPropertySymbols(copy)) {
      if (isObject(copy[key]))
        copy[key] = deepClone(copy[key], options, marked);
    }
    return copy;
  }
  const clone = (value: any) => deepClone(value, options, marked);
  if (type === DraftType.Array) return target.map(clone);
  if (type === DraftType.Map || type === DraftType.Set) {
    // Construct a subclass with its populated iterable, retaining Map keys.
    return copyCollection(
      target,
      type === DraftType.Map
        ? Array.from((target as Map<any, any>).entries(), ([k, v]) => [
            k,
            clone(v),
          ])
        : Array.from(target, clone)
    );
  }
  const copy = shallowCopy(target, options);
  Reflect.ownKeys(copy).forEach((key) => {
    const desc = Reflect.getOwnPropertyDescriptor(copy, key)!;
    if (desc.writable && isObject(desc.value)) {
      copy[key] = clone(desc.value);
    }
  });
  return copy;
}

export { deepClone };
