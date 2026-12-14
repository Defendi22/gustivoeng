/**
 * Coleções de conteúdo. Hoje são arquivos JSON locais em src/data/.
 * O plano (§5) prevê Sanity: estes schemas são o contrato e a migração troca só o loader.
 *
 * Todo o conteúdo atual é ILUSTRATIVO (illustrative: true) até a Gustivo confirmar
 * números, clientes, ferramentas e normas (PLAN.md §3 e §8, critérios de aceite).
 */
import { defineCollection, reference } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const sectorEnum = z.enum(['automotiva', 'aeroespacial', 'mecanica']);

/** Grandeza física para alternância SI ↔ imperial (src/lib/units.ts) */
const quantityEnum = z.enum(['mass', 'length', 'stress', 'force', 'stiffness', 'temperature', 'torque', 'none']);

const sectors = defineCollection({
  loader: file('src/data/sectors.json'),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    /** Frase curta para a faixa de setores da home */
    areas: z.string(),
    headline: z.string(),
    intro: z.string(),
    problems: z.array(z.string()),
    standards: z.array(z.object({ code: z.string(), description: z.string() })),
    services: z.array(reference('services')),
    illustrative: z.boolean().default(true),
  }),
});

const services = defineCollection({
  loader: file('src/data/services.json'),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    short: z.string(),
    intro: z.string(),
    scope: z.array(z.string()),
    deliverables: z.array(z.string()),
    tools: z.array(z.string()),
    sectors: z.array(sectorEnum),
    illustrative: z.boolean().default(true),
  }),
});

const cases = defineCollection({
  loader: file('src/data/cases.json'),
  schema: z.object({
    title: z.string(),
    client: z.string(),
    sector: sectorEnum,
    services: z.array(reference('services')),
    duration: z.string(),
    year: z.number(),
    featured: z.boolean().default(false),
    summary: z.string(),
    challenge: z.string(),
    approach: z.array(z.string()),
    results: z.array(
      z.object({
        value: z.string(),
        label: z.string(),
        context: z.string(),
      }),
    ),
    /** Tabela de especificação; valores sempre em SI */
    specs: z.array(
      z.object({
        label: z.string(),
        before: z.number().optional(),
        after: z.number(),
        unit: z.string(),
        quantity: quantityEnum,
      }),
    ),
    /** Dados do slider antes/depois (opcional) */
    comparison: z
      .object({
        original: z.object({ label: z.string(), massKg: z.number(), stiffnessNmm: z.number() }),
        optimized: z.object({ label: z.string(), massKg: z.number(), stiffnessNmm: z.number() }),
      })
      .optional(),
    /** Componentes da vista explodida (opcional) */
    assembly: z.array(z.object({ name: z.string(), material: z.string() })).optional(),
    tools: z.array(z.string()),
    illustrative: z.boolean().default(true),
  }),
});

const jobs = defineCollection({
  loader: file('src/data/jobs.json'),
  schema: z.object({
    title: z.string(),
    location: z.string(),
    type: z.string(),
    open: z.boolean(),
    posted: z.coerce.date(),
    summary: z.string(),
    responsibilities: z.array(z.string()),
    requirements: z.array(z.string()),
    illustrative: z.boolean().default(true),
  }),
});

export const collections = { sectors, services, cases, jobs };
