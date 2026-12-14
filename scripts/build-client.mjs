/** Build the DSH client closure bundle with esbuild + real CSS Modules. */
import { build as esbuildBuild } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { basename, dirname } from 'node:path'

const PLUGIN_ID = 'dsh-lazy-session-list'

const cssModules = {
  name: 'dsh-css-modules',
  setup(build) {
    build.onLoad({ filter: /\.module\.css$/ }, async (args) => {
      const result = await esbuildBuild({
        stdin: {
          contents: 'import styles from ' + JSON.stringify(args.path) + '; export default styles;',
          resolveDir: dirname(args.path),
          loader: 'js',
          sourcefile: 'css-modules-entry.js',
        },
        bundle: true,
        format: 'esm',
        write: false,
        outfile: 'css-modules-entry.js',
        loader: { '.css': 'local-css' },
        target: 'es2022',
        platform: 'browser',
        logLevel: 'silent',
      })
      const cssOut = result.outputFiles.find((file) => file.path.endsWith('.css'))
      const jsOut = result.outputFiles.find((file) => file.path.endsWith('.js'))
      if (cssOut === undefined || jsOut === undefined) {
        throw new Error('css-modules entry produced no css/js output for ' + args.path)
      }
      const id = PLUGIN_ID + '/' + basename(args.path)
      const contents = [
        'const css = ' + JSON.stringify(cssOut.text) + ';',
        'const id = ' + JSON.stringify(id) + ';',
        "if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(id) + ']') === null) {",
        "  const tag = document.createElement('style');",
        "  tag.dataset.plugin = " + JSON.stringify(PLUGIN_ID) + ';',
        '  tag.dataset.pluginCss = id;',
        '  tag.textContent = css;',
        '  document.head.appendChild(tag);',
        '}',
        jsOut.text,
      ].join('\n')
      return { contents, loader: 'js' }
    })
  },
}

await mkdir('lib', { recursive: true })
const bundle = await esbuildBuild({
  entryPoints: ['src/client/index.ts'],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: [
    'react',
    'react-dom',
    'react/jsx-runtime',
  ],
  plugins: [cssModules],
  logLevel: 'info',
})

const cjs = bundle.outputFiles[0]?.text
if (cjs === undefined) {
  throw new Error('esbuild produced no client bundle output')
}

const wrapped = [
  'window.__ModuleLoader__.load({',
  '  id: ' + JSON.stringify(PLUGIN_ID) + ',',
  '  factory: (require) => {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  cjs,
  '    return module.exports;',
  '  }',
  '});',
  '',
].join('\n')
await writeFile('lib/client.js', wrapped)
console.log('built lib/client.js')
