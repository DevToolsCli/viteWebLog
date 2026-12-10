# @dev_tools_cli/vite-web-log

> Parte de [**DevToolsCli**](https://github.com/DevToolsCli) · [Documentación](https://devtoolscli.github.io/viteWebLog/) · [Catálogo de herramientas](https://devtoolscli.github.io/.github/)

Lleva todos los logs y errores del navegador directamente a la terminal donde corre Vite, sin abrir DevTools, sin procesos paralelos y sin puertos extra.

## Por qué existe

Al desarrollar aplicaciones web, el flujo se corta constantemente: escribes código en el editor, miras la terminal de Vite y luego tienes que saltar a las DevTools del navegador para revisar un `console.log`, una advertencia o una promesa rechazada.

Esa fricción se multiplica cuando:

- Trabajas con la terminal y el editor a pantalla dividida y no quieres sacrificar espacio abriendo el inspector del navegador.
- Pruebas tu app en un teléfono o tablet dentro de tu red local (`vite --host`), donde inspeccionar la consola remota suele requerir cables o configuraciones tediosas.
- Usas herramientas o asistentes en la terminal que leen el output de `vite`, pero quedan ciegos ante los errores que ocurren en el cliente.

`@dev_tools_cli/vite-web-log` elimina ese salto reutilizando el propio WebSocket de HMR de Vite. En cuanto levantas el servidor de desarrollo, cada `console.*`, `console.clear()`, error no capturado y `unhandledrejection` del navegador aparece formateado al instante en tu terminal — con hora, nivel, colores y el `archivo:línea` exacto donde se originó.

- **Cero configuración adicional:** se inyecta automáticamente en el HTML servido por Vite.
- **Sin dependencias de runtime:** ligero y basado únicamente en APIs estándar de Node y Vite.
- **Solo en desarrollo:** configurado con `apply: 'serve'`, por lo que nunca entra en tu build de producción.

## Requisitos

- Node.js `>= 18.0.0`
- Vite `>= 5.0.0`

## Instalación

```bash
npm install -D @dev_tools_cli/vite-web-log
```

Con otros gestores de paquetes:

```bash
# pnpm
pnpm add -D @dev_tools_cli/vite-web-log

# yarn
yarn add -D @dev_tools_cli/vite-web-log

# bun
bun add -d @dev_tools_cli/vite-web-log
```

## Uso rápido

Registra el plugin en tu `vite.config.ts` (o `vite.config.js`):

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { viteWebLog } from '@dev_tools_cli/vite-web-log'

export default defineConfig({
  plugins: [viteWebLog()],
})
```

*(También se exporta por defecto: `import viteWebLog from '@dev_tools_cli/vite-web-log'`.)*

Inicia tu servidor de desarrollo como siempre (`npm run dev` / `vite`) y abre tu aplicación en el navegador. Los logs del cliente comenzarán a imprimirse en tu terminal con un formato legible:

```text
14:02:18  LOG    Sesión iniciada { id: 42, role: 'admin' }  /src/auth.ts:27
14:02:19  WARN   El token expirará en menos de 5 minutos  /src/auth.ts:41
14:02:21  ERROR  TypeError: Cannot read properties of undefined (reading 'name')
                   at renderProfile (/src/Profile.tsx:18:24)  /src/Profile.tsx:18
```

Los logs siguen apareciendo normalmente en la consola del navegador; el plugin únicamente los refleja en la terminal de Vite.

## Ejemplos de configuración

### Mostrar solo advertencias y errores

```ts
viteWebLog({
  levels: ['warn', 'error'],
})
```

### Activarlo bajo demanda con una variable de entorno

```ts
viteWebLog({
  enabled: process.env.WEB_LOGS === '1',
})
```

### Interceptar los logs con un manejador propio

Si quieres escribirlos en un archivo o integrarlos con otro logger en lugar de imprimir en `stdout`:

```ts
import fs from 'node:fs'

viteWebLog({
  colors: false,
  onLog: (_payload, formatted) => {
    fs.appendFileSync('browser.log', `${formatted}\n`)
  },
})
```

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
  onLog: undefined,
})
```

| Opción | Tipo | Defecto | Descripción |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | Activa o desactiva el reenvío de logs. Si es `false`, devuelve un plugin no-op. |
| `levels` | `ConsoleLevel[]` | `['log', 'info', 'warn', 'error', 'debug']` | Métodos de `console` a interceptar. |
| `captureClear` | `boolean` | `true` | Reenvía llamadas a `console.clear()`. |
| `clearScreen` | `boolean` | `true` | Limpia la pantalla de la terminal cuando el navegador llama a `console.clear()`. |
| `captureErrors` | `boolean` | `true` | Reenvía eventos `error` no capturados de `window`. |
| `captureRejections` | `boolean` | `true` | Reenvía eventos `unhandledrejection`. |
| `colors` | `boolean` | `true` (respeta `NO_COLOR`) | Activa colores ANSI en la salida de terminal. |
| `showTimestamp` | `boolean` | `true` | Muestra el prefijo de hora `HH:MM:SS`. |
| `showSource` | `boolean` | `true` | Muestra `archivo:línea` del llamador cuando está disponible (Chromium, Firefox y Safari). |
| `maxDepth` | `number` | `6` | Profundidad máxima de serialización para objetos y arrays anidados. |
| `maxItems` | `number` | `100` | Máximo de elementos serializados por array, objeto, `Map` o `Set`. |
| `maxStringLength` | `number` | `5000` | Longitud máxima por cadena antes de truncarla. |
| `eventName` | `string` | `'vite-web-log'` | Nombre del evento personalizado en el WebSocket HMR de Vite. |
| `onLog` | `(payload, formatted) => void` | `undefined` | Reemplaza la impresión por defecto en `stdout`. |

## Serialización segura

Los valores que normalmente rompen `JSON.stringify` se serializan en el navegador y se reconstruyen en Node antes de imprimirse:

- Primitivos, `undefined`, `NaN`, `Infinity`, `BigInt`, `Symbol` y funciones (conservando su nombre).
- `Error` (con `name`, `message` y `stack`), `Date`, `RegExp`, `Map` y `Set`.
- Referencias circulares (`[Circular]`), clases personalizadas, eventos del DOM (`Event`), nodos del DOM y propiedades cuyos getters lanzan excepciones.

## Desarrollo

```bash
npm run typecheck
npm run build
npm test
```

## Licencia

MIT © [DevToolsCli](https://github.com/DevToolsCli)
