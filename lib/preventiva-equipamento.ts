export type TipoPreventiva = 'AR' | 'GELADEIRA' | 'LAVA_E_SECA'

export type RegraPreventiva = {
  tipo: TipoPreventiva
  rotulo: string
  meses: number
  termos: string[]
}

export const REGRAS_PREVENTIVA: RegraPreventiva[] = [
  { tipo: 'AR', rotulo: 'Ar-condicionado', meses: 6, termos: ['ar condicionado', 'ar-condicionado'] },
  { tipo: 'GELADEIRA', rotulo: 'Geladeira', meses: 12, termos: ['geladeira', 'refrigerador'] },
  { tipo: 'LAVA_E_SECA', rotulo: 'Lava e seca', meses: 12, termos: ['lava e seca', 'lava-e-seca'] },
]

export function normalizarEquipamento(valor?: string | null) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function regraPreventiva(categoria?: string | null) {
  const nome = normalizarEquipamento(categoria)
  if (!nome) return null
  return REGRAS_PREVENTIVA.find((regra) => regra.termos.some((termo) => nome.includes(termo))) ?? null
}

export function somarMeses(iso: string, meses: number) {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return null
  const dia = data.getDate()
  data.setMonth(data.getMonth() + meses)
  if (data.getDate() < dia) data.setDate(0)
  return data
}

export function mensagemPreventiva(nome: string | null | undefined, equipamento: string, quando: string) {
  const parte = String(nome ?? '').trim().split(/\s+/).find(Boolean) ?? ''
  const primeiro = parte ? parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase() : ''
  const saudacao = primeiro ? `Olá ${primeiro}.` : 'Olá.'
  return [
    `${saudacao} Aqui é da Chame o Técnico.`,
    `O aparelho que nossa equipe atendeu em ${quando} já pode passar por limpeza e revisão preventiva:`,
    equipamento,
    'Se quiser, a gente agenda.',
  ].join('\n\n')
}
