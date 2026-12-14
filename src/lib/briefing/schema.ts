/**
 * Briefing técnico (PLAN.md §4.6): esquema e validação compartilhados entre a ilha
 * do formulário (navegador) e os endpoints /api/briefing e /api/upload-url (servidor).
 * Sem dependências: roda nos dois ambientes.
 */

export const MAX_FILE_MB = 50;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const MAX_FILES = 10;

/**
 * STEP/STP, IGES/IGS, PDF e DWG. ZIP entra porque a mensagem de limite pede
 * "envie compactado": sem ele, a orientação seria impossível de seguir.
 */
export const ALLOWED_EXTENSIONS = ['step', 'stp', 'iges', 'igs', 'pdf', 'dwg', 'zip'] as const;
export const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(',');
export const ALLOWED_LABEL = 'STEP/STP, IGES/IGS, PDF, DWG ou ZIP';

/** Opção de serviço para quem ainda não sabe o que precisa */
export const UNKNOWN_SERVICE = 'nao-sei';

export const PRAZOS = [
  { value: 'ate-1-mes', label: 'Até 1 mês' },
  { value: '1-a-3-meses', label: '1 a 3 meses' },
  { value: '3-a-6-meses', label: '3 a 6 meses' },
  { value: 'mais-de-6-meses', label: 'Mais de 6 meses' },
  { value: 'indefinido', label: 'Ainda não definido' },
] as const;

export const LIMITS = {
  descricaoMin: 40,
  descricaoMax: 5000,
  nome: 120,
  empresa: 160,
  cargo: 120,
  email: 254,
  telefone: 30,
  link: 1000,
  fileName: 200,
} as const;

export type FieldKey =
  | 'setor'
  | 'servicos'
  | 'descricao'
  | 'prazo'
  | 'nda'
  | 'link'
  | 'arquivos'
  | 'nome'
  | 'empresa'
  | 'cargo'
  | 'email'
  | 'telefone'
  | 'consentimento'
  | 'turnstile';

export type FieldErrors = Partial<Record<FieldKey, string>>;

export interface BriefingFields {
  setor: string;
  servicos: string[];
  descricao: string;
  prazo: string;
  nda: boolean;
  link: string;
  nome: string;
  empresa: string;
  cargo: string;
  email: string;
  telefone: string;
  consentimento: boolean;
}

/** Arquivo já enviado ao armazenamento privado (ou registrado em modo de desenvolvimento) */
export interface FileRef {
  key: string;
  name: string;
  size: number;
}

export interface BriefingPayload extends BriefingFields {
  briefingId: string;
  arquivos: FileRef[];
  turnstileToken: string;
  /** Honeypot: precisa chegar vazio */
  website: string;
}

export interface ValidationOptions {
  sectorIds: readonly string[];
  serviceIds: readonly string[];
}

export const STEPS = [
  { id: 'setor', title: 'Setor', fields: ['setor'] },
  { id: 'servico', title: 'Tipo de serviço', fields: ['servicos'] },
  { id: 'problema', title: 'Problema e prazo', fields: ['descricao', 'prazo'] },
  { id: 'arquivos', title: 'Arquivos', fields: ['link', 'arquivos'] },
  { id: 'dados', title: 'Seus dados', fields: ['nome', 'empresa', 'cargo', 'email', 'telefone', 'consentimento'] },
] as const satisfies readonly { id: string; title: string; fields: readonly FieldKey[] }[];

export const emptyFields = (): BriefingFields => ({
  setor: '',
  servicos: [],
  descricao: '',
  prazo: '',
  nda: false,
  link: '',
  nome: '',
  empresa: '',
  cargo: '',
  email: '',
  telefone: '',
  consentimento: false,
});

/* ---------- Arquivos ---------- */

export function fileExtension(name: string): string {
  const m = /\.([A-Za-z0-9]{1,10})$/.exec(name.trim());
  return m ? m[1].toLowerCase() : '';
}

