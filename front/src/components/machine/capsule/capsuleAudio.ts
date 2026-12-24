import { SOUNDS, type SoundName } from './sounds'
import { Synth } from './synth'

// Moteur audio du tirage : muet par défaut, l'état vient de la page
// (localStorage). Les sons eux-mêmes sont dans `sounds.ts`.

// Charge pleine depuis plus longtemps que ça : la capsule attend la fin d'un
// tirage rapide, le ronflement passe en respiration plus douce.
const HOLD_AFTER = 0.8

type Charge = {
  hum: OscillatorNode
  growl: OscillatorNode
  air: BiquadFilterNode
  tone: BiquadFilterNode
  beat: OscillatorNode
  beatDepth: GainNode
  sparkle: GainNode
  out: GainNode
  sources: AudioScheduledSourceNode[]
  /** Instant où la charge a atteint le plein ; null en montée */
  fullSince: number | null
}

class CapsuleAudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private synth: Synth | null = null
  private muted = true
  private charge: Charge | null = null

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 1,
        this.ctx.currentTime,
        0.02,
      )
    }
  }

  // À appeler sur un geste utilisateur (clic tirage) : crée ou réveille le
  // contexte WebAudio.
  unlock() {
    this.ensureSynth()
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume()
    }
  }

  private ensureSynth(): Synth | null {
    if (!this.synth && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 1
      this.master.connect(this.ctx.destination)
      this.synth = new Synth(this.ctx, this.master)
    }
    return this.synth
  }

  play(name: SoundName, a?: number, b?: number) {
    const synth = this.muted ? null : this.ensureSynth()
    if (synth) {
      SOUNDS[name](synth, a, b)
    }
  }

  /** Éteint vite tout ce qui sonne encore. */
  hush() {
    this.synth?.cut(0.12)
  }

  // Ronflement de la charge : il tourne tant qu'on ne l'arrête pas, et suit
  // `setChargeLevel` (0..1) image par image.
  startCharge() {
    this.stopCharge()
    const synth = this.muted ? null : this.ensureSynth()
    if (synth) {
      this.charge = createCharge(synth)
    }
  }

  setChargeLevel(level: number) {
    const c = this.charge
    if (!c || !this.ctx) {
      return
    }
    const t = this.ctx.currentTime
    if (level < 0.99) {
      c.fullSince = null
    } else {
      c.fullSince ??= t
    }
    const held = c.fullSince !== null && t - c.fullSince > HOLD_AFTER
    const lag = held ? 0.9 : 0.05
    const to = (param: AudioParam, value: number) =>
      param.setTargetAtTime(value, t, lag)
    const heat = held ? 0.45 : level
    to(c.hum.frequency, 73.4 * 2 ** heat)
    to(c.growl.frequency, 73.4 * 2 ** heat)
    to(c.tone.frequency, 220 + 1300 * heat ** 1.5)
    to(c.air.frequency, 300 + 1300 * heat)
    to(c.beat.frequency, held ? 0.6 : 5 + 17 * level)
    to(c.beatDepth.gain, held ? 0.3 : 0.12 + 0.22 * level)
    to(c.sparkle.gain, 0.02 * Math.max(0, heat - 0.4))
    to(c.out.gain, held ? 0.14 : 0.05 + 0.22 * level ** 1.3)
  }

  stopCharge() {
    const c = this.charge
    if (!c || !this.ctx) {
      return
    }
    const t = this.ctx.currentTime
    c.out.gain.cancelScheduledValues(t)
    c.out.gain.setTargetAtTime(0, t, 0.03)
    for (const source of c.sources) {
      source.stop(t + 0.25)
    }
    this.charge = null
  }

  /** Coupe ce qui boucle (scène démontée ou tirage abandonné). */
  stopAll() {
    this.stopCharge()
  }
}

function createCharge({ ctx, bed, hiss }: Synth): Charge {
  const out = ctx.createGain()
  out.gain.value = 0
  // Battement : il s'accélère avec la charge
  const throb = ctx.createGain()
  throb.connect(out).connect(bed)
  const beat = ctx.createOscillator()
  const beatDepth = ctx.createGain()
  beatDepth.gain.value = 0
  beat.connect(beatDepth).connect(throb.gain)

  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = 0.6
  tone.connect(throb)
  const hum = ctx.createOscillator()
  hum.type = 'triangle'
  hum.connect(tone)
  const growl = ctx.createOscillator()
  growl.type = 'sawtooth'
  growl.detune.value = 9
  const growlGain = ctx.createGain()
  growlGain.gain.value = 0.4
  growl.connect(growlGain).connect(tone)

  const air = ctx.createBiquadFilter()
  air.type = 'bandpass'
  air.Q.value = 0.8
  const airGain = ctx.createGain()
  airGain.gain.value = 0.35
  const breath = ctx.createBufferSource()
  breath.buffer = hiss
  breath.loop = true
  breath.connect(air).connect(airGain).connect(throb)

  const sparkle = ctx.createGain()
  sparkle.gain.value = 0
  sparkle.connect(bed)
  const high = [587.33, 880].map((freq) => {
    const osc = ctx.createOscillator()
    osc.frequency.value = freq
    osc.connect(sparkle)
    return osc
  })

  const sources = [beat, hum, growl, breath, ...high]
  for (const source of sources) {
    source.start()
  }
  return {
    hum,
    growl,
    air,
    tone,
    beat,
    beatDepth,
    sparkle,
    out,
    sources,
    fullSince: null,
  }
}

export const capsuleAudio = new CapsuleAudioEngine()
