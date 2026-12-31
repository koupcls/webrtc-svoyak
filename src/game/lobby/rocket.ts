/** Waiting-room game: everybody fuels one rocket together. Pure rules, no network. */
/** Switched off for now: the screen only shows who has joined. */
export const LOBBY_GAME: boolean = false

export const TAPS_PER_PLAYER = 25
export const MAX_BATCH = 5
/** One player may bring a bit more than their share, but cannot fly the rocket alone. */
const MAX_SHARE = TAPS_PER_PLAYER * 1.5

export type PlayMessage = { type: 'fuel'; taps: number } | { type: 'launch' }

export type Fuel = Record<string, number>

export function addFuel(fuel: Fuel, playerId: string, taps: number): Fuel {
  const safe = Math.min(MAX_BATCH, Math.max(0, Math.floor(taps) || 0))
  return { ...fuel, [playerId]: Math.min(MAX_SHARE, (fuel[playerId] ?? 0) + safe) }
}

export function progress(fuel: Fuel, players: number): number {
  const total = Object.values(fuel).reduce((sum, v) => sum + v, 0)
  return Math.min(1, total / (Math.max(1, players) * TAPS_PER_PLAYER))
}
