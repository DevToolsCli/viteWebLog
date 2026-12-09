# @dev_tools_cli/vite-web-log

Plugin de Vite (sin dependencias de runtime) que reenvía los logs del navegador (`console.log`, `info`, `warn`, `error`, `debug`, `clear`, errores no capturados y `unhandledrejection`) **directamente a la consola del servidor de desarrollo de Vite** usando su propio WebSocket de HMR.

Sin procesos extra, sin puertos adicionales y sin afectar el build de producción (`apply: 'serve'`).

## Instalación

```bash
npm install -D @dev_tools_cli/vite-web-log
```

## Uso básico

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { viteWebLog } from '@dev_tools_cli/vite-web-log'

export default defineConfig({
  plugins: [viteWebLog()],
})
```

Al ejecutar `npm run dev` (`vite`), cualquier `console.*` o error del navegador aparecerá formateado con colores, hora y ubicación (`archivo:línea`) en la misma terminal de Vite.

## Opciones

```ts
viteWebLog({
  enabled: true,
  levels: ['log', 'info', 'warn', 'error', 'debug'],
  captureClear: true,
  clearScreen: true,
  captureErrors: true,
  captureRejections: true,
  colors: true,
  showTimestamp: true,
  showSource: true,
  maxDepth: 6,
  maxItems: 100,
  maxStringLength: 5000,
  eventName: 'vite-web-log',
  onLog: (payload, formatted) => {
    // Manejador personalizado opcional
  },
})
```

| Opción | Tipo | Defecto | Descripción |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Activa o desactiva el reenvío de logs. |
| `levels` | `ConsoleLevel[]` | `['log', 'info', 'warn', 'error', 'debug']` | Métodos de `console` a interceptar. |
| `captureClear` | `boolean` | `true` | Reenvía llamadas a `console.clear()`. |
| `clearScreen` | `boolean` | `true` | Limpia la terminal cuando el navegador llama a `console.clear()`. |
| `captureErrors` | `boolean` | `true` | Reenvía eventos `error` no capturados de `window`. |
| `captureRejections` | `boolean` | `true` | Reenvía eventos `unhandledrejection`. |
| `colors` | `boolean` | `true` (respeta `NO_COLOR`) | Activa colores ANSI en la salida. |
| `showTimestamp` | `boolean` | `true` | Muestra prefijo `HH:MM:SS`. |
| `showSource` | `boolean` | `true` | Muestra `archivo:línea` del llamador cuando está disponible. |
| `maxDepth` | `number` | `6` | Profundidad máxima de serialización de objetos/arrays. |
| `maxItems` | `number` | `100` | Máximo de elementos por array, objeto, `Map` o `Set`. |
| `maxStringLength` | `number` | `5000` | Longitud máxima por string antes de truncar. |
| `eventName` | `string` | `'vite-web-log'` | Nombre del evento en el WebSocket HMR de Vite. |
| `onLog` | `(payload, formatted) => void` | `undefined` | Reemplaza la impresión por defecto en `stdout`. |

## Tipos soportados

Serializa y reconstruye de forma segura en Node: primitivos, `undefined`, `NaN`/`Infinity`, `BigInt`, `Symbol`, funciones, referencias circulares (`[Circular]`), `Error` (con `name`, `message` y `stack`), `Date`, `RegExp`, `Map`, `Set`, `Event`, nodos del DOM, clases personalizadas y getters que lanzan error.

## Desarrollo

```bash
npm run typecheck
npm run build
npm test
```

## Licencia

MIT © [DevToolsCli](https://github.com/DevToolsCli)
