let context, volume
let enabled = true
let voices = 0
const MAX_VOICES = 18

export function sound(on) {
  enabled = on
  if (volume) volume.gain.value = on ? .22 : 0
}

export function unlock() {
  if (!enabled || !window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    volume = context.createGain()
    volume.gain.value = .22
    volume.connect(context.destination)
  }
  if (context.state === 'suspended') context.resume()
}

function tone(hz, length, type, level, delay = 0, end = hz) {
  if (!enabled || !context || voices >= MAX_VOICES) return
  voices++
  const osc = context.createOscillator()
  const env = context.createGain()
  const at = context.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(hz, at)
  osc.frequency.exponentialRampToValueAtTime(end, at + length)
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(level, at + .005)
  env.gain.exponentialRampToValueAtTime(.001, at + length)
  osc.connect(env).connect(volume)
  osc.onended = () => {
    voices = Math.max(0, voices - 1)
    osc.disconnect()
    env.disconnect()
  }
  osc.start(at)
  osc.stop(at + length)
}

const notes = [262, 330, 392, 523, 587, 784, 880, 1047]
export function chime() {
  ;[392, 523, 659, 784, 1047].forEach((hz, i) => tone(hz, .27, 'square', .18, .075 * i))
}

export function soundtrack(run) {
  if (!enabled || !context) return
  let chimed = false, popped = false, critted = false, dodged = false
  for (let i = run.events.length - 1; i >= 0; i--) {
    const e = run.events[i]
    if (e.tick !== run.tick) break
    if ((e.type === 'join' || e.type === 'lock' || e.type === 'ride' || e.type === 'chip') && !chimed) {
      chimed = true
      chime()
    }
    if (e.type === 'ready') {
      tone(784, .12, 'sine', .32)
      tone(1175, .19, 'sine', .32, .08)
    }
    if (e.type === 'supply') tone(440, .34, 'triangle', .38, 0, 1760)
    if (e.type === 'drain') tone(580, .38, 'sawtooth', .16, 0, 70)
    if (e.type === 'drop') {
      for (let j = 0; j < 8; j++) tone(105, .09, 'triangle', .46, j * .073, 44)
    }
    if (e.type === 'carrot') {
      const pitch = 620 + run.carrots * 90
      tone(pitch, .09, 'square', .12)
      tone(pitch * 1.5, .11, 'triangle', .26, .055)
    }
    if (e.type === 'rush') {
      tone(155, .5, 'sawtooth', .25, 0, 1245)
      tone(1245, .22, 'square', .12, .32, 2489)
    }
    if (e.type === 'boss') {
      tone(180, .52, 'sawtooth', .32, 0, 55)
      tone(130, .48, 'square', .18, .21, 45)
    }
    if (e.type === 'secure') {
      tone(72, .55, 'triangle', .75, 0, 520)
      ;[523, 784, 1047, 1319, 1568].forEach((hz, j) => tone(hz, .32, 'sine', .38, j * .058))
    }
    if (e.type === 'life') tone(260, .42, 'square', .26, 0, 63)
    if (e.type === 'hurt') tone(212, .19, 'sawtooth', .26, 0, 56)
    if (e.type === 'dodge' && !dodged) { dodged = true; tone(350, .09, 'sine', .17, 0, 730) }
    if (e.type === 'critical' && !critted) { critted = true; tone(640, .14, 'square', .19, 0, 180) }
    if (e.type === 'pop' && run.tick % 3 === 0 && !popped) { popped = true; tone(940, .053, 'triangle', .21, 0, 215) }
  }
  const tempo = Math.max(9, 13 - run.chip)
  if (run.tick % tempo) return
  const beat = run.tick / tempo
  if (beat % 2 === 0) {
    tone(145, .17, 'sine', .54, 0, 48)
    tone([131, 110, 98, 110][(beat >> 3) % 4], .34, 'triangle', .42)
  } else tone(1660, .049, 'triangle', .15, 0, 600)
  if (run.squad > 2) tone(notes[[0, 2, 1, 2, 4, 2, 1, 2][beat % 8]], .13, 'square', .072)
  if (run.squad > 12) tone(notes[beat % 8], .09, 'sine', .14, .1)
}
