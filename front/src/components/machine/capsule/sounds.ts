import { type Matter, rand, type Synth } from './synth'

// Tous les sons du tirage, dans une seule tonalité (ré majeur) pour que
// machines, capsules et cartes s'enchaînent sans se heurter.

const D = 293.66
/** Note à `semi` demi-tons du ré du milieu. */
const note = (semi: number) => D * 2 ** (semi / 12)
const PENTA = [0, 2, 4, 7, 9]
/** Degré de la gamme pentatonique, octaves comprises. */
const degree = (i: number) =>
  note(PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5))

// Une carte frôle l'air
const swish = (s: Synth, at: number, pan: number, gain = 0.13) =>
  s.noise({
    filter: 'bandpass',
    freq: 700,
    to: 2100,
    q: 0.9,
    gain,
    at,
    attack: 0.035,
    decay: 0.09,
    pan,
  })

const chime = (
  s: Synth,
  matter: Matter,
  notes: readonly number[],
  o: { gain: number; step: number; decay: number; at?: number },
) => {
  for (const [i, semi] of notes.entries()) {
    s.strike(matter, note(semi), {
      gain: o.gain,
      decay: o.decay,
      at: (o.at ?? 0) + i * o.step,
      pan: notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.7 : 0,
      wet: 0.35,
    })
  }
}

// Poussière sonore qui reste en l'air
const shimmer = (s: Synth, count: number, over: number, at: number) => {
  for (let i = 0; i < count; i++) {
    const k = i / count
    s.strike('glass', degree(10 + Math.floor(rand(0, 8))), {
      gain: 0.026 * (1 - k * 0.7),
      decay: rand(0.35, 0.8),
      at: at + over * k + rand(0, 0.05),
      pan: rand(-0.8, 0.8),
      wet: 0.6,
      bed: true,
    })
  }
}

// Une détonation, de `power` 0 à 1 : claquement, coup de grave, corps, onde
// qui passe, débris.
const detonate = (s: Synth, power: number, at = 0) => {
  if (at === 0) {
    s.duck()
  }
  s.thump(power, at)
  s.noise({
    filter: 'highpass',
    freq: 1500,
    gain: 0.16 + 0.16 * power,
    attack: 0.001,
    decay: 0.04,
    at,
  })
  s.noise({
    filter: 'bandpass',
    freq: 760,
    to: 240,
    gain: 0.35 + 0.4 * power,
    decay: 0.12 + 0.14 * power,
    at,
  })
  s.noise({
    filter: 'lowpass',
    freq: 900 + 1100 * power,
    to: 70,
    gain: 0.3 + 0.55 * power,
    decay: 0.25 + 1.2 * power,
    at,
    wet: 0.15 + 0.3 * power,
  })
  for (const pan of [-0.8, 0.8]) {
    s.noise({
      filter: 'bandpass',
      freq: 380,
      to: 1500,
      gain: 0.22 * power,
      attack: 0.06,
      decay: 0.18 + 0.35 * power,
      at: at + 0.02,
      pan,
    })
  }
  s.noise({
    grit: true,
    filter: 'bandpass',
    freq: 1700,
    gain: 0.5 * power,
    decay: 0.3 + 1.1 * power,
    at: at + 0.05,
    wet: 0.3,
  })
}

const clicks = (s: Synth, count: number, gap: number, freq: number) => {
  for (let i = 0; i < count; i++) {
    s.strike('plastic', freq * 1.06 ** i, {
      gain: 0.16,
      decay: 0.028,
      at: i * gap,
    })
  }
}

// Boules de plastique qui s'entrechoquent
const tumble = (s: Synth, count: number, over: number) => {
  for (let i = 0; i < count; i++) {
    s.strike('plastic', rand(420, 1050), {
      gain: rand(0.05, 0.15),
      decay: rand(0.03, 0.07),
      at: (i / count) * over + rand(0, 0.03),
      pan: rand(-0.6, 0.6),
      wet: 0.08,
    })
  }
}

