import { ref } from 'vue'

/** Small synthesised sounds: no audio files to load or license. */
type Note = [frequency: number, start: number, length: number, shape?: OscillatorType, volume?: number]

const SOUNDS = {
  tap: [[520, 0, 0.04, 'triangle', 0.08]],
  pop: [[440, 0, 0.06, 'sine'], [660, 0.05, 0.08, 'sine']],
  tick: [[880, 0, 0.05, 'square', 0.06]],
  go: [[523, 0, 0.1], [784, 0.1, 0.25]],
  buzz: [[196, 0, 0.18, 'sawtooth'], [247, 0, 0.18, 'sawtooth']],
  correct: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.3]],
  wrong: [[220, 0, 0.18, 'square', 0.09], [165, 0.16, 0.35, 'square', 0.09]],
  reveal: [[392, 0, 0.1], [523, 0.08, 0.2]],
  cross: [[180, 0, 0.14, 'sawtooth', 0.09], [120, 0.08, 0.18, 'sawtooth', 0.09]],
  yellow: [[466, 0, 0.1, 'triangle'], [466, 0.14, 0.14, 'triangle']],
  green: [[659, 0, 0.09], [880, 0.08, 0.09], [1175, 0.16, 0.25]],
  fanfare: [[523, 0, 0.15], [523, 0.17, 0.1], [523, 0.29, 0.1], [698, 0.42, 0.25], [659, 0.7, 0.15], [784, 0.88, 0.6]],
} satisfies Record<string, Note[]>

export type SoundName = keyof typeof SOUNDS

const KEY = 'soundMuted'
export const muted = ref(localStorage.getItem(KEY) === '1')
export const audioReady = ref(false)
let context: AudioContext | null = null

/** Browsers allow audio only after a touch or click. */
export function unlockAudio() {
  context ??= new AudioContext()
  void context.resume().then(() => (audioReady.value = context?.state === 'running'))
}

export function toggleMuted() {
  muted.value = !muted.value
  localStorage.setItem(KEY, muted.value ? '1' : '0')
}

export function play(name: SoundName) {
  if (muted.value || !context || context.state !== 'running') return
  const now = context.currentTime
  for (const [frequency, start, length, shape = 'triangle', volume = 0.16] of SOUNDS[name] as Note[]) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = shape
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(volume, now + start)
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + length)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(now + start)
    oscillator.stop(now + start + length)
  }
}

export function installSounds() {
  addEventListener('pointerdown', (event) => {
    unlockAudio()
    if ((event.target as HTMLElement).closest('.btn, .member')) play('tap')
  })
  addEventListener('keydown', unlockAudio)
}
