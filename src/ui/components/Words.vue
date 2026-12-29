<script setup lang="ts">
import { computed } from 'vue'
import Avatar from './Avatar.vue'

const props = defineProps<{
  teams: { id: string; name: string; memberIds?: string[] }[]
  participants?: { id: string; nick: string }[]
  words: any[]
  scores?: Record<string, number>
  gains?: Record<string, number>
  showGains?: boolean
}>()

const nickOf = (id: string) =>
  props.participants?.find((p) => p.id === id)?.nick

// Назначаем каждой группе синонимов (из 2+ слов) свой цветной бейдж
const synonymGroups = computed(() => {
  const counts = new Map<string, number>()
  for (const w of props.words) {
    if (!w.rejected && w.group) {
      counts.set(w.group, (counts.get(w.group) ?? 0) + 1)
    }
  }
  const palette = ['#e6eef8', '#fef5dc', '#e7f4ed', '#f3eafa', '#fcebe8']
  const map = new Map<string, { index: number; bg: string }>()
  let idx = 1
  for (const [group, count] of counts.entries()) {
    if (count > 1) {
      map.set(group, {
        index: idx,
        bg: palette[(idx - 1) % palette.length]!,
      })
      idx++
    }
  }
  return map
})

const teamWords = (teamId: string) =>
  props.words.filter((w) => w.teamId === teamId)

const teamRoundTotal = (teamId: string) =>
  teamWords(teamId)
    .filter((w) => !w.rejected)
    .reduce((sum, w) => sum + (Number(w.points) || 0), 0)
</script>

<template>
  <div class="words-results-grid">
    <section
      v-for="team in teams"
      :key="team.id"
      class="card team-result-card"
      :class="{ awarded: showGains && (gains?.[team.id] ?? 0) > 0 }"
    >
      <header class="result-card-head">
        <div class="result-team-info">
          <div v-if="team.memberIds?.length" class="mini-avatars">
            <Avatar
              v-for="mId in team.memberIds.slice(0, 3)"
              :key="mId"
              :id="mId"
              :letter="nickOf(mId)"
              size="small"
            />
          </div>
          <h3>{{ team.name }}</h3>
        </div>

        <div class="result-score-badges">
          <Transition name="gain-pop">
            <span
              v-if="showGains && (gains?.[team.id] ?? 0) !== 0"
              class="gain-badge"
            >
              {{ (gains?.[team.id] ?? 0) > 0 ? `+${gains?.[team.id]}` : gains?.[team.id] }}
            </span>
          </Transition>
          <span class="round-total-badge">
            {{ showGains ? (scores?.[team.id] ?? 0) : `+${teamRoundTotal(team.id)}` }}
          </span>
        </div>
      </header>

      <ul class="result-words-list">
        <li
          v-for="word in teamWords(team.id)"
          :key="word.id"
          class="result-word-row"
          :class="{ rejected: word.rejected }"
          :style="
            !word.rejected && word.group && synonymGroups.has(word.group)
              ? { backgroundColor: synonymGroups.get(word.group)!.bg }
              : undefined
          "
        >
          <span class="word-label">{{ word.text }}</span>

          <div class="word-meta-right">
            <span
              v-if="!word.rejected && word.group && synonymGroups.has(word.group)"
              class="synonym-tag"
              title="Объединённый синоним"
            >
              синоним #{{ synonymGroups.get(word.group)!.index }}
            </span>

            <strong
              v-if="word.points !== undefined"
              class="word-cost"
              :class="{ zero: word.rejected || word.points === 0 }"
            >
              {{ word.rejected ? '0' : `+${word.points}` }}
            </strong>
          </div>
        </li>

        <li v-if="!teamWords(team.id).length" class="empty-line muted">
          Нет слов
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.words-results-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 14px;
  align-items: start;
}

.team-result-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 4px 0 var(--line);
  transition: border-color 300ms ease, box-shadow 300ms ease;
}

.team-result-card.awarded {
  border-color: var(--green);
  box-shadow: 0 4px 0 var(--green-edge);
}

.result-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}

.result-team-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.result-team-info h3 {
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-avatars {
  display: flex;
  flex: none;
}

.mini-avatars > :not(:first-child) {
  margin-left: -10px;
}

.result-score-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.round-total-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--key);
  border: 1px solid var(--key-edge);
  font: 600 0.92rem var(--display);
  color: var(--ink);
}

.gain-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--green);
  border: 1px solid var(--green-edge);
  box-shadow: 0 2px 0 var(--green-edge);
  color: #ffffff;
  font: 600 0.92rem var(--display);
  animation: gain-bounce 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.result-words-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result-word-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: #f6f8fa;
  border: 1px solid var(--line);
}

.result-word-row.rejected {
  opacity: 0.5;
  background: #fbedeb;
  text-decoration: line-through;
}

.word-label {
  font-weight: 600;
  color: var(--ink);
  word-break: break-word;
}

.word-meta-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.synonym-tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgb(255 255 255 / 75%);
  border: 1px solid var(--line);
  color: var(--ink);
}

.word-cost {
  font: 600 0.92rem var(--display);
  color: var(--green-edge);
  min-width: 28px;
  text-align: right;
}

.word-cost.zero {
  color: var(--muted);
}

.empty-line {
  text-align: center;
  padding: 10px 0;
  font-size: 0.9rem;
}

@keyframes gain-bounce {
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.8);
  }
  60% {
    opacity: 1;
    transform: translateY(-4px) scale(1.08);
  }
  100% {
    transform: translateY(0) scale(1);
  }
}
</style>
