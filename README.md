# Gustivo Engenharia: site institucional

Site da Gustivo Engenharia (engenharia mecânica automotiva e aeroespacial). O planejamento completo está em [PLAN.md](PLAN.md) e as convenções de código em [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

## Stack
Astro 7 com ilhas React 19, Tailwind CSS v4, TypeScript, three.js / React Three Fiber (hero com plano de corte), GSAP (vista explodida).

## Rodar localmente
```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # build de produção em dist/
npm run preview    # serve o build
```

## Briefing técnico
O formulário de contato (`/contato`) usa os endpoints `/api/upload-url` e `/api/briefing`.
Copie `.env.example` para `.env` e preencha as chaves (Resend, Cloudflare R2, Turnstile).
Sem as chaves, em `npm run dev` o envio funciona em modo de desenvolvimento e só registra no console.

## Conteúdo
Setores, serviços, cases e vagas ficam em `src/data/*.json` (schemas em `src/content.config.ts`).
Todo o conteúdo atual é **ilustrativo** e precisa ser confirmado pela Gustivo antes do lançamento
(números, clientes, ferramentas, contatos, CNPJ). Nenhuma certificação é exibida até ser confirmada.
