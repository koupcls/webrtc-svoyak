import { ensure } from '../domain/types'

export type Raw = Record<string, unknown>

export function object(value: unknown, path: string): Raw {
  ensure(typeof value === 'object' && value !== null && !Array.isArray(value), `${path}: ожидается объект`)
  return value as Raw
}

export function list(value: unknown, path: string): unknown[] {
  ensure(Array.isArray(value) && value.length > 0, `${path}: ожидается непустой список`)
  return value
}

export function text(value: unknown, path: string, fallback?: string): string {
  if (value === undefined && fallback !== undefined) return fallback
  ensure(typeof value === 'string', `${path}: ожидается строка`)
  return value
}

export function integer(value: unknown, path: string, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback
  ensure(typeof value === 'number' && Number.isInteger(value) && value >= 0, `${path}: ожидается целое число >= 0`)
  return value
}

export function flag(value: unknown, path: string, fallback: boolean): boolean {
  if (value === undefined) return fallback
  ensure(typeof value === 'boolean', `${path}: ожидается true или false`)
  return value
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string, fallback: T): T {
  if (value === undefined) return fallback
  ensure(allowed.includes(value as T), `${path}: допустимо ${allowed.join(', ')}`)
  return value as T
}
