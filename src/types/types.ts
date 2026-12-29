import { type Room, type RolesPluginApi } from "trystero"
export type RoleRoom = Room & RolesPluginApi

export const APP_ROLES = ['screen', 'admin', 'moderator', 'viewer', 'player'] as const
export type AppRole = (typeof APP_ROLES)[number]