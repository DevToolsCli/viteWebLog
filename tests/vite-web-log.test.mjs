import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createClientCode, formatLog, revive, viteWebLog } from '../dist/index.js'

describe('revive', () => {
  it('reconstructs primitives, special numbers, BigInt, Symbol, Date, Error, Map, Set and named objects', () => {
    assert.equal(revive({ __t: 'undef' }), undefined)
    assert.ok(Number.isNaN(revive({ __t: 'num', v: 'NaN' })))
    assert.equal(revive({ __t: 'num', v: 'Infinity' }), Number.POSITIVE_INFINITY)
    assert.equal(revive({ __t: 'big', v: '12345678901234567890' }), 12345678901234567890n)

    const sym = revive({ __t: 'sym', v: 'token' })
    assert.equal(typeof sym, 'symbol')
    assert.equal(sym.description, 'token')

    const fn = revive({ __t: 'fn', v: 'myHandler' })
    assert.equal(typeof fn, 'function')
    assert.equal(fn.name, 'myHandler')

    const date = revive({ __t: 'date', v: '2026-01-01T00:00:00.000Z' })
    assert.ok(date instanceof Date)
    assert.equal(date.toISOString(), '2026-01-01T00:00:00.000Z')

    const err = revive({ __t: 'err', name: 'TypeError', message: 'boom', stack: 'TypeError: boom' })
    assert.ok(err instanceof Error)
    assert.equal(err.name, 'TypeError')
    assert.equal(err.message, 'boom')

    const map = revive({ __t: 'map', v: [['a', 1]] })
    assert.ok(map instanceof Map)
    assert.equal(map.get('a'), 1)

    const set = revive({ __t: 'set', v: [1, 2] })
    assert.ok(set instanceof Set)
    assert.deepEqual([...set], [1, 2])

    const obj = revive({ __t: 'obj', cls: 'User', v: { id: 7 } })
    assert.equal(obj.constructor.name, 'User')
    assert.equal(obj.id, 7)
  })
})

describe('formatLog', () => {
  it('formats standard log levels without ANSI when colors is false', () => {
    const out = formatLog(
      { level: 'warn', args: ['careful', 42], src: '/src/app.ts:10' },
      { colors: false, showTimestamp: false, showSource: true },
    )
    assert.equal(out.isClear, false)
    assert.equal(out.text, ' WARN   careful 42  /src/app.ts:10')
  })

  it('formats clear events cleanly', () => {
    const out = formatLog(
      { level: 'clear', args: [], src: '/src/app.ts:20' },
      { colors: false, showTimestamp: false, showSource: true },
    )
    assert.equal(out.isClear, true)
    assert.equal(out.text, 'console.clear()  /src/app.ts:20')
  })
})

describe('viteWebLog plugin', () => {
  it('exposes virtual module, HTML script tag, and forwards WebSocket logs to onLog', () => {
    const received = []
    const plugin = viteWebLog({
      colors: false,
      showTimestamp: false,
      onLog: (payload, formatted) => received.push({ payload, formatted }),
    })

    assert.equal(plugin.name, 'vite-web-log')
    assert.equal(plugin.apply, 'serve')

    const resolved = plugin.resolveId('virtual:vite-web-log')
    assert.equal(resolved, '\0virtual:vite-web-log')

    const loaded = plugin.load(resolved)
    assert.equal(typeof loaded, 'string')
    assert.ok(loaded.includes('vite-web-log'))

    const tags = plugin.transformIndexHtml()
    assert.equal(tags.length, 1)
    assert.equal(tags[0].tag, 'script')
    assert.equal(tags[0].attrs.src, '/@id/__x00__virtual:vite-web-log')

    const handlers = new Map()
    const fakeServer = {
      ws: { on: (ev, cb) => handlers.set(ev, cb) },
      config: { logger: { warn: () => {} } },
    }
    plugin.configureServer(fakeServer)
    assert.ok(handlers.has('vite-web-log'))

    handlers.get('vite-web-log')({ level: 'info', args: ['ready'], src: '/src/main.ts:5' })
    assert.equal(received.length, 1)
    assert.equal(received[0].payload.level, 'info')
    assert.equal(received[0].formatted, ' INFO   ready  /src/main.ts:5')
  })

  it('returns a no-op plugin when enabled is false', () => {
    const plugin = viteWebLog({ enabled: false })
    assert.equal(plugin.name, 'vite-web-log')
    assert.equal(plugin.apply, 'serve')
    assert.equal(plugin.configureServer, undefined)
  })
})

describe('createClientCode', () => {
  it('generates valid JS that serializes circular objects and guards against double install', () => {
    const code = createClientCode({
      virtualId: 'virtual:vite-web-log',
      eventName: 'vite-web-log',
      levels: ['log'],
      captureClear: false,
      captureErrors: false,
      captureRejections: false,
      maxDepth: 6,
      maxItems: 100,
      maxStringLength: 5000,
    })

    const sent = []
    const origLog = console.log
    const origAddEventListener = globalThis.addEventListener
    const guardKey = Symbol.for('vite-web-log:installed')
    delete globalThis[guardKey]

    try {
      globalThis.__testHot = { send: (ev, payload) => sent.push({ ev, payload }) }
      globalThis.addEventListener = () => {}
      const runner = new Function(code.replace(/import\.meta\.hot/g, 'globalThis.__testHot'))
      runner()
      runner() // second call should be a no-op due to guard

      const circ = { ok: true }
      circ.self = circ
      console.log('msg', circ, undefined, 5n)

      assert.equal(sent.length, 1)
      assert.equal(sent[0].ev, 'vite-web-log')
      assert.equal(sent[0].payload.args[0], 'msg')
      assert.equal(sent[0].payload.args[1].v.self.__t, 'circ')
      assert.equal(sent[0].payload.args[2].__t, 'undef')
      assert.equal(sent[0].payload.args[3].__t, 'big')
    } finally {
      console.log = origLog
      globalThis.addEventListener = origAddEventListener
      delete globalThis.__testHot
      delete globalThis[guardKey]
    }
  })
})
