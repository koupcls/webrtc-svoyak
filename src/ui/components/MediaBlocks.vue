<script setup lang="ts">
import { computed } from 'vue'
import type { Block } from '@/game/stages/svoyak/config'
import type { Reading } from '@/game/stages/svoyak/stage'
import ReadingText from './ReadingText.vue'

const props = defineProps<{ blocks: Block[]; resolve: (src: string) => string | undefined; hint?: boolean; reading?: Reading | null }>()

const offsets = computed(() => {
  let total = 0
  const starts = props.blocks.map((block) => {
    const start = total
    if (block.type === 'text') total += block.value.length
    return start
  })
  return { starts, total: total || 1 }
})
</script>

<template>
  <div class="blocks">
    <template v-for="(block, i) in blocks" :key="block.type === 'text' ? i : block.src">
      <ReadingText v-if="block.type === 'text' && reading" :text="block.value" :offset="offsets.starts[i]!" :total="offsets.total" :reading="reading" />
      <p v-else-if="block.type === 'text'" class="block-text">{{ block.value }}</p>
      <img v-else-if="block.type === 'image' && resolve(block.src)" :src="resolve(block.src)" alt="Картинка к вопросу" />
      <video v-else-if="block.type === 'video' && resolve(block.src)" :src="resolve(block.src)" controls autoplay playsinline />
      <p v-else-if="hint !== false" class="muted">Смотрите на общий экран</p>
    </template>
  </div>
</template>
