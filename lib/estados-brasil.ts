export const ESTADOS_BRASIL = [
  { uf: 'AC', nome: 'Acre' },
  { uf: 'AL', nome: 'Alagoas' },
  { uf: 'AP', nome: 'Amapá' },
  { uf: 'AM', nome: 'Amazonas' },
  { uf: 'BA', nome: 'Bahia' },
  { uf: 'CE', nome: 'Ceará' },
  { uf: 'DF', nome: 'Distrito Federal' },
  { uf: 'ES', nome: 'Espírito Santo' },
  { uf: 'GO', nome: 'Goiás' },
  { uf: 'MA', nome: 'Maranhão' },
  { uf: 'MT', nome: 'Mato Grosso' },
  { uf: 'MS', nome: 'Mato Grosso do Sul' },
  { uf: 'MG', nome: 'Minas Gerais' },
  { uf: 'PA', nome: 'Pará' },
  { uf: 'PB', nome: 'Paraíba' },
  { uf: 'PR', nome: 'Paraná' },
  { uf: 'PE', nome: 'Pernambuco' },
  { uf: 'PI', nome: 'Piauí' },
  { uf: 'RJ', nome: 'Rio de Janeiro' },
  { uf: 'RN', nome: 'Rio Grande do Norte' },
  { uf: 'RS', nome: 'Rio Grande do Sul' },
  { uf: 'RO', nome: 'Rondônia' },
  { uf: 'RR', nome: 'Roraima' },
  { uf: 'SC', nome: 'Santa Catarina' },
  { uf: 'SP', nome: 'São Paulo' },
  { uf: 'SE', nome: 'Sergipe' },
  { uf: 'TO', nome: 'Tocantins' },
] as const

const UFS = new Set(ESTADOS_BRASIL.map((item) => item.uf))

export function ufValida(valor?: string | null) {
  return UFS.has(String(valor ?? '').trim().toUpperCase() as (typeof ESTADOS_BRASIL)[number]['uf'])
}

export function ufTecnico(estado?: string | null) {
  const uf = String(estado ?? '').trim().toUpperCase()
  return ufValida(uf) ? uf : ''
}

export function rotuloEstadoTecnico(estado?: string | null) {
  return ufTecnico(estado) || 'Sem estado'
}

export function ordenarRotulosEstado(rotulos: string[]) {
  return [...rotulos].sort((a, b) => {
    if (a === 'MS') return -1
    if (b === 'MS') return 1
    if (a === 'Sem estado') return 1
    if (b === 'Sem estado') return -1
    return a.localeCompare(b, 'pt-BR')
  })
}

export function formatarDataCadastro(valor?: string | null) {
  if (!valor) return 'Data não informada'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return 'Data não informada'
  return data.toLocaleString('pt-BR')
}

export function cadastroNovo(valor?: string | null, agora = Date.now()) {
  if (!valor) return false
  const data = new Date(valor).getTime()
  return Number.isFinite(data) && agora - data >= 0 && agora - data < 24 * 60 * 60 * 1000
}

export function agruparPorEstado<T extends { estado?: string | null; created_at?: string | null }>(itens: T[]) {
  const grupos = new Map<string, T[]>()
  for (const item of itens) {
    const rotulo = rotuloEstadoTecnico(item.estado)
    const lista = grupos.get(rotulo) ?? []
    lista.push(item)
    grupos.set(rotulo, lista)
  }

  return ordenarRotulosEstado([...grupos.keys()]).map((estado) => ({
    estado,
    itens: (grupos.get(estado) ?? []).slice().sort((a, b) => dataCadastro(a.created_at) - dataCadastro(b.created_at)),
  }))
}

function dataCadastro(valor?: string | null) {
  const data = new Date(valor ?? '').getTime()
  return Number.isFinite(data) ? data : Number.MAX_SAFE_INTEGER
}
