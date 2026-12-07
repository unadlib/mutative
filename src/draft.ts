import {
  DraftType,
  FinalizeCallback,
  Finalities,
  ProxyDraft,
  Options,
  Operation,
  Patches,
} from './interface';
import { dataTypes, PROXY_DRAFT } from './constant';
import { mapMethods } from './map';
import { setMethods } from './set';
import {
  arrayMethods,
  arrayDraftKey,
  baseIndex,
  isMovedElement,
  resized,
  trackArrayMethod,
} from './array';
import { internal } from './internal';
import {
  deepFreeze,
  ensureShallowCopy,
  freezeDraftCopies,
  getDescriptor,
  getProxyDraft,
  getType,
  isEqual,
  isDraftable,
  latest,
  markChanged,
  revokeProxy,
  markFinalization,
  finalizeNode,
  safeGetProxyDraft,
} from './utils';
import { checkReadable } from './unsafe';
import { generatePatches } from './patch';
import { die, ErrorCode } from './error';

// Array indices are canonical uint32 strings below 2^32 - 1, which a scan
// finds without allocating for keys of up to nine digits. The set trap also
// accepts '-0' and '+0', as it has since #36, although they name properties.
// Other keys, symbols among them, are no indices.
function isArrayIndexKey(key: string | number | symbol) {
  if (typeof key === 'string' && key.length < 10) {
    let index = 0;
    while (index < key.length) {
      const code = key.charCodeAt(index);
      if (code < 48 || code > 57) break;
      index += 1;
    }
    if (
      index > 0 &&
      index === key.length &&
      (index === 1 || key.charCodeAt(0) !== 48)
    ) {
      return true;
    }
  }
  return key === '-0' || key === '+0' || typeof arrayDraftKey(key) === 'number';
}

const hasOwn = Object.prototype.hasOwnProperty;

function getTrap(target: ProxyDraft, key: string | number | symbol) {
  if (key === PROXY_DRAFT) return target;
  const { options, type } = target;
  const source = latest(target);

  if (type === DraftType.Map) {
    if (key === 'size') return source.size;
    const method = mapMethods[key];
    if (method !== undefined) return method;
  } else if (type === DraftType.Set) {
    if (key === 'size') return source.size;
    const method = setMethods[key];
    if (method !== undefined) return method;
  }

  // Entries and items are no properties: a property of a Map or Set draft,
  // own or inherited, is read as it is, without a draft, so neither an entry
  // whose key names it nor finalization mistakes it for one.
  if (type > DraftType.Array || !hasOwn.call(source, key)) {
    if (
      type === DraftType.Array &&
      Object.getPrototypeOf(target.original) === Array.prototype
    ) {
      // Methods of plain arrays that can run natively on the copy; see
      // `arrayMethods`. Subclasses resolve their own methods below.
      const method = arrayMethods[key as any];
      if (method !== undefined) {
        trackArrayMethod(target);
        return method;
      }
    }
    const own = type > DraftType.Array && hasOwn.call(source, key);
    const value = Reflect.get(source, key, target.proxy);
    // The objects in own properties of a Map or Set are not drafted, so strict
    // mode reads them only in `unsafe()`, unless a getter returned a draft.
    if (
      options.strict &&
      typeof value === 'object' &&
      value !== null &&
      ((own && !safeGetProxyDraft(value)) ||
        (options.mark && options.mark(value, dataTypes) === dataTypes.mutable))
    ) {
      checkReadable(value, options, true);
    }
    return value;
  }
  const value = source[key];
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  let markResult: any;
  if (options.mark) {
    markResult = options.mark(value, dataTypes);
    if (markResult === dataTypes.mutable) {
      if (options.strict) {
        checkReadable(value, options, true);
      }
      return value;
    }
  }
  const markedDraftable =
    markResult === dataTypes.immutable || typeof markResult === 'function';
  if (options.strict && !markedDraftable && !isDraftable(value)) {
    checkReadable(value, options, true);
  }
  if (target.finalized) {
    return value;
  }
  // This draft's own child at this key is returned without a proxy round
  // trip and without reading the original object. The first child is kept
  // inline; further children are registered per draft.
  if (value === target.child && key === target.childKey) return value;
  const children = target.children;
  if (
    children !== undefined &&
    (type === DraftType.Array
      ? children.drafts[key as number]
      : children.get(key)) === value
  ) {
    return value;
  }
  // Non-draftable values never reach the original object either, so an
  // accessor that returns a Date or similar is not re-invoked for a copy.
  if (!markedDraftable && !isDraftable(value)) return value;
  // Reassigned values, and fresh objects produced by an accessor on the
  // original, differ from the original at this key and are not drafted. After
  // a native array operation moved elements, an original element may sit at
  // any index, so membership in the original array decides instead, except
  // for a value the recipe assigned at this index; see `baseIndex`.
  const childKey = type === DraftType.Array ? arrayDraftKey(key) : key;
  let nodeKey = childKey;
  if (value !== target.original[key]) {
    if (type !== DraftType.Array || typeof childKey !== 'number') return value;
    nodeKey = baseIndex(target, value, childKey);
    if (nodeKey === -1) return value;
  }
  ensureShallowCopy(target);
  const draft = createDraft(value, target, nodeKey, target.finalities, options);
  target.copy![key] = draft;
  // A moved element keeps its original index as key for patch paths and is
  // finalized into its current index through a callback.
  if (nodeKey !== childKey) markFinalization(target, key, draft);
  if (type !== DraftType.Array || typeof childKey === 'number') {
    if (
      (target.child === null && target.children === undefined) ||
      target.childKey === key
    ) {
      target.child = draft;
      target.childKey = key;
    } else if (type === DraftType.Array) {
      // Keep one index per slot, even when a replaced row is drafted again.
      const registry = (target.children ??= { indices: [], drafts: [] });
      const index = childKey as number;
      if (
        index >= registry.drafts.length ||
        !hasOwn.call(registry.drafts, index)
      ) {
        registry.indices.push(index);
      }
      registry.drafts[index] = draft;
    } else {
      (target.children ??= new Map()).set(key, draft);
    }
  }
  // !case: support for custom shallow copy function
  if (typeof markResult === 'function') {
    const subProxyDraft = getProxyDraft(draft)!;
    ensureShallowCopy(subProxyDraft);
    // Trigger a custom shallow copy to update to a new copy
    markChanged(subProxyDraft, true);
    return subProxyDraft.copy;
  }
  return draft;
}

