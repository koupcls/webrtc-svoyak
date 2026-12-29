import { onUnmounted, ref } from 'vue'
import type { WordTone } from '@/game/stages/associations/words'
import { play, type SoundName } from './sound'

/** Step at which a tone gets its colour; on the next step its words move down. */
const PAINT: Record<WordTone, number> = { zero: 1, shared: 3, unique: 5 }
const SOUND: Record<number, SoundName> = { 1: 'cross', 3: 'yellow', 5: 'green' }
const DELAYS = [1400, 1100, 1300, 1100, 1300]

export function useWordReveal(words: () => { tone?: WordTone }[]) {
  const step = ref(0)
  let timer: ReturnType<typeof setTimeout>

  function advance() {
    step.value++
    const sound = SOUND[step.value]
    const tone = (Object.keys(PAINT) as WordTone[]).find((t) => PAINT[t] === step.value)
    if (sound && words().some((w) => w.tone === tone)) play(sound)
    if (step.value < DELAYS.length) timer = setTimeout(advance, DELAYS[step.value])
  }
  timer = setTimeout(advance, DELAYS[0])
  onUnmounted(() => clearTimeout(timer))

  const painted = (tone?: WordTone) => Boolean(tone) && step.value >= PAINT[tone!]

  /** Unique words end on top, shared below them, zero-point words at the bottom. */
  const rank = (tone?: WordTone) => {
    if (tone === 'zero' && step.value >= 2) return 2
    if (tone === 'shared' && step.value >= 4) return 1
    return 0
  }
  return { painted, rank }
}
