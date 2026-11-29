export type GrupoEquipamento = 'LINHA_BRANCA' | 'LINHA_MARROM' | 'INFORMATICA' | 'GERAIS'

function normalizar(valor?: string | null) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function getGrupoEquipamento(categoriaNome?: string | null): GrupoEquipamento {
  const categoria = normalizar(categoriaNome)

  if (['televisor', 'tv', 'som', 'audio', 'video', 'home theater'].some((item) => categoria.includes(item))) {
    return 'LINHA_MARROM'
  }

  if (
    [
      'lavadora',
      'lava e seca',
      'refrigerador',
      'geladeira',
      'freezer',
      'ar-condicionado',
      'ar condicionado',
      'micro-ondas',
      'microondas',
      'cooktop',
      'fogao',
      'forno',
      'adega',
    ].some((item) => categoria.includes(normalizar(item)))
  ) {
    return 'LINHA_BRANCA'
  }

  if (['informatica', 'computador', 'notebook', 'desktop', 'impressora', 'rede'].some((item) => categoria.includes(item))) {
    return 'INFORMATICA'
  }

  return 'GERAIS'
}

export function rotuloGrupoEquipamento(grupo?: string | null) {
  if (grupo === 'LINHA_BRANCA') return 'Linha branca'
  if (grupo === 'LINHA_MARROM') return 'Linha marrom'
  if (grupo === 'INFORMATICA') return 'Informática'
  return 'Gerais'
}