// Moteur électrique : un ronron qui monte puis se cale
const servo = (s: Synth, freq: number, duration: number) => {
  s.pad([freq, freq * 2.01], {
    gain: 0.24,
    bright: 900,
    attack: 0.06,
    decay: duration,
  })
  s.noise({
    filter: 'bandpass',
    freq: 900,
    q: 2,
    gain: 0.04,
    attack: 0.06,
    decay: duration,
  })
}

const steam = (s: Synth, gain: number, decay: number) =>
  s.noise({
    filter: 'bandpass',
    freq: 850,
    to: 1700,
    q: 0.6,
    gain,
    attack: 0.02,
    decay,
    wet: 0.2,
  })

const machines = {
  coin: (s: Synth) => {
    s.strike('metal', 1480, { gain: 0.1, decay: 0.22, wet: 0.15 })
    s.strike('metal', 1960, { gain: 0.08, decay: 0.3, at: 0.07, wet: 0.15 })
    clicks(s, 2, 0.09, 520)
    s.strike('metal', 620, { gain: 0.09, decay: 0.12, at: 0.24 })
    s.strike('wood', 170, { gain: 0.22, decay: 0.09, at: 0.26 })
  },
  // Trois dents de cliquet puis la butée ; chaque cran monte d'un degré
  crank: (s: Synth, turn = 0) => {
    clicks(s, 4, 0.032, 560 + 60 * turn)
    s.strike('wood', 150 + 22 * turn, { gain: 0.45, decay: 0.11, at: 0.13 })
    s.strike('metal', 330 + 40 * turn, { gain: 0.06, decay: 0.2, at: 0.13 })
  },
  rattle: (s: Synth) => {
    tumble(s, 26, 1)
    s.noise({
      filter: 'lowpass',
      freq: 320,
      gain: 0.14,
      attack: 0.2,
      decay: 0.8,
    })
  },
  gulp: (s: Synth) => {
    s.tone({ freq: 320, to: 120, gain: 0.5, attack: 0.02, decay: 0.2 })
    s.tone({
      freq: 150,
      to: 300,
      gain: 0.4,
      attack: 0.03,
      decay: 0.13,
      at: 0.22,
    })
  },
  // La trappe claque, la capsule roule et rebondit dans le bac
  dispense: (s: Synth) => {
    s.strike('wood', 210, { gain: 0.4, decay: 0.1 })
    s.noise({ filter: 'bandpass', freq: 620, gain: 0.25, decay: 0.07 })
    for (const [at, gain] of [
      [0.24, 0.34],
      [0.42, 0.2],
      [0.54, 0.11],
      [0.61, 0.06],
    ]) {
      s.strike('plastic', 330, { gain, decay: 0.08, at, wet: 0.1 })
    }
  },
  leap: (s: Synth) => {
    s.noise({
      filter: 'bandpass',
      freq: 260,
      to: 1700,
      gain: 0.3,
      attack: 0.42,
      decay: 0.2,
      wet: 0.25,
    })
    s.tone({ freq: 146, to: 440, gain: 0.09, attack: 0.4, decay: 0.2 })
  },
  // Station : vérin et sas
  servoTurn: (s: Synth, turn = 0) => {
    servo(s, 98 * 1.12 ** turn, 0.14)
    s.strike('metal', 240, { gain: 0.12, decay: 0.16, at: 0.15 })
    s.strike('glass', degree(5 + turn), { gain: 0.05, decay: 0.3, at: 0.15 })
  },
  airlock: (s: Synth) => {
    steam(s, 0.12, 0.9)
    servo(s, 73, 0.9)
    tumble(s, 16, 0.95)
  },
  // Diner : caisse enregistreuse et soda
  registerTurn: (s: Synth, turn = 0) => {
    clicks(s, 3, 0.04, 480)
    s.strike('wood', 190, { gain: 0.35, decay: 0.08, at: 0.12 })
    if (turn === 2) {
      s.strike('bell', note(24), { gain: 0.1, decay: 0.7, at: 0.13, wet: 0.3 })
    }
  },
  soda: (s: Synth) => {
    tumble(s, 20, 1)
    s.noise({
      grit: true,
      filter: 'highpass',
      freq: 2600,
      gain: 0.22,
      attack: 0.15,
      decay: 0.9,
    })
    for (let i = 0; i < 7; i++) {
      const freq = rand(320, 620)
      s.tone({ freq, to: freq * 1.7, gain: 0.05, decay: 0.07, at: i * 0.13 })
    }
  },
  // Chat : grelot, ronron, et un petit miaou quand il avale
  collarTurn: (s: Synth, turn = 0) => {
    s.strike('wood', 260 + 40 * turn, { gain: 0.35, decay: 0.08 })
    for (let i = 0; i < 3; i++) {
      s.strike('metal', 1750, {
        gain: 0.03,
        decay: 0.12,
        at: 0.1 + i * 0.045,
        wet: 0.2,
      })
    }
  },
  purr: (s: Synth) => {
    tumble(s, 14, 1)
    for (let i = 0; i < 24; i++) {
      s.noise({
        filter: 'lowpass',
        freq: 330,
        gain: 0.24 * Math.sin((i / 24) * Math.PI),
        decay: 0.034,
        at: i * 0.042,
      })
    }
  },
  meow: (s: Synth) => {
    s.tone({
      type: 'triangle',
      freq: 520,
      to: 820,
      gain: 0.1,
      attack: 0.05,
      decay: 0.13,
      wet: 0.2,
    })
    s.tone({
      type: 'triangle',
      freq: 800,
      to: 430,
      gain: 0.12,
      attack: 0.05,
      decay: 0.26,
      at: 0.11,
      wet: 0.2,
    })
  },
  // Noël : boîte à musique et clochettes de traîneau
  musicBoxTurn: (s: Synth, turn = 0) => {
    clicks(s, 3, 0.04, 620)
    s.strike('bell', degree(5 + turn * 2), {
      gain: 0.1,
      decay: 0.9,
      at: 0.1,
      wet: 0.35,
    })
  },
  sleighBells: (s: Synth) => {
    tumble(s, 12, 1)
    for (let i = 0; i < 8; i++) {
      s.strike('metal', 1650, {
        gain: i % 2 ? 0.028 : 0.05,
        decay: 0.14,
        at: i * 0.125,
        wet: 0.25,
      })
    }
  },
  // Pince
  crane: (s: Synth, duration = 0.6) => servo(s, 82, duration),
  cable: (s: Synth) => {
    servo(s, 110, 0.42)
    clicks(s, 7, 0.06, 420)
  },
  grab: (s: Synth) => {
    s.strike('metal', 420, { gain: 0.26, decay: 0.24, wet: 0.15 })
    s.strike('plastic', 300, { gain: 0.5, decay: 0.12, at: 0.01 })
  },
  // Arcade : un gros bouton, puis chaque clou de la planche donne sa note
  button: (s: Synth) => {
    s.strike('plastic', 190, { gain: 0.45, decay: 0.08 })
    s.strike('bell', note(12), { gain: 0.1, decay: 0.4, at: 0.02, wet: 0.2 })
    s.strike('bell', note(19), { gain: 0.08, decay: 0.5, at: 0.08, wet: 0.2 })
  },
  peg: (s: Synth, row = 0) => {
    s.strike('wood', degree(9 - row), { gain: 0.3, decay: 0.2, wet: 0.2 })
    s.strike('plastic', 620, { gain: 0.12, decay: 0.035 })
  },
  // Serre
  wind: (s: Synth) => {
    for (const pan of [-0.6, 0.6]) {
      s.noise({
        filter: 'bandpass',
        freq: rand(300, 420),
        to: 760,
        gain: 0.26,
        attack: 0.35,
        decay: 0.75,
        pan,
        wet: 0.2,
      })
    }
    s.noise({
      grit: true,
      filter: 'bandpass',
      freq: 1100,
      gain: 0.3,
      attack: 0.25,
      decay: 0.8,
      wet: 0.2,
    })
  },
  creak: (s: Synth) => {
    for (let i = 0; i < 7; i++) {
      s.strike('wood', 230 + i * 16, {
        gain: 0.08 + i * 0.02,
        decay: 0.05,
        at: 0.33 * (i / 7) ** 0.7,
      })
    }
  },
  twig: (s: Synth) => {
    s.strike('wood', 720, { gain: 0.7, decay: 0.09, wet: 0.2 })
    s.noise({ filter: 'bandpass', freq: 1500, gain: 0.7, decay: 0.04 })
  },
  leafBounce: (s: Synth) => {
    s.tone({ freq: 170, to: 420, gain: 0.5, decay: 0.26 })
    s.strike('plastic', 360, { gain: 0.5, decay: 0.1 })
    s.noise({
      grit: true,
      filter: 'highpass',
      freq: 1800,
      gain: 0.25,
      decay: 0.4,
    })
  },
  // Horlogerie
  gear: (s: Synth, tooth = 0) => {
    s.strike('metal', tooth % 2 ? 540 : 470, {
      gain: 0.26,
      decay: 0.14,
      wet: 0.1,
    })
    s.strike('wood', 230, { gain: 0.6, decay: 0.09 })
  },
  valve: (s: Synth) => steam(s, 0.16, 0.7),
  belt: (s: Synth) => {
    servo(s, 65, 0.7)
    clicks(s, 9, 0.08, 300)
  },
  piston: (s: Synth) => {
    s.thump(0.35)
    s.strike('metal', 260, { gain: 0.15, decay: 0.24, wet: 0.2 })
    steam(s, 0.2, 0.45)
  },
}

