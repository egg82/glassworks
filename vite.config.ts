import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Puts the script and the style inside index.html, so that a page can't ask a server of another build for them. */
const oneFile: Plugin = {
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return this.error('no index.html was built');
    let html = String(page.source);
    for (const file of Object.values(bundle)) {
      if (file === page) continue;
      const name = file.fileName.replaceAll('.', '\\.');
      const tag = new RegExp(file.type === 'chunk' ? `<script[^>]* src="\\./${name}"></script>` : `<link[^>]* href="\\./${name}">`);
      if (!tag.test(html)) this.error(`${file.fileName} has no tag in index.html to go into`);
      const inside = file.type === 'chunk' ? `<script type="module">${file.code.replaceAll('</script', '<\\/script')}</script>` : `<style>${file.source}</style>`;
      html = html.replace(tag, () => inside);
      delete bundle[file.fileName];
    }
    page.source = html;
  },
};

// `--mode page` builds what is served: index.html alone, in dist/page.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'page' ? [oneFile] : [],
  build: {
    target: 'es2024',
    ...(mode === 'page' && { outDir: 'dist/page', modulePreload: false }),
    rolldownOptions: { input: mode === 'page' ? ['index.html'] : ['index.html', 'bench.html', 'cracks.html'] },
  },
  test: { include: ['gates/**/*.test.ts', 'bot/**/*.test.ts'] },
}));
