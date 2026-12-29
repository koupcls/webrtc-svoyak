import { ensure } from '../../domain/types'
import { integer, list, object, oneOf, text } from '../validate'

export type Block =
  | { type: 'text'; value: string }
  | { type: 'image' | 'video'; src: string }

export interface Question {
  id: string
  price: number
  question: Block[]
  answer: Block[]
}

export interface Category {
  name: string
  questions: Question[]
}

function parseBlocks(raw: unknown, path: string): Block[] {
  return list(raw, path).map((item, i) => {
    const block = object(item, `${path}[${i}]`)
    const type = oneOf(block.type, ['text', 'image', 'video'], `${path}[${i}].type`, 'text')
    return type === 'text'
      ? { type, value: text(block.value, `${path}[${i}].value`) }
      : { type, src: text(block.src, `${path}[${i}].src`) }
  })
}

export function parseCategories(raw: unknown): Category[] {
  return list(raw, 'categories').map((item, c) => {
    const category = object(item, `categories[${c}]`)
    return {
      name: text(category.name, `categories[${c}].name`),
      questions: list(category.questions, `categories[${c}].questions`).map((entry, q) => {
        const path = `categories[${c}].questions[${q}]`
        const question = object(entry, path)
        const price = integer(question.price, `${path}.price`, 1)
        ensure(price > 0, `${path}.price: должна быть больше 0`)
        return {
          id: `${c}:${q}`,
          price,
          question: parseBlocks(question.question, `${path}.question`),
          answer: parseBlocks(question.answer, `${path}.answer`),
        }
      }),
    }
  })
}

export const assetsOf = (blocks: Block[]): string[] => blocks.flatMap((b) => (b.type === 'text' ? [] : [b.src]))
