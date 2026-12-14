import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'robox-live-source',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace('<link rel="stylesheet" href="./offline/robox.css">', '')
            .replace('<script defer src="./offline/robox.js"></script>',
              '<script type="module" src="/src/main.js"></script>');
        }
      }
    },
    {
      name: 'robox-portable',
      apply: 'build',
      writeBundle() {
        // The same classic script works over file:// and HTTP.
        mkdirSync('offline', { recursive: true });
        for (const ext of ['js', 'css']) {
          copyFileSync('dist/offline/robox.' + ext, 'offline/robox.' + ext);
        }
        copyFileSync('index.html', 'dist/index.html');
        // A single browser document for sharing with a second device, including the GLB and fonts.
        const js = readFileSync('offline/robox.js','utf8').replaceAll(/<\/script/gi, '<\\/script');
        const css = readFileSync('offline/robox.css','utf8');
        const single = readFileSync('index.html','utf8')
          .replace('<link rel="stylesheet" href="./offline/robox.css">', () => '<style>'+css+'</style>')
          .replace('<script defer src="./offline/robox.js"></script>', '')
          .replace('<html lang="tr">','<html lang="tr" data-portable>')
          .replace('</body>', () => '<script>'+js+'</script></body>');
        writeFileSync('dist/RoboxV3.html',single);
        copyFileSync('public/manifest.webmanifest', 'manifest.webmanifest');
      }
    }
  ],
  build: {
    outDir: 'dist',
    lib: {
      entry: 'src/main.js',
      name: 'Robox',
      formats: ['iife'],
      fileName: () => 'offline/robox.js',
      cssFileName: 'offline/robox'
    },
    rollupOptions: {
      output: {
        banner: '/*!\n' + readFileSync('node_modules/three/LICENSE', 'utf8') + '\n*/'
      }
    }
  }
});
