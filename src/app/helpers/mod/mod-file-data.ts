import type { ModBundleParseIO, ModFile } from '@interfaces';

const decoder = new TextDecoder();

export function modFileText(file: ModFile): string {
  return decoder.decode(file.data);
}

export function modParseData(file: ModFile, io: ModBundleParseIO): unknown {
  const text = modFileText(file);
  return file.path.endsWith('.json') ? JSON.parse(text) : io.parseYaml(text);
}
