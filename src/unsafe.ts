import type { Options, ProxyDraft } from './interface';
import { isDraftable, isObject, safeGetProxyDraft } from './utils';
import { dataTypes } from './constant';
import { die, ErrorCode } from './error';

let readable = false;

// Whether reads from drafts are checked now, outside `unsafe()`.
export const checksReads = (options: Options<any, any>) =>
  !!options.strict && !readable;

// A marker may recognize an instance by identity. Its draft has already
// passed the check, including when moved to a different slot in this tree.
// Return the custom copy function, true for a regular draft, or false to read as is.
export function draftStrategy(target: ProxyDraft, value: any) {
  const { options } = target;
  if (!isObject(value) || (target.finalized && !checksReads(options)))
    return false;
  const draft = options.mark && safeGetProxyDraft(value);
  if (draft && draft.finalities === target.finalities) return false;
  const mark = options.mark && options.mark(value, dataTypes);
  if (typeof mark === 'function') return !target.finalized && mark;
  if (
    mark !== dataTypes.mutable &&
    (mark === dataTypes.immutable || isDraftable(value))
  )
    return !target.finalized;
  if (checksReads(options)) die(ErrorCode.StrictModeAccess);
  return false;
}

/**
 * `unsafe(callback)` to access mutable data directly in strict mode.
 *
 * ## Example
 *
 * ```ts
 * import { create, unsafe } from 'mutative';
 *
 * class Foobar {
 *   bar = 1;
 * }
 *
 * const baseState = { foobar: new Foobar() };
 * const state = create(
 *   baseState,
 *   (draft) => {
 *    unsafe(() => {
 *      draft.foobar.bar = 2;
 *    });
 *   },
 *   {
 *     strict: true,
 *   }
 * );
 *
 * expect(state).toBe(baseState);
 * expect(state.foobar).toBe(baseState.foobar);
 * expect(state.foobar.bar).toBe(2);
 * ```
 */
export function unsafe<T>(callback: () => T): T {
  // A nested call hands the outer call's access back when it ends.
  const previous = readable;
  readable = true;
  try {
    return callback();
  } finally {
    readable = previous;
  }
}
