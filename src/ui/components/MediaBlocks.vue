<script setup lang="ts">
import type { Block } from '@/game/stages/svoyak/config'
defineProps<{ blocks: Block[]; resolve: (src: string) => string | undefined; hint?: boolean }>()
</script>

<template>
  <div class="blocks">
    <template v-for="(block, i) in blocks" :key="i">
      <p v-if="block.type === 'text'" class="block-text">{{ block.value }}</p>
      <img v-else-if="block.type === 'image' && resolve(block.src)" :src="resolve(block.src)" alt="Картинка к вопросу" />
      <video v-else-if="block.type === 'video' && resolve(block.src)" :src="resolve(block.src)" controls autoplay playsinline />
      <p v-else-if="hint !== false" class="muted">Смотрите на общий экран</p>
    </template>
  </div>
</template>
