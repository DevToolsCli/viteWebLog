import { formatWithOptions, inspect } from 'node:util'
import type { ConsoleLevel, LogPayload, ViteWebLogOptions } from './types.js'

const RESET = '\x1b[0m'

interface LevelStyle {
  label: string
  badge: string
  text: string
}

const LEVELS: Record<ConsoleLevel, LevelStyle> = {
  error: { label: 'ERROR', badge: '\x1b[41;97m', text: '\x1b[31m' },
  warn: { label: 'WARN', badge: '\x1b[43;30m', text: '\x1b[33m' },
  info: { label: 'INFO', badge: '\x1b[46;30m', text: '' },
  debug: { label: 'DEBUG', badge: '\x1b[100;97m', text: '\x1b[90m' },
  log: { label: 'LOG', badge: '\x1b[47;30m', text: '' },
}

export interface FormatterOptions {
  colors?: boolean
  showTimestamp?: boolean
  showSource?: boolean
  clearScreen?: boolean
  onLog?: ViteWebLogOptions['onLog']
}

interface TaggedValue {
  __t: string
  v?: unknown
  name?: string
  message?: string
  stack?: string
  cls?: string
}

const raw = (text: string) => ({ [inspect.custom]: () => text })

const paint = (text: string, ansi: string, colors: boolean): string =>
  colors && ansi ? `${ansi}${text}${RESET}` : text

const createNamedObject = (cls?: string): Record<string, unknown> => {
  if (!cls) return {}
  const DynamicClass = { [cls]: class {} }[cls]
  return new DynamicClass() as Record<string, unknown>
}

const isTagged = (value: unknown): value is TaggedValue =>
  typeof value === 'object' && value !== null && '__t' in value && typeof (value as TaggedValue).__t === 'string'

/** Reconstruye los valores serializados desde el navegador en valores reales de JS */
export function revive(value: unknown, colors = true): unknown {
  if (Array.isArray(value)) return value.map((item) => revive(item, colors))
  if (!isTagged(value)) return value

  switch (value.__t) {
    case 'undef':
      return undefined
    case 'num':
      return Number(value.v)
    case 'big':
      return BigInt(String(value.v))
    case 'sym':
      return Symbol(String(value.v ?? ''))
    case 'fn': {
      const fn = () => {}
      return Object.defineProperty(fn, 'name', { value: String(value.v ?? 'anonymous') })
    }
    case 'circ':
      return raw(paint('[Circular]', '\x1b[36m', colors))
    case 'deep':
      return raw(paint(`[${String(value.v)}]`, '\x1b[36m', colors))
    case 'more':
      return raw(paint(`… ${String(value.v)} más`, '\x1b[90m', colors))
    case 'node':
      return raw(paint(String(value.v), '\x1b[35m', colors))
    case 're':
      return raw(paint(String(value.v), '\x1b[31m', colors))
    case 'raw':
      return raw(String(value.v))
    case 'date':
      return new Date(String(value.v))
    case 'err': {
      const err = new Error(String(value.message ?? ''))
      if (value.name) err.name = value.name
      if (value.stack) err.stack = value.stack
      return err
    }
    case 'map': {
      const entries = Array.isArray(value.v) ? value.v : []
      return new Map(
        entries.map((pair) => {
          const [k, v] = Array.isArray(pair) ? pair : [pair, undefined]
          return [revive(k, colors), revive(v, colors)]
        }),
      )
    }
    case 'set': {
      const items = Array.isArray(value.v) ? value.v : []
      return new Set(items.map((item) => revive(item, colors)))
    }
    case 'obj': {
      const obj = createNamedObject(value.cls)
      const props = value.v && typeof value.v === 'object' ? (value.v as Record<string, unknown>) : {}
      for (const [k, v] of Object.entries(props)) {
        Object.defineProperty(obj, k, {
          value: revive(v, colors),
          enumerable: true,
          writable: true,
          configurable: true,
        })
      }
      return obj
    }
    default:
      return value
  }
}

export function formatLog(
  payload: LogPayload,
  options: FormatterOptions = {},
): { text: string; isClear: boolean } {
  const colors = options.colors ?? process.env.NO_COLOR === undefined
  const showTimestamp = options.showTimestamp ?? true
  const showSource = options.showSource ?? true
  const time = new Date().toLocaleTimeString('en-GB', { hour12: false })
  const srcSuffix = showSource && payload.src ? `  ${paint(payload.src, '\x1b[90m', colors)}` : ''

  if (payload.level === 'clear') {
    const label = showTimestamp ? `${time} console.clear()` : 'console.clear()'
    return {
      isClear: true,
      text: paint(label, '\x1b[90m', colors) + srcSuffix,
    }
  }

  const levelStyle = LEVELS[payload.level] ?? LEVELS.log
  const args = Array.isArray(payload.args) ? payload.args : []
  const items = args
    .map((item) => revive(item, colors))
    .map((item) => (typeof item === 'string' && levelStyle.text ? paint(item, levelStyle.text, colors) : item))

  const badgeText = ` ${levelStyle.label.padEnd(5)} `
  const badge = paint(badgeText, levelStyle.badge, colors)
  const prefix = showTimestamp ? `${paint(time, '\x1b[90m', colors)} ${badge}` : badge
  const padWidth = (showTimestamp ? time.length + 1 : 0) + badgeText.length + 1
  const pad = ' '.repeat(padWidth)

  const inspectOpts = {
    colors,
    depth: 8,
    breakLength: 100,
    compact: 3,
    maxArrayLength: 100,
    maxStringLength: 2000,
  }

  const body = formatWithOptions(inspectOpts, ...items).replace(/\n/g, `\n${pad}`)
  return {
    isClear: false,
    text: `${prefix} ${body}${srcSuffix}`,
  }
}

export function printLog(payload: LogPayload, options: FormatterOptions = {}): void {
  const { text, isClear } = formatLog(payload, options)

  if (options.onLog) {
    options.onLog(payload, text)
    return
  }

  if (isClear && (options.clearScreen ?? true)) {
    process.stdout.write('\x1b[2J\x1b[3J\x1b[H')
  }

  console.log(text)
}
