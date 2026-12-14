# Convenções do código: Gustivo Engenharia

Leia junto com `PLAN.md`. Em caso de dúvida visual, vale o **PLAN.md §2 (direção de arte)**.

## Stack instalada (não adicionar dependências)
Astro 7 (`output: 'static'` + adaptador Node), React 19 (ilhas), Tailwind CSS v4, TypeScript strict,
three + @react-three/fiber 9 + @react-three/drei 10, gsap (com ScrollTrigger), motion, lenis, Archivo Variable (eixos wght e wdth).

- **Não rode `npm install`** e não edite `package.json`. Se precisar de outra dependência, informe no relatório final.
- Alias de import: `@/` → `src/`.
- Coleções de conteúdo: `import { getCollection, getEntry } from 'astro:content'`. Coleções: `sectors`, `services`, `cases`, `jobs` (schemas em `src/content.config.ts`, dados em `src/data/*.json`). `services` em `cases` e `sectors` são referências: use `getEntry(ref)` ou compare `ref.id`.
- Páginas estáticas por padrão. Rotas dinâmicas usam `getStaticPaths`. Só o endpoint de briefing usa `export const prerender = false`.

## Arquivos compartilhados (SOMENTE LEITURA para agentes)
`astro.config.mjs`, `package.json`, `tsconfig.json`, `src/styles/global.css`, `src/layouts/BaseLayout.astro`,
`src/components/ui/{Header,Footer,Button,Dimension}.astro`, `src/lib/{site,process,quality}.ts`,
`src/content.config.ts`, `src/data/*.json`.
Se precisar de algo novo nesses arquivos, crie no seu próprio escopo ou descreva a mudança no relatório final.

## Tokens (Tailwind v4, definidos em global.css)
- Cores: `aluminio`, `aluminio-claro`, `grafite`, `anodizado`, `ferramenta` (texto ≥ 18px), `ferramenta-escuro` (texto secundário pequeno), `linha` (cotas e divisórias), `revenido-palha|bronze|violeta|azul`.
  Ex.: `bg-aluminio`, `text-grafite`, `border-linha`.
- Gradiente: `var(--revenido)`. Utilitário `traco-revenido` (um traço de 2px). **Nunca** como fundo de seção ou botão.
- Texto: `text-caption` (14), `text-body` (17–18), `text-lead` (21), `text-h4` (27), `text-h3`, `text-h2`, `text-h1`. Os elementos h1/h2/h3 já vêm estilizados (h1/h2 em largura 125).
- Largura: `wdth-75`, `wdth-100`, `wdth-125`. Dados e números: utilitário `data` (condensada + `tabular-nums`). **Não use fonte mono.**
- Layout: utilitário `grid-site` (12 colunas, margem de 6vw). Texto alinhado à esquerda, layout assimétrico, nada centralizado (exceto o CTA final da home).
- Seção escura: `secao-escura` (grafite + texto claro + anel de foco palha).
- Cantos: `rounded-[2px]` em campos e botões. Imagens com 0. **Sem cards arredondados com sombra.**

## Componentes de UI prontos
- `Button.astro`: `<Button href="/contato">Enviar briefing técnico</Button>`, `variant="secondary"`, `inverse` para fundo escuro.
- `Dimension.astro`: `<Dimension label="180 mm" />` (linha de cota). Só onde mede algo real.
- `BaseLayout.astro`: props `title`, `description`, `structuredData` (JSON-LD), `noindex`. Já inclui Header, Footer, Lenis e a retícula de medição.

## Regras de design (PLAN.md §2.6) — checklist antes de concluir
- [ ] Sem rótulos em CAIXA ALTA espaçada acima de títulos ("eyebrows").
- [ ] Sem numeração decorativa 01/02/03 (só no Processo).
- [ ] Sem grade de cards idênticos com sombra: use listas tipográficas, tabelas e layout assimétrico.
- [ ] Sem estatísticas grandes com gradiente: números dentro de contexto, sempre com unidade.
- [ ] Sem setas "→" decorativas em links. Botões com verbos claros.
- [ ] Movimento só em resposta ao usuário (exceto a entrada do hero). Respeite `prefers-reduced-motion`.
- [ ] Sentence case. Tom preciso e calmo, sem superlativos ("excelência", "líder", "inovador").
- [ ] Unidades no SI.
- [ ] Contraste AA. Foco visível. Rótulos reais em formulários. Tudo operável por teclado.

## Contratos entre partes
- Links de setor: `/competencias/{automotiva|aeroespacial|mecanica}`.
- Links de serviço: `/servicos/{id do serviço}`.
- Links de case: `/projetos/{id do case}`.
- CTA de briefing com pré-seleção: `/contato?setor={setor}&servico={id do serviço}` (ambos opcionais).
- Retícula de medição: qualquer elemento com o atributo `data-measure` (ex.: figura técnica) a ativa no desktop.
  Escala: `data-measure-width="240"` (largura real do desenho em mm, preferível, pois funciona em qualquer tamanho de tela)
  ou `data-measure-scale="0.5"` (mm por px CSS, padrão 0.5).
- Ilustrações: não há fotografia ainda. Use desenhos técnicos em SVG inline (vistas ortogonais, linhas de 1–1.5px, `stroke="currentColor"`), nunca imagens de banco.
- Conteúdo `illustrative: true` é provisório: tudo bem exibir, mas não invente certificações.

## Verificação
Vários agentes trabalham em paralelo. Para não colidir no `dist/`, compile com uma pasta própria:
`npx astro build --outDir .builds/<seu-nome>`. Se o build falhar por erro de arquivo bloqueado (EBUSY/EPERM)
ou por arquivo de outro agente ainda incompleto, espere alguns segundos e tente de novo. Não corrija arquivos fora do seu escopo.
