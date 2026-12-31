import { computed, onUnmounted, ref } from 'vue'
import type { WordTone } from '@/game/stages/associations/words'
import { play, type SoundName } from './sound'

interface Revealable {
  tone: WordTone
  cluster: string
}

type Act =
  | { kind: 'paint' | 'sink'; tone: WordTone; cluster?: string }
  | { kind: 'join' }

const DEPTH: Record<WordTone, number> = { unique: 0, repeat: 1, synonym: 2, zero: 3 }
const SOUND: Partial<Record<WordTone, SoundName>> = { zero: 'cross', synonym: 'yellow', repeat: 'pop', unique: 'green' }
const PAUSE = { paint: 1700, join: 1500, sink: 1100 }

/**
 * The script of the show: everyone's words, then synonyms, then partial matches
 * one word at a time, and unique words in the end.
 */
function script(words: Revealable[]): Act[] {
  const has = (tone: WordTone) => words.some((w) => w.tone === tone)
  const repeats = [...new Set(words.filter((w) => w.tone === 'repeat').map((w) => w.cluster))]
  return [
    ...(has('zero') ? [{ kind: 'paint', tone: 'zero' }, { kind: 'sink', tone: 'zero' }] as Act[] : []),
    ...(has('synonym') ? [{ kind: 'paint', tone: 'synonym' }, { kind: 'join' }, { kind: 'sink', tone: 'synonym' }] as Act[] : []),
    ...repeats.flatMap((cluster): Act[] => [{ kind: 'paint', tone: 'repeat', cluster }, { kind: 'sink', tone: 'repeat', cluster }]),
    { kind: 'paint', tone: 'unique' },
  ]
}

export function useWordReveal(words: () => Revealable[]) {
  const acts = script(words())
  const step = ref(0)
  let timer: ReturnType<typeof setTimeout>

  function advance() {
    const act = acts[step.value]!
    step.value++
    if (act.kind === 'paint' && words().some((w) => w.tone === act.tone)) play(SOUND[act.tone]!)
    const next = acts[step.value]
    if (next) timer = setTimeout(advance, PAUSE[next.kind])
  }
  timer = setTimeout(advance, 1400)
  onUnmounted(() => clearTimeout(timer))

  const done = computed(() => step.value >= acts.length)
  const reached = (kind: 'paint' | 'sink', word: Revealable) => {
    const at = acts.findIndex((a) => a.kind === kind && a.tone === word.tone && (!a.cluster || a.cluster === word.cluster))
    // A word changed after the show began simply appears finished.
    return at < 0 ? done.value : step.value > at
  }
  return {
    painted: (word: Revealable) => reached('paint', word),
    rank: (word: Revealable) => (word.tone !== 'unique' && reached('sink', word) ? DEPTH[word.tone] : 0),
    joined: computed(() => step.value > acts.findIndex((a) => a.kind === 'join')),
    /** The repeated word being shown right now. */
    spotlight: computed(() => {
      const act = acts[step.value - 1]
      return act && act.kind === 'paint' ? (act.cluster ?? null) : null
    }),
    done,
  }
}

export type Reveal = ReturnType<typeof useWordReveal>

const PHRASES = ['Одно и то же', 'Похожи по смыслу', 'Синонимы', 'Мысли сошлись', 'Разными словами об одном', 'Почти близнецы']
export const synonymPhrase = (groupNo: number) => PHRASES[groupNo % PHRASES.length]!
export const groupColor = (groupNo: number | null | undefined) => (groupNo == null ? undefined : `var(--g${groupNo % 6})`)