/** "62 MB", "50,3 MB", "380 KB" */
export function formatMB(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('pt-BR')} KB`;
  const mb = bytes / (1024 * 1024);
  const digits = mb >= 100 || Number.isInteger(Math.round(mb * 10) / 10) ? 0 : 1;
  const value = digits === 0 ? Math.round(mb) : Math.round(mb * 10) / 10;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })} MB`;
}

/** Valida nome e tamanho de um arquivo. Devolve a mensagem de erro específica ou null. */
export function checkFile(name: string, size: number): string | null {
  const ext = fileExtension(name);
  if (!ext) {
    return `“${name}” não tem extensão reconhecível. Envie ${ALLOWED_LABEL}, ou compartilhe um link.`;
  }
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return `“${name}” é um arquivo .${ext}. Aceitamos ${ALLOWED_LABEL}: converta o arquivo ou compartilhe um link.`;
  }
  if (!Number.isFinite(size) || size <= 0) {
    return `“${name}” está vazio (0 MB). Confira o arquivo e anexe de novo.`;
  }
  if (size > MAX_FILE_BYTES) {
    return `O arquivo tem ${formatMB(size)}. O limite é ${MAX_FILE_MB} MB: envie compactado ou compartilhe um link.`;
  }
  if (name.length > LIMITS.fileName) {
    return `O nome de “${name.slice(0, 40)}…” é longo demais. Renomeie com até ${LIMITS.fileName} caracteres.`;
  }
  return null;
}

/** Tipo de conteúdo fixado pelo servidor (o navegador envia o mesmo no PUT) */
export function contentTypeFor(name: string): string {
  const ext = fileExtension(name);
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'zip') return 'application/zip';
  return 'application/octet-stream';
}

/** Nome seguro para chave de objeto: ASCII, sem espaços nem barras, com extensão preservada. */
export function sanitizeFilename(name: string): string {
  const ext = fileExtension(name);
  const base = (ext ? name.slice(0, -(ext.length + 1)) : name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80);
  return `${base || 'arquivo'}${ext ? `.${ext}` : ''}`;
}

/* ---------- Normalização (entrada desconhecida → campos tipados) ---------- */

// Remove caracteres de controle. Quebras de linha só sobrevivem onde permitido.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const NEWLINES = /[\r\n\t]+/g;

function str(v: unknown, max: number, multiline = false): string {
  if (typeof v !== 'string') return '';
  let s = v.replace(CONTROL, '');
  if (!multiline) s = s.replace(NEWLINES, ' ');
  s = s.replace(/\r\n?/g, '\n').trim();
  return s.slice(0, max + 1); // +1 para o validador ainda acusar o excesso
}

export function normalizeFields(input: unknown): BriefingFields {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const servicos = Array.isArray(o.servicos)
    ? [...new Set(o.servicos.filter((s): s is string => typeof s === 'string').map((s) => s.trim().slice(0, 80)))].slice(0, 12)
    : [];
  return {
    setor: str(o.setor, 40),
    servicos,
    descricao: str(o.descricao, LIMITS.descricaoMax, true),
    prazo: str(o.prazo, 40),
    nda: o.nda === true,
    link: str(o.link, LIMITS.link),
    nome: str(o.nome, LIMITS.nome),
    empresa: str(o.empresa, LIMITS.empresa),
    cargo: str(o.cargo, LIMITS.cargo),
    email: str(o.email, LIMITS.email),
    telefone: str(o.telefone, LIMITS.telefone),
    consentimento: o.consentimento === true,
  };
}

export function normalizePayload(input: unknown): BriefingPayload {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const arquivos: FileRef[] = Array.isArray(o.arquivos)
    ? o.arquivos.slice(0, MAX_FILES + 1).map((f) => {
        const r = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
        return {
          key: str(r.key, 400),
          name: str(r.name, 255),
          size: typeof r.size === 'number' && Number.isFinite(r.size) ? Math.floor(r.size) : 0,
        };
      })
    : [];
  return {
    ...normalizeFields(o),
    briefingId: str(o.briefingId, 64),
    arquivos,
    turnstileToken: str(o.turnstileToken, 4096),
    website: typeof o.website === 'string' ? o.website : '',
  };
}

/* ---------- Validação ---------- */

const EMAIL =
  /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;

