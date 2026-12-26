import type { TransmuteRarity } from './transmute/acts.ts'

// Sons de l'alchimie, entièrement synthétisés. Tout part du même grain : la
// goutte, une sinusoïde brève dont la hauteur monte, comme l'air qui se referme
// dans l'eau. Muet par défaut ; l'état vient de la page (`play.soundOn`).

const VOLUME = 0.8

/** Accord final (demi-tons), durée et force : de plus en plus riche. */
const CHORDS: Record<
  TransmuteRarity,
  { notes: number[]; ring: number; gain: number; rain: number; weight: number }
> = {
  UNCOMMON: { notes: [0, 7], ring: 1.1, gain: 0.07, rain: 14, weight: 0.6 },
  RARE: {
    notes: [0, 7, 12, 16],
    ring: 1.4,
    gain: 0.07,
    rain: 24,
    weight: 0.75,
  },
  EPIC: {
    notes: [-5, 2, 7, 10, 14, 17],
    ring: 1.9,
    gain: 0.065,
    rain: 26,
    weight: 0.95,
  },
  LEGENDARY: {
    notes: [-12, -5, 0, 4, 7, 11, 14, 19, 24],
    ring: 2.6,
    gain: 0.065,
    rain: 34,
    weight: 1,
  },
}
/** Note de base des accords : sol 3, chaud et jamais strident. */
const ROOT = 196 * 1.5

const rand = (from: number, to: number) => from + Math.random() * (to - from)

type Rig = {
  ctx: AudioContext
  master: GainNode
  /** Sortie directe, et départ vers la réverbération. */
  dry: GainNode
  wet: GainNode
  noise: AudioBuffer
}
type Simmer = {
  rumble: GainNode
  hum: OscillatorNode
  humGain: GainNode
  wobble: OscillatorNode
  sources: AudioScheduledSourceNode[]
}

/** Écho d'une cave : bruit qui s'éteint, de plus en plus sourd. */
function caveImpulse(ctx: AudioContext) {
  const length = Math.floor(ctx.sampleRate * 1.8)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side)
    let low = 0
    for (let i = 0; i < length; i++) {
      const k = i / length
      low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * k)
      data[i] = low * (1 - k) ** 3.2
    }
  }
  return buffer
}

