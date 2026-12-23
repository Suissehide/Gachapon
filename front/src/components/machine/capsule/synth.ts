// Les voix dont sont faits tous les sons du tirage : rien n'est échantillonné,
// tout est calculé. `ctx` peut être un contexte hors ligne, pour mesurer un son
// sans l'écouter.

export const rand = (min: number, max: number) =>
  min + Math.random() * (max - min)

// Deux fois le même son sonne mécanique : hauteur et force bougent un peu
const vary = (value: number, by = 0.025) => value * (1 + rand(-by, by))

const SILENT = 0.0001

type Voice = {
  gain: number
  /** Retard sur l'image, en secondes */
  at?: number
  attack?: number
  decay: number
  /** -1 à gauche, 1 à droite */
  pan?: number
  /** Part envoyée dans la réverbération */
  wet?: number
  /** Nappe : elle s'efface sous les détonations */
  bed?: boolean
}

type Tone = Voice & {
  freq: number
  to?: number
  type?: OscillatorType
}

type Noise = Voice & {
  filter: BiquadFilterType
  freq: number
  to?: number
  q?: number
  /** Grains épars (débris, confettis, pluie) au lieu d'un souffle continu */
  grit?: boolean
}

// Partiels d'une matière qu'on frappe : [rapport, force, part de la durée]
const MATTER = {
  glass: [
    [1, 1, 1],
    [2.32, 0.38, 0.55],
    [4.25, 0.14, 0.3],
    [6.63, 0.05, 0.16],
  ],
  metal: [
    [1, 0.8, 1],
    [1.51, 0.7, 0.8],
    [2.76, 0.5, 0.55],
    [3.93, 0.2, 0.4],
  ],
  plastic: [
    [1, 1, 1],
    [1.72, 0.55, 0.7],
    [2.9, 0.25, 0.45],
  ],
  wood: [
    [1, 1, 1],
    [2.57, 0.35, 0.5],
    [4.9, 0.12, 0.25],
  ],
  // Boîte à musique : presque juste, donc chantante
  bell: [
    [1, 1, 1],
    [2, 0.42, 0.7],
    [3.01, 0.16, 0.45],
    [5.4, 0.05, 0.2],
  ],
} as const

export type Matter = keyof typeof MATTER

type Group = { dry: GainNode; send: GainNode }

export class Synth {
  readonly ctx: BaseAudioContext
  /** Nappe tenue, baissée par `duck` */
  readonly bed: GainNode
  private readonly mix: GainNode
  private readonly room: ConvolverNode
  private readonly drive: WaveShaperNode
  readonly hiss: AudioBuffer
  private readonly grains: AudioBuffer
  private group: Group
  private lastCard = Number.NEGATIVE_INFINITY
  private combo = 0

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx
    this.mix = ctx.createGain()
    this.mix.gain.value = 0.8
    // Le compresseur soude les couches, le limiteur retient les explosions
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -18
    glue.ratio.value = 2.5
    glue.attack.value = 0.012
    glue.release.value = 0.16
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -6
    limiter.knee.value = 0
    limiter.ratio.value = 20
    limiter.attack.value = 0.001
    limiter.release.value = 0.09
    const trim = ctx.createGain()
    trim.gain.value = 0.85
    this.mix.connect(glue).connect(limiter).connect(trim).connect(out)

