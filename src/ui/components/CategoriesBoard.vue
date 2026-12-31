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
