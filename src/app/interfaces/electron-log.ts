import type { FelLogLevel } from '@felfhenor/core';

export type ElectronLogBridge = {
  logWrite: (level: FelLogLevel, category: string, message: string) => void;
  logOpenFolder: () => Promise<boolean>;
};

export type WindowWithElectronLogBridge = Window & {
  reformElectron?: Partial<ElectronLogBridge>;
};
