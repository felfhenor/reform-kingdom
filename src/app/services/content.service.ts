import { registerLocaleData } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import localeEn from '@angular/common/locales/en';
import type { WritableSignal } from '@angular/core';
import {
  computed,
  effect,
  inject,
  Injectable,
  ɵLocaleDataIndex as LocaleDataIndex,
  signal,
} from '@angular/core';
import { ffInjectTooltipLoader } from '@felfhenor/ui';
import { LOADING_PRELOAD_FONTS, LOADING_PRELOAD_IMAGES } from '@helpers/config';
import { contentSnapshotBase, unfurlContent } from '@helpers/content/content';
import { i18nNumberSymbols } from '@helpers/i18n/i18n';
import {
  I18N_BASE_LOCALE,
  languageChoice,
  languageReset,
} from '@helpers/i18n/i18n-language';
import {
  languageBaseApply,
  languageBaseLocaleToLoad,
  languageHasBaseLocale,
} from '@helpers/i18n/i18n-language.ui';
import { kingdomIconURLs } from '@helpers/kingdom/kingdom-nav.ui';
import {
  allMaps,
  mapsSnapshotBase,
  setAllMaps,
  setBaseTilesets,
} from '@helpers/maps';
import { spriteFrameFor } from '@helpers/mod/mod-sprites.ui';
import { tiledMapsTilesetImagePaths } from '@helpers/pixi/tiled-map';
import { nodeBackgroundURLs } from '@helpers/world-node/world-node-background.ui';
import type {
  ArtAtlases,
  GameMap,
  I18nLanguageData,
  I18nLanguageInfo,
  IsContentItem,
  SpriteFrame,
  TiledMap,
  TiledTileset,
} from '@interfaces';
import { LoggerService } from '@services/logger.service';
import { MetaService } from '@services/meta.service';
import { SweetAlert2LoaderService } from '@sweetalert2/ngx-sweetalert2';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ContentService {
  private metaService = inject(MetaService);
  private logger = inject(LoggerService);
  private http = inject(HttpClient);
  private tippyLoader = ffInjectTooltipLoader();
  private swalLoader = inject(SweetAlert2LoaderService);

  private artSignals: Array<WritableSignal<boolean>> = [];
  public artImages = signal<Record<string, HTMLImageElement>>({});
  // Gated on the atlases, which create artSignals; otherwise this memoizes `true` off the initial empty list.
  public hasLoadedArt = computed(
    () => this.hasLoadedAtlases() && this.artSignals.every((s) => s()),
  );
  public hasLoadedAtlases = signal<boolean>(false);
  public hasLoadedData = signal<boolean>(false);
  public hasLoadedMaps = signal<boolean>(false);
  public hasLoadedMapArt = signal<boolean>(false);
  public hasLoadedUIArt = signal<boolean>(false);
  public hasLoadedBackgroundArt = signal<boolean>(false);
  public hasLoadedUILibraries = signal<boolean>(false);
  public hasLoadedFonts = signal<boolean>(false);
  public hasLoadedI18n = signal<boolean>(false);
  private i18nReady: Promise<void> = Promise.resolve();
  private uiImages: HTMLImageElement[] = [];
  private backgroundImages: HTMLImageElement[] = [];

  public artAtlases = signal<ArtAtlases>({});

  public hasLoaded = computed(
    () =>
      this.hasLoadedArt() &&
      this.hasLoadedData() &&
      this.hasLoadedAtlases() &&
      this.hasLoadedMaps(),
  );

  // The number pipe stays on en-US data (other locales would need theirs bundled) with the game language's separators.
  constructor() {
    effect(() => {
      const { decimal, group } = i18nNumberSymbols();
      const data = [...localeEn];
      const symbols = [...(data[LocaleDataIndex.NumberSymbols] as string[])];
      symbols.splice(0, 2, decimal, group);
      data[LocaleDataIndex.NumberSymbols] = symbols;
      registerLocaleData(data, 'en-US');
    });
  }

  async init() {
    // Every content URL is versioned; building them before the version lands makes the preloads miss what's displayed later.
    // Text loads before anything else, so the loading screen and any load error can already be translated.
    this.i18nReady = this.metaService
      .loadLocalVersion()
      .then(() => this.loadI18n());
    await this.i18nReady;

    void this.loadJSON();
    void this.loadUIArt();
    void this.loadBackgroundArt();
    void this.loadUILibraries();
    void this.loadFonts();
    await Promise.all([this.loadArt(), this.loadMaps()]);
    await this.loadMapArt();
  }

  public toCacheBustURL(url: string): string {
    return `${url}?v=${encodeURIComponent(this.metaService.versionString())}`;
  }

  public spriteFrame(sheet: string, sprite: string): SpriteFrame | undefined {
    return spriteFrameFor(this.artAtlases(), sheet, sprite, (name) =>
      this.toCacheBustURL(`art/spritesheets/${name}.webp`),
    );
  }

  private async loadArt() {
    const req = this.http.get<ArtAtlases>(
      this.toCacheBustURL(`./art/spritesheets/all.json`),
    );

    const allAtlases = await lastValueFrom(req);

    this.artAtlases.set(allAtlases);
    this.logger.info('Content:LoadArt', 'Loaded atlases.');

    const spritesheetsToLoad = Object.keys(allAtlases);

    this.artSignals = spritesheetsToLoad.map(() => signal<boolean>(false));

    const artImageHash: Record<string, HTMLImageElement> = {};

    spritesheetsToLoad.forEach((sheet, idx) => {
      const url = this.toCacheBustURL(`art/spritesheets/${sheet}.webp`);
      void this.decodeImage(url).then((img) => {
        if (img) {
          artImageHash[sheet] = img;
          this.artImages.set(artImageHash);
        }
        this.artSignals[idx].set(true);
      });
    });

    this.hasLoadedAtlases.set(true);
  }

  // Held onto so the browser keeps them cached for the stylesheets that reference them.
  private async loadUIArt() {
    this.uiImages = (
      await Promise.all(
        [...LOADING_PRELOAD_IMAGES, ...kingdomIconURLs()].map((url) =>
          this.decodeImage(url),
        ),
      )
    ).filter((img) => !!img);

    this.hasLoadedUIArt.set(true);
  }

  // Held but never decode()d: decoding every full-size backdrop up front would pin hundreds of MB of bitmaps.
  private async loadBackgroundArt() {
    this.backgroundImages = await Promise.all(
      nodeBackgroundURLs().map(
        (url) =>
          new Promise<HTMLImageElement>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => {
              this.logger.error('Content:LoadBackgroundArt', `Failed: ${url}`);
              resolve(img);
            };
            img.src = url;
          }),
      ),
    );

    this.hasLoadedBackgroundArt.set(true);
  }

  // Text would otherwise reflow when a swap-display face lands after the loading screen.
  private async loadFonts() {
    try {
      await Promise.all(
        LOADING_PRELOAD_FONTS.map((font) => document.fonts.load(font)),
      );
    } catch (err) {
      this.logger.error('Content:LoadFonts', 'Failed to preload fonts', err);
    }

    this.hasLoadedFonts.set(true);
  }

  // Runs the libraries' own lazy loaders early, so the first tooltip or modal doesn't wait on a chunk download.
  private async loadUILibraries() {
    try {
      await Promise.all([this.tippyLoader(), this.swalLoader.swal]);
    } catch (err) {
      this.logger.error('Content:LoadUILibraries', 'Failed to preload', err);
    }

    this.hasLoadedUILibraries.set(true);
  }

  // decode() runs off the main thread, so a first paint can't stall a frame decoding the image.
  // Resolves undefined on failure: a missing image must never hang the loading screen (or the savefile load behind it).
  private async decodeImage(
    url: string,
  ): Promise<HTMLImageElement | undefined> {
    const img = new Image();
    img.src = url;

    try {
      await img.decode();
      this.logger.info('Content:LoadImage', `Loaded: ${url}`);
      return img;
    } catch (err) {
      this.logger.error('Content:LoadImage', `Failed: ${url}`, err);
      return undefined;
    }
  }

  private async loadMapArt() {
    const maps = [...allMaps().values()].map((map) => map.data as TiledMap);
    const urls = [
      ...tiledMapsTilesetImagePaths(maps),
      ...Object.keys(this.artAtlases()).map((sheet) =>
        this.toCacheBustURL(`art/spritesheets/${sheet}.webp`),
      ),
    ];

    // Any failure (Pixi's lazy chunk included) still counts as done; the map would load it on demand, rather than the loading screen hanging.
    try {
      const { pixiTexturesPreload } =
        await import('@helpers/pixi/pixi-texture-loader');
      await pixiTexturesPreload(urls);
      this.logger.info(
        'Content:LoadMapArt',
        `Preloaded ${urls.length} map textures.`,
      );
    } catch (err) {
      this.logger.error(
        'Content:LoadMapArt',
        'Failed to preload map textures',
        err,
      );
    }

    this.hasLoadedMapArt.set(true);
  }

  public waitForI18n(): Promise<void> {
    return this.i18nReady;
  }

  private fetchLanguage(locale: string): Promise<I18nLanguageData> {
    return lastValueFrom(
      this.http.get<I18nLanguageData>(
        this.toCacheBustURL(`./json/i18n/${locale}.json`),
      ),
    );
  }

  // Never rejects: missing text shows its key rather than holding the loading screen.
  private async loadI18n() {
    try {
      const [languages, english] = await Promise.all([
        lastValueFrom(
          this.http.get<I18nLanguageInfo[]>(
            this.toCacheBustURL(`./json/i18n/languages.json`),
          ),
        ),
        this.fetchLanguage(I18N_BASE_LOCALE),
      ]);

      const choice = languageChoice();
      if (
        choice.source === 'base' &&
        !languageHasBaseLocale(languages, choice.locale)
      ) {
        languageReset();
      }

      languageBaseApply(languages, [english]);

      const locale = languageBaseLocaleToLoad(languageChoice(), languages);
      if (locale) {
        languageBaseApply(languages, [
          english,
          await this.fetchLanguage(locale),
        ]);
      }
      this.logger.info('Content:LoadI18n', `Loaded: en ${locale ?? ''}`);
    } catch (err) {
      this.logger.error('Content:LoadI18n', 'Failed to load text', err);
    }

    this.hasLoadedI18n.set(true);
  }

  private async loadJSON() {
    const req = this.http.get<Record<string, IsContentItem[]>>(
      this.toCacheBustURL(`./json/all.json`),
    );

    const assets = await lastValueFrom(req);

    unfurlContent(assets, (message) => this.logger.warn('Content', message));
    contentSnapshotBase();

    this.logger.info(
      'Content:LoadJSON',
      `Content loaded: ${Object.keys(assets).join(', ')}`,
    );
    this.hasLoadedData.set(true);
  }

  private async loadMaps() {
    const [allMaps, allTilesets] = await Promise.all([
      lastValueFrom(
        this.http.get<Record<string, unknown>>(
          this.toCacheBustURL(`./json/all-maps.json`),
        ),
      ),
      lastValueFrom(
        this.http.get<Record<string, TiledTileset>>(
          this.toCacheBustURL(`./json/all-tilesets.json`),
        ),
      ),
    ]);
    setBaseTilesets(allTilesets);

    const maps = new Map<string, GameMap>();
    Object.entries(allMaps).forEach(([name, data]) => {
      maps.set(name, { name, data });
    });

    setAllMaps(maps);
    mapsSnapshotBase();

    this.logger.info(
      'Content:LoadMaps',
      `Maps loaded: ${Object.keys(allMaps).join(', ')}`,
    );
    this.hasLoadedMaps.set(true);
  }
}
