import { ProxyDraft } from '../interface';

export function markChanged(proxyDraft: ProxyDraft, copyOnRead?: boolean) {
  proxyDraft.assignedMap = proxyDraft.assignedMap ?? new Map();
  if (!copyOnRead) proxyDraft.finalities.mutated = true;
  if (!proxyDraft.operated) {
    proxyDraft.operated = true;
    if (proxyDraft.parent) {
      markChanged(proxyDraft.parent, copyOnRead);
    }
  }
}
