<script setup lang="ts">
import { ref, watch } from 'vue'

/** Flies a "+100" across the screen whenever a team's score changes. */
const props = defineProps<{ scores: Record<string, number>; teams: { id: string; name: string }[] }>()
const bursts = ref<{ key: number; name: string; delta: number }[]>([])
let next = 0

watch(() => ({ ...props.scores }), (scores, previous) => {
  for (const team of props.teams) {
    const delta = (scores[team.id] ?? 0) - (previous[team.id] ?? 0)
    if (!delta) continue
    const key = next++
    bursts.value.push({ key, name: team.name, delta })
    setTimeout(() => (bursts.value = bursts.value.filter((b) => b.key !== key)), 1900)
  }
})
</script>

<template>
  <Teleport to="body">
  <div class="bursts" aria-live="polite">
    <p v-for="b in bursts" :key="b.key" class="burst" :class="{ minus: b.delta < 0 }">
      <b>{{ b.delta > 0 ? '+' : '' }}{{ b.delta }}</b> {{ b.name }}
    </p>
  </div>
  </Teleport>
</template>
