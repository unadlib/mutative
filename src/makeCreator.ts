import {
  CreateResult,
  Draft,
  Finalities,
  Mark,
  Options,
  ExternalOptions,
  Patches,
  PatchesOptions,
  ProxyDraft,
  Result,
} from './interface';
import {
  createDraft,
  createFinalities,
  createManualDraft,
  finalizeDraft,
} from './draftify';
import { releaseArrayMethods } from './array';
import {
  getProxyDraft,
  isDraft,
  isDraftable,
  isEqual,
  revokeProxy,
} from './utils';
import { current, handleReturnValue } from './current';
import { RAW_RETURN_SYMBOL, dataTypes } from './constant';
import { die, ErrorCode } from './error';

// TypeScript infers no type parameter from this deferred indexed access, so T
// keeps its default, never, unless the call supplies the state type.
type ExplicitState<T> = [T][T extends any ? 0 : never];

type ExplicitReturn<T> = void | ExplicitState<T> | Draft<ExplicitState<T>>;

// An async recipe widens the literals it returns unless a Promise is among
// the return types of the first overload that checks it, and a literal that
// it returns directly needs a Promise as the whole return type. Actual
// Promises lack the impossible field and still select the async overload.
type AsyncRecipeContext<T> = Promise<ExplicitReturn<T>> & {
  readonly __mutativeAsyncContext: never;
};

type IsExplicitPrimitive<T> = [ExplicitState<T>] extends [
  string | number | bigint | boolean | symbol | null | undefined,
]
  ? true
  : false;

type ExplicitSyncReturn<T> =
  IsExplicitPrimitive<T> extends true
    ? AsyncRecipeContext<T>
    : ExplicitReturn<T> | AsyncRecipeContext<T>;

type ExplicitRecipe<T, P extends any[], R> = [T] extends [never]
  ? never
  : (draft: Draft<ExplicitState<T>>, ...args: P) => R;

// The first overload only gives the async recipes of a primitive state their
// context, so its synchronous recipes take this one, which comes before the
// overload of a recipe that may or may not return a Promise.
type ExplicitPrimitiveRecipe<T, P extends any[]> =
  IsExplicitPrimitive<T> extends true
    ? ExplicitRecipe<T, P, ExplicitReturn<T>>
    : never;

/** @inline */ type MakeCreator = <
  _F extends boolean = false,
  _O extends PatchesOptions = false,
>(
  options?: ExternalOptions<_O, _F>
) => {
  // With an explicit state type, TypeScript infers no other type argument, and
  // the default return type `void` of the overloads below also accepts an
  // async recipe. These overloads tell async recipes apart by their return
  // type; an inferred call leaves T at never and skips them.
  <T = never, F extends boolean = _F, O extends PatchesOptions = _O>(
    base: ExplicitState<T>,
    mutate: ExplicitRecipe<T, [], ExplicitSyncReturn<T>>,
    options?: ExternalOptions<O, F>
  ): Result<ExplicitState<T>, O, F>;
  <T = never, F extends boolean = _F, O extends PatchesOptions = _O>(
    base: ExplicitState<T>,
    mutate: ExplicitRecipe<T, [], Promise<ExplicitReturn<T>>>,
    options?: ExternalOptions<O, F>
  ): Promise<Result<ExplicitState<T>, O, F>>;
  // A synchronous recipe of a primitive state.
  <T = never, F extends boolean = _F, O extends PatchesOptions = _O>(
    base: ExplicitState<T>,
    mutate: ExplicitPrimitiveRecipe<T, []>,
    options?: ExternalOptions<O, F>
  ): Result<ExplicitState<T>, O, F>;
  // A recipe that may or may not return a Promise gives either result.
  <T = never, F extends boolean = _F, O extends PatchesOptions = _O>(
    base: ExplicitState<T>,
    mutate: ExplicitRecipe<
      T,
      [],
      ExplicitReturn<T> | Promise<ExplicitReturn<T>>
    >,
    options?: ExternalOptions<O, F>
  ): Result<ExplicitState<T>, O, F> | Promise<Result<ExplicitState<T>, O, F>>;
  <
    T extends any,
    F extends boolean = _F,
    O extends PatchesOptions = _O,
    R extends void | Promise<void> | T | Promise<T> = void,
  >(
    base: T,
    mutate: (draft: Draft<T>) => R,
    options?: ExternalOptions<O, F>
  ): CreateResult<T, O, F, R>;
  <
    T extends any,
    F extends boolean = _F,
    O extends PatchesOptions = _O,
    R extends void | Promise<void> = void,
  >(
    base: T,
    mutate: (draft: T) => R,
    options?: ExternalOptions<O, F>
  ): CreateResult<T, O, F, R>;
  <
    T = never,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
  >(
    mutate: ExplicitRecipe<T, P, ExplicitSyncReturn<T>>,
    options?: ExternalOptions<O, F>
  ): (base: ExplicitState<T>, ...args: P) => Result<ExplicitState<T>, O, F>;
  <
    T = never,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
  >(
    mutate: ExplicitRecipe<T, P, Promise<ExplicitReturn<T>>>,
    options?: ExternalOptions<O, F>
  ): (
    base: ExplicitState<T>,
    ...args: P
  ) => Promise<Result<ExplicitState<T>, O, F>>;
  <
    T = never,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
  >(
    mutate: ExplicitPrimitiveRecipe<T, P>,
    options?: ExternalOptions<O, F>
  ): (base: ExplicitState<T>, ...args: P) => Result<ExplicitState<T>, O, F>;
  <
    T = never,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
  >(
    mutate: ExplicitRecipe<
      T,
      P,
      ExplicitReturn<T> | Promise<ExplicitReturn<T>>
    >,
    options?: ExternalOptions<O, F>
  ): (
    base: ExplicitState<T>,
    ...args: P
  ) => Result<ExplicitState<T>, O, F> | Promise<Result<ExplicitState<T>, O, F>>;
  <
    T extends any,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
    R extends void | Promise<void> | T | Promise<T> = void,
  >(
    mutate: (draft: Draft<T>, ...args: P) => R,
    options?: ExternalOptions<O, F>
  ): (base: T, ...args: P) => CreateResult<T, O, F, R>;
  // A recipe that annotates its draft with the state type itself, such as a
  // type parameter, which TypeScript cannot match against `Draft<T>`.
  <
    T extends any,
    P extends any[] = [],
    F extends boolean = _F,
    O extends PatchesOptions = _O,
    R extends void | Promise<void> | T | Promise<T> = void,
  >(
    mutate: (draft: T, ...args: P) => R,
    options?: ExternalOptions<O, F>
  ): (base: T, ...args: P) => CreateResult<T, O, F, R>;
  <T extends any, O extends PatchesOptions = _O, F extends boolean = _F>(
    base: T,
    options?: ExternalOptions<O, F>
  ): [Draft<T>, () => Result<T, O, F>];
};

