import type { ConsoleLevel } from './types.js'

export interface ClientCodeOptions {
  virtualId: string
  eventName: string
  levels: ConsoleLevel[]
  captureClear: boolean
  captureErrors: boolean
  captureRejections: boolean
  maxDepth: number
  maxItems: number
  maxStringLength: number
}

export function createClientCode(opts: ClientCodeOptions): string {
  const config = {
    virtualId: opts.virtualId,
    eventName: opts.eventName,
    levels: opts.levels,
    captureClear: opts.captureClear,
    captureErrors: opts.captureErrors,
    captureRejections: opts.captureRejections,
    maxDepth: opts.maxDepth,
    maxItems: opts.maxItems,
    maxStringLength: opts.maxStringLength,
  }

  return (
    `const CFG = ${JSON.stringify(config)};\n` +
    String.raw`
const GUARD = Symbol.for('vite-web-log:installed');
if (!globalThis[GUARD]) {
  globalThis[GUARD] = true;

  const MAX_DEPTH = CFG.maxDepth;
  const MAX_ITEMS = CFG.maxItems;
  const MAX_STR = CFG.maxStringLength;

  const cut = (s) => (s.length > MAX_STR ? s.slice(0, MAX_STR) + '… (+' + (s.length - MAX_STR) + ')' : s);

  const ser = (v, path = new Set(), d = 0) => {
    const t = typeof v;
    if (v === null || t === 'boolean') return v;
    if (t === 'string') return cut(v);
    if (t === 'number') return Number.isFinite(v) ? v : { __t: 'num', v: String(v) };
    if (t === 'undefined') return { __t: 'undef' };
    if (t === 'bigint') return { __t: 'big', v: String(v) };
    if (t === 'symbol') return { __t: 'sym', v: v.description ?? '' };
    if (t === 'function') return { __t: 'fn', v: v.name || 'anonymous' };
    if (path.has(v)) return { __t: 'circ' };
    if (v instanceof Error) return { __t: 'err', name: v.name, message: v.message, stack: v.stack };
    if (v instanceof Date) return { __t: 'date', v: Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString() };
    if (v instanceof RegExp) return { __t: 're', v: String(v) };
    if (typeof Window !== 'undefined' && v instanceof Window) return { __t: 'node', v: '[Window]' };
    if (typeof Node !== 'undefined' && v instanceof Node) {
      return { __t: 'node', v: cut((v.outerHTML || v.nodeName).slice(0, 200)) };
    }
    if (d >= MAX_DEPTH) return { __t: 'deep', v: Object.prototype.toString.call(v).slice(8, -1) };

    path.add(v);
    try {
      if (Array.isArray(v)) {
        const a = v.slice(0, MAX_ITEMS).map((x) => ser(x, path, d + 1));
        if (v.length > MAX_ITEMS) a.push({ __t: 'more', v: v.length - MAX_ITEMS });
        return a;
      }
      if (v instanceof Map) {
        return {
          __t: 'map',
          v: [...v].slice(0, MAX_ITEMS).map(([k, x]) => [ser(k, path, d + 1), ser(x, path, d + 1)]),
        };
      }
      if (v instanceof Set) {
        return { __t: 'set', v: [...v].slice(0, MAX_ITEMS).map((x) => ser(x, path, d + 1)) };
      }

      const o = {};
      let keys = Object.keys(v);
      if (typeof Event !== 'undefined' && v instanceof Event) {
        keys = [];
        o.type = v.type;
        o.target = ser(v.target, path, d + 1);
        if ('detail' in v) o.detail = ser(v.detail, path, d + 1);
      }
      for (const k of keys.slice(0, MAX_ITEMS)) {
        try {
          o[k] = ser(v[k], path, d + 1);
        } catch {
          o[k] = { __t: 'raw', v: '[Getter threw error]' };
        }
      }
      const name = v.constructor && v.constructor.name;
      return { __t: 'obj', cls: name && name !== 'Object' ? name : undefined, v: o };
    } finally {
      path.delete(v);
    }
  };

  // Archivo:línea de quien llamó a console.* (compatible con Chromium, Firefox y Safari)
  const where = (stack) => {
    try {
      const lines = (stack || '').split('\n');
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line === 'Error' || line.includes(CFG.virtualId)) continue;
        const m = line.match(/(https?:\/\/[^\s)]+?)(?:\?[^:\s)]*)?:(\d+):\d+\)?$/);
        if (m) return new URL(m[1]).pathname + ':' + m[2];
      }
      return undefined;
    } catch {
      return undefined;
    }
  };

  const send = (level, args, src) => {
    import.meta.hot?.send(CFG.eventName, { level, args, src });
  };

  for (const level of CFG.levels) {
    if (typeof console[level] !== 'function') continue;
    const orig = console[level].bind(console);
    console[level] = (...args) => {
      orig(...args);
      try {
        send(level, args.map((a) => ser(a)), where(new Error().stack));
      } catch {}
    };
  }

  if (CFG.captureClear && typeof console.clear === 'function') {
    const origClear = console.clear.bind(console);
    console.clear = () => {
      origClear();
      try {
        send('clear', [], where(new Error().stack));
      } catch {}
    };
  }

  if (CFG.captureErrors) {
    addEventListener('error', (e) => {
      let src;
      if (e.filename) {
        try {
          src = new URL(e.filename).pathname + (e.lineno ? ':' + e.lineno : '');
        } catch {}
      }
      send('error', [ser(e.error || e.message)], src);
    });
  }

  if (CFG.captureRejections) {
    addEventListener('unhandledrejection', (e) => {
      send('error', ['Unhandled rejection:', ser(e.reason)]);
    });
  }
}
`
  )
}
