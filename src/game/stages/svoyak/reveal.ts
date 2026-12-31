import type { Block } from './config'

export interface Shown {
  question: Block[]
  answer: Block[]
}

const isImage = (block: Block) => block.type === 'image'

/**
 * Question and answer always stay visible. If both have pictures,
 * the answer's picture takes the place of the question's one.
 */
export function onReveal(question: Block[], answer: Block[]): Shown {
  const pictures = answer.filter(isImage)
  const at = question.findIndex(isImage)
  if (at < 0 || !pictures.length) return { question, answer }
  const rest = question.filter((block) => !isImage(block))
  return {
    question: [...rest.slice(0, at), ...pictures, ...rest.slice(at)],
    answer: answer.filter((block) => !isImage(block)),
  }
}
