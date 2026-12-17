/**
 * In-memory registry mapping opaque `fileRef` IDs on domain RequestBody objects
 * to actual browser Blob/File instances without leaking non-serializable File
 * handles into persisted IndexedDB/JSON domain models.
 */
const blobStore = new Map<string, { readonly blob: Blob; readonly fileName: string }>();

export function registerRequestBlob(fileRef: string, blob: Blob, fileName: string): void {
  blobStore.set(fileRef, { blob, fileName });
}

export function getRequestBlob(
  fileRef: string,
): { readonly blob: Blob; readonly fileName: string } | undefined {
  return blobStore.get(fileRef);
}

export function unregisterRequestBlob(fileRef: string): void {
  blobStore.delete(fileRef);
}
