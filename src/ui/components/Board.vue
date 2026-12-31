<script setup lang="ts">
import { Check } from '@lucide/vue'

defineProps<{
  board: { name: string; questions: { id: string; price: number; played: boolean }[] }[]
  pickable?: boolean
  /** The tile being chosen right now. */
  picked?: string | null
}>()
const emit = defineEmits<{ pick: [id: string] }>()
</script>

<template>
  <div class="board" :class="{ pickable, choosing: picked }">
    <section v-for="(category, row) in board" :key="category.name" class="board-row">
      <h3>{{ category.name }}</h3>
      <div class="board-tiles">
        <button v-for="(q, i) in category.questions" :key="q.id" type="button" class="tile"
          :class="{ played: q.played, picked: picked === q.id }" :style="{ '--i': row + i }" :disabled="q.played || !pickable"
          :aria-label="`${category.name}, ${q.price}`" @click="emit('pick', q.id)">
          <Check v-if="q.played" :size="20" />
          <template v-else>{{ q.price }}</template>
        </button>
      </div>
    </section>
  </div>
</template>
