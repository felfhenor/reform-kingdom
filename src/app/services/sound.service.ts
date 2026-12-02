import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { sfx$ } from '@helpers/engine/sfx';
import { windowFocused } from '@helpers/engine/ui';
import { getOption } from '@helpers/state-options';
import type { BGM, SFX } from '@interfaces';
import { zip } from 'es-toolkit/compat';

const soundsToLoad: Record<SFX, string> = {
  'ui-click': './audio/sfx/ui-click.mp3',
  death: './audio/sfx/death.mp3',
  'death-monster': './audio/sfx/death-monster.mp3',
  'item-get-major': './audio/sfx/item-get-major.mp3',
  'item-get-minor': './audio/sfx/item-get-minor.mp3',
  'ui-error': './audio/sfx/ui-error.mp3',
  'ui-hover': './audio/sfx/ui-hover.mp3',
  'ui-success': './audio/sfx/ui-success.mp3',
  loading: './audio/sfx/loading.mp3',
  victory: './audio/sfx/victory.mp3',
};

const soundVolumeMixing: Record<SFX, number> = {
  'ui-click': 0.5,
  death: 1,
  'death-monster': 1,
  'item-get-major': 1,
  'item-get-minor': 0.5,
  'ui-error': 1.5,
  'ui-hover': 1,
  'ui-success': 1,
  loading: 0.5,
  victory: 1.5,
};

const bgmsToLoad: Record<BGM, string> = {
  'game-casual': './audio/bgm/game-casual.mp3',
  'game-threatened': './audio/bgm/game-threatened.mp3',
  'game-explore': './audio/bgm/game-explore.mp3',
  menu: './audio/bgm/menu.mp3',
};

const CROSSFADE_TIME = 2; // seconds

const BGM_MUFFLED_HZ = 500;
const BGM_MUFFLED_VOLUME = 0.3;
const BGM_MUFFLE_TIME_CONSTANT = 0.1;

@Injectable({
  providedIn: 'root',
})
export class SoundService {
  private destroyRef = inject(DestroyRef);
  private context = new AudioContext();
  // Every source routes through here so a focus mute also silences fading-out BGM and in-flight SFX.
  private masterGain = this.context.createGain();
  // Shared by every BGM source so a crossfading-out track muffles along with the new one.
  private bgmFilter = this.context.createBiquadFilter();
  private bgmMuffleGain = this.context.createGain();
  private audioRefs: Partial<Record<SFX | BGM, AudioBuffer>> = {};

  private bgmGain?: GainNode;
  private bgm?: AudioBufferSourceNode;

  private lastSFX?: AudioBufferSourceNode;

  private hasInteracted = signal<boolean>(false);
  public allowAudioInteractions = this.hasInteracted.asReadonly();

  private hasLoadedSFX = signal<boolean>(false);
  private hasLoadedBGM = signal<boolean>(false);
  public hasLoadedAudio = computed(
    () => this.hasLoadedSFX() && this.hasLoadedBGM(),
  );

  private lastBGMVolume = signal<number>(0);

  private isMutedByFocus = computed(
    () => !!getOption('muteWhenUnfocused') && !windowFocused(),
  );

  private bgmVolume = computed(() =>
    getOption<'bgmPlay'>('bgmPlay') ? getOption<'bgmVolume'>('bgmVolume') : 0,
  );

  private sfxVolume = computed(() => 0.5 * getOption<'sfxVolume'>('sfxVolume'));

  constructor() {
    this.masterGain.connect(this.context.destination);

    this.bgmFilter.type = 'lowpass';
    this.bgmFilter.Q.value = 0;
    this.bgmFilter.frequency.value = this.bgmClearHz();
    this.bgmFilter.connect(this.bgmMuffleGain);
    this.bgmMuffleGain.connect(this.masterGain);

    // Short ramp instead of a step so alt-tabbing doesn't click.
    effect(() => {
      const target = this.isMutedByFocus()
        ? 0
        : (getOption('masterVolume') ?? 1);
      this.masterGain.gain.setTargetAtTime(
        target,
        this.context.currentTime,
        0.03,
      );
    });

    effect(() => {
      const bgmVolume = this.bgmVolume();
      if (bgmVolume !== this.lastBGMVolume()) {
        this.changeBGMVolume(bgmVolume);
        this.lastBGMVolume.set(bgmVolume);
      }
    });
  }

  async init() {
    this.lastBGMVolume.set(getOption<'bgmVolume'>('bgmVolume'));
    this.setupUserInteractionListeners();
    await this.loadSFX();
    await this.loadBGM();

    sfx$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((sfxData) => {
      const { sfx, rate } = sfxData;

      this.playSound(sfx, rate);
    });
  }

