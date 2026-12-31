import type { ParticipantId } from '../../domain/types'

/**
 * Guessers share the base between those who were right; the artist gets
 * the part of the base equal to the share of people who understood the drawing.
 * Fractions are cut off.
 */
export function scoreDrawing(base: number, artistId: ParticipantId, guessers: ParticipantId[], correct: ParticipantId[]) {
  const points: Record<ParticipantId, number> = {}
  for (const id of correct) points[id] = Math.floor(base / correct.length)
  points[artistId] = guessers.length ? Math.floor((base * correct.length) / guessers.length) : 0
  return points
}
