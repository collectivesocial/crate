// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://crate.social',
  vite: {
    plugins: [
      tailwindcss(),
      {
        name: 'atproto-repo-browser-adapter',
        enforce: 'pre',
        resolveId(id, importer, options) {
          if (
            options?.ssr ||
            !/\/node_modules\/@atproto\/repo\/dist\//.test(importer ?? '')
          )
            return;
          // The repo logger and periodic yield use Node-only imports.
          if (id === './logger.js') return '\0atproto-repo-browser-logger';
          if (id === 'node:timers/promises')
            return '\0atproto-repo-browser-yield';
        },
        transform(code, id, options) {
          if (
            !options?.ssr &&
            id.endsWith('/node_modules/@atproto/repo/dist/car.js') &&
            code.includes('Buffer.concat(bytes)')
          ) {
            return (
              "import { ui8Concat } from '@atproto/lex-data';\n" +
              code.replace('Buffer.concat(bytes)', 'ui8Concat(bytes)')
            );
          }
        },
        load(id) {
          if (id === '\0atproto-repo-browser-logger')
            return 'export default { info() {} };';
          if (id === '\0atproto-repo-browser-yield')
            return 'export const setImmediate = () => new Promise(resolve => setTimeout(resolve, 0));';
        },
      },
    ],
  },
});
