export function requestIdForRetry(
  key: string,
  existing: string | undefined,
  create: () => string,
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
) {
  let requestId = existing ?? create();
  try {
    const storage = getStorage();
    requestId = storage.getItem(key) ?? requestId;
    storage.setItem(key, requestId);
  } catch {
    // The in-memory request ID still supports retries for this page session.
  }
  return requestId;
}

export async function submitAndRefreshHistory<T>(submit: () => Promise<T>, refresh: () => Promise<unknown>) {
  const receipt = await submit();
  void refresh();
  return receipt;
}
