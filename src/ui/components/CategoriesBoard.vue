<script setup lang="ts">
export interface CategoryItem {
  id: number
  prompt: string
  wordsCount: number
  timeSec: number
  played: boolean
}

defineProps<{
  rounds: CategoryItem[]
  interactive?: boolean
  subtitle?: string
}>()

const emit = defineEmits<{ select: [id: number] }>()
</script>

<template>
  <section class="categories-board">
    <header class="board-head">
      <span class="board-tag">Ассоциации</span>
      <h2>{{ interactive ? 'Выберите категорию' : 'Категории' }}</h2>
      <p v-if="subtitle" class="muted">{{ subtitle }}</p>
    </header>

    <div class="categories-grid">
      <button
        v-for="round in rounds"
        :key="round.id"
        type="button"
        class="btn cat-tile"
        :class="{ played: round.played, readonly: !interactive && !round.played }"
        :disabled="round.played || !interactive"
        @click="interactive && !round.played && emit('select', round.id)"
      >
        <span class="cat-title">{{ round.prompt }}</span>
        <span class="cat-meta">
          <template v-if="round.played">Сыграно</template>
          <template v-else>{{ round.wordsCount }} слов · {{ round.timeSec }} сек</template>
        </span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.categories-board {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.board-head {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.board-head h2 {
  margin: 0;
}

.board-tag {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.categories-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
}

.btn.cat-tile {
  --face: var(--blue);
  --edge: var(--blue-edge);
  color: #ffffff;
  min-height: 88px;
  padding: 14px 16px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  text-align: left;
  gap: 8px;
  white-space: normal;
}

.btn.cat-tile:hover:not(:disabled) {
  --face: #3d72a1;
  filter: none;
}

.btn.cat-tile.readonly:disabled {
  filter: none;
  opacity: 1;
  cursor: default;
}

.cat-title {
  font: 600 1.05rem/1.25 var(--display);
}

.cat-meta {
  font-size: 0.8rem;
  font-weight: 600;
  opacity: 0.85;
}

.btn.cat-tile.played,
.btn.cat-tile.played:disabled {
  --face: #e5eaee;
  --edge: var(--line);
  color: var(--muted);
  filter: none;
  opacity: 0.58;
  box-shadow: inset 0 2px 3px rgb(29 39 51 / 8%);
  transform: translateY(2px);
}
</style>