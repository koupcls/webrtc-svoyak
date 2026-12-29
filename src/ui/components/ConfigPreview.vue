<script setup lang="ts">
import { gameFiles, urlOf } from '../composables/files'

/** What the loaded game contains. Admin only: it shows the answers. */
defineProps<{ config: any }>()
const source = (src: string) => urlOf(gameFiles.find(src))
</script>

<template>
  <div class="preview">
    <details v-for="(stage, i) in config.stages" :key="i">
      <summary>{{ Number(i) + 1 }}. {{ stage.title ?? stage.type }}</summary>
      <p v-if="stage.description" class="muted">{{ stage.description }}</p>
      <template v-for="category in stage.categories ?? []" :key="category.name">
        <h4>{{ category.name }}</h4>
        <ul>
          <li v-for="(q, n) in category.questions" :key="n">
            <b class="price">{{ q.price ?? 1 }}</b>
            <div v-for="(blocks, side) in [q.question, q.answer]" :key="side" :class="side ? 'preview-answer' : ''">
              <template v-for="(block, k) in blocks" :key="k">
                <span v-if="block.type === 'text'">{{ block.value }}</span>
                <img v-else-if="block.type === 'image' && source(block.src)" :src="source(block.src)" alt="" />
                <video v-else-if="source(block.src)" :src="source(block.src)" controls preload="metadata" />
                <span v-else class="error">Нет файла {{ block.src }}</span>
              </template>
            </div>
          </li>
        </ul>
      </template>
      <ul v-if="stage.rounds">
        <li v-for="(round, n) in stage.rounds" :key="n">
          <b>{{ round.prompt }}</b>
          <span class="muted">Слов: {{ round.wordsCount ?? 5 }}, секунд: {{ round.timeSec ?? 60 }}</span>
        </li>
      </ul>
    </details>
  </div>
</template>
