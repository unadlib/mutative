import { ProxyDraft } from '../interface';
import { ensureShallowCopy } from './copy';

export function markChanged(proxyDraft: ProxyDraft, copyOnRead?: boolean) {
  if (!copyOnRead) proxyDraft.finalities.mutated = true;
  if (!proxyDraft.operated) {
    proxyDraft.operated = true;
    proxyDraft.assignedMap = new Map();
    if (proxyDraft.parent) {
      markChanged(proxyDraft.parent, copyOnRead);
    }
  }
}

export function prepareCopy(target: ProxyDraft) {
  ensureShallowCopy(target);
  markChanged(target);
  return target.copy!;
}
