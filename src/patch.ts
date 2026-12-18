import {
  DraftType,
  ADD,
  REMOVE,
  REPLACE,
  type Patch,
  Patches,
  ProxyDraft,
} from './interface';
import {
  arrayDraftKey,
  getPath,
  hasOwn,
  checkPathKey,
  get,
  getProxyDraft,
  getType,
  has,
  isEqual,
  iterateSet,
} from './utils';
import { current } from './current';

/**
 * Patch values must not contain drafts. A draft that is still present when its
 * container generates patches is represented by its original object when it
 * was not modified, or by a snapshot of its current state otherwise.
 */
function cloneIfNeeded<T>(target: T): T {
  const proxyDraft = getProxyDraft(target);
  if (!proxyDraft) return target;
  return proxyDraft.operated ? current(target as any) : proxyDraft.original;
}

// Keep the value field on writes of undefined and on Set removals.
export function valuePatch(
  op: Patch['op'],
  path: Patch['path'],
  value: any
): Patch {
  return { op, path, value };
}

// Keep a Map key that is itself an array in a single path segment.
function patchPath(base: any[], key: any, asArray: boolean) {
  // Patches retain these arrays. Allocate just the slots the path needs.
  const length = base.length;
  const path = new Array(length + 1);
  for (let i = 0; i < length; i++) path[i] = base[i];
  path[length] = key;
  if (asArray) return path;
  // JSON Pointer encodes ~ and / as ~0 and ~1, respectively.
  let pointer = '';
  for (const part of path) {
    const segment = `${part}`;
    pointer += `/${segment.replace(/[~/]/g, (char) => (char === '~' ? '~0' : '~1'))}`;
  }
  return pointer;
}

// In Node.js 24, checking an index takes about 7 ns, or 30 ns in a
// dictionary-mode array, and enumerating an own key about 150 ns. A suffix is
// checked index by index until this many holes have passed, and the rest of a
// long gap is crossed by enumerating own keys.
const SPARSE_HOLE_LIMIT = 65536;

// Patches that restore the own indices of `to` from `start` on, including
// non-enumerable ones. `indices`, if given, holds all of them, among others,
// in ascending order.
function restoreSuffix(
  to: any[],
  start: number,
  indices: number[] | null,
  basePath: any[],
  result: Patches,
  pathAsArray: boolean
) {
  const restore = (index: number) =>
    result.push(
      valuePatch(
        REPLACE,
        patchPath(basePath, index, pathAsArray),
        cloneIfNeeded(to[index])
      )
    );
  if (indices !== null) {
    for (let position = 0; position < indices.length; position += 1) {
      const index = indices[position];
      if (index >= start && index < to.length && hasOwn.call(to, index)) {
        restore(index);
      }
    }
    return;
  }
  let index = start;
  let holes = 0;
  while (index < to.length && holes <= SPARSE_HOLE_LIMIT) {
    if (hasOwn.call(to, index)) restore(index);
    else holes += 1;
    index += 1;
  }
  if (index === to.length) return;
  // Array indices only, not length or custom properties such as '1.5'.
  for (const key of Object.getOwnPropertyNames(to)) {
    const own = arrayDraftKey(key);
    if (typeof own === 'number' && own >= index && own < to.length) {
      restore(own);
    }
  }
}

// Index patches carry values, so neither an undefined value nor an index
// removal can represent a hole. Patches that turn an own index of `from` into
// a hole of `to` rebuild the suffix from there: they truncate it, grow the
// length to leave holes, then restore only own indices. Filling a hole takes
// an index patch, so only that direction rebuilds. Keeping the array itself
// supports mutable application and arrays inside Sets. `indices`, when known,
// holds every own index that `to` has from `start` on.
function rebuildSuffix(
  from: any[],
  to: any[],
  start: number,
  indices: number[] | null,
  basePath: any[],
  result: Patches,
  pathAsArray: boolean,
  arrayLengthAssignment: boolean
) {
  const lengthPath = patchPath(basePath, 'length', pathAsArray);
  const cut = Math.min(start, to.length);
  if (arrayLengthAssignment) {
    if (from.length > cut) {
      result.push(valuePatch(REPLACE, lengthPath, cut));
    }
  } else {
    for (let index = from.length - 1; index >= cut; index -= 1) {
      result.push({
        op: REMOVE,
        path: patchPath(basePath, index, pathAsArray),
      });
    }
  }
  if (to.length <= cut) return;
  // JSON cannot encode holes. Growing a sparse array needs a length patch
  // even when shrinking arrays use per-index removals.
  result.push(valuePatch(REPLACE, lengthPath, to.length));
  restoreSuffix(to, cut, indices, basePath, result, pathAsArray);
}

