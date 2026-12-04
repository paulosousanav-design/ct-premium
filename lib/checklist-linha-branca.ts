import { getGrupoEquipamento } from './grupo-equipamento.ts'

export type BlocoChecklist = {
  titulo: string
  itens: string[]
}

const PONTO_DE_LIGACAO = [
  'Tensão do ponto está correta?',
  'Aterramento está ok?',
]

const AR_CONDICIONADO = [
  'Interna nivelada, com folga de ar',
  'Externa firme e com respiro',
  'Dreno com queda, sem retorno',
  'Tubulação isolada, sem vazamento',
  'Tubulação no comprimento mínimo',
  'Cabo PP com terminal',
  'Circuito, disjuntor e bitola ok',
  'Filtros livres',
  'Compressor e ventoinhas partem',
  'Gás sem vazamento',
]

const LAVADORA = [
  'Parafusos de transporte retirados',
  'Nivelada, sem balanço',
  'Entrada de água sem dobra',
  'Saída de água sem retorno',
  'Tomada exclusiva, sem extensão',
  'Filtro e gaveta sem obstrução',
  'Borracha da porta inteira',
  'Vazamento: mangueira, porta ou cuba',
]

const SECAGEM = 'Secagem com respiro'

const REFRIGERADOR = [
  'Tomada exclusiva, sem extensão',
  'Nivelado, com folga nas laterais',
  'Borracha da porta inteira',
  'Compressor parte',
]

function normalizar(valor?: string | null) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function ehArCondicionado(categoria?: string | null) {
  const nome = normalizar(categoria)
  return nome.includes('ar condicionado') || nome.includes('ar-condicionado')
}

function ehLavadora(categoria?: string | null) {
  const nome = normalizar(categoria)
  return nome.includes('lavadora') || nome.includes('lava e seca') || nome.includes('lava-e-seca')
}

function ehLavaESeca(categoria?: string | null) {
  const nome = normalizar(categoria)
  return nome.includes('lava e seca') || nome.includes('lava-e-seca')
}

function ehRefrigerador(categoria?: string | null) {
  const nome = normalizar(categoria)
  return nome.includes('refrigerador') || nome.includes('geladeira') || nome.includes('freezer')
}

function tituloRefrigerador(categoria?: string | null) {
  const nome = normalizar(categoria)
  if (nome.includes('freezer')) return 'Freezer'
  if (nome.includes('geladeira')) return 'Geladeira'
  return 'Refrigerador'
}

export function blocosChecklistLinhaBranca(categoriaNome?: string | null): BlocoChecklist[] {
  if (getGrupoEquipamento(categoriaNome) !== 'LINHA_BRANCA') return []

  const blocos: BlocoChecklist[] = [{ titulo: 'Ponto de ligação', itens: PONTO_DE_LIGACAO }]

  if (ehArCondicionado(categoriaNome)) {
    blocos.push({ titulo: 'Ar-condicionado', itens: AR_CONDICIONADO })
  }

  if (ehLavadora(categoriaNome)) {
    blocos.push({
      titulo: ehLavaESeca(categoriaNome) ? 'Lava e seca' : 'Lavadora',
      itens: ehLavaESeca(categoriaNome) ? [...LAVADORA, SECAGEM] : LAVADORA,
    })
  }

  if (ehRefrigerador(categoriaNome)) {
    blocos.push({ titulo: tituloRefrigerador(categoriaNome), itens: REFRIGERADOR })
  }

  return blocos
}

function escapar(valor: string) {
  return valor.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[char] ?? char)
}

function marca(letra: string) {
  return `<span style="display:inline-flex;align-items:center;gap:1px"><span style="font-size:8px;font-weight:800;line-height:1">${letra}</span><span style="display:inline-block;width:4.5mm;height:4.5mm;border:1.5px solid #0f172a;box-sizing:border-box"></span></span>`
}

export function htmlChecklistLinhaBranca(categoriaNome?: string | null) {
  const blocos = blocosChecklistLinhaBranca(categoriaNome)
  if (blocos.length === 0) return ''

  const corpo = blocos
    .map(
      (bloco) => `
        <div style="padding:2px 6px 0;font-size:9px;font-weight:800;letter-spacing:.02em;text-transform:uppercase;color:#334155">${escapar(bloco.titulo)}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr">
          ${bloco.itens
            .map(
              (item) => `
                <div style="display:flex;gap:6px;align-items:center;min-width:0;padding:1px 6px;font-size:10px;line-height:1.15;color:#0f172a">
                  <span style="display:inline-flex;flex:0 0 auto;align-items:center;gap:3px">${marca('C')}${marca('N')}${marca('A')}</span>
                  <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapar(item)}</span>
                </div>`
            )
            .join('')}
        </div>`
    )
    .join('')

  return `
    <section style="margin-top:2px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden">
      <div style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;padding:3px 6px;font-size:9px;font-weight:800;letter-spacing:.02em;text-transform:uppercase;color:#334155">Linha branca · C confere, N não confere, A não se aplica</div>
      ${corpo}
    </section>`
}
