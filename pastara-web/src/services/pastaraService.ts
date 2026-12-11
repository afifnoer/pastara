import { isLiveApiMode } from '@/services/httpClient';
import { livePastaraService, type PastaraServiceContract } from '@/services/livePastaraService';
import { mockPastaraService, resetSimulationData } from '@/services/mockPastaraService';

export { resetSimulationData };

function getActiveService(): PastaraServiceContract {
  return isLiveApiMode() ? livePastaraService : mockPastaraService;
}

/**
 * Dual-mode service facade.
 * Delegates dynamically to livePastaraService when VITE_API_MODE=live,
 * or mockPastaraService when VITE_API_MODE=mock (default in offline/test environments).
 */
export const pastaraService: PastaraServiceContract = new Proxy({} as PastaraServiceContract, {
  get(_target, prop: keyof PastaraServiceContract) {
    const active = getActiveService();
    const value = active[prop];
    return typeof value === 'function' ? value.bind(active) : value;
  },
});
