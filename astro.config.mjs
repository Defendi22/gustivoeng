// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

// Domínio provisório: confirmar com a Gustivo (PLAN.md §7).
export default defineConfig({
  site: 'https://www.gustivo.eng.br',
  output: 'static',
  // Adaptador Node para o endpoint do briefing (/api/briefing). Trocar por @astrojs/vercel no deploy.
  adapter: node({ mode: 'standalone' }),
  integrations: [react(), sitemap()],
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
