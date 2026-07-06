import { AsyncLocalStorage } from 'async_hooks';

// We'll now store requestId in AsyncLocalStorage
export const requestStorage = new AsyncLocalStorage<{ requestId: string }>();

export function getRequestId(): string {
  return requestStorage.getStore()?.requestId || 'no-id';
}