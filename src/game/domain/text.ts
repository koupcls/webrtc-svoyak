/** For comparing answers: case, ё, punctuation and extra spaces do not matter. */
export const normalize = (text: string): string =>
  text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** How an answer is stored and shown: "ЁЛКА  зелёная" -> "Елка зеленая". */
export function tidyText(text: string): string {
  const value = text.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim()
  return value.charAt(0).toUpperCase() + value.slice(1)
}