// Development builds warn once about a draft base, see `makeCreator`.
let draftBaseWarned = false;

const DEFAULT_OPTIONS: Options<any, any> = {
  enableAutoFreeze: false,
  mark: undefined,
  strict: false,
  enablePatches: false,
};

function normalizeMark(mark: any): Mark<any, any> | undefined {
  if (!Array.isArray(mark)) return mark;
  const marks = mark as Mark<any, any>[];
  return ((value: unknown, types: typeof dataTypes) => {
    for (let index = 0; index < marks.length; index += 1) {
      const fn = marks[index];
      if (__DEV__ && typeof fn !== 'function') {
        throw new Error(`Invalid mark: ${fn}, 'mark' should be a function.`);
      }
      const result = fn(value, types);
      if (result) {
        return result;
      }
    }
    return;
  }) as Mark<any, any>;
}

function normalizeOptions(options: any): Options<any, any> {
  return {
    enableAutoFreeze: options.enableAutoFreeze ?? false,
    mark: normalizeMark(options.mark),
    strict: options.strict ?? false,
    enablePatches: options.enablePatches ?? false,
  };
}

// A failed producer revokes its drafts, without reading the root draft,
// which finalization may already have revoked, and releases the array
// method cache, which must not keep it alive.
function failProducer(finalities: Finalities, error: unknown): never {
  revokeProxy(finalities);
  releaseArrayMethods(finalities.revoke);
  throw error;
}

function finalizeReturnValue(
  value: any,
  draft: any,
  proxyDraft: ProxyDraft | null,
  finalities: Finalities,
  patches: Patches | undefined,
  inversePatches: Patches | undefined,
  options: Options<any, any>
) {
  try {
    if (value === undefined || (proxyDraft !== null && value === draft)) {
      return finalizeDraft(
        draft,
        proxyDraft,
        false,
        undefined,
        patches,
        inversePatches,
        options
      );
    }
    const returnedProxyDraft = getProxyDraft(value);
    if (!returnedProxyDraft) {
      if (!isEqual(value, draft) && finalities.mutated) {
        die(ErrorCode.MutateAndReturn);
      }
      const rawReturnValue = value?.[RAW_RETURN_SYMBOL] as [any] | undefined;
      if (rawReturnValue) {
        // In strict mode, drafts in the value, the value itself included,
        // are replaced before it is read.
        if (options.strict && typeof value === 'object' && value !== null) {
          handleReturnValue(proxyDraft ?? undefined, value, true);
        }
        return finalizeDraft(
          draft,
          proxyDraft,
          true,
          rawReturnValue[0],
          patches,
          inversePatches,
          options
        );
      }
      if (typeof value === 'object' && value !== null) {
        handleReturnValue(proxyDraft ?? undefined, value);
      }
      return finalizeDraft(
        draft,
        proxyDraft,
        true,
        value,
        patches,
        inversePatches,
        options
      );
    }
    if (
      finalities === returnedProxyDraft.finalities &&
      returnedProxyDraft.operated
    ) {
      die(ErrorCode.CannotReturnModifiedChildDraft);
    }
    if (finalities.mutated) {
      die(ErrorCode.MutateAndReturn);
    }
    return finalizeDraft(
      draft,
      proxyDraft,
      true,
      finalities === returnedProxyDraft.finalities ? current(value) : value,
      patches,
      inversePatches,
      options
    );
  } catch (error) {
    return failProducer(finalities, error);
  } finally {
    releaseArrayMethods(finalities.revoke);
  }
}

