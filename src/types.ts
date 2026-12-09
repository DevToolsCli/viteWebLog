export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'debug'

export type LogLevel = ConsoleLevel | 'clear'

export interface LogPayload {
  level: LogLevel
  args: unknown[]
  src?: string
}

export interface ViteWebLogOptions {
  /** Enable or disable forwarding browser logs. Default: true */
  enabled?: boolean
  /** Console methods to intercept and forward. Default: ['log', 'info', 'warn', 'error', 'debug'] */
  levels?: ConsoleLevel[]
  /** Forward console.clear() calls. Default: true */
  captureClear?: boolean
  /** Clear terminal screen when console.clear() is called in the browser. Default: true */
  clearScreen?: boolean
  /** Forward uncaught window 'error' events. Default: true */
  captureErrors?: boolean
  /** Forward 'unhandledrejection' events. Default: true */
  captureRejections?: boolean
  /** Enable ANSI colors in terminal output. Default: true (false if NO_COLOR is set) */
  colors?: boolean
  /** Show HH:MM:SS timestamp prefix. Default: true */
  showTimestamp?: boolean
  /** Show caller file:line suffix when available. Default: true */
  showSource?: boolean
  /** Max object/array nesting depth serialized in the browser. Default: 6 */
  maxDepth?: number
  /** Max items per array/object/Map/Set serialized in the browser. Default: 100 */
  maxItems?: number
  /** Max string length serialized in the browser. Default: 5000 */
  maxStringLength?: number
  /** Vite HMR WebSocket event name. Default: 'vite-web-log' */
  eventName?: string
  /** Optional custom handler instead of writing directly to stdout */
  onLog?: (payload: LogPayload, formatted: string) => void
}
