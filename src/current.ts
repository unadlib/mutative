import {
  type Draft,
  DraftType,
  type Options,
  type ProxyDraft,
} from './interface';
import {
  copyCollection,
  forEach,
  get,
  getProxyDraft,
  getType,
  isDraft,
  isObject,
  isDraftable,
  isEqual,
  iterateSet,
  latest,
  replaceSetItems,
  set,
  setItemValue,
  shallowCopy,
  strictCopy,
} from './utils';
import { dataTypes } from './constant';
import { checksReads } from './unsafe';
import { die, ErrorCode } from './error';

// Only development builds read `containsDraft`, so production builds keep no
// state for the warnings.
export function handleReturnValue(
  rootDraft: ProxyDraft | null,
  value: object,
  useRawReturn?: boolean
) {
  let containsDraft = false;
  // With auto-freeze, the state is frozen, so production builds do not search
  // frozen objects, the returned value included, or the values they hold,
  // which spares searching state built from earlier states. Without it,
  // values are rarely frozen and checking would cost more than it saves.
  const skipsFrozen = rootDraft && rootDraft.options.enableAutoFreeze;
  // A chain has only one path through it. Remember completed branches,
  // where the number of paths to a shared subtree could multiply.
  const parents = new Set<object>();
  // `frozen` tells development builds that a skipped object holds `target`.
  const replaceDrafts = (target: object, frozen = false) => {
    // Development still searches frozen subtrees to report hidden drafts.
    if (skipsFrozen && Object.isFrozen(target)) {
      if (!__DEV__) return;
      frozen = true;
    }
    // A frozen subtree can contain a cycle even through an unfrozen child.
    // Record each object before descending during this diagnostic walk.
    if (__DEV__ && frozen) parents.add(target);
    // The values of the drafts that a Set holds, which replace them once its
    // items are searched, so that the Set is rebuilt only once.
    let values: Map<any, any> | undefined;
    let lastChild: object | undefined;
    let branching = false;
    forEach(target, (key, item, source) => {
      if (!isObject(item)) return;
      const proxyDraft = getProxyDraft(item);
      // just handle the draft which is created by the same rootDraft
      if (
        proxyDraft &&
        rootDraft &&
        proxyDraft.finalities === rootDraft.finalities
      ) {
        if (__DEV__ && frozen) {
          throw new Error(
            `The return value holds a draft in a frozen object or in a value it holds. With auto-freeze, production builds do not search frozen objects for drafts, so do not put drafts there.`
          );
        }
        containsDraft = true;
        const currentValue = proxyDraft.original;
        // final update value, but just handle return value
        if (source instanceof Set) {
          if (!values) values = new Map();
          values.set(item, currentValue);
        } else {
          set(source, key, currentValue);
        }
      } else if (item !== lastChild) {
        if (lastChild) branching = true;
        lastChild = item;
        if (!parents.has(item)) replaceDrafts(item, frozen);
      }
    });
    // For ordinary returns, remember completed branches. Repeated draft
    // references themselves still need to be replaced in every slot.
    if (branching) parents.add(target);
    if (values) replaceSetItems(target as Set<any>, values);
  };
  replaceDrafts(value);
  if (__DEV__) {
    if (useRawReturn) {
      if (containsDraft) {
        console.warn(
          `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.`
        );
      }
    } else if (!containsDraft) {
      console.warn(
        `The return value does not contain any draft, please use 'rawReturn()' to wrap the return value to improve performance.`
      );
    }
  }
}

function getCurrent(target: any, rootOptions?: Options<any, any>) {
  const proxyDraft = getProxyDraft(target);
  // Values assigned in the recipe are no drafts; the options of the draft
  // above them decide whether a mark makes them draftable.
  const options = proxyDraft ? proxyDraft.options : rootOptions;
  if (!proxyDraft && !isDraftable(target, options)) return target;
  const type = proxyDraft ? proxyDraft.type : getType(target);
  if (proxyDraft && !proxyDraft.operated) return proxyDraft.original;
  // A changed array draft is copied from its current array, since a copy
  // through the proxy runs two traps per element. In strict mode, outside
  // `unsafe()`, the proxy checks each element it reads, so such arrays are
  // still copied through the proxy.
  const array =
    type === DraftType.Array && proxyDraft && !checksReads(proxyDraft.options)
      ? proxyDraft
      : null;
  let currentValue: any;
  let changed = false;
  function ensureShallowCopy() {
    // A marker may recognize only the original. Copy the current fields
    // through the draft, keeping the descriptors of marked objects.
    if (
      proxyDraft &&
      type === DraftType.Object &&
      options &&
      options.mark &&
      options.mark(proxyDraft.original, dataTypes) === dataTypes.immutable
    ) {
      currentValue = strictCopy(target);
      return;
    }
    currentValue =
      type === DraftType.Set
        ? proxyDraft
          ? // The items in order, with the drafts that stand for some.
            Array.from(iterateSet(latest(proxyDraft)), (item) =>
              setItemValue(proxyDraft, item)
            )
          : Array.from(target as Set<any>)
        : shallowCopy(array ? latest(array) : target, options);
  }

  if (proxyDraft) {
    // It's a proxy draft, let's create a shallow copy eagerly
    // Restore the flag instead of clearing it: current() must not unfinalize
    // a draft, which would let reads through it create drafts again and let
    // it generate its patches twice.
    const finalized = proxyDraft.finalized;
    proxyDraft.finalized = true;
    try {
      ensureShallowCopy();
    } finally {
      proxyDraft.finalized = finalized;
    }
  } else if (type === DraftType.Set) {
    // A plain Set is walked as an indexed snapshot so nested drafts can be
    // replaced by position; the Set itself is rebuilt only if that happens.
    ensureShallowCopy();
  } else {
    // It's not a proxy draft, let's use the target directly and let's see
    // lazily if we need to create a shallow copy
    currentValue = target;
  }

  forEach(currentValue, (key, value) => {
    // Every value the recipe places in an array is recorded as assigned, so
    // an object that is neither assigned nor a draft is an element of the base
    // state, which holds no drafts, even after a native method moved it.
    if (
      proxyDraft &&
      (isEqual(
        array ? proxyDraft.original[key] : get(proxyDraft.original, key),
        value
      ) ||
        (array &&
          !isDraft(value) &&
          (typeof value !== 'object' ||
            !(array.assignedMap!.size && array.assignedMap!.get(String(key))))))
    ) {
      return;
    }
    const newValue = getCurrent(value, options);
    if (newValue !== value) {
      changed = true;
      if (currentValue === target) ensureShallowCopy();
      set(currentValue, key, newValue);
    }
  });
  if (type === DraftType.Set) {
    if (!proxyDraft && !changed) return target;
    const value = proxyDraft ? proxyDraft.original : target;
    return copyCollection(value, currentValue);
  }
  return currentValue;
}

/**
 * `current(draft)` to get current state in the draft mutation function.
 *
 * ## Example
 *
 * ```ts
 * import { create, current } from 'mutative';
 *
 * const baseState = { foo: { bar: 'str' }, arr: [] };
 * const state = create(
 *   baseState,
 *   (draft) => {
 *     draft.foo.bar = 'str2';
 *     expect(current(draft.foo)).toEqual({ bar: 'str2' });
 *   },
 * );
 * ```
 */
export function current<T extends object>(target: Draft<T>): T;
/** @deprecated You should call current only on `Draft<T>` types. */
export function current<T extends object>(target: T): T;
export function current<T extends object>(target: T | Draft<T>): T {
  if (!isDraft(target)) {
    die(ErrorCode.CurrentOnNonDraft, target);
  }
  return getCurrent(target);
}
