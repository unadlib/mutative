import {
  Finalities,
  Options,
  Patches,
  PatchesOptions,
  Result,
} from './interface';
import { createDraft, finalizeDraft } from './draft';
import { getProxyDraft } from './utils';

export function createManualDraft<
  T extends object,
  O extends PatchesOptions = false,
  F extends boolean = false,
>(
  draft: T,
  patches: Patches | undefined,
  inversePatches: Patches | undefined,
  options: Options<O, F>
): [T, () => Result<T, O, F>] {
  return [
    draft,
    () =>
      finalizeDraft(
        draft,
        getProxyDraft(draft),
        false,
        undefined,
        patches,
        inversePatches,
        options
      ),
  ];
}

export function createFinalities(options: Options<any, any>): Finalities {
  return {
    draft: [],
    revoke: [],
    handledSet: undefined,
    scoped: true,
    mutated: false,
    canAutoFreeze: !!options.enableAutoFreeze,
  };
}

export { createDraft, finalizeDraft };
