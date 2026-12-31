import type { Participant } from '../domain/types'

export const STAGE_TAGS = [
  { value: 'small', label: '1–8 игроков' },
  { value: 'large', label: '8+ игроков' },
  { value: 'offline', label: 'Можно без телефона' },
  { value: 'online', label: 'Только с телефонами' },
] as const

export type StageTag = (typeof STAGE_TAGS)[number]['value']

/** Tags are advice for the admin, so a mismatch warns and never blocks. */
export function tagWarnings(tags: StageTag[], participants: Participant[]): string[] {
  const warnings: string[] = []
  if (participants.length > 8 && !tags.includes('large')) warnings.push('этап рассчитан на компанию до 8 человек')
  if (participants.length > 0 && participants.length <= 8 && !tags.includes('small')) warnings.push('этап рассчитан на большую компанию')
  if (tags.includes('online') && participants.some((p) => p.kind === 'offline')) warnings.push('игроки без телефона не смогут участвовать')
  return warnings
}
