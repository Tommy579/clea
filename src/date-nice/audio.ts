/**
 * Ambiance sonore synthetique (WebAudio) pour « Un soir à Nice ».
 *
 * Tout est genere : vagues (bruit filtre module), mouettes (oscillateurs
 * glissants), brouhaha de terrasse (bruit + formants), musique douce
 * (arpege pentatonique sur nappe). Aucun fichier audio.
 */

export type AmbienceZone = "mer" | "port" | "ville" | "colline" | "marche";

interface Layer {
  gain: GainNode;
  target: number;
}

export class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private layers = new Map<string, Layer>();
  private started = false;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private gullTimer: number | null = null;
  private muted = false;
  /** Declencheur de reprise du contexte pose sur le premier geste. */
  private gestureResume: (() => void) | null = null;
  /** Noeuds sources persistants, arretes explicitement au `dispose()`. */
  private sources: AudioScheduledSourceNode[] = [];

  get isStarted(): boolean {
    return this.started;
  }

  async start(): Promise<void> {
    if (this.started) return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      // Navigateur qui refuse la creation hors geste utilisateur : on reste
      // silencieux plutot que de casser le montage du jeu.
      return;
    }
    this.ctx = ctx;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        /* ignore : le contexte reprendra au prochain geste */
      }
    }

    // Certains navigateurs (Safari, Chrome en economie d'energie) laissent le
    // contexte `suspended` malgre `resume()` : on branche alors un declencheur
    // sur le premier geste pour ne pas rester muet toute la partie.
    if (ctx.state !== "running") {
      this.armResumeOnGesture(ctx);
    }

    const master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    this.master = master;

    this.noiseBuffer = this.makeNoise(ctx, 4);

    this.buildWaves(ctx, master);
    this.buildPortHum(ctx, master);
    this.buildCrowd(ctx, master);
    this.buildWind(ctx, master);

    // Bus « mouettes » : pas de source, uniquement un gain qui sert de niveau
    // de declenchement (sans lui, scheduleGulls ne voyait jamais de couche).
    const gullBus = ctx.createGain();
    gullBus.gain.value = 0;
    gullBus.connect(master);
    this.layers.set("gulls", { gain: gullBus, target: 0 });

    // Fondu d'entree.
    master.gain.setTargetAtTime(this.muted ? 0 : 0.55, ctx.currentTime, 1.2);

    this.started = true;
    this.scheduleGulls();
    this.scheduleMusic();
  }

  /**
   * Reprend le contexte au premier geste utilisateur.
   * Les ecouteurs sont poses en `once` et retires au `dispose()`.
   */
  private armResumeOnGesture(ctx: AudioContext): void {
    const resume = () => {
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      this.detachGestureResume();
    };
    this.gestureResume = resume;
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
    window.addEventListener("touchstart", resume, { once: true });
  }

  private detachGestureResume(): void {
    const resume = this.gestureResume;
    if (!resume) return;
    window.removeEventListener("pointerdown", resume);
    window.removeEventListener("keydown", resume);
    window.removeEventListener("touchstart", resume);
    this.gestureResume = null;
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Bruit brun : plus doux que le bruit blanc.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buf;
  }

  private buildWaves(ctx: AudioContext, master: GainNode): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 620;
    lp.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    gain.connect(master);

    // Modulation lente du volume : ressac.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.16;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    this.sources.push(lfo);

    src.connect(lp);
    lp.connect(gain);
    src.start();
    this.sources.push(src);

    this.layers.set("waves", { gain, target: 0.5 });
  }

  private buildPortHum(ctx: AudioContext, master: GainNode): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 180;
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    gain.connect(master);

    src.connect(bp);
    bp.connect(gain);
    src.start();
    this.sources.push(src);

    // Clapotis metallique : cordes qui tintent.
    const clink = ctx.createOscillator();
    clink.type = "triangle";
    clink.frequency.value = 1240;
    const clinkGain = ctx.createGain();
    clinkGain.gain.value = 0.0;
    clink.connect(clinkGain);
    clinkGain.connect(master);
    clink.start();
    this.sources.push(clink);

    const clinkLfo = ctx.createOscillator();
    clinkLfo.frequency.value = 0.23;
    const clinkLfoGain = ctx.createGain();
    clinkLfoGain.gain.value = 0.012;
    clinkLfo.connect(clinkLfoGain);
    clinkLfoGain.connect(clinkGain.gain);
    clinkLfo.start();
    this.sources.push(clinkLfo);

    this.layers.set("port", { gain, target: 0.0 });
    this.layers.set("portClink", { gain: clinkGain, target: 0.0 });
  }

  private buildCrowd(ctx: AudioContext, master: GainNode): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    // Formants de voix : deux bandes passantes.
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.frequency.value = 420;
    f1.Q.value = 3.5;
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.value = 1150;
    f2.Q.value = 4.5;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    gain.connect(master);

    src.connect(f1);
    src.connect(f2);
    f1.connect(gain);
    f2.connect(gain);
    src.start();
    this.sources.push(src);

    // Modulation : brouhaha qui monte et descend.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    this.sources.push(lfo);

    this.layers.set("crowd", { gain, target: 0.0 });
  }

  private buildWind(ctx: AudioContext, master: GainNode): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 900;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    gain.connect(master);

    src.connect(hp);
    hp.connect(gain);
    src.start();
    this.sources.push(src);

    this.layers.set("wind", { gain, target: 0.0 });
  }

  /** Mouettes : sifflements glissants, declenches aleatoirement. */
  private scheduleGulls(): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const master = this.master;

    const chirp = () => {
      if (!this.started) return;
      const gullLayer = this.layers.get("gulls");
      const level = gullLayer ? gullLayer.target : 0;
      if (level > 0.01) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        const g = ctx.createGain();
        const f0 = 900 + Math.random() * 700;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.7, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.8, now + 0.26);

        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1800;
        bp.Q.value = 6;

        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.05 * level, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

        osc.connect(bp);
        bp.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 0.34);
      }
      this.gullTimer = window.setTimeout(chirp, 2200 + Math.random() * 5200);
    };
    this.gullTimer = window.setTimeout(chirp, 1800);
  }

  /** Musique douce : arpege pentatonique sur nappe. */
  private scheduleMusic(): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const master = this.master;

    // Nappe : deux oscillateurs en quinte, tres doux.
    const padGain = ctx.createGain();
    padGain.gain.value = 0.0;
    padGain.connect(master);
    for (const [freq, detune] of [
      [110, -4],
      [164.81, 3],
      [220, 6],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.06;
      osc.connect(g);
      g.connect(padGain);
      osc.start();
      this.sources.push(osc);
    }
    this.layers.set("musicPad", { gain: padGain, target: 0.0 });

    // Arpege : notes pentatoniques de la majeur.
    const scale = [440, 493.88, 554.37, 659.25, 739.99, 880];
    let step = 0;
    const tick = () => {
      if (!this.started) return;
      const musicLayer = this.layers.get("musicPad");
      const level = musicLayer ? musicLayer.target : 0;
      if (level > 0.01) {
        const now = ctx.currentTime;
        const freq = scale[step % scale.length] * (step % 8 < 4 ? 1 : 0.5);
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.035 * level, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 1.7);
        step++;
      }
      this.musicTimer = window.setTimeout(tick, 620);
    };
    this.musicTimer = window.setTimeout(tick, 900);
  }

  /** Ajuste les couches selon la zone et l'heure. */
  setZone(zone: AmbienceZone, nightFactor: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const set = (name: string, value: number) => {
      const layer = this.layers.get(name);
      if (!layer) return;
      layer.target = value;
      layer.gain.gain.setTargetAtTime(value, now, 0.9);
    };

    const night = Math.max(0, Math.min(1, nightFactor));

    switch (zone) {
      case "mer":
        set("waves", 0.55);
        set("wind", 0.22);
        set("crowd", 0.05);
        set("port", 0.0);
        set("portClink", 0.0);
        set("gulls", 0.9);
        set("musicPad", 0.25);
        break;
      case "port":
        set("waves", 0.34);
        set("wind", 0.12);
        set("crowd", 0.08);
        set("port", 0.3);
        set("portClink", 0.5);
        set("gulls", 1.0);
        set("musicPad", 0.3);
        break;
      case "marche":
        set("waves", 0.1);
        set("wind", 0.05);
        set("crowd", 0.55);
        set("port", 0.0);
        set("portClink", 0.0);
        set("gulls", 0.35);
        set("musicPad", 0.35);
        break;
      case "colline":
        set("waves", 0.28);
        set("wind", 0.4);
        set("crowd", 0.06);
        set("port", 0.05);
        set("portClink", 0.1);
        set("gulls", 0.8);
        set("musicPad", 0.4);
        break;
      default:
        set("waves", 0.12);
        set("wind", 0.08);
        set("crowd", 0.3);
        set("port", 0.0);
        set("portClink", 0.0);
        set("gulls", 0.4);
        set("musicPad", 0.3);
        break;
    }

    // La nuit : moins de mouettes, plus de nappe.
    if (night > 0.5) {
      set("gulls", 0.15);
      set("musicPad", 0.5);
    }
  }

  /** Petit carillon d'interface (objectif atteint). */
  chime(): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [880, 1108.73, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.9);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 1);
    });
  }

  /** Bruit de pas (subtil). */
  step(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 320 + Math.random() * 160;
    bp.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.14);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.3);
  }

  dispose(): void {
    this.started = false;
    this.detachGestureResume();
    if (this.gullTimer !== null) window.clearTimeout(this.gullTimer);
    if (this.musicTimer !== null) window.clearTimeout(this.musicTimer);
    this.gullTimer = null;
    this.musicTimer = null;
    // Arret explicite des sources persistantes : `ctx.close()` coupe le son
    // mais laisse les oscillateurs/buffers references par le graphe, ce qui
    // retenait le contexte en memoire a chaque remontage du fragment.
    for (const src of this.sources) {
      try {
        src.stop();
      } catch {
        /* deja arrete */
      }
      try {
        src.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.sources = [];
    for (const layer of this.layers.values()) {
      try {
        layer.gain.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (this.master) {
      try {
        this.master.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.layers.clear();
    this.master = null;
    this.noiseBuffer = null;
  }
}
