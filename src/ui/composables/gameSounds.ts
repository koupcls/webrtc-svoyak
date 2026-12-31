import { watch } from 'vue'
import { play } from './sound'

interface Source {
  phase: () => string | undefined
  seconds: () => number | null
  view: () => any
  stage: () => string | undefined
}

/** Plays a sound when something happens in the game. */
export function useGameSounds({ phase, seconds, view, stage }: Source) {
  watch(seconds, (value) => {
    if (value === null) return
    const counting = phase() === 'countdown' || view()?.phase === 'countdown'
    if (counting && value > 0) play('tick')
    else if (view()?.phase === 'writing' && value <= 5 && value > 0) play('tick')
  })
  watch(() => view()?.phase, (next, previous) => {
    if (!next || !previous) return
    if (next === 'question' || next === 'countdown') play('pop')
    else if (next === 'writing' || next === 'drawing' || next === 'buzzing' || next === 'guessing') play('go')
    else if (next === 'picking') play('reveal')
    else if (next === 'reveal' && view()?.artistId) play('correct')
    else if (next === 'answering') play('buzz')
    else if (next === 'review') play('reveal')
  })
  watch(() => ({ ...(view()?.scores ?? {}) }) as Record<string, number>, (next, previous) => {
    if (view()?.current === undefined) return
    const delta = Object.keys(next).reduce((sum, id) => sum + (next[id]! - (previous[id] ?? 0)), 0)
    if (delta) play(delta > 0 ? 'correct' : 'wrong')
  })
  watch(stage, (id) => {
    if (id === 'finale') play('fanfare')
  })
}