/**
 * `makeCreator(options)` to make a creator function.
 *
 * ## Example
 *
 * ```ts
 * import { makeCreator } from 'mutative';
 *
 * const baseState = { foo: { bar: 'str' }, arr: [] };
 * const create = makeCreator({ enableAutoFreeze: true });
 * const state = create(
 *   baseState,
 *   (draft) => {
 *     draft.foo.bar = 'str2';
 *   },
 * );
 *
 * expect(state).toEqual({ foo: { bar: 'str2' }, arr: [] });
 * expect(state).not.toBe(baseState);
 * expect(state.foo).not.toBe(baseState.foo);
 * expect(state.arr).toBe(baseState.arr);
 * expect(Object.isFrozen(state)).toBeTruthy();
 * ```
 */
export const makeCreator: MakeCreator = (arg) => {
  if (
    __DEV__ &&
    arg !== undefined &&
    Object.prototype.toString.call(arg) !== '[object Object]'
  ) {
    throw new Error(
      `Invalid options: ${String(arg)}, 'options' should be an object.`
    );
  }
  const baseOptions = arg ? normalizeOptions(arg) : DEFAULT_OPTIONS;
  return function create(arg0: any, arg1: any, arg2?: any): any {
    const hasMutate = typeof arg1 === 'function';
    if (typeof arg0 === 'function' && !hasMutate) {
      return function (this: any, base: any, ...args: any[]) {
        return create(
          base,
          (draft: any) => arg0.call(this, draft, ...args),
          arg1
        );
      };
    }
    const base = arg0;
    const options = hasMutate ? arg2 : arg1;
    if (
      __DEV__ &&
      options !== undefined &&
      Object.prototype.toString.call(options) !== '[object Object]'
    ) {
      throw new Error(
        `Invalid options: ${options}, 'options' should be an object.`
      );
    }
    // makeCreator() reads its options once; the options of a call override
    // them.
    const _options =
      options === undefined
        ? baseOptions
        : normalizeOptions({ ...baseOptions, ...options });
    const draftBase = isDraft(base);
    // A draft base is drafted as `current(draft)`, so the values that the
    // recipe leaves unchanged are objects of the base state.
    if (__DEV__ && draftBase && hasMutate && !draftBaseWarned) {
      draftBaseWarned = true;
      console.warn(
        `create() received a draft as its base and drafts current(draft), unlike Immer's produce: the values that its recipe leaves unchanged are objects of the base state, so changing them after the result is assigned back changes the base state. Make such changes in the recipe or before calling create(); see https://mutative.js.org/docs/api-reference/create#create-on-a-draft`
      );
    }
    const state = draftBase ? current(base) : base;
    const draftable = isDraftable(state, _options);
    if (!draftable) {
      if (!hasMutate || (typeof state === 'object' && state !== null)) {
        die(ErrorCode.InvalidBaseState);
      }
    }
    const finalities = createFinalities(_options);
    const patches: Patches | undefined = _options.enablePatches
      ? []
      : undefined;
    const inversePatches: Patches | undefined = _options.enablePatches
      ? []
      : undefined;
    const isMutable =
      !draftable || _options.mark?.(state, dataTypes) === dataTypes.mutable;
    const draft = isMutable
      ? state
      : createDraft(state, null, undefined, finalities, _options);
    const rootProxyDraft = isMutable
      ? null
      : (finalities.draft[0] as ProxyDraft);
    if (!hasMutate) {
      finalities.scoped = false;
      return createManualDraft(draft, patches, inversePatches, _options);
    }
    let result: any;
    try {
      result = (arg1 as (...args: any[]) => any)(draft);
    } catch (error) {
      failProducer(finalities, error);
    }
    if (result === undefined || (rootProxyDraft !== null && result === draft)) {
      try {
        return finalizeDraft(
          draft,
          rootProxyDraft,
          false,
          undefined,
          patches,
          inversePatches,
          _options
        );
      } catch (error) {
        return failProducer(finalities, error);
      } finally {
        releaseArrayMethods(finalities.revoke);
      }
    }
    try {
      // Classifying a returned Proxy, or reading/calling an overridden then,
      // can throw before a Promise has registered the failure handler.
      if (
        typeof result === 'object' &&
        result !== null &&
        result instanceof Promise
      ) {
        return result.then(
          (value) =>
            finalizeReturnValue(
              value,
              draft,
              rootProxyDraft,
              finalities,
              patches,
              inversePatches,
              _options
            ),
          (error) => failProducer(finalities, error)
        );
      }
    } catch (error) {
      return failProducer(finalities, error);
    }
    return finalizeReturnValue(
      result,
      draft,
      rootProxyDraft,
      finalities,
      patches,
      inversePatches,
      _options
    );
  };
};