const capsules = {
  fall: (s: Synth) => {
    s.noise({
      filter: 'bandpass',
      freq: 1300,
      to: 330,
      gain: 0.14,
      attack: 0.3,
      decay: 0.08,
    })
  },
  // Plastique dur sur le sol
  land: (s: Synth, power = 0.9) => {
    s.thump(0.3 * power)
    s.strike('plastic', 250, { gain: 0.62 * power, decay: 0.13, wet: 0.12 })
    s.noise({
      filter: 'bandpass',
      freq: 560,
      gain: 0.7 * power,
      decay: 0.07,
    })
  },
  // Trois sauts : chacun plus haut, avec un éclat de lumière au contact
  hop: (s: Synth, i = 0) => {
    s.thump(0.14 + 0.05 * i)
    s.strike('plastic', 280 * 1.19 ** i, {
      gain: 0.42 + 0.06 * i,
      decay: 0.12,
      wet: 0.12,
    })
    s.strike('glass', degree(5 + i * 2), {
      gain: 0.06 + 0.025 * i,
      decay: 0.4,
      wet: 0.4,
    })
  },
  // La couleur du palier perce : une attente, pas une réponse
  tease: (s: Synth, tier = 2) => {
    chime(s, 'glass', [12, 14, 19, 24].slice(0, 1 + Math.min(3, tier)), {
      gain: 0.055,
      step: 0.075,
      decay: 0.7,
    })
    s.pad([note(-12), note(-5), note(2)], {
      gain: 0.05 + 0.015 * tier,
      bright: 900,
      attack: 0.12,
      decay: 0.7,
      wet: 0.3,
      bed: true,
    })
  },
  inhale: (s: Synth) => {
    s.noise({
      filter: 'bandpass',
      freq: 1600,
      to: 240,
      gain: 0.3,
      attack: 0.16,
      decay: 0.09,
    })
    s.tone({ freq: 330, to: 73, gain: 0.16, attack: 0.05, decay: 0.2 })
  },
  latch: (s: Synth) => {
    s.strike('plastic', 760, { gain: 0.3, decay: 0.03 })
    s.strike('plastic', 430, { gain: 0.36, decay: 0.05, at: 0.035 })
    s.noise({
      filter: 'bandpass',
      freq: 1100,
      to: 2600,
      gain: 0.12,
      attack: 0.05,
      decay: 0.3,
      wet: 0.2,
    })
  },
  // La coque saute. Volontairement sous les explosions des cartes.
  burst: (s: Synth, tier = 0) => {
    const rank = Math.min(5, tier)
    detonate(s, 0.22 + 0.05 * rank)
    s.tone({ freq: 210, to: 520, gain: 0.3, decay: 0.08 })
    chime(s, 'bell', [0, 7, 12, 16, 19, 24].slice(0, 2 + rank), {
      gain: 0.07,
      step: 0.06,
      decay: 0.9,
      at: 0.08,
    })
  },
  fire: (s: Synth, power = 1) => {
    s.noise({
      filter: 'lowpass',
      freq: 260,
      to: 1900,
      gain: 0.85 * power,
      attack: 0.12,
      decay: 0.5 * power,
      wet: 0.2,
    })
    s.noise({
      grit: true,
      filter: 'bandpass',
      freq: 1300,
      gain: 1.3 * power,
      attack: 0.05,
      decay: 0.8 * power,
    })
    s.tone({ freq: 98, to: 55, gain: 0.25, attack: 0.05, decay: 0.4 })
  },
  water: (s: Synth, power = 1) => {
    s.noise({
      filter: 'bandpass',
      freq: 1500,
      to: 380,
      gain: 0.55 * power,
      attack: 0.02,
      decay: 0.45 * power,
      wet: 0.25,
    })
    for (let i = 0; i < 9; i++) {
      const freq = rand(260, 640)
      s.tone({
        freq,
        to: freq * rand(1.5, 2.1),
        gain: rand(0.05, 0.13),
        decay: rand(0.05, 0.1),
        at: 0.06 + i * 0.06 + rand(0, 0.03),
        pan: rand(-0.5, 0.5),
        wet: 0.3,
      })
    }
  },
  nature: (s: Synth, power = 1) => {
    for (const [i, step] of [0, 2, 3, 5, 7].entries()) {
      s.strike('wood', degree(step + 3), {
        gain: 0.1 * power,
        decay: 0.35,
        at: i * 0.075,
        pan: (i - 2) * 0.2,
        wet: 0.35,
      })
    }
    s.noise({
      grit: true,
      filter: 'highpass',
      freq: 1900,
      gain: 0.34 * power,
      attack: 0.1,
      decay: 0.7,
      wet: 0.2,
    })
  },
  earth: (s: Synth, power = 1) => {
    s.thump(0.62 * power)
    s.noise({
      filter: 'lowpass',
      freq: 520,
      to: 60,
      gain: 0.7 * power,
      decay: 0.8,
      wet: 0.2,
    })
    for (let i = 0; i < 9; i++) {
      s.strike('wood', rand(170, 420), {
        gain: rand(0.2, 0.5),
        decay: 0.07,
        at: 0.06 + 0.5 * (i / 9) + rand(0, 0.04),
        pan: rand(-0.6, 0.6),
      })
    }
  },
  // Deux astres se rapprochent jusqu'à l'unisson
  eclipse: (s: Synth, duration = 1.7) => {
    for (const [freq, to] of [
      [note(12), note(0)],
      [note(-24), note(-12)],
      [note(-17), note(-12)],
    ]) {
      s.tone({
        type: 'triangle',
        freq,
        to,
        gain: 0.13,
        attack: duration * 0.92,
        decay: 0.25,
        wet: 0.5,
      })
    }
  },
  totality: (s: Synth) => {
    detonate(s, 0.4)
    s.strike('metal', 98, { gain: 0.3, decay: 2, wet: 0.5 })
    s.pad([note(-12), note(-5), note(0), note(4), note(11)], {
      gain: 0.26,
      bright: 1500,
      attack: 0.05,
      decay: 1.7,
      wet: 0.5,
    })
  },
  constellation: (s: Synth, duration = 1.9) => {
    for (let i = 0; i < 12; i++) {
      s.strike('glass', degree(5 + ((i * 3) % 7) + Math.floor(i / 4)), {
        gain: 0.05 + 0.003 * i,
        decay: 0.7,
        at: (i / 12) * duration,
        pan: Math.sin(i * 2.4) * 0.7,
        wet: 0.55,
      })
    }
  },
  constellationFlash: (s: Synth) => {
    s.thump(0.25)
    steam(s, 0.16, 0.4)
    chime(s, 'bell', [0, 7, 12, 16, 23], {
      gain: 0.08,
      step: 0.025,
      decay: 1.4,
    })
  },
}

