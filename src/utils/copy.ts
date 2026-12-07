import type { Options, ProxyDraft } from '../interface';
import { dataTypes } from '../constant';
import { getValue, isDraft, isDraftable, iterateSet } from './draft';
import { isBaseMapInstance, isBaseSetInstance, isPlainArray } from './proto';
import { die, ErrorCode } from '../error';

function strictCopyKey(
  target: any,
  copy: any,
  proto: any,
  key: string | symbol
) {
  let desc = Reflect.getOwnPropertyDescriptor(target, key)!;
  // An assignment to `__proto__` would set the prototype of the copy, and a
  // prototype property may be a setter or non-writable, so those and non-
  // enumerable, accessor, or writable-but-non-configurable properties use
  // `defineProperty`. Frozen enumerable data properties become writable and
  // configurable, matching a direct assignment.
  if (
    key !== '__proto__' &&
    desc.enumerable &&
    !desc.get &&
    !desc.set &&
    (!desc.writable || desc.configurable) &&
    (proto === null || !(key in proto))
  ) {
    copy[key] = desc.value;
    return;
  }
  // for freeze
  if (!desc.writable) {
    desc.writable = true;
    desc.configurable = true;
  }
  if (desc.get || desc.set)
    desc = {
      configurable: true,
      writable: true,
      enumerable: desc.enumerable,
      value: target[key],
    };
  Reflect.defineProperty(copy, key, desc);
}

