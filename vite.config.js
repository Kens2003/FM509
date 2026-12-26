import { defineConfig } from 'vite';

/** Deux pages : l'interface du jeu, et l'écran de match affiché à l'intérieur. */
export default defineConfig({
  base: './',
  build: {
    rolldownOptions: { input: { jeu: 'index.html', match: 'match.html' } },
  },
});
