/** Pretend store for development and tests: the tester decides. The server refuses to start with it in production. */
import type { StoreVerifier } from '../adapters.ts';
import { refuse } from './verdicts.ts';

export interface SandboxStore extends StoreVerifier {
  provider: 'sandbox';
}

export function createSandboxStore(tools: { now?: () => number } = {}): SandboxStore {
  const now = tools.now ?? Date.now;
  return {
    provider: 'sandbox',
    async verify(receipt, expected) {
      if (receipt.provider !== 'sandbox') return refuse('receipt comes from another store');
      if (receipt.decision !== 'approve') return refuse('payment was declined');
      const transactionId = `sandbox-${expected.orderId.toLowerCase()}`;
      return { ok: true, transactionId, environment: 'sandbox', purchasedAt: now() };
    },
  };
}
