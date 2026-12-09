import type { Plugin } from 'vite'
import { createClientCode } from './client.js'
import { type FormatterOptions, printLog } from './formatter.js'
import type { ConsoleLevel, LogPayload, ViteWebLogOptions } from './types.js'

export type { ConsoleLevel, LogLevel, LogPayload, ViteWebLogOptions } from './types.js'
export { type ClientCodeOptions, createClientCode } from './client.js'
export { type FormatterOptions, formatLog, printLog, revive } from './formatter.js'

const VIRTUAL_ID = 'virtual:vite-web-log'
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`
const DEFAULT_LEVELS: ConsoleLevel[] = ['log', 'info', 'warn', 'error', 'debug']

export function viteWebLog(options: ViteWebLogOptions = {}): Plugin {
  const enabled = options.enabled ?? true
  if (!enabled) {
    return {
      name: 'vite-web-log',
      apply: 'serve',
    }
  }

  const eventName = options.eventName ?? 'vite-web-log'
  const clientCode = createClientCode({
    virtualId: VIRTUAL_ID,
    eventName,
    levels: options.levels ?? DEFAULT_LEVELS,
    captureClear: options.captureClear ?? true,
    captureErrors: options.captureErrors ?? true,
    captureRejections: options.captureRejections ?? true,
    maxDepth: options.maxDepth ?? 6,
    maxItems: options.maxItems ?? 100,
    maxStringLength: options.maxStringLength ?? 5000,
  })

  const formatterOptions: FormatterOptions = {
    colors: options.colors,
    showTimestamp: options.showTimestamp,
    showSource: options.showSource,
    clearScreen: options.clearScreen,
    onLog: options.onLog,
  }

  return {
    name: 'vite-web-log',
    apply: 'serve',
    resolveId(source) {
      return source === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : undefined
    },
    load(id) {
      return id === RESOLVED_VIRTUAL_ID ? clientCode : undefined
    },
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { type: 'module', src: `/@id/__x00__${VIRTUAL_ID}` },
          injectTo: 'head-prepend',
        },
      ]
    },
    configureServer(server) {
      server.ws.on(eventName, (data: unknown) => {
        if (!data || typeof data !== 'object') return
        try {
          printLog(data as LogPayload, formatterOptions)
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          server.config.logger.warn(`[vite-web-log] payload inválido: ${message}`)
        }
      })
    },
  }
}

export default viteWebLog
