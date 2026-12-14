# Gustivo Engenharia: plano do site institucional

> Documento de planejamento: direção de arte, arquitetura de informação, stack técnica e roteiro de execução.
> Status: rascunho v1, 14/12/2026

---

## 1. Objetivo

Construir o site institucional da **Gustivo Engenharia**, uma empresa de engenharia mecânica que atua nos setores **automotivo** e **aeroespacial**. O site deve:

1. Passar **rigor técnico e confiabilidade** logo no primeiro contato, porque o comprador é engenheiro, gerente de P&D ou de suprimentos.
2. Mostrar **competências concretas**: o que a empresa projeta, simula, valida e entrega.
3. Gerar **contatos qualificados** por meio de um briefing técnico que já chega ao time com dados úteis.
4. Ter uma identidade **séria, sofisticada e moderna**, com interatividade que demonstra competência em vez de servir de enfeite.

### Público
| Perfil | O que procura | O que o convence |
|---|---|---|
| Engenheiro de produto (OEM / Tier 1) | Capacidade técnica, ferramentas, métodos | Cases com números, metodologia, normas |
| Gerente de P&D / programa | Prazo, escala, parceria de longo prazo | Processo claro, equipe, histórico |
| Suprimentos / qualidade | Certificações, conformidade, NDA | Seção de qualidade, documentação, contato direto |
| Talentos (engenheiros) | Projetos desafiadores, cultura | Página de carreiras, projetos reais |

---

## 2. Direção de arte

### 2.1 Conceito: "tolerância"

Em engenharia mecânica, qualidade não se declara: se **mede**. O site se comporta como um desenho técnico de alto nível que ganhou vida. Tudo é preciso, cotado e intencional, e nada está ali por decoração.

A assinatura visual vem de um fenômeno real do ofício: as **cores de revenido do titânio**, a película de óxido que surge no metal aquecido e vai de palha a bronze, violeta e azul. É uma cor que só existe em metal trabalhado com precisão, então pertence a esta marca e a nenhuma outra. Essa paleta aparece **num único lugar de destaque**: o mapa de tensões do componente 3D do hero e os pequenos acentos que derivam dele.

### 2.2 Paleta

Base clara, de alumínio usinado, para fugir do "fundo preto com acento neon" típico de sites de tecnologia. As seções escuras usam grafite de fibra de carbono.

| Token | Nome | Hex | Uso |
|---|---|---|---|
| `--aluminio` | Alumínio usinado | `#E4E6E8` | Fundo principal |
| `--aluminio-claro` | Alumínio polido | `#F2F3F4` | Superfícies elevadas, campos de formulário |
| `--grafite` | Grafite carbono | `#1C2126` | Texto principal, seções escuras |
| `--anodizado` | Azul anodizado | `#14233A` | Rodapé, blocos institucionais, links |
| `--ferramenta` | Cinza ferramenta | `#6B737C` | Texto secundário, cotas, linhas de construção |
| `--revenido` | Gradiente de revenido | `#C9A65A → #9A6B3F → #5B4A8C → #3E6FA8` | **Somente** no mapa de tensões do hero, no estado ativo de foco e em um traço por página |

Regras:
- O gradiente de revenido nunca vira fundo de seção nem preenchimento de botão.
- Contraste mínimo AA (4.5:1) para texto. `--ferramenta` sobre `--aluminio` só para texto ≥ 18px, ou escurecer para `#59616A`.
- Botão primário: `--grafite` sólido com texto `--aluminio-claro`. Botão secundário: contorno de 1px.

### 2.3 Tipografia

Uma única família variável com eixo de largura: **Archivo** (Google Fonts, licença OFL, eixos `wght` 100–900 e `wdth` 62–125).

| Papel | Configuração | Por quê |
|---|---|---|
| Display (H1/H2) | Archivo `wdth 125`, `wght 300–500`, tracking −1% | A largura expandida lembra a gravação técnica de placas e chassis, e o peso leve dá sofisticação |
| Títulos de seção (H3) | Archivo `wdth 100`, `wght 600` | |
| Corpo | Archivo `wdth 100`, `wght 400`, 17–18px, entrelinha 1.6 | Legível, linhas ≤ 72 caracteres |
| Dados e especificações | Archivo `wdth 75` (condensada), `font-variant-numeric: tabular-nums` | Tabelas e cotas alinhadas sem cair no clichê da fonte monoespaçada |