function generateArrayPatches(
  proxyState: ProxyDraft<Array<any>>,
  basePath: any[],
  patches: Patches,
  inversePatches: Patches,
  pathAsArray: boolean
) {
  let { original, assignedMap, options } = proxyState;
  let copy = proxyState.copy!;
  const { arrayLengthAssignment = true } = options.enablePatches;
  const shorter = copy.length < original.length;
  if (shorter) {
    [original, copy] = [copy, original];
    [patches, inversePatches] = [inversePatches, patches];
  }
  // Only assigned indices and the range touched by native array operations
  // can differ, so visit those in ascending order instead of scanning every
  // element of a possibly very large array.
  const arrayState = proxyState.arrayState;
  const diffStart = arrayState === null ? 0 : arrayState.diffStart;
  const diffEnd = arrayState === null ? 0 : arrayState.diffEnd;
  const indices: number[] = [];
  const after: number[] = [];
  assignedMap!.forEach((flag, key) => {
    if (!flag || key === 'length') return;
    const index = Number(key);
    if (index < diffStart) indices.push(index);
    if (index >= diffEnd) after.push(index);
  });
  // Only the assignments on either side of the range need sorting.
  const byIndex = (a: number, b: number) => a - b;
  indices.sort(byIndex);
  for (let index = diffStart; index < diffEnd; index++) indices.push(index);
  for (const index of after.sort(byIndex)) indices.push(index);
  // The first index at which each direction turns an own index into a hole.
  let forward = -1;
  let inverse = -1;
  for (let position = 0; position < indices.length; position += 1) {
    const index = indices[position];
    if (index >= original.length) break;
    const value = copy[index];
    const previous = original[index];
    // A hole reads as `undefined`.
    let inCopy = true;
    let inOriginal = true;
    if (value === undefined || previous === undefined) {
      inCopy = hasOwn.call(copy, index);
      inOriginal = hasOwn.call(original, index);
    }
    // As the set trap compares, so 0 and -0 differ and NaN equals itself.
    if (inCopy !== inOriginal || !isEqual(value, previous)) {
      const path = patchPath(basePath, index, pathAsArray);
      if (forward === -1) {
        if (inCopy) {
          patches.push(valuePatch(REPLACE, path, cloneIfNeeded(value)));
        } else {
          forward = index;
        }
      }
      if (inverse === -1) {
        if (inOriginal) {
          inversePatches.push(
            valuePatch(REPLACE, path, cloneIfNeeded(previous))
          );
        } else {
          inverse = index;
        }
      }
      if (forward !== -1 && inverse !== -1) break;
    }
  }
  if (forward === -1) {
    for (let index = original.length; index < copy.length; index += 1) {
      const value = copy[index];
      if (value === undefined && !hasOwn.call(copy, index)) {
        forward = index;
        break;
      }
      const path = patchPath(basePath, index, pathAsArray);
      patches.push(valuePatch(ADD, path, cloneIfNeeded(value)));
    }
  }
  if (forward !== -1) {
    // Every index that the copy has past the end of the original was set by
    // the recipe, so `indices` holds it. A shorter copy was swapped, which
    // makes `copy` the original array.
    rebuildSuffix(
      original,
      copy,
      forward,
      shorter || forward < original.length ? null : indices,
      basePath,
      patches,
      pathAsArray,
      arrayLengthAssignment
    );
  }
  // Undoing an append is a suffix rebuild with nothing to restore.
  if (inverse !== -1 || original.length < copy.length) {
    rebuildSuffix(
      copy,
      original,
      inverse === -1 ? original.length : inverse,
      null,
      basePath,
      inversePatches,
      pathAsArray,
      arrayLengthAssignment
    );
  }
}

function generatePatchesFromAssigned(
  { original, copy, assignedMap }: ProxyDraft<Record<string, any>>,
  basePath: any[],
  patches: Patches,
  inversePatches: Patches,
  pathAsArray: boolean
) {
  assignedMap!.forEach((assignedValue, key) => {
    const originalValue = get(original, key);
    const value = cloneIfNeeded(get(copy, key));
    const op = !assignedValue ? REMOVE : has(original, key) ? REPLACE : ADD;
    if (isEqual(originalValue, value) && op === REPLACE) return;
    if (__DEV__) checkPathKey(getType(original), key, pathAsArray);
    const path = patchPath(basePath, key, pathAsArray);
    patches.push(op === REMOVE ? { op, path } : valuePatch(op, path, value));
    inversePatches.push(
      op === ADD
        ? { op: REMOVE, path }
        : valuePatch(op === REMOVE ? ADD : REPLACE, path, originalValue)
    );
  });
}

function generateSetPatches(
  { original, copy }: ProxyDraft<Set<any>>,
  basePath: any[],
  patches: Patches,
  inversePatches: Patches,
  pathAsArray: boolean
) {
  function difference(
    from: Set<any>,
    to: Set<any>,
    op: 'add' | 'remove',
    undo: 'add' | 'remove'
  ) {
    let index = 0;
    for (const value of iterateSet(from)) {
      if (!to.has(value)) {
        const path = patchPath(basePath, index, pathAsArray);
        patches.push(valuePatch(op, path, value));
        inversePatches.unshift(valuePatch(undo, path, value));
      }
      index++;
    }
  }
  difference(original, copy!, REMOVE, ADD);
  difference(copy!, original, ADD, REMOVE);
}

export function generatePatches(proxyState: ProxyDraft) {
  const basePath = getPath(proxyState);
  if (!basePath) return;
  // The producer allocates both lists together when patches are enabled.
  const { patches, inversePatches } = proxyState.finalities;
  const { pathAsArray = true } = proxyState.options.enablePatches;
  const generate =
    proxyState.type === DraftType.Array
      ? generateArrayPatches
      : proxyState.type === DraftType.Set
        ? generateSetPatches
        : generatePatchesFromAssigned;
  generate(proxyState, basePath, patches!, inversePatches!, pathAsArray);
}
