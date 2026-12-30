import { computed, onUnmounted, ref } from 'vue'
import type { WordTone } from '@/game/stages/associations/words'
import { play, type SoundName } from './sound'

/** Acts of the show: everyone's words, then synonyms, then repeats, then unique ones. */
const PAINT: Record<WordTone, number> = { zero: 1, synonym: 3, repeat: 6, unique: 8 }
const SINK: Record<WordTone, number> = { zero: 2, synonym: 5, repeat: 7, unique: Infinity }
const DEPTH: Record<WordTone, number> = { unique: 0, repeat: 1, synonym: 2, zero: 3 }
const SOUND: Record<number, SoundName> = { 1: 'cross', 3: 'yellow', 6: 'pop', 8: 'green' }
const JOIN = 4
const LAST = 8

const toneOfStep = (step: number): WordTone =>
  step <= 2 ? 'zero' : step <= 5 ? 'synonym' : step <= 7 ? 'repeat' : 'unique'

export function useWordReveal(words: () => { tone: WordTone }[]) {
  const step = ref(0)
  let timer: ReturnType<typeof setTimeout>

  function advance() {
    step.value++
    const present = words().some((w) => w.tone === toneOfStep(step.value))
    if (present && SOUND[step.value]) play(SOUND[step.value]!)
    if (step.value === LAST) return
    // Acts without words are skipped almost at once.
    const nextPresent = words().some((w) => w.tone === toneOfStep(step.value + 1))
    timer = setTimeout(advance, nextPresent ? 1700 : 120)
  }
  timer = setTimeout(advance, 1400)
  onUnmounted(() => clearTimeout(timer))

  return {
    painted: (tone: WordTone) => step.value >= PAINT[tone],
    rank: (tone: WordTone) => (step.value >= SINK[tone] ? DEPTH[tone] : 0),
    joined: computed(() => step.value >= JOIN),
    done: computed(() => step.value >= LAST),
  }
}

export type Reveal = ReturnType<typeof useWordReveal>

const PHRASES = ['Одно и то же', 'Похожи по смыслу', 'Синонимы', 'Мысли сошлись', 'Разными словами об одном', 'Почти близнецы']
export const synonymPhrase = (groupNo: number) => PHRASES[groupNo % PHRASES.length]!
export const groupColor = (groupNo: number | null | undefined) => (groupNo == null ? undefined : `var(--g${groupNo % 6})`)