  private setupUserInteractionListeners() {
    const enableAudio = () => {
      this.hasInteracted.set(true);
      document.removeEventListener('click', enableAudio);
      document.removeEventListener('keydown', enableAudio);
      document.removeEventListener('touchstart', enableAudio);
      document.removeEventListener('mousemove', enableAudio);
    };

    const reenableAudio = async () => {
      if (!this.context) {
        this.context = new AudioContext();
      }

      if (this.context.state === 'suspended') {
        await this.context.resume();
      }
    };

    document.addEventListener('click', enableAudio, { once: true });
    document.addEventListener('keydown', enableAudio, { once: true });
    document.addEventListener('touchstart', enableAudio, { once: true });
    document.addEventListener('mousemove', enableAudio, { once: true });

    const onInput = () => void reenableAudio();
    const listening = new AbortController();
    this.destroyRef.onDestroy(() => listening.abort());
    for (const event of ['click', 'keydown', 'touchstart', 'mousemove'])
      document.addEventListener(event, onInput, {
        capture: true,
        signal: listening.signal,
      });
  }

  private async loadSFX() {
    const sfxToLoad = Object.keys(soundsToLoad).map((sfx) => ({
      sfx: sfx as SFX,
      url: soundsToLoad[sfx as SFX],
    }));

    const soundNames = sfxToLoad.map((s) => s.sfx);
    const sounds = await this.loadSounds(sfxToLoad.map((s) => s.url));

    const zipped = zip<SFX, AudioBuffer>(soundNames, sounds);
    zipped.forEach(([name, buffer]) => {
      this.audioRefs[name as SFX] = buffer;
    });

    this.hasLoadedSFX.set(true);
  }

  private async loadBGM() {
    const bgmToLoad = Object.keys(bgmsToLoad).map((bgm) => ({
      bgm: bgm as BGM,
      url: bgmsToLoad[bgm as BGM],
    }));

    const soundNames = bgmToLoad.map((b) => b.bgm);
    const sounds = await this.loadSounds(bgmToLoad.map((b) => b.url));

    const zipped = zip<BGM, AudioBuffer>(soundNames, sounds);
    zipped.forEach(([name, buffer]) => {
      this.audioRefs[name as BGM] = buffer;
    });

    this.hasLoadedBGM.set(true);
  }

  private async loadSound(url: string) {
    return fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => this.context.decodeAudioData(b));
  }

  private async loadSounds(urls: string[]) {
    return Promise.all(urls)
      .then((urls) => urls.map((url) => url))
      .then((urls) => Promise.all(urls.map((url) => this.loadSound(url))));
  }

  public playSound(soundName: SFX, rate: number) {
    if (!getOption('sfxPlay')) return;
    // Game-triggered sounds would otherwise queue on a suspended context and all play on the first click.
    if (this.context.state !== 'running' && !navigator.userActivation.isActive)
      return;

    const sound = this.audioRefs[soundName]!;

    const source = this.context.createBufferSource();
    source.buffer = sound;
    source.detune.value = rate;

    const gain = this.context.createGain();
    gain.gain.value = this.sfxVolume() * soundVolumeMixing[soundName];
    source.connect(gain);
    gain.connect(this.masterGain);

    source.start(0);

    this.lastSFX = source;
  }

  private bgmClearHz() {
    return this.context.sampleRate / 2;
  }

  public setBGMMuffled(muffled: boolean) {
    const now = this.context.currentTime;
    this.bgmFilter.frequency.setTargetAtTime(
      muffled ? BGM_MUFFLED_HZ : this.bgmClearHz(),
      now,
      BGM_MUFFLE_TIME_CONSTANT,
    );
    this.bgmMuffleGain.gain.setTargetAtTime(
      muffled ? BGM_MUFFLED_VOLUME : 1,
      now,
      BGM_MUFFLE_TIME_CONSTANT,
    );
  }

  public stopSFX() {
    this.lastSFX?.stop();
  }

  public playBGM(bgmName: BGM) {
    if (!getOption('bgmPlay')) return;

    this.stopBGM();

    const volume = this.bgmVolume();

    const bgm = this.audioRefs[bgmName]!;

    const source = this.context.createBufferSource();
    source.buffer = bgm;
    source.loop = true;

    const gainNode = this.context.createGain();
    gainNode.gain.value = volume;
    source.connect(gainNode);
    gainNode.connect(this.bgmFilter);

    if (this.bgm) {
      const currTime = this.context.currentTime;
      gainNode.gain.setValueAtTime(0, currTime);
      gainNode.gain.linearRampToValueAtTime(volume, currTime + CROSSFADE_TIME);
    }

    source.start(0);

    this.bgm = source;
    this.bgmGain = gainNode;
  }

  public stopBGM() {
    if (!this.bgm || !this.bgmGain) return;

    const currTime = this.context.currentTime;
    const bgm = this.bgm;
    const bgmGain = this.bgmGain;

    bgmGain.gain.cancelScheduledValues(currTime);
    bgmGain.gain.setValueAtTime(bgmGain.gain.value, currTime);
    bgmGain.gain.linearRampToValueAtTime(0, currTime + CROSSFADE_TIME);

    setTimeout(() => {
      bgm.stop();
    }, CROSSFADE_TIME * 1000);
  }

  public changeBGMVolume(newVolume: number) {
    if (!this.bgmGain) return;

    const currTime = this.context.currentTime;
    this.bgmGain.gain.cancelScheduledValues(currTime);
    this.bgmGain.gain.setValueAtTime(newVolume, currTime);
  }
}
