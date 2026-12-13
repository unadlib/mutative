import { ProxyDraft } from '../interface';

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