    this.room = ctx.createConvolver()
    this.room.buffer = this.buildRoom(1.9)
    this.room.connect(this.mix)
    this.bed = ctx.createGain()
    this.bed.connect(this.mix)
    this.drive = ctx.createWaveShaper()
    this.drive.curve = Float32Array.from({ length: 257 }, (_, i) =>
      Math.tanh((i / 128 - 1) * 2.4),
    )
    this.drive.connect(this.mix)
    this.hiss = this.buildNoise(2, () => rand(-1, 1))
    let grain = 0
    this.grains = this.buildNoise(2, () => {
      grain = Math.random() < 0.006 ? rand(0.3, 1) : grain * 0.965
      return grain * rand(-1, 1)
    })
    this.group = this.openGroup()
  }

  private buildNoise(seconds: number, next: () => number): AudioBuffer {
    const { ctx } = this
    const length = Math.floor(seconds * ctx.sampleRate)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = next()
    }
    return buffer
  }

  // Réponse d'une pièce feutrée : elle s'assombrit en s'éteignant
  private buildRoom(seconds: number): AudioBuffer {
    const { ctx } = this
    const length = Math.floor(seconds * ctx.sampleRate)
    const room = ctx.createBuffer(2, length, ctx.sampleRate)
    const delay = Math.floor(0.014 * ctx.sampleRate)
    for (let side = 0; side < 2; side++) {
      const data = room.getChannelData(side)
      let low = 0
      for (let i = delay; i < length; i++) {
        const k = i / length
        low += (rand(-1, 1) - low) * (0.55 * (1 - k) ** 2 + 0.05)
        data[i] = low * (1 - k) ** 3.2
      }
    }
    return room
  }

  private openGroup(): Group {
    const dry = this.ctx.createGain()
    const send = this.ctx.createGain()
    dry.connect(this.mix)
    send.connect(this.room)
    return { dry, send }
  }

  /** Efface en douceur tout ce qui sonne encore ; la suite part au propre. */
  cut(fade: number) {
    const { dry, send } = this.group
    const t = this.ctx.currentTime
    dry.gain.setTargetAtTime(0, t, fade / 3)
    send.gain.setTargetAtTime(0, t, fade / 3)
    this.group = this.openGroup()
  }

  /** Les nappes s'écartent pour laisser passer une détonation. */
  duck() {
    const t = this.ctx.currentTime
    this.bed.gain.cancelScheduledValues(t)
    this.bed.gain.setTargetAtTime(0.2, t, 0.006)
    this.bed.gain.setTargetAtTime(1, t + 0.22, 0.25)
  }

  /** Rang de la carte dans une suite rapide : 0, 1, 2… puis retour à 0. */
  streak(): number {
    const t = this.ctx.currentTime
    this.combo = t - this.lastCard < 1.6 ? this.combo + 1 : 0
    this.lastCard = t
    return this.combo
  }

  private shape(v: Voice, source: AudioScheduledSourceNode, node: AudioNode) {
    const { ctx } = this
    const t = ctx.currentTime + (v.at ?? 0)
    const attack = v.attack ?? 0.002
    const end = t + attack + v.decay
    const env = ctx.createGain()
    const peak = Math.max(SILENT, vary(v.gain, 0.08))
    env.gain.setValueAtTime(SILENT, t)
    if (attack > 0.05) {
      // Une montée part d'un filet audible, sinon elle ne s'entend qu'à la fin
      env.gain.linearRampToValueAtTime(peak * 0.06, t + 0.015)
      env.gain.exponentialRampToValueAtTime(peak, t + attack)
    } else {
      env.gain.linearRampToValueAtTime(peak, t + attack)
    }
    env.gain.exponentialRampToValueAtTime(SILENT, end)
    let tail: AudioNode = node.connect(env)
    if (v.pan) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = v.pan
      tail = tail.connect(pan)
    }
    tail.connect(v.bed ? this.bed : this.group.dry)
    if (v.wet) {
      const wet = ctx.createGain()
      wet.gain.value = v.wet
      tail.connect(wet).connect(this.group.send)
    }
    source.start(t)
    source.stop(end + 0.02)
  }

  private glide(param: AudioParam, from: number, v: Voice, to?: number) {
    const t = this.ctx.currentTime + (v.at ?? 0)
    param.setValueAtTime(from, t)
    if (to !== undefined) {
      const end = t + (v.attack ?? 0.002) + v.decay
      param.exponentialRampToValueAtTime(to, end)
    }
  }

  tone(o: Tone) {
    const osc = this.ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    this.glide(osc.frequency, o.freq, o, o.to)
    this.shape(o, osc, osc)
  }

  noise(o: Noise) {
    const { ctx } = this
    const source = ctx.createBufferSource()
    source.buffer = o.grit ? this.grains : this.hiss
    source.loop = true
    source.loopStart = rand(0, 1)
    source.playbackRate.value = vary(1, 0.12)
    const filter = ctx.createBiquadFilter()
    filter.type = o.filter
    filter.Q.value = o.q ?? 0.7
    this.glide(filter.frequency, vary(o.freq), o, o.to)
    this.shape(o, source, source.connect(filter))
  }

  /** Un objet qu'on frappe. */
  strike(matter: Matter, freq: number, v: Voice) {
    const pitch = vary(freq, matter === 'bell' || matter === 'glass' ? 0 : 0.03)
    for (const [ratio, force, length] of MATTER[matter]) {
      this.tone({
        ...v,
        freq: pitch * ratio,
        gain: v.gain * force,
        decay: v.decay * length,
      })
    }
  }

  /** Coup de grave : il plonge, et sature assez pour s'entendre sur un
   *  téléphone. */
  thump(power: number, at = 0) {
    const { ctx } = this
    const t = ctx.currentTime + at
    const length = 0.16 + 0.55 * power
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(vary(150 + 60 * power), t)
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.07)
    osc.frequency.exponentialRampToValueAtTime(36, t + length)
    const env = ctx.createGain()
    env.gain.setValueAtTime(SILENT, t)
    env.gain.linearRampToValueAtTime(0.92 * power ** 0.75, t + 0.003)
    env.gain.exponentialRampToValueAtTime(SILENT, t + length)
    osc.connect(env).connect(this.drive)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }

  /** Accord tenu : deux scies désaccordées par note, sous un filtre qui
   *  s'ouvre puis se referme. */
  pad(notes: readonly number[], v: Voice & { bright: number }) {
    const { ctx } = this
    const t = ctx.currentTime + (v.at ?? 0)
    const attack = v.attack ?? 0.03
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.4
    filter.frequency.setValueAtTime(v.bright * 0.3, t)
    filter.frequency.exponentialRampToValueAtTime(v.bright, t + attack)
    filter.frequency.exponentialRampToValueAtTime(
      v.bright * 0.25,
      t + attack + v.decay,
    )
    const force = v.gain / Math.sqrt(notes.length * 2)
    for (const freq of notes) {
      for (const cents of [-6, 6]) {
        const osc = ctx.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.value = freq
        osc.detune.value = cents + rand(-2, 2)
        const level = ctx.createGain()
        level.gain.value = force
        osc.connect(level).connect(filter)
        osc.start(t)
        osc.stop(t + attack + v.decay + 0.02)
      }
    }
    // La source muette ne fait que porter l'enveloppe commune
    const clock = ctx.createConstantSource()
    clock.offset.value = 0
    clock.connect(filter)
    this.shape({ ...v, attack, gain: 1 }, clock, filter)
  }

  /** Arc électrique : une porteuse que sa modulante déchire. */
  zap(v: Voice & { freq: number }) {
    const { ctx } = this
    const t = ctx.currentTime + (v.at ?? 0)
    const carrier = ctx.createOscillator()
    carrier.type = 'triangle'
    carrier.frequency.setValueAtTime(vary(v.freq, 0.2), t)
    carrier.frequency.exponentialRampToValueAtTime(v.freq * 0.35, t + v.decay)
    const modulator = ctx.createOscillator()
    modulator.type = 'sawtooth'
    modulator.frequency.value = rand(47, 83)
    const depth = ctx.createGain()
    depth.gain.value = v.freq * 0.9
    modulator.connect(depth).connect(carrier.frequency)
    modulator.start(t)
    modulator.stop(t + v.decay + 0.03)
    const soften = ctx.createBiquadFilter()
    soften.type = 'lowpass'
    soften.frequency.value = 2600
    this.shape(v, carrier, carrier.connect(soften))
  }
}
