import { Finalities, Options } from './interface';
import { createDraft, finalizeDraft } from './draft';

export function createFinalities(options: Options<any, any>): Finalities {
  const enablePatches = !!options.enablePatches;
  return {
    draft: [],
    revoke: [],
    handledSet: undefined,
    patches: enablePatches ? [] : undefined,
    inversePatches: enablePatches ? [] : undefined,
    scoped: true,
    mutated: false,
    canAutoFreeze: !!options.enableAutoFreeze,
  };
}

export { createDraft, finalizeDraft };
