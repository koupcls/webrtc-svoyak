import type { JsonValue } from 'trystero'
import type { RoleRoom } from '@/types/types'
import type { ClientTransport } from '../client/clientController'
import type { HostTransport } from '../host/ports'
import type { CommandEnvelope, PublicState, Reply, TeamMessage } from '../protocol'

const ADMIN_ONLY = { roles: ['admin'] }
const REQUEST_TIMEOUT_MS = 5000

function createChannels(room: RoleRoom) {
  return {
    state: room.makeAction<JsonValue>('session', ADMIN_ONLY),
    avatars: room.makeAction<JsonValue>('avatars', ADMIN_ONLY),
    command: room.makeAction<JsonValue, JsonValue>('cmd', { kind: 'request' }),
    team: room.makeAction<JsonValue>('private', ADMIN_ONLY),
    asset: room.makeAction('asset', ADMIN_ONLY),
    // Device to device: the lobby game never touches the host.
    play: room.makeAction<JsonValue>('play'),
  }
}

/** Channels may be declared only once per room. */
const cache = new WeakMap<RoleRoom, ReturnType<typeof createChannels>>()

function channelsOf(room: RoleRoom) {
  const channels = cache.get(room) ?? createChannels(room)
  cache.set(room, channels)
  return channels
}

const toJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as JsonValue

export function createHostTransport(room: RoleRoom): HostTransport {
  const { state, avatars, command, team, asset } = channelsOf(room)
  return {
    publish: (value) => void state.send(toJson(value)).catch(console.error),
    sendAvatars: (map, userId) => void avatars.send(toJson(map), userId ? { target: userId } : undefined).catch(console.error),
    sendPrivate: (userId, message) => void team.send(toJson(message), { target: userId }).catch(console.error),
    sendAsset: async (userId, { id, data }) => {
      await asset.send(await data.arrayBuffer(), { target: userId, metadata: { id, mime: data.type } })
    },
    onCommand: (handler) =>
      command.onRequest((envelope, { userId }) => toJson(handler(userId, envelope))),
  }
}

export function createClientTransport(room: RoleRoom, adminId: string): ClientTransport {
  const { state, avatars, command, team, asset, play } = channelsOf(room)
  return {
    sendPlay: (message, targets) => void play.send(toJson(message), { target: targets }).catch(console.error),
    onPlay: (handler) => play.onMessage((data, { userId }) => handler(data, userId)),
    onState: (handler) => state.onMessage((value) => handler(value as unknown as PublicState)),
    onAvatars: (handler) => avatars.onMessage((value) => handler(value as unknown as Record<string, string>)),
    onPrivate: (handler) => team.onMessage((data) => handler(data as unknown as TeamMessage)),
    onAsset: (handler) =>
      asset.onMessage((data, { metadata }) => {
        const { id, mime } = metadata as { id: string; mime: string }
        handler({ id, data: new Blob([data as BlobPart], { type: mime }) })
      }),
    send: async (envelope: CommandEnvelope) => {
      const reply = await command.request(toJson(envelope), { target: adminId, timeoutMs: REQUEST_TIMEOUT_MS })
      return reply as unknown as Reply
    },
  }
}