Escala modular de razão 1.25 (terça maior): 14 · 17 · 21 · 27 · 33 · 42 · 52 · 66 · 82 px, com `clamp()` para fluidez.

O próprio eixo `wdth` é elemento ativo: no H1 do hero, a largura passa de 75 para 125 durante a animação de entrada, como uma peça sendo tracionada. Esse é o único movimento automático de tipografia no site.

### 2.4 Linguagem gráfica
- **Linhas de cota e de construção** (1px, `--ferramenta` a 40%) estruturam o grid e só aparecem onde medem algo real, como a largura de uma coluna ou a dimensão de um componente.
- **Cantos:** raio 2px em campos e botões e 0px em imagens. Sem cards arredondados com sombra.
- **Fotografia:** usinagem, bancadas de ensaio e detalhes de componentes em macro. Tratamento frio e dessaturado (−20%), sem banco de imagem genérico de "engenheiro sorrindo com capacete".
- **Iconografia:** nenhuma biblioteca genérica. Quando for preciso, usar pictogramas lineares de 1.5px desenhados sob medida a partir de vistas ortogonais.

### 2.5 Movimento
- **Um** momento orquestrado: a entrada do hero (componente 3D se montando e H1 expandindo).
- Fora isso, movimento só como **resposta à ação do usuário**: arrastar, filtrar, expandir, enviar.
- Sem fade-in genérico em cada seção nem hover que levanta todos os cards.
- `prefers-reduced-motion`: sem animação de entrada, com o 3D substituído por um render estático em alta resolução.

### 2.6 O que evitamos (e por quê)
| Clichê | Substituto |
|---|---|
| Fundo preto + acento neon "tech" | Alumínio claro + grafite, com acento de revenido restrito |
| Rótulos em CAIXA ALTA espaçada acima de cada título | Títulos que se sustentam sozinhos |
| Numeração 01/02/03 decorativa | Numeração apenas no **Processo**, que é de fato uma sequência |
| Grade de cards idênticos com sombra | Listas tipográficas, tabelas de especificação, layout assimétrico |
| Fonte mono para "dar ar técnico" | Archivo condensada com números tabulares |
| Estatísticas grandes com gradiente | Números dentro dos cases, com contexto e unidade |
| Setas "→" em todos os links | Verbos claros nos botões |

---

## 3. Arquitetura de informação

```
/
├── /competencias
│   ├── /mecanica
│   ├── /automotiva
│   └── /aeroespacial
├── /servicos
│   ├── /projeto-mecanico          (CAD 3D, detalhamento, GD&T)
│   ├── /simulacao                 (FEA estrutural, CFD, térmica, dinâmica)
│   ├── /fadiga-e-durabilidade
│   ├── /otimizacao-topologica     (redução de massa, manufatura aditiva)
│   ├── /prototipagem-e-ensaios
│   └── /engenharia-reversa
├── /projetos                      (cases, filtráveis por setor e serviço)
│   └── /[slug]
├── /processo
├── /qualidade                     (normas, certificações, confidencialidade)
├── /sobre                         (história, equipe, estrutura)
├── /carreiras
├── /contato                       (briefing técnico)
└── /en/...                        (versão em inglês)
```

> **A confirmar com a Gustivo:** lista final de serviços, certificações reais (ex.: ISO 9001, AS9100, IATF 16949), cases que podem ser publicados (NDA) e softwares utilizados. O site não deve exibir certificação que a empresa não possua.

---

## 4. Páginas e seções

### 4.1 Home

```
┌──────────────────────────────────────────────────────────────┐
│ GUSTIVO                 Competências Serviços Projetos  [Fale│
│                                                    com a gente]
├──────────────────────────────────────────────────────────────┤
│                                     ┌─────────────────────┐  │
│ Engenharia mecânica                 │                     │  │
│ para o que precisa                  │  [componente 3D]    │  │
│ funcionar sob carga.                │   ║ plano de corte  │  │
│                                     │   ║ ← arraste       │  │
│ Projeto, simulação e validação      │                     │  │
│ para os setores automotivo          │ σ máx 412 MPa       │  │
│ e aeroespacial.                     └─────────────────────┘  │
│                                      ├──── 180 mm ────┤      │
│ [Enviar briefing técnico] [Ver projetos]                     │
├──────────────────────────────────────────────────────────────┤
│ Automotiva          │ Aeroespacial         │ Mecânica         │
│ Chassis, suspensão, │ Estruturas, suportes,│ Máquinas,        │
│ powertrain, NVH     │ fixações, térmica    │ dispositivos     │
├──────────────────────────────────────────────────────────────┤
│ Projeto em destaque (case com imagem grande + 3 resultados)  │
├──────────────────────────────────────────────────────────────┤
│ Serviços: lista tipográfica, cada linha expande ao clicar    │
├──────────────────────────────────────────────────────────────┤
│ Processo: 1 Briefing → 2 Conceito → 3 Simulação → 4 Validação│
├──────────────────────────────────────────────────────────────┤
│ Qualidade e confidencialidade (normas + NDA padrão)          │
├──────────────────────────────────────────────────────────────┤
│ CTA final: "Conte o problema de engenharia. Respondemos em   │
│ até 2 dias úteis." [Enviar briefing técnico]                 │
├──────────────────────────────────────────────────────────────┤
│ Rodapé azul anodizado: contato, endereço, CNPJ, idioma       │
└──────────────────────────────────────────────────────────────┘
```

