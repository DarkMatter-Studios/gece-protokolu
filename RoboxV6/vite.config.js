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
        copyFileSync('dist/offline/robox.js', 'offline/robox.js');
        // Inline Kode Mono font as base64 data URI in offline/robox.css so file:// has 0 missing-file errors
        const fontB64 = readFileSync('public/assets/kode-mono.ttf').toString('base64');
        const css = readFileSync('dist/offline/robox.css', 'utf8')
          .replace(/url\([^)]*kode-mono\.ttf[^)]*\)/g, `url(data:font/ttf;base64,${fontB64})`);
        writeFileSync('offline/robox.css', css);
        writeFileSync('dist/offline/robox.css', css);
        copyFileSync('index.html', 'dist/index.html');
        // A single browser document for sharing with a second device, including the GLB and fonts.
        const js = readFileSync('offline/robox.js','utf8').replaceAll(/<\/script/gi, '<\\/script');
        const single = readFileSync('index.html','utf8')
          .replace('<link rel="stylesheet" href="./offline/robox.css">', () => '<style>'+css+'</style>')
          .replace('<script defer src="./offline/robox.js"></script>', '')
          .replace('<html lang="tr">','<html lang="tr" data-portable>')
          .replace('</body>', () => '<script>'+js+'</script></body>');
        writeFileSync('RoboxV6.html', single);
        writeFileSync('dist/RoboxV6.html', single);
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
