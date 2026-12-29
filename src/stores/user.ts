import { defineStore } from "pinia";
import { useRoomStore } from "./room";

export interface UserState {
    nick: string,
    createdAt: number,
    /** PNG data URL, 256x256, drawn by the user. */
    avatar?: string


}

const STORAGE_KEY = import.meta.env.VITE_USER_STORAGE_KEY ?? 'user'

function loadLocalState(): UserState {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) {
            return JSON.parse(raw) as UserState
        }
    }
    catch (err) {
        console.error("Error why loading user data ")
        console.error(err)
    }

    return {
        nick: '',
        avatar: '',
        createdAt: Date.now()
    }
}

export const useUserStore = defineStore('user', {
    state: (): UserState => loadLocalState(),

    getters: {
        user(): UserState {
            return {
                nick: this.nick,
                createdAt: this.createdAt,
                avatar: this.avatar ?? ''
            }
        }
    },

    actions: {
        setAvatar(avatar: string) {
            this.avatar = avatar
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.$state))
            useRoomStore().syncMyProfile()
        },
        setNick(newNick: string) {
            this.nick = newNick
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.$state))
            useRoomStore().syncMyProfile()
        },
    },
})