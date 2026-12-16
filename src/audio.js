let context, volume
let enabled = true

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
  if (!enabled || !context) return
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
  osc.start(at)
  osc.stop(at + length)
}

const notes = [262, 330, 392, 523, 587, 784, 880, 1047]
export function chime() {
  ;[392, 523, 659, 784, 1047].forEach((hz, i) => tone(hz, .27, 'square', .18, .075 * i))
}

export function soundtrack(run, event) {
  if (event) {
    tone(820, .032, 'triangle', .54, 0, 110)
    if (event.ride) chime()
    else if (event.target) tone(notes[Math.min(7, run.chain - 1)], .2, 'square', .27)
    else tone(185, .14, 'triangle', .54, 0, 85)
  }
  if (run.tick % 15) return
  const beat = run.tick / 15
  if (run.chain >= 3) tone(notes[[0, 2, 1, 2, 4, 2, 1, 2][beat % 8]], .18, 'square', .075)
  if (run.chain >= 10 && beat % 2 === 0) tone([131, 110, 98, 110][(beat >> 2) % 4], .34, 'triangle', .46)
  if (run.chain >= 20) tone(beat % 2 ? 1760 : 170, .105, 'triangle', .44, 0, beat % 2 ? 702 : 44)
}