Alinhamento: texto sempre à esquerda, em grid de 12 colunas com margens de 6vw. O hero é assimétrico (texto em 5 colunas, 3D em 7) e nada é centralizado, exceto o CTA final.

### 4.2 Elemento-assinatura: plano de corte interativo (hero)

Um componente 3D real (suporte aeroespacial otimizado topologicamente ou manga de eixo automotiva) renderizado em WebGL.

- **Interação:** o usuário arrasta um plano de corte pela peça. A face cortada exibe o **mapa de tensões von Mises** colorido com o gradiente de revenido, em vez do arco-íris "jet" padrão de software de simulação.
- **Leitura ao vivo:** uma cota acompanha o plano e mostra posição (mm) e tensão máxima na seção (MPa), em Archivo condensada com números tabulares.
- **Alternância de setor:** dois botões discretos (Automotiva / Aeroespacial) trocam a peça com uma transição de morph de 600ms.
- **Teclado:** setas ← → movem o plano. `aria-valuenow` anuncia a posição, porque o plano é um `role="slider"`.
- **Dados:** os valores de tensão vêm de uma simulação real exportada (campo escalar por vértice) ou de um campo plausível pré-calculado. Nada de números aleatórios.
- **Fallbacks:** sem WebGL ou com `reduced-motion`, imagem estática do corte em AVIF. Em mobile com GPU fraca, sequência de 24 frames pré-renderizados controlada pelo toque.

### 4.3 Outras interações (todas acionadas pelo usuário)

| Onde | Interação | Propósito |
|---|---|---|
| Serviços (home) | Linha expande revelando escopo, entregáveis e ferramentas | Densidade sem poluição |
| Página de case | Slider antes/depois (peça original × otimizada) com massa e rigidez atualizando | Provar resultado com número |
| Página de case | Vista explodida da montagem controlada pelo scroll (apenas nesta página) | Explicar a solução |
| Projetos | Filtro por setor e serviço, com transição FLIP da grade | Encontrar case relevante |
| Tabelas de especificação | Alternância de unidades SI ↔ imperial | Clientes internacionais |
| Contato | Briefing em etapas com upload de STEP/PDF | Lead qualificado |
| Cursor (desktop) | Retícula de medição discreta sobre imagens técnicas, mostrando coordenadas | Reforço sutil do conceito "tolerância" |

### 4.4 Página de competência (ex.: /aeroespacial)
1. Abertura: título, parágrafo de posicionamento e foto macro do setor.
2. Problemas que resolvemos: lista do tipo "Reduzir massa de suportes sem perder rigidez".
3. Serviços aplicados ao setor, com links.
4. Normas e requisitos de referência do setor.
5. Cases do setor (2–3).
6. CTA de briefing com o setor pré-selecionado.

### 4.5 Página de case (template)
- Cliente (ou "OEM automotivo, sob NDA"), setor, serviços, duração.
- **Desafio → abordagem → resultado.**
- Resultados com unidade e contexto: "−38% de massa (2,4 kg → 1,49 kg) mantendo fator de segurança 1,5".
- Imagens de simulação, vista explodida e antes/depois.
- Ferramentas usadas.
- Próximo case.

### 4.6 Contato: briefing técnico
Etapas: **1 Setor → 2 Tipo de serviço → 3 Descrição do problema + prazo → 4 Arquivos (opcional) → 5 Seus dados.**
- Barra de progresso real. Os dados sobrevivem a recarregar a página (`sessionStorage`).
- Upload de até 50 MB (STEP, IGES, PDF, DWG) para armazenamento privado com URL assinada.
- Mensagem de sucesso: "Briefing enviado. Um engenheiro responde em até 2 dias úteis."
- Mensagens de erro específicas: "O arquivo tem 62 MB. O limite é 50 MB: envie compactado ou compartilhe um link."
- Opção "Preciso de NDA antes de enviar arquivos".