function setTrap(
  target: ProxyDraft,
  key: string | number | symbol,
  value: any
) {
  if (target.type === DraftType.Set || target.type === DraftType.Map) {
    die(ErrorCode.CannotAssignToMapOrSet);
  }
  if (
    target.type === DraftType.Array &&
    key !== 'length' &&
    !isArrayIndexKey(key)
  ) {
    die(ErrorCode.InvalidArrayIndex);
  }
  const source = latest(target);
  // An own data property shadows any prototype setter, so the prototype
  // chain only needs to be searched for keys the source does not own.
  if (!hasOwn.call(source, key)) {
    const desc = getDescriptor(source, key);
    if (desc?.set) {
      // !case: cover the case of setter
      desc.set.call(target.proxy, value);
      return true;
    }
  }
  const current = source[key];
  const currentProxyDraft = getProxyDraft(current);
  const original = target.original;
  if (currentProxyDraft && isEqual(currentProxyDraft.original, value)) {
    // !case: assigning the original object of the draft at this key drops
    // the draft. The key holds its original value again unless the draft
    // was moved here from another key, in which case it is an assignment.
    target.copy![key] = value;
    target.assignedMap = target.assignedMap ?? new Map();
    if (hasOwn.call(original, key) && isEqual(value, original[key])) {
      target.assignedMap.delete(key);
    } else {
      markChanged(target);
      target.assignedMap.set(key, true);
      markFinalization(target, key, value);
    }
    return true;
  }
  // !case: handle new props with value 'undefined'
  // The current copy decides whether the key exists: a key removed from the
  // copy, by delete or by a shrinking array method, is added back by this
  // assignment even when the original still has it.
  if (
    isEqual(value, current) &&
    (value !== undefined || hasOwn.call(source, key)) &&
    (target.arrayState === null || !isMovedElement(target, value, key))
  )
    return true;
  ensureShallowCopy(target);
  markChanged(target);
  const arrayState = target.arrayState;
  if (
    arrayState !== null &&
    ((typeof value === 'object' && value !== null) ||
      typeof value === 'function')
  ) {
    arrayState.inert = null;
  }
  if (hasOwn.call(original, key) && isEqual(value, original[key])) {
    // !case: handle the case of assigning the original non-draftable value to a draft
    target.assignedMap!.delete(key);
  } else {
    target.assignedMap!.set(key, true);
  }
  // A longer length, or an index past the end, leaves holes behind.
  const length = target.type === DraftType.Array ? target.copy!.length : -1;
  target.copy![key] = value;
  if (
    length !== -1 &&
    target.copy!.length > length + (key === 'length' ? 0 : 1)
  ) {
    resized(target, length);
  }
  markFinalization(target, key, value);
  return true;
}