class AlchemyAudio {
  private rig: Rig | null = null
  private muted = true
  private simmer: Simmer | null = null
  private nextDrop = 0

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.rig) {
      const { master, ctx } = this.rig
      master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02)
    }
    if (muted) {
      this.stopBrew()
    }
  }

  /** À appeler sur un geste : le navigateur n'ouvre le son qu'à ce moment. */
  unlock() {
    const rig = this.live()
    if (rig?.ctx.state === 'suspended') {
      void rig.ctx.resume()
    }
  }

  private live(): Rig | null {
    if (this.muted) {
      return null
    }
    if (!this.rig) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      master.gain.value = VOLUME
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -4
      limiter.knee.value = 6
      limiter.ratio.value = 14
      limiter.attack.value = 0.002
      limiter.release.value = 0.16
      limiter.connect(master).connect(ctx.destination)
      const dry = ctx.createGain()
      dry.connect(limiter)
      const wet = ctx.createGain()
      const cave = ctx.createConvolver()
      cave.buffer = caveImpulse(ctx)
      wet.connect(cave).connect(limiter)
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1
      }
      this.rig = { ctx, master, dry, wet, noise }
    }
    return this.rig
  }

  /** Place un son : panoramique, sortie directe et part de réverbération. */
  private place(rig: Rig, node: AudioNode, pan: number, echo: number) {
    const side = rig.ctx.createStereoPanner()
    side.pan.value = pan
    const send = rig.ctx.createGain()
    send.gain.value = echo
    node.connect(side)
    side.connect(rig.dry)
    side.connect(send).connect(rig.wet)
  }

  private tone(
    rig: Rig,
    o: {
      from: number
      to?: number
      time: number
      gain: number
      when?: number
      attack?: number
      pan?: number
      echo?: number
    },
  ) {
    const { ctx } = rig
    const t = ctx.currentTime + (o.when ?? 0)
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(o.from, t)
    osc.frequency.exponentialRampToValueAtTime(o.to ?? o.from, t + o.time)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.005))
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.time)
    osc.connect(env)
    this.place(rig, env, o.pan ?? 0, o.echo ?? 0.2)
    osc.start(t)
    osc.stop(t + o.time + 0.02)
  }

  private hiss(
    rig: Rig,
    o: {
      type: BiquadFilterType
      from: number
      to: number
      q?: number
      time: number
      gain: number
      when?: number
      attack?: number
      echo?: number
    },
  ) {
    const { ctx } = rig
    const t = ctx.currentTime + (o.when ?? 0)
    const src = ctx.createBufferSource()
    src.buffer = rig.noise
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = o.type
    filter.Q.value = o.q ?? 0.7
    filter.frequency.setValueAtTime(o.from, t)
    filter.frequency.exponentialRampToValueAtTime(o.to, t + o.time)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.004))
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.time)
    src.connect(filter).connect(env)
    this.place(rig, env, 0, o.echo ?? 0.25)
    src.start(t, Math.random())
    src.stop(t + o.time + 0.02)
  }

  /** Une goutte ou une bulle : petite et aiguë, ou grosse et grave. */
  private drop(rig: Rig, pitch: number, gain: number, when = 0) {
    this.tone(rig, {
      from: pitch,
      to: pitch * rand(1.6, 2.3),
      time: 26 / pitch + rand(0.02, 0.05),
      gain,
      when,
      pan: rand(-0.6, 0.6),
      echo: 0.35,
    })
  }

  /** Une carte tombe dans le breuvage. */
  plop() {
    const rig = this.live()
    if (!rig) {
      return
    }
    const size = rand(0.85, 1.2)
    this.tone(rig, { from: 170 * size, to: 70, time: 0.16, gain: 0.34 })
    this.hiss(rig, {
      type: 'bandpass',
      from: 1300 * size,
      to: 380,
      time: 0.15,
      gain: 0.26,
    })
    // Le creux se referme : c'est lui qui fait « plouf »
    this.drop(rig, 270 * size, 0.3, 0.045)
    for (let i = 0; i < 3; i++) {
      this.drop(rig, rand(620, 1150), 0.045, rand(0.12, 0.34))
    }
  }

  /** Bouillonnement et gonflement, à chaque image : `level` de 0 à 1. */
  brew(level: number) {
    const rig = this.live()
    if (!rig) {
      return
    }
    const { ctx } = rig
    const t = ctx.currentTime
    this.simmer ??= this.startSimmer(rig)
    const s = this.simmer
    s.rumble.gain.setTargetAtTime(0.05 + 0.2 * level, t, 0.08)
    s.hum.frequency.setTargetAtTime(58 + 74 * level * level, t, 0.08)
    s.humGain.gain.setTargetAtTime(0.2 * level ** 1.4, t, 0.08)
    s.wobble.frequency.setTargetAtTime(3 + 8 * level, t, 0.1)
    if (t >= this.nextDrop) {
      this.nextDrop = t + rand(0.4, 1.6) / (6 + 16 * level)
      // Grosses bulles graves surtout, quelques petites par-dessus
      const pitch = 170 + 560 * Math.random() ** 2
      this.drop(rig, pitch, rand(0.05, 0.1) + 0.05 * level)
    }
  }

  private startSimmer(rig: Rig): Simmer {
    const { ctx } = rig
    const src = ctx.createBufferSource()
    src.buffer = rig.noise
    src.loop = true
    const low = ctx.createBiquadFilter()
    low.frequency.value = 210
    const rumble = ctx.createGain()
    rumble.gain.value = 0
    src.connect(low).connect(rumble)
    this.place(rig, rumble, 0, 0.1)

    // La peau de la bulle se tend : grave qui monte et tremble de plus en plus
    const hum = ctx.createOscillator()
    hum.frequency.value = 58
    const tremble = ctx.createGain()
    tremble.gain.value = 0.7
    const wobble = ctx.createOscillator()
    const depth = ctx.createGain()
    depth.gain.value = 0.3
    wobble.connect(depth).connect(tremble.gain)
    const humGain = ctx.createGain()
    humGain.gain.value = 0
    hum.connect(tremble).connect(humGain)
    this.place(rig, humGain, 0, 0.15)
    const sources = [src, hum, wobble]
    for (const node of sources) {
      node.start()
    }
    return { rumble, hum, humGain, wobble, sources }
  }

  /** Le silence juste avant l'éclatement, ou l'arrêt de la scène. */
  stopBrew() {
    const s = this.simmer
    if (!s || !this.rig) {
      return
    }
    const t = this.rig.ctx.currentTime
    s.rumble.gain.setTargetAtTime(0, t, 0.025)
    s.humGain.gain.setTargetAtTime(0, t, 0.025)
    for (const node of s.sources) {
      node.stop(t + 0.2)
    }
    this.simmer = null
  }

  /** Tout est aspiré dans la bulle. */
  inhale(time: number) {
    const rig = this.live()
    if (!rig) {
      return
    }
    this.hiss(rig, {
      type: 'bandpass',
      from: 240,
      to: 1500,
      q: 1.2,
      time,
      attack: time * 0.85,
      gain: 0.24,
    })
  }

  /** La bulle éclate. `echo` : second coup (s après), `speed` : accélération. */
  burst(rarity: TransmuteRarity, echo: number | null, speed: number) {
    const rig = this.live()
    if (!rig) {
      return
    }
    const { notes, ring, gain, rain, weight } = CHORDS[rarity]
    this.crack(rig, weight, 0)
    if (echo !== null) {
      this.crack(rig, weight * 0.8, echo / speed)
    }
    // Les gouttes retombent, serrées d'abord
    for (let i = 0; i < rain; i++) {
      const when = (0.12 + 1.5 * Math.random() ** 1.5) / speed
      this.drop(rig, rand(330, 1200), rand(0.025, 0.07), when)
    }
    for (const [i, semi] of notes.entries()) {
      const pitch = ROOT * 2 ** (semi / 12)
      const when = 0.12 + (i * 0.055) / speed
      const pan = (i % 2 ? 1 : -1) * 0.35
      const bell = { attack: 0.02, when, pan, echo: 0.7 }
      this.tone(rig, { ...bell, from: pitch, time: ring, gain })
      this.tone(rig, {
        ...bell,
        from: pitch * 2.005,
        time: ring * 0.5,
        gain: gain * 0.28,
      })
    }
  }

  private crack(rig: Rig, weight: number, when: number) {
    // Pellicule qui claque net
    this.hiss(rig, {
      type: 'bandpass',
      from: 3000,
      to: 380,
      time: 0.07,
      gain: 1.25 * weight,
      when,
    })
    // Coup de poitrine, puis un grave qui descend très bas
    this.tone(rig, { from: 210, to: 55, time: 0.16, gain: 0.8 * weight, when })
    this.tone(rig, {
      from: 92,
      to: 30,
      time: 0.55 + 0.45 * weight,
      gain: 1.05 * weight,
      when: when + 0.01,
    })
    // La gerbe, large, puis la vague qui retombe
    this.hiss(rig, {
      type: 'lowpass',
      from: 4200,
      to: 240,
      time: 0.5 + 0.4 * weight,
      attack: 0.012,
      gain: 0.6 * weight,
      when: when + 0.015,
      echo: 0.5,
    })
    this.hiss(rig, {
      type: 'lowpass',
      from: 900,
      to: 160,
      time: 0.7 + 0.4 * weight,
      attack: 0.18,
      gain: 0.4 * weight,
      when: when + 0.16,
      echo: 0.5,
    })
    for (let i = 0; i < 9; i++) {
      this.drop(rig, rand(150, 420), 0.14 * weight, when + rand(0.02, 0.12))
    }
  }
}

export const alchemyAudio = new AlchemyAudio()