---

## 5. Stack técnica

| Camada | Escolha | Justificativa |
|---|---|---|
| Framework | **Astro 5** + ilhas React 19 | Site de conteúdo: HTML estático por padrão, JS só onde há interação. Ótimo para SEO e Core Web Vitals |
| Linguagem | TypeScript (strict) | |
| Estilo | **Tailwind CSS v4** com tokens em CSS custom properties | Tokens da seção 2 viram `@theme` |
| 3D | **Three.js** via **React Three Fiber** + **drei** | Hero e vista explodida. Shaders GLSL próprios para o mapa de tensões e o plano de corte (`clippingPlanes` + stencil para a tampa da seção) |
| Modelos 3D | glTF/GLB com compressão **Draco/Meshopt**, ≤ 1,5 MB por peça | |
| Animação | **GSAP** + ScrollTrigger (vista explodida, entrada do hero) e **Motion** para microinterações React | |
| Scroll suave | **Lenis** (desativado com reduced-motion) | |
| Conteúdo | **Sanity** (CMS headless) para cases, serviços, vagas e notícias | O time da Gustivo edita sem depender de dev |
| i18n | Rotas do Astro (`/` PT, `/en` EN) | |
| Formulário | Endpoint Astro (server) + **Resend** (e-mail) + **Cloudflare R2** ou S3 (arquivos) + **Turnstile** (anti-spam) | |
| Imagens | `astro:assets` → AVIF/WebP responsivos | |
| Deploy | **Vercel** (ou Cloudflare Pages) com preview por branch | |
| Analytics | Plausible ou Umami (sem banner de cookies invasivo, LGPD) | |
| Qualidade | ESLint, Prettier, Playwright (e2e + screenshots), Lighthouse CI, axe-core | |

### Estrutura de pastas

```
src/
├── components/
│   ├── ui/              Button, Link, Field, Dimension (linha de cota)
│   ├── sections/        Hero, SectorStrip, ServiceList, Process, QualityBlock, CTA
│   ├── three/           SectionPlaneViewer, StressMaterial, ExplodedView, fallbacks
│   └── forms/           BriefingWizard e suas etapas
├── content/             schemas e queries do Sanity
├── layouts/             BaseLayout, CaseLayout
├── pages/               rotas PT + /en
├── styles/              tokens.css, typography.css, global.css
├── lib/                 i18n, units (SI↔imperial), analytics
└── assets/models/       .glb comprimidos
```

---

## 6. Requisitos não funcionais

### Performance (orçamento)
| Métrica | Meta |
|---|---|
| LCP | < 2,0 s (4G) |
| CLS | < 0,05 |
| INP | < 150 ms |
| JS inicial (sem 3D) | < 90 KB gzip |
| 3D do hero | carregado depois do LCP (`client:visible` + `requestIdleCallback`), com poster estático até lá |
| Lighthouse | ≥ 95 em todas as categorias |

### Acessibilidade (WCAG 2.2 AA)
- Navegação completa por teclado. Foco visível com contorno de 2px no gradiente de revenido (o segundo uso permitido do acento).
- Plano de corte operável por teclado e leitor de tela, com descrição textual da peça e dos resultados.
- `prefers-reduced-motion` e `prefers-contrast` respeitados.
- Formulário com rótulos reais, erros ligados via `aria-describedby` e foco movido para o primeiro erro.

### SEO
- Metadados por página, Open Graph com imagens geradas por template, `sitemap.xml` e `hreflang` PT/EN.
- Dados estruturados: `Organization`, `Service`, `Article` (cases), `JobPosting` (vagas).
- Palavras-chave-alvo: "engenharia mecânica automotiva", "simulação FEA", "otimização topológica", "projeto de estruturas aeroespaciais".

### Segurança e LGPD
- Política de privacidade, consentimento explícito no formulário, retenção definida para arquivos enviados.
- Arquivos em bucket privado. Links de download expiram.
- Headers: CSP, HSTS, `X-Content-Type-Options`.

---

## 7. Conteúdo e voz