export const isValidEmail = (v: string): boolean => v.length <= LIMITS.email && EMAIL.test(v);

export function isValidUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isBriefingId = (v: string): boolean => UUID.test(v);

const count = (n: number) => n.toLocaleString('pt-BR');

/**
 * Valida os campos das etapas pedidas (índices 0–4). Sem `steps`, valida tudo.
 * As mensagens dizem o que fazer, não só o que está errado.
 */
export function validateFields(f: BriefingFields, opts: ValidationOptions, steps?: number[]): FieldErrors {
  const e: FieldErrors = {};
  const want = new Set(steps ?? [0, 1, 2, 3, 4]);

  if (want.has(0)) {
    if (!f.setor) e.setor = 'Escolha o setor do projeto.';
    else if (!opts.sectorIds.includes(f.setor)) e.setor = 'Setor desconhecido. Escolha uma das opções da lista.';
  }

  if (want.has(1)) {
    if (f.servicos.length === 0) e.servicos = 'Escolha pelo menos um serviço ou marque “Ainda não sei”.';
    else if (f.servicos.some((s) => s !== UNKNOWN_SERVICE && !opts.serviceIds.includes(s)))
      e.servicos = 'Um dos serviços escolhidos não existe mais. Marque as opções de novo.';
  }

  if (want.has(2)) {
    const n = f.descricao.length;
    if (n === 0) e.descricao = 'Descreva o problema de engenharia.';
    else if (n < LIMITS.descricaoMin)
      e.descricao = `A descrição tem ${count(n)} caracteres. Escreva pelo menos ${LIMITS.descricaoMin}: função da peça, cargas e o que precisa mudar.`;
    else if (n > LIMITS.descricaoMax)
      e.descricao = `A descrição tem ${count(n)} caracteres. O limite é ${count(LIMITS.descricaoMax)}: resuma ou anexe o detalhamento em PDF.`;
    if (!f.prazo) e.prazo = 'Escolha o prazo esperado para o projeto.';
    else if (!PRAZOS.some((p) => p.value === f.prazo)) e.prazo = 'Prazo desconhecido. Escolha uma das opções da lista.';
  }

  if (want.has(3)) {
    if (f.link && (f.link.length > LIMITS.link || !isValidUrl(f.link)))
      e.link = 'O link precisa ser um endereço completo, começando com https:// (ex.: https://drive.empresa.com/pasta).';
  }

  if (want.has(4)) {
    if (!f.nome) e.nome = 'Informe seu nome.';
    else if (f.nome.length > LIMITS.nome) e.nome = `Use até ${LIMITS.nome} caracteres no nome.`;
    if (!f.empresa) e.empresa = 'Informe a empresa.';
    else if (f.empresa.length > LIMITS.empresa) e.empresa = `Use até ${LIMITS.empresa} caracteres no nome da empresa.`;
    if (!f.cargo) e.cargo = 'Informe seu cargo (ex.: engenheiro de produto, comprador técnico).';
    else if (f.cargo.length > LIMITS.cargo) e.cargo = `Use até ${LIMITS.cargo} caracteres no cargo.`;
    if (!f.email) e.email = 'Informe seu e-mail corporativo.';
    else if (!isValidEmail(f.email)) e.email = 'O e-mail parece incompleto. Use o formato nome@empresa.com.br.';
    if (f.telefone) {
      const digits = f.telefone.replace(/\D/g, '').length;
      if (!/^[0-9+().\s-]+$/.test(f.telefone) || digits < 10 || digits > 15)
        e.telefone = 'O telefone precisa ter de 10 a 15 dígitos, com DDD (ex.: +55 11 91234-5678). Ou deixe em branco.';
    }
    if (!f.consentimento) e.consentimento = 'Para enviar, autorize o uso dos dados conforme a política de privacidade.';
  }

  return e;
}

/** Índice da primeira etapa que contém algum dos campos com erro */
export function firstStepWithError(errors: FieldErrors): number {
  const idx = STEPS.findIndex((s) => (s.fields as readonly FieldKey[]).some((k) => errors[k]));
  return idx === -1 ? STEPS.length - 1 : idx;
}
