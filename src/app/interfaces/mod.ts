import type { FFSpriteFrame } from '@felfhenor/ui/core';
import type { I18nLanguageData, I18nLazyText } from '@interfaces/i18n';
import type { IsContentItem } from '@interfaces/identifiable';
import type { GameState } from '@interfaces/state-game';
import type {
  GameMap,
  TiledMap,
  TiledObject,
  TiledTileset,
} from '@interfaces/tiled-map';

export type ContentRef = { folder: string; name: string };

export type ContentRefResolve = (name: string, folder: string) => string;

export type ModKind = 'content' | 'i18n';

export type ModRef = {
  id: string;
  name: string;
  version: string;
  kind: ModKind;
};

export type ModManifest = ModRef & {
  author?: string;
  description?: string;
  gameVersion?: string;
};

export type ModSource = 'local' | 'folder' | 'modio';

export type ModFile = {
  path: string;
  data: Uint8Array<ArrayBuffer>;
};

export type ModSprite = {
  sheet: string;
  sprite: string;
  url: string;
  width: number;
};

export type ModMapPatch = {
  map: string;
  objects: TiledObject[];
};

export type ModBundle = {
  manifest: ModManifest;
  content: Record<string, IsContentItem[]>;
  maps: Record<string, TiledMap>;
  mapPatches: ModMapPatch[];
  sprites: ModSprite[];
  translations?: I18nLanguageData;
  // A content mod's own text in other languages, by locale.
  localeTranslations?: Record<string, I18nLanguageData>;
};

export type ModBundleParseResult = {
  bundle?: ModBundle;
  errors: I18nLazyText[];
  // Files the game skips; the mod still loads.
  warnings?: I18nLazyText[];
};

export type ModBundleParseIO = {
  toUrl: (file: ModFile) => string;
  parseYaml: (text: string) => unknown;
  baseTileset: (name: string) => TiledTileset | undefined;
};

export type TiledTsjRead = {
  data: Record<string, unknown>;
  inlined?: boolean;
};

export type TiledTilesetInlineIO = {
  readTsj: (path: string) => TiledTsjRead | undefined;
  imagePath: (path: string) => string;
};

export type ModsFound = {
  bundles: ModBundle[];
  missing: ModRef[];
};

export type SavefileModsPrepared = {
  state: GameState;
  errors: string[];
};

export type ModsLiveSnapshot = {
  contentById: Map<string, IsContentItem>;
  idsByName: Map<string, string>;
  maps: Map<string, GameMap>;
  sprites: ModSprite[];
  refs: ModRef[];
  localeTables: Record<string, I18nLanguageData>[];
};

export type ModApplyResult = Record<string, string[]>;

export type SpriteFrame = FFSpriteFrame;

export type ModInstalled = {
  source: ModSource;
  manifest?: ModManifest;
  bundle?: ModBundle;
  errors: I18nLazyText[];
  key: string;
  modioId?: number;
  logoUrl?: string;
  profileUrl?: string;
};

export type ModsTab = 'installed' | 'modio';

export type ModStoredEntry = {
  key: string;
  modioId?: number;
  logoUrl?: string;
  profileUrl?: string;
};

export type ModStoredMeta = Omit<ModStoredEntry, 'key'>;

export type ModDiskRead = {
  files?: ModFile[];
  zip?: Uint8Array<ArrayBuffer>;
};

export type ElectronModsBridge = {
  modsList: () => Promise<string[]>;
  modsRead: (name: string) => Promise<ModDiskRead>;
  modsOpenFolder: () => Promise<boolean>;
};

export type WindowWithElectronModsBridge = Window & {
  reformElectron?: Partial<ElectronModsBridge>;
};