const cards = {
  deal: (s: Synth, count = 10) => {
    for (let i = 0; i < count; i++) {
      swish(s, 0.16 + (i / count) * 0.3, (i / count - 0.5) * 0.9, 0.22)
    }
  },
  // Carte retournée en accéléré
  flip: (s: Synth) => {
    swish(s, 0, 0, 0.16)
    s.strike('wood', degree(3 + (s.streak() % 8)), {
      gain: 0.36,
      decay: 0.16,
      at: 0.02,
      wet: 0.15,
    })
  },
  // La carte se charge, tremble, et se tait juste avant d'exploser
  charge: (s: Synth, duration = 0.7, power = 0.8) => {
    s.cut(0.5)
    const swell = { attack: duration * 0.94, decay: duration * 0.06 }
    s.noise({
      filter: 'bandpass',
      freq: 180,
      to: 500 + 900 * power,
      gain: 0.3 * power,
      ...swell,
    })
    s.tone({
      type: 'triangle',
      freq: 73,
      to: 73 * (1.5 + power),
      gain: 0.34 * power,
      ...swell,
    })
    // Le tremblement : des à-coups de plus en plus serrés
    const hits = Math.round(duration * 26)
    for (let i = 0; i < hits; i++) {
      const k = i / hits
      s.strike('wood', 120 + 90 * k, {
        gain: 0.16 * power * k,
        decay: 0.03,
        at: duration * k ** 0.8,
        pan: i % 2 ? 0.25 : -0.25,
      })
    }
  },
  common: (s: Synth) => {
    detonate(s, 0.2)
    s.strike('bell', degree(5 + (s.streak() % 6)), {
      gain: 0.11,
      decay: 0.5,
      at: 0.03,
      wet: 0.25,
    })
  },
  uncommon: (s: Synth) => {
    const up = s.streak() % 2 ? 2 : 0
    detonate(s, 0.36)
    s.tone({ freq: 260, to: 700, gain: 0.3, decay: 0.07 })
    chime(s, 'bell', [12 + up, 19 + up], {
      gain: 0.11,
      step: 0.075,
      decay: 0.7,
      at: 0.05,
    })
    // Confettis : du papier qui retombe
    s.noise({
      grit: true,
      filter: 'highpass',
      freq: 2100,
      gain: 0.3,
      attack: 0.04,
      decay: 1.1,
      at: 0.08,
      wet: 0.15,
    })
  },
  // Électricité statique sur les bords de la carte
  static: (s: Synth, duration = 0.4) => {
    for (let i = 0; i < 6; i++) {
      s.zap({
        freq: rand(300, 700),
        gain: 0.03 + 0.012 * i,
        decay: rand(0.02, 0.05),
        at: duration * (i / 6) ** 0.7,
        pan: rand(-0.6, 0.6),
      })
    }
  },
  rare: (s: Synth) => {
    detonate(s, 0.55)
    for (let i = 0; i < 5; i++) {
      s.zap({
        freq: rand(260, 620),
        gain: 0.24,
        decay: rand(0.1, 0.24),
        at: i * 0.05,
        pan: rand(-0.9, 0.9),
        wet: 0.3,
      })
    }
    chime(s, 'glass', [12, 16, 19, 24], {
      gain: 0.085,
      step: 0.06,
      decay: 1,
      at: 0.06,
    })
    s.pad([note(-12), note(-5), note(4)], {
      gain: 0.12,
      bright: 1200,
      attack: 0.06,
      decay: 1,
      wet: 0.4,
    })
  },
  discharge: (s: Synth) => {
    s.thump(0.3)
    for (let i = 0; i < 4; i++) {
      s.zap({
        freq: rand(300, 760),
        gain: 0.24,
        decay: rand(0.08, 0.2),
        at: i * 0.045,
        pan: rand(-0.9, 0.9),
        wet: 0.3,
      })
    }
  },
  // Le sceau s'éveille : un chœur sourd, et chaque rune qui s'allume
  sigil: (s: Synth, duration = 0.7) => {
    s.pad([note(-27), note(-15), note(-8), note(-3)], {
      gain: 0.26,
      bright: 700,
      attack: duration * 0.9,
      decay: duration * 0.1,
      wet: 0.15,
    })
    for (let i = 0; i < 7; i++) {
      s.strike('glass', note([-3, 0, 4, 9, 12, 16, 21][i]), {
        gain: 0.04,
        decay: 0.14,
        at: duration * 0.85 * (i / 7) ** 0.75,
        pan: i % 2 ? 0.5 : -0.5,
      })
    }
  },
  epic: (s: Synth) => {
    detonate(s, 0.76)
    s.strike('metal', 123.5, { gain: 0.24, decay: 2, wet: 0.5 })
    s.pad([note(-15), note(-8), note(-3), note(0), note(4)], {
      gain: 0.28,
      bright: 1500,
      attack: 0.05,
      decay: 1.7,
      wet: 0.45,
    })
    chime(s, 'bell', [9, 12, 16, 21, 24], {
      gain: 0.085,
      step: 0.075,
      decay: 1.2,
      at: 0.08,
    })
    shimmer(s, 6, 0.9, 0.5)
  },
  // La spirale se trace, les rayons s'allument, tout est ravalé
  sunrise: (s: Synth, duration = 0.88) => {
    for (let i = 0; i < 8; i++) {
      s.strike('bell', degree(3 + i), {
        gain: 0.05 + 0.006 * i,
        decay: 0.22,
        at: duration * (0.2 + 0.36 * (i / 7) ** 0.6),
        pan: Math.cos((i / 8) * Math.PI * 2) * 0.5,
      })
    }
    s.pad([note(-24), note(-12), note(-5), note(0), note(4)], {
      gain: 0.3,
      bright: 1700,
      attack: duration * 0.84,
      decay: duration * 0.1,
    })
    s.noise({
      filter: 'bandpass',
      freq: 420,
      to: 1900,
      gain: 0.4,
      attack: duration * 0.13,
      decay: duration * 0.02,
      at: duration * 0.84,
    })
  },
  legendary: (s: Synth) => {
    detonate(s, 1)
    s.pad(
      [note(-24), note(-12), note(-5), note(0), note(4), note(7), note(12)],
      { gain: 0.46, bright: 2300, attack: 0.03, decay: 2.6, wet: 0.45 },
    )
    chime(s, 'bell', [12, 16, 19, 24, 28], {
      gain: 0.1,
      step: 0.07,
      decay: 1.4,
      at: 0.06,
    })
    shimmer(s, 16, 2.1, 0.7)
    // Pluie d'or
    s.noise({
      grit: true,
      filter: 'bandpass',
      freq: 2300,
      gain: 0.2,
      attack: 0.4,
      decay: 2.4,
      at: 0.2,
      wet: 0.4,
      bed: true,
    })
  },
  // Les deux répliques relancent la montée de l'accord
  aftershock: (s: Synth, i = 0) => {
    detonate(s, 0.5 - 0.14 * i)
    chime(s, 'bell', i ? [24, 28, 31, 36] : [19, 24, 28], {
      gain: 0.085,
      step: 0.055,
      decay: 1.5,
    })
  },
  // Rubans d'or : une harpe qui monte
  ribbons: (s: Synth, duration = 0.8) => {
    s.cut(0.5)
    for (let i = 0; i < 11; i++) {
      s.strike('bell', degree(i), {
        gain: 0.05 + 0.004 * i,
        decay: 0.55,
        at: duration * (i / 11) ** 0.85,
        pan: Math.sin(i * 1.1) * 0.6,
        wet: 0.4,
      })
    }
    s.noise({
      filter: 'bandpass',
      freq: 380,
      to: 1500,
      gain: 0.12,
      attack: duration * 0.9,
      decay: 0.08,
    })
  },
  brilliant: (s: Synth) => {
    detonate(s, 0.3)
    s.pad([note(-12), note(0), note(4), note(7), note(11)], {
      gain: 0.24,
      bright: 1900,
      attack: 0.03,
      decay: 1.7,
      wet: 0.5,
    })
    chime(s, 'glass', [12, 16, 19, 23, 26], {
      gain: 0.075,
      step: 0.045,
      decay: 1.3,
      at: 0.03,
    })
    shimmer(s, 12, 1.4, 0.35)
  },
  // Un trait de lumière entre dans la carte et s'y décompose
  beam: (s: Synth, duration = 0.8) => {
    s.cut(0.5)
    for (const [semi, pan] of [
      [0, -0.7],
      [7, 0],
      [14, 0.7],
    ]) {
      s.tone({
        freq: note(semi - 12),
        to: note(semi + 12),
        gain: 0.07,
        attack: duration * 0.92,
        decay: duration * 0.08,
        pan,
        wet: 0.3,
      })
    }
    for (let i = 0; i < 6; i++) {
      s.strike('glass', degree(6 + i), {
        gain: 0.035,
        decay: 0.4,
        at: duration * (i / 6),
        pan: i / 3 - 0.85,
        wet: 0.4,
      })
    }
  },
  // Le spectre s'ouvre de gauche à droite, une note par couleur
  holographic: (s: Synth) => {
    detonate(s, 0.34)
    for (const [i, semi] of [0, 4, 7, 11, 14, 18, 21].entries()) {
      s.strike('glass', note(semi + 12), {
        gain: 0.075,
        decay: 1.3,
        at: 0.02 + i * 0.05,
        pan: i / 3 - 1,
        wet: 0.5,
      })
    }
    s.noise({
      grit: true,
      filter: 'bandpass',
      freq: 2500,
      gain: 0.35,
      decay: 0.8,
      wet: 0.4,
    })
    s.pad([note(-12), note(2), note(6), note(9)], {
      gain: 0.18,
      bright: 1700,
      attack: 0.12,
      decay: 1.7,
      wet: 0.5,
    })
  },
  // Un lot du tirage rapide est arrivé ; la note monte avec la progression
  tick: (s: Synth, progress = 0.5) => {
    s.strike('glass', degree(5 + Math.round(progress * 9)), {
      gain: 0.08,
      decay: 0.4,
      wet: 0.35,
    })
    swish(s, 0, 0, 0.05)
  },
  // Récapitulatif : les cartes s'étalent, puis un accord à la mesure du lot
  recap: (s: Synth, tier = 2) => {
    for (let i = 0; i < 7; i++) {
      swish(s, 0.1 + i * 0.045, ((i % 2 ? 1 : -1) * i) / 8)
    }
    chime(s, 'bell', [0, 7, 12, 16, 19, 24].slice(0, 2 + Math.min(4, tier)), {
      gain: 0.09,
      step: 0.055,
      decay: 1.3,
      at: 0.18,
    })
  },
}

export const SOUND_FAMILIES = { machines, capsules, cards }

export const SOUNDS: Record<
  SoundName,
  (s: Synth, a?: number, b?: number) => void
> = { ...machines, ...capsules, ...cards }

export type SoundName =
  | keyof typeof machines
  | keyof typeof capsules
  | keyof typeof cards
