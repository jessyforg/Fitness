import type { PhotoStore } from './photoFiles';

/** An in-memory photo folder for tests: file name → base64 content. */
export function memoryPhotoStore(): PhotoStore & { files: Map<string, string> } {
  const files = new Map<string, string>();
  const encode = (text: string) =>
    btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''));
  return {
    files,
    async save(sourceUri, fileName) {
      files.set(fileName, encode(sourceUri));
    },
    remove: (name) => void files.delete(name),
    exists: (name) => files.has(name),
    uri: (name) => `memory://${name}`,
    readBase64: async (name) => files.get(name)!,
    writeBase64: async (name, data) => void files.set(name, data),
    removeAll: () => files.clear(),
  };
}
