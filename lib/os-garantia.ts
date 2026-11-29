export const AVISO_GARANTIA_REVISAO =
  'Ordem de garantia ou garantidor fica na revisão do administrativo. O cliente não recebe o link de aprovação.'

export function ordemEmGarantia(input: {
  garantia?: boolean | null
  garantidorId?: number | string | null
  origem?: string | null
}) {
  if (input.garantia) return true
  if (Number(input.garantidorId)) return true
  const origem = String(input.origem ?? '').trim().toUpperCase()
  return origem === 'GARANTIA_SEGURADORA' || origem === 'GARANTIA_ASC'
}

export function destinoStatusGarantia(status: string, garantia: boolean) {
  if (garantia && status === 'AGUARDANDO_APROVACAO') return 'AGUARDANDO_REVISAO'
  return status
}