function hasTrap(target: ProxyDraft, key: string | symbol) {
  return key in latest(target);
}

function ownKeysTrap(target: ProxyDraft) {
  return Reflect.ownKeys(latest(target));
}

function getOwnPropertyDescriptorTrap(
  target: ProxyDraft,
  key: string | symbol
) {
  const source = latest(target);
  const descriptor = Reflect.getOwnPropertyDescriptor(source, key);
  if (!descriptor) return descriptor;
  return {
    writable: true,
    configurable: target.type !== DraftType.Array || key !== 'length',
    enumerable: descriptor.enumerable,
    value: source[key],
  };
}

function getPrototypeOfTrap(target: ProxyDraft) {
  return Reflect.getPrototypeOf(target.original);
}

function setPrototypeOfTrap(): never {
  die(ErrorCode.CannotSetPrototypeOfDraft);
}

function definePropertyTrap(): never {
  die(ErrorCode.CannotDefinePropertyOnDraft);
}

function deletePropertyTrap(target: ProxyDraft, key: string | symbol) {
  if (target.type === DraftType.Array) {
    // A deleted index holds `undefined` afterwards. Deleting an index the
    // array does not have changes nothing, as in JavaScript; assigning
    // `undefined` to it would lengthen an array that the recipe shortened.
    // Other keys reach the set trap, which rejects them.
    if (!hasOwn.call(latest(target), key) && isArrayIndexKey(key)) return true;
    return setTrap(target, key, undefined);
  }
  if (target.type > DraftType.Array) {
    // A property is no entry or item, so deleting one leaves the record of
    // changed entries or items as it is: an own property is deleted from the
    // copy, and an inherited one, such as `get`, changes nothing. Auto-frozen
    // Maps and Sets carry own mutator guards under their method names, which
    // are not user properties.
    const source = latest(target);
    if (
      hasOwn.call(source, key) &&
      !(
        Object.isFrozen(source) &&
        (target.type === DraftType.Map ? mapMethods : setMethods)[key] !==
          undefined
      )
    ) {
      ensureShallowCopy(target);
      markChanged(target);
      delete target.copy[key];
    }
    return true;
  }
  // Only an own key of the original is deleted; an inherited one, such as
  // `toString`, leaves the object as it is.
  if (hasOwn.call(target.original, key)) {
    // !case: delete an existing key
    ensureShallowCopy(target);
    markChanged(target);
    target.assignedMap!.set(key, false);
  } else {
    target.assignedMap = target.assignedMap ?? new Map();
    // The original non-existent key has been deleted
    target.assignedMap.delete(key);
  }
  if (target.copy) delete target.copy[key];
  return true;
}

const objectHandler: ProxyHandler<ProxyDraft> = {
  get: getTrap,
  set: setTrap,
  has: hasTrap,
  ownKeys: ownKeysTrap,
  getOwnPropertyDescriptor: getOwnPropertyDescriptorTrap,
  getPrototypeOf: getPrototypeOfTrap,
  setPrototypeOf: setPrototypeOfTrap,
  defineProperty: definePropertyTrap,
  deleteProperty: deletePropertyTrap,
};

// Array drafts use a one-element array as the proxy target so that
// `Array.isArray(draft)` holds; these wrappers unwrap the state from it.
const arrayHandler: ProxyHandler<[ProxyDraft]> = {};
Object.keys(objectHandler).forEach((name) => {
  const trap = objectHandler[name as keyof ProxyHandler<ProxyDraft>] as (
    ...args: any[]
  ) => any;
  (arrayHandler as any)[name] = (target: [ProxyDraft], key: any, value: any) =>
    trap(target[0], key, value);
});

export function createDraft<T extends object>(
  original: T,
  parentDraft: ProxyDraft | null,
  key: string | number | symbol | undefined,
  finalities: Finalities,
  options: Options<any, any>
): T {
  const type = getType(original);
  // Every field is initialized here so all draft states share one shape.
  const proxyDraft: ProxyDraft = {
    type,
    finalized: false,
    operated: false,
    parent: parentDraft,
    key,
    original,
    copy: null,
    proxy: null,
    finalities,
    options,
    // The drafts of a Set draft's items and the objects it added; see
    // `src/set.ts`.
    setMap: undefined,
    assignedMap: undefined,
    callbacks: undefined,
    children: undefined,
    child: null,
    childKey: null,
    arrayState: null,
  };
  const { proxy, revoke } =
    type === DraftType.Array
      ? Proxy.revocable<any>([proxyDraft], arrayHandler)
      : Proxy.revocable<any>(proxyDraft, objectHandler);
  finalities.revoke.push(revoke);
  proxyDraft.proxy = proxy;
  finalities.draft.push(proxyDraft);
  return proxy;
}