function strictCopy(target: any) {
  const proto = Object.getPrototypeOf(target);
  const copy = Object.create(proto);
  const names = Object.getOwnPropertyNames(target);
  for (let index = 0; index < names.length; index += 1) {
    strictCopyKey(target, copy, proto, names[index]);
  }
  const symbols = Object.getOwnPropertySymbols(target);
  for (let index = 0; index < symbols.length; index += 1) {
    strictCopyKey(target, copy, proto, symbols[index]);
  }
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

function copyPlainObject(original: any) {
  const keys = Object.keys(original);
  if (keys.length <= SPREAD_KEY_LIMIT) {
    // Own enumerable string and symbol keys, like the loop below.
    return { ...original };
  }
  const copy: Record<string | symbol, any> = {};
  // Deleting a property that is not the last one switches the object to
  // dictionary mode, so the wide copy inserts in constant time per key.
  copy.a = 1;
  copy.b = 1;
  delete copy.a;
  delete copy.b;
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    if (key === '__proto__') {
      // An own `__proto__` key (e.g. from JSON.parse) must stay a data
      // property instead of changing the copy's prototype.
      Object.defineProperty(copy, key, {
        value: original[key],
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      copy[key] = original[key];
    }
  }
  const symbols = Object.getOwnPropertySymbols(original);
  for (let index = 0; index < symbols.length; index += 1) {
    const key = symbols[index];
    if (propIsEnum.call(original, key)) {
      copy[key] = original[key];
    }
  }
  return copy;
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

// Frozen large plain arrays confirmed to hold no holes and no own
// `Symbol.iterator`; neither their elements nor their length can change.
// Small arrays scan faster than WeakSet bookkeeping, so only arrays above the
// threshold are cached.
const knownDenseFrozen = new WeakSet<any[]>();
const DENSE_CACHE_MIN_LENGTH = 256;

/**
 * `concat` leaves V8's fast path for frozen, sealed and non-extensible arrays
 * and takes about ten times as long as a spread there. A spread copies a
 * plain array the same way when none of the iterators it calls has been
 * replaced, and any holes it turned into `undefined` are restored from the
 * original. Large frozen arrays verified to hold no `undefined` or holes are
 * cached so later copies skip the scan.
 */
function copyLockedArray(original: any[]) {
  if (
    Array.prototype[Symbol.iterator] !== arrayValues ||
    arrayIterator.next !== arrayIteratorNext
  ) {
    return concatCopy(original);
  }
  const cacheable = original.length > DENSE_CACHE_MIN_LENGTH;
  if (cacheable && knownDenseFrozen.has(original)) {
    return [...original];
  }
  if (
    !isPlainArray(original) ||
    Object.prototype.hasOwnProperty.call(original, Symbol.iterator)
  ) {
    return concatCopy(original);
  }
  const copy = [...original];
  const firstUndefined = copy.indexOf(undefined);
  if (firstUndefined === -1) {
    if (cacheable && Object.isFrozen(original)) {
      knownDenseFrozen.add(original);
    }
    return copy;
  }
  for (let index = firstUndefined; index < original.length; index += 1) {
    if (copy[index] === undefined && !(index in original)) {
      delete copy[index];
    }
  }
  return copy;
}

export function shallowCopy(original: any, options?: Options<any, any>) {
  let markResult: any;
  if (Array.isArray(original)) {
    // With auto-freeze, the arrays of a state are frozen; otherwise checking
    // for that would cost more than it saves.
    return options?.enableAutoFreeze && !Object.isExtensible(original)
      ? copyLockedArray(original)
      : concatCopy(original);
  } else if (original instanceof Set) {
    if (!isBaseSetInstance(original)) {
      const SubClass = Object.getPrototypeOf(original).constructor;
      const copy = new SubClass(original.values());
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
    if (!isBaseMapInstance(original)) {
      const SubClass = Object.getPrototypeOf(original).constructor;
      return new SubClass(original);
    }
    return new Map(original);
  } else if (
    options?.mark &&
    ((markResult = options.mark(original, dataTypes)),
    markResult !== undefined) &&
    markResult !== dataTypes.mutable
  ) {
    if (markResult === dataTypes.immutable) {
      return strictCopy(original);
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
    return copyPlainObject(original);
  } else {
    die(ErrorCode.InvalidMark);
  }
}

export function ensureShallowCopy(target: ProxyDraft) {
  if (target.copy) return;
  target.copy = shallowCopy(target.original, target.options)!;
}

function deepClone<T>(target: T, options?: Options<any, any>): T;
function deepClone(target: any, options?: Options<any, any>): any {
  if (!isDraftable(target, options)) return getValue(target);
  if (Array.isArray(target)) {
    return target.map((value) => deepClone(value, options));
  }
  if (target instanceof Map) {
    const iterable = Array.from(target.entries()).map(([k, v]) => [
      k,
      deepClone(v, options),
    ]) as Iterable<readonly [any, any]>;
    if (!isBaseMapInstance(target)) {
      const SubClass = Object.getPrototypeOf(target).constructor;
      return new SubClass(iterable);
    }
    return new Map(iterable);
  }
  if (target instanceof Set) {
    const iterable = Array.from(target).map((value) =>
      deepClone(value, options)
    );
    if (!isBaseSetInstance(target)) {
      const SubClass = Object.getPrototypeOf(target).constructor;
      return new SubClass(iterable);
    }
    return new Set(iterable);
  }
  if (Object.getPrototypeOf(target) !== Object.prototype) {
    // An object that only the mark makes draftable is copied as its drafts
    // are, with its prototype, which keeps the values it inherits; the values
    // of its writable own properties are copied in turn.
    const copy = shallowCopy(target, options);
    Reflect.ownKeys(copy).forEach((key) => {
      const desc = Reflect.getOwnPropertyDescriptor(copy, key)!;
      if (desc.writable && typeof desc.value === 'object' && desc.value) {
        copy[key] = deepClone(desc.value, options);
      }
    });
    return copy;
  }
  // Own enumerable string and symbol keys, as drafts copy plain objects. The
  // spread keeps an own `__proto__` key a data property, and assignments to
  // the copy's own keys cannot change its prototype.
  const copy = { ...target };
  for (const key in copy) {
    const value = copy[key];
    if (typeof value === 'object' && value !== null) {
      copy[key] = deepClone(value, options);
    }
  }
  const symbols = Object.getOwnPropertySymbols(copy);
  for (let index = 0; index < symbols.length; index += 1) {
    const value = copy[symbols[index]];
    if (typeof value === 'object' && value !== null) {
      copy[symbols[index]] = deepClone(value, options);
    }
  }
  return copy;
}

export { deepClone };
