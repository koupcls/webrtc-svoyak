import { ensure, type Participant, type ParticipantId, type Team, type TeamId } from './types'

export interface RosterData {
  participants: Record<ParticipantId, Participant>
  teams: Team[]
  nextTeamNumber: number
}

export const emptyRoster = (): RosterData => ({ participants: {}, teams: [], nextTeamNumber: 1 })

/** Participants and teams. Invariant: every participant is in exactly one non-empty team. */
export class Roster {
  private data: RosterData

  constructor(data: RosterData) {
    this.data = data
  }

  get participants(): Participant[] {
    return Object.values(this.data.participants)
  }

  get teams(): Team[] {
    return this.data.teams
  }

  find(id: ParticipantId): Participant | undefined {
    return this.data.participants[id]
  }

  teamOf(id: ParticipantId): Team | undefined {
    return this.data.teams.find((team) => team.memberIds.includes(id))
  }

  /** Adds a new participant with their own team, or refreshes an existing one. */
  upsert(participant: Participant): boolean {
    const existing = this.find(participant.id)
    if (existing) {
      const changed = existing.nick !== participant.nick || existing.connected !== participant.connected
      const solo = this.teamOf(existing.id)
      // A solo team follows its owner's nick until the admin renames it.
      if (solo?.memberIds.length === 1 && solo.name === (existing.nick || solo.id)) solo.name = participant.nick || solo.id
      Object.assign(existing, participant)
      return changed
    }
    this.data.participants[participant.id] = { ...participant }
    this.createTeam(participant.id)
    return true
  }

  remove(id: ParticipantId): boolean {
    if (!this.find(id)) return false
    this.detach(id)
    delete this.data.participants[id]
    return true
  }

  move(id: ParticipantId, teamId: TeamId): void {
    const target = this.requireTeam(teamId)
    ensure(this.find(id), 'Участник не найден')
    if (target.memberIds.includes(id)) return
    this.detach(id)
    target.memberIds.push(id)
  }

  moveToOwnTeam(id: ParticipantId): void {
    ensure(this.find(id), 'Участник не найден')
    this.detach(id)
    this.createTeam(id)
  }

  rename(teamId: TeamId, name: string): void {
    const trimmed = name.trim()
    ensure(trimmed, 'Название команды пустое')
    this.requireTeam(teamId).name = trimmed
  }

  resetToSolo(): void {
    this.data.teams = []
    this.participants.forEach((participant) => this.createTeam(participant.id))
  }

  private requireTeam(teamId: TeamId): Team {
    const team = this.data.teams.find((candidate) => candidate.id === teamId)
    ensure(team, 'Команда не найдена')
    return team
  }

  private createTeam(memberId: ParticipantId): void {
    const id = `team-${this.data.nextTeamNumber++}`
    const name = this.data.participants[memberId]?.nick || id
    this.data.teams.push({ id, name, memberIds: [memberId] })
  }

  private detach(id: ParticipantId): void {
    this.data.teams.forEach((team) => {
      team.memberIds = team.memberIds.filter((memberId) => memberId !== id)
    })
    this.data.teams = this.data.teams.filter((team) => team.memberIds.length > 0)
  }
}
