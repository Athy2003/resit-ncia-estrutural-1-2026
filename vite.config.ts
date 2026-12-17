import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Caminhos relativos: o build funciona no GitHub Pages com qualquer nome de repositório
  // (https://usuario.github.io/qualquer-nome/) e também na raiz de um domínio.
  base: './',
  plugins: [react(), tailwindcss()],
});