internal.createDraft = createDraft;

// Development builds warn once, in strict mode, when a producer leaves at
// least this many drafts unchanged.
const UNCHANGED_DRAFTS_WARNING_THRESHOLD = 1000;
let unchangedDraftsWarned = false;

/**
 * Every object read through a draft becomes a draft, so a search through a
 * large draft array creates one per element it visits. Drafts that are
 * unchanged and still at the key they were read from count; elements that
 * array methods drafted when removing or moving them do not. An object or
 * array draft has a copy before it drafts a child.
 */
function warnUnchangedDrafts(finalities: Finalities) {
  let count = 0;
  for (const entry of finalities.draft) {
    if (typeof entry !== 'function' && !entry.operated) {
      const parent = entry.parent;
      if (
        parent !== null &&
        (parent.type === DraftType.Array || parent.type === DraftType.Object) &&
        parent.copy[entry.key!] === entry.proxy
      ) {
        count += 1;
      }
    }
  }
  if (count >= UNCHANGED_DRAFTS_WARNING_THRESHOLD) {
    unchangedDraftsWarned = true;
    console.warn(
      `Strict mode: the recipe left ${count} drafts unchanged; every object read through a draft becomes one. For read-only scans of large arrays, search 'current(draft.list)' instead; see https://mutative.js.org/docs/api-reference/current`
    );
  }
}

// A getter that finalization calls can draft more values; finalizing each
// newly appended range before continuing keeps LIFO order while preserving the
// list for production auto-freeze.
function finalizeRange(
  list: (ProxyDraft | FinalizeCallback)[],
  start: number,
  end: number,
  patches?: Patches,
  inversePatches?: Patches
) {
  for (let index = end - 1; index >= start; index -= 1) {
    const entry = list[index];
    const len = list.length;
    if (typeof entry === 'function') {
      entry(patches, inversePatches);
    } else {
      finalizeNode(entry, generatePatches, patches, inversePatches);
    }
    if (list.length > len) {
      finalizeRange(list, len, list.length, patches, inversePatches);
    }
  }
}

export function finalizeDraft<T>(
  result: T,
  proxyDraft: ProxyDraft | null,
  finalities: Finalities,
  options: Options<any, any>,
  hasReturnedValue?: boolean,
  returnedValue?: any
): any {
  if (__DEV__ && proxyDraft?.options.strict && !unchangedDraftsWarned) {
    warnUnchangedDrafts(finalities);
  }
  const original = proxyDraft?.original ?? result;
  const { patches, inversePatches } = finalities;
  if (proxyDraft?.operated && !hasReturnedValue) {
    const list = finalities.draft;
    finalizeRange(list, 0, list.length, patches, inversePatches);
  }
  const state = hasReturnedValue
    ? returnedValue
    : proxyDraft
      ? proxyDraft.operated
        ? proxyDraft.copy
        : proxyDraft.original
      : result;
  if (proxyDraft) {
    revokeProxy(finalities);
  }
  if (options.enableAutoFreeze && (!proxyDraft || finalities.canAutoFreeze)) {
    if (__DEV__) {
      deepFreeze(state);
    } else if (!hasReturnedValue && proxyDraft?.operated) {
      freezeDraftCopies(finalities.draft);
    } else if (
      typeof state === 'object' &&
      state !== null &&
      !Object.isFrozen(state)
    ) {
      deepFreeze(state);
    }
  }
  if (proxyDraft) {
    finalities.draft.length = 0;
  }
  if (!options.enablePatches) {
    return state;
  }
  const pathAsArray =
    typeof options.enablePatches === 'object'
      ? (options.enablePatches.pathAsArray ?? true)
      : true;
  return [
    state,
    patches && hasReturnedValue
      ? [
          {
            op: Operation.Replace,
            path: pathAsArray ? [] : '',
            value: returnedValue,
          },
        ]
      : patches,
    inversePatches && hasReturnedValue
      ? [
          {
            op: Operation.Replace,
            path: pathAsArray ? [] : '',
            value: original,
          },
        ]
      : inversePatches,
  ];
}
