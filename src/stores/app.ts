import type { AppRole, RoleRoom } from "@/types/types"
import { defineStore } from "pinia"
import { joinRoom, roles, type Room } from "trystero"

const TIMEOUT_MILLIS = 10000

interface AppState {
    room: RoleRoom | null,
    beaconRoom: Room | null,
    roomCode: string,
    roomId: string,

    userId: string,

    roles: string[],

    appId: string,

    isLoading: boolean,
}

export const useAppStore = defineStore('app', {
    state: (): AppState => ({
        room: null,
        beaconRoom: null,
        roomCode: '',
        roomId: '',

        userId: '',

        roles: [],

        appId: import.meta.env.VITE_APP_ID ?? 'default-app-id',

        isLoading: false
    }),

    getters: {
        inviteLink(): string {
            if (!this.roomId) return ""
            const url = new URL(window.location.origin + window.location.pathname)
            url.searchParams.set("room", this.roomId)
            return url.toString()
        },

        isAdmin(): boolean {
            return this.roles.includes("admin")
        },
    },

    actions: {
        async createRoom() {
            this.isLoading = true
            await this.leaveRoom()

            try {

                this.roomCode = this.generateRoomCode()

                // Create main room
                const createdRoom = joinRoom(
                    {
                        appId: this.appId,
                        use: [roles({ selfAsAdmin: true, })],

                    },
                    this.roomCode
                )

                await createdRoom.ready
                this.room = createdRoom
                this.bindRoleListener(createdRoom)

                await this.updateSelf()
                
                // Create beacon room
                this.createBeacon(this.roomCode, this.roomId)

            }
            finally {
                this.isLoading = false;
            }
        },

        joinBeacon(beaconRoomCode: string): RoleRoom {
            return joinRoom(
                {
                    appId: this.appId,
                    identity: "none"
                },
                `beacon:${beaconRoomCode}`
            ) as RoleRoom
        },

        createResolveAction(beaconRoom: RoleRoom) {
            return beaconRoom.makeAction<{ fullRoomId: string }>('resolve')
        },

        createBeacon(beaconRoomCode: string, fullRoomId: string) {
            // Create beacon room to activate code joining
            const beacon = this.joinBeacon(beaconRoomCode)

            const resolve = this.createResolveAction(beacon)
            // When someone joins beacon room, send him a full room id
            beacon.onPeerJoin((peer) => {
                resolve.send({ fullRoomId: fullRoomId }, { target: peer.peerId })
            })

            this.beaconRoom = beacon;
        },

        async joinByCode(code: string) {
            code = code.trim()
            if (code == null || code == '') {
                return
            }

            this.isLoading = true
            await this.leaveRoom()

            try {
                // Get full room id from beacon room
                const beacon = this.joinBeacon(code)

                const fullRoomId = await new Promise<string>((resolve, reject) => {
                    // Timer
                    const timer = window.setTimeout(async () => {
                        await beacon.leave()
                        reject(new Error("Комната не найдена или хост не в сети"))
                    }, TIMEOUT_MILLIS)

                    const resolveAction = this.createResolveAction(beacon)

                    // On message action
                    resolveAction.onMessage(async (data) => {
                        clearTimeout(timer)
                        await beacon.leave()
                        resolve(data.fullRoomId)
                    })
                })

                // Join main room
                await this.connectToRoom(fullRoomId)
                this.roomCode = code
            }
            catch(err) {
                console.error(err)
            }

            finally {
                this.isLoading = false
            }

        },

        async joinById(id: string) {
            id = id.trim()
            if (id == null || id == '' || !id.includes('~')) {
                return
            }

            this.isLoading = true
            await this.leaveRoom()

            try {
                // Get room code from full room id
                this.roomCode = id.split('~')[0] ?? ''
                // If id is incorrect, return
                if (this.roomCode == '') return
                await this.connectToRoom(id)
            }
            finally {
                this.isLoading = false
            }
        },

        async connectToRoom(id: string) {
            const parsedCode = id.split("~")[0] ?? ""
            if (!parsedCode) return

            this.roomCode = parsedCode

            const joinedRoom = joinRoom(
                {
                    appId: this.appId,
                    use: [roles()],
                },
                id
            ) as RoleRoom

            await joinedRoom.ready
            this.room = joinedRoom
            this.bindRoleListener(joinedRoom)

            await this.updateSelf()
        },

        bindRoleListener(targetRoom: RoleRoom) {
            targetRoom.onRoleChange(({ roles, local }) => {
                if (local) {
                    this.roles = roles as AppRole[]
                }
            })
        },

        async leaveRoom() {
            if (this.beaconRoom) {
                await this.beaconRoom.leave()
                this.beaconRoom = null
            }

            if (this.room) {
                await this.room.leave()
                this.room = null
                this.roomId = ""
                this.roomCode = ""
                this.roles = []
            }
        },

        async updateSelf() {
            if (this.room == null) return

            const self = await this.room.getSelf()
            this.roomId = self.roomId
            this.roles = self.roles
            this.userId = self.userId
            console.log(self)
        },

        generateRoomCode(): string {
            const maxUnbiased = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000
            const buf = new Uint32Array(1)
            let value = 0

            do {
                crypto.getRandomValues(buf)
                value = buf[0]!
            } while (value >= maxUnbiased)

            return (value % 1_000_000).toString().padStart(6, '0')
        }
    }
}
)