- **Tom:** preciso, calmo, sem superlativos. Mostrar em vez de afirmar: no lugar de "serviço de excelência", escrever "−38% de massa, validado em ensaio de fadiga a 10⁷ ciclos".
- Frases em caixa normal (sentence case), voz ativa e verbos claros nos botões: "Enviar briefing técnico", "Ver projeto", "Baixar apresentação".
- Unidades sempre presentes e no SI, com alternância para imperial quando houver tabela.

### Rascunhos de copy
- **H1:** "Engenharia mecânica para o que precisa funcionar sob carga."
- **Subtítulo:** "Projeto, simulação e validação de componentes para os setores automotivo e aeroespacial."
- **Processo:** "Briefing → Conceito → Simulação → Protótipo e ensaio → Entrega e suporte."
- **Qualidade:** "Trabalhamos sob NDA desde o primeiro contato. Seus arquivos ficam em armazenamento privado e são apagados quando você pedir."
- **CTA final:** "Conte o problema de engenharia. Um engenheiro responde em até 2 dias úteis."

### Materiais necessários da Gustivo
- [ ] Logotipo em vetor (ou briefing para criarmos um logotipo tipográfico em Archivo expandida)
- [ ] Lista definitiva de serviços e softwares (ex.: CATIA, SolidWorks, ANSYS, Abaqus, NX)
- [ ] 3–6 cases publicáveis com números e imagens
- [ ] Modelo 3D (STEP) de uma peça que possa ser exibida no hero, com resultado de simulação se possível
- [ ] Certificações reais e documentos
- [ ] Fotos da equipe e das instalações (ou sessão fotográfica planejada)
- [ ] Endereço, CNPJ, telefones, e-mail comercial, domínio

---

## 8. Roteiro de execução

| Fase | Entregas | Duração estimada |
|---|---|---|
| **0. Descoberta** | Coleta de materiais, entrevistas com a equipe, definição de cases, validação deste plano | 1 semana |
| **1. Identidade e design system** | Tokens (cor, tipo, espaçamento), componentes base, linha de cota, logotipo, protótipo da home em alta fidelidade | 1–2 semanas |
| **2. Protótipo do 3D** | Pipeline STEP → glTF, shader de tensão e plano de corte, teste de performance em mobile, fallbacks | 1–2 semanas (em paralelo à fase 1) |
| **3. Fundação técnica** | Setup do Astro, Tailwind v4, Sanity, i18n, CI (lint, Playwright, Lighthouse), deploy de preview | 3–4 dias |
| **4. Páginas** | Home → Competências → Serviços → Projetos (lista + case) → Processo → Qualidade → Sobre → Carreiras | 2–3 semanas |
| **5. Briefing técnico** | Formulário em etapas, upload, e-mail, anti-spam, LGPD | 1 semana |
| **6. Conteúdo e EN** | Inserção no CMS, revisão técnica, tradução | 1 semana |
| **7. QA e lançamento** | Testes cross-browser e dispositivos, auditoria a11y, performance, SEO, redirects, monitoramento | 1 semana |

**Total estimado:** 8 a 10 semanas.

### Critérios de aceite do lançamento
- [ ] Lighthouse ≥ 95 em todas as categorias nas páginas principais
- [ ] Zero erros críticos do axe-core; plano de corte operável só com teclado
- [ ] Hero funcional em Chrome, Safari, Firefox e Edge, além de iOS/Android de gama média
- [ ] Fallback estático verificado (sem WebGL e com reduced-motion)
- [ ] Briefing de teste entregue por e-mail com anexo acessível
- [ ] Conteúdo PT e EN revisado por um engenheiro da Gustivo
- [ ] Nenhuma certificação ou número publicado sem confirmação

---

## 9. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Cases bloqueados por NDA | Cases anonimizados ("OEM automotivo europeu"), peças-conceito desenvolvidas internamente para o hero |
| 3D pesado em mobile | Orçamento de 1,5 MB, LOD, sequência de frames como fallback, carregamento após o LCP |
| Falta de fotografia de qualidade | Sessão fotográfica de 1 dia ou renders de produto em estúdio virtual com a mesma direção de luz |
| Conteúdo atrasar o lançamento | CMS pronto cedo. Lançar com 3 cases e ir adicionando |
| Visual "genérico de tecnologia" | Revisar cada tela contra a seção 2.6 antes de aprovar |

---

## 10. Próximos passos

1. Validar este plano com a Gustivo, principalmente o conceito "tolerância", a paleta clara e o elemento-assinatura do plano de corte.
2. Receber os materiais da lista da seção 7.
3. Produzir o protótipo da home e o spike técnico do plano de corte 3D em paralelo.
