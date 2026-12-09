import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

function createManifestPlugin(basePath: string): Plugin {
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;

  const manifestPayload = JSON.stringify(
    {
      id: normalizedBase,
      name: 'Lotería by XivIoT',
      short_name: 'Lotería',
      description:
        'Comprobador rápido y offline de Lotería Nacional, La Primitiva, Bonoloto, Euromillones, El Gordo y EuroDreams (SELAE).',
      lang: 'es-ES',
      start_url: './',
      scope: './',
      display: 'standalone',
      orientation: 'portrait-primary',
      theme_color: '#0f0f0f',
      background_color: '#0f0f0f',
      categories: ['utilities', 'finance'],
      icons: [
        {
          src: './pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: './pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: './pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    null,
    2,
  );

  return {
    name: 'xiviot-dynamic-manifest',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = req.url?.split('?')[0] ?? '';
        if (
          cleanUrl === '/manifest.webmanifest' ||
          cleanUrl === `${normalizedBase}manifest.webmanifest`
        ) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.end(manifestPayload);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source: manifestPayload,
      });
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const rawBase = process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [tailwindcss(), createManifestPlugin(base)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
