<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  board: { name: string; questions: { id: string; price: number; played: boolean }[] }[]
  pickable?: boolean
}>()

const emit = defineEmits<{ pick: [id: string] }>()

const maxCols = computed(() =>
  Math.max(1, ...props.board.map((c) => c.questions.length))
)

const boardRef = ref<HTMLElement | null>(null)

// Подгоняем размер шрифта названия категории под фиксированную ширину и высоту ячейки
function fitCategoryTitles() {
  const root = boardRef.value
  if (!root) return

  const boxes = root.querySelectorAll<HTMLElement>('.board-cat')
  boxes.forEach((box) => {
    const title = box.querySelector<HTMLElement>('h3')
    if (!title) return

    let size = 15
    const minSize = 10.5
    title.style.fontSize = `${size}px`

    while (
      size > minSize &&
      (title.scrollWidth > box.clientWidth - 16 || title.scrollHeight > box.clientHeight - 10)
    ) {
      size -= 0.5
      title.style.fontSize = `${size}px`
    }
  })
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  fitCategoryTitles()
  if (boardRef.value && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => fitCategoryTitles())
    resizeObserver.observe(boardRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})

watch(() => props.board, () => nextTick(fitCategoryTitles), { deep: true })
</script>

<template>
  <div ref="boardRef" class="board" :style="{ '--cols': maxCols }">
    <!-- Левая фиксированная колонка категорий -->
    <div class="board-cats">
      <div v-for="category in board" :key="category.name" class="board-cat">
        <h3 :title="category.name">{{ category.name }}</h3>
      </div>
    </div>

    <!-- Правая единая скроллируемая таблица всех вопросов -->
    <div class="board-grid-scroll">
      <div class="board-grid">
        <div v-for="category in board" :key="category.name" class="board-tiles-row">
          <button
            v-for="q in category.questions"
            :key="q.id"
            type="button"
            class="btn tile"
            :disabled="q.played || !pickable"
            :class="{ played: q.played, shown: !pickable && !q.played }"
            @click="emit('pick', q.id)"
          >
            {{ q.played ? '—' : q.price }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
