import { APP_ROLES, type AppRole, type RoleRoom } from "@/types/types"
import { defineStore } from "pinia"
import { useAppStore } from "./app"
import { useUserStore, type UserState } from "./user"
import type { UserState as TrysteroUserState } from "trystero"

interface RoomPeer {
    roles: AppRole[],
    banned: boolean,
    isOnline: boolean,
    laskKickedAt?: number
    user: UserState
}

interface RoomState {
    peers: Record<string, RoomPeer>,
    userState: TrysteroUserState<UserState> | null
}

const JOIN_AFTER_KICK_COOLDOWN_MILLIS = 10000

export type JoinCheckResult =
    | { allowed: true }
    | { allowed: false; reason: string }

export const useRoomStore = defineStore('room', {
    state: (): RoomState => ({
        peers: {},
        userState: null
    }),

    getters: {
        isAdmin(): boolean {
            const myId = useAppStore().userId
            return this.peers[myId]?.roles.includes(APP_ROLES[1]) ?? false
        }
    },

    actions: {
        initRoom(room: RoleRoom) {
            this.reset()

            const appStore = useAppStore()
            const userStore = useUserStore()

            this.upsertPeer(appStore.userId, {
                roles: room.getRoles() as AppRole[],
                user: userStore.user,
                isOnline: true,
                banned: false
            })

            const userState = room.makeUserState<UserState>('user', userStore.user, { maxBytes: 65536 })
            userState.set(userStore.user)
            userState.onChange((data, { userId, roles, removed }) => {
                if (removed || !data) {
                    this.upsertPeer(userId, { isOnline: false })
                    return
                }

                this.upsertPeer(userId, {
                    roles: roles as AppRole[],
                    user: data,
                    banned: room.isBanned(userId),
                    isOnline: true
                })
            })
            this.userState = userState

            room.onRoleChange(({ userId, roles }) => {
                this.upsertPeer(userId, {
                    roles: roles as AppRole[],
                })
            })
        },


        syncMyProfile() {
            const appStore = useAppStore()
            const userStore = useUserStore()
            if (!this.userState || !appStore.userId) return

            this.userState.set(userStore.user)
            this.upsertPeer(appStore.userId, { user: userStore.user })
        },


        reset() {
            this.peers = {}
            this.userState = null
        },

        upsertPeer(id: string, patch: Partial<Omit<RoomPeer, 'userId'>>) {
            const existing = this.peers[id]
            this.peers[id] = {
                user: patch.user ?? existing?.user!,
                roles: patch.roles ?? existing?.roles ?? [],
                banned: patch.banned ?? existing?.banned ?? false,
                isOnline: patch.isOnline ?? existing?.isOnline ?? true,
                laskKickedAt: patch.laskKickedAt ?? existing?.laskKickedAt ?? 0,
            }
        },

        removePeer(id: string) {
            delete this.peers[id]
        },

        async grantRole(targetUserId: string, role: AppRole) {
            const room = useAppStore().room
            if (!room || !this.isAdmin) return
            await room.grantRole(targetUserId, role)
        },

        async revokeRole(targetUserId: string, role?: AppRole) {
            const room = useAppStore().room
            if (!room || !this.isAdmin) return
            await room.revokeRole(targetUserId, role)
        },

        async ban(targetUserId: string) {
            const room = useAppStore().room
            if (!room || !this.isAdmin) return

            await room.ban(targetUserId)
            this.upsertPeer(targetUserId, { banned: true, isOnline: false, roles: [] })
        },

        async unban(targetUserId: string) {
            const room = useAppStore().room
            if (!room || !this.isAdmin) return

            await room.unban(targetUserId)
            this.upsertPeer(targetUserId, { banned: false })
        },

        isBanned(id: string, room: RoleRoom): boolean {
            const peer = this.peers[id]

            if (peer?.banned || room?.isBanned(id)) {
                return true
            }
            return false
        },

        exists(id: string): boolean {
            const peer = this.peers[id]
            return !(peer == null)
        },

        canJoin(id: string): JoinCheckResult {
            const mainRoom = useAppStore().room as RoleRoom
            const peer = this.peers[id]

            // Is banned
            if (this.isBanned(id, mainRoom)) {
                return { allowed: false, reason: 'You banned in this room' }
            }


            // Is exists
            if (!this.exists(id)) {
                return { allowed: true }
            }

            // Is after kick cooldown ended
            const lastKicked = peer!.laskKickedAt ?? 0
            if (lastKicked > 0) {
                const elapsed = Date.now() - lastKicked
                if (elapsed < JOIN_AFTER_KICK_COOLDOWN_MILLIS) {
                    const secondsLeft = Math.ceil((JOIN_AFTER_KICK_COOLDOWN_MILLIS - elapsed) / 1000)
                    return {
                        allowed: false,
                        reason: `You kicked. Join again after ${secondsLeft} seconds.`,
                    }
                }
            }

            return { allowed: true }
        },
    }
})