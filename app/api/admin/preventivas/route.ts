import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminUnidade } from '@/lib/admin-unidade'
import { mensagemPreventiva, regraPreventiva, somarMeses } from '@/lib/preventiva-equipamento'
import { linkWhatsApp } from '@/lib/tecnico-contato'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const JANELA_DIAS = 30

type Relacao = { nome?: string | null; whatsapp?: string | null } | { nome?: string | null; whatsapp?: string | null }[] | null

type OrdemPreventiva = {
  id: number
  numero_os: string | null
  cliente_id: number | null
  equipamento_id?: number | null
  finalizada_em: string | null
  equipamento_entregue_em?: string | null
  modelo: string | null
  numero_serie: string | null
  clientes?: Relacao
  categorias?: Relacao
  marcas?: Relacao
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminUnidade(request, 'os')
    if (!auth.ok) return auth.response

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Configuracao do Supabase ausente no servidor.' }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseLoose = supabase as any
    const temEntrega = await colunaExiste(supabase, 'equipamento_entregue_em')
    const temEquipamento = await colunaExiste(supabase, 'equipamento_id')
    const desde = new Date()
    desde.setMonth(desde.getMonth() - 24)

    const { data, error } = await supabaseLoose
      .from('ordens_servico')
      .select(`
        id, numero_os, cliente_id, finalizada_em, modelo, numero_serie,
        ${temEntrega ? 'equipamento_entregue_em,' : ''}
        ${temEquipamento ? 'equipamento_id,' : ''}
        clientes:cliente_id ( nome, whatsapp ),
        categorias:categoria_id ( nome ),
        marcas:marca_id ( nome )
      `)
      .eq('status', 'FINALIZADA')
      .eq('unidade_id', auth.unidadeId)
      .gte('finalizada_em', desde.toISOString())
      .order('finalizada_em', { ascending: false })

    if (error) throw error

    const hoje = inicioDoDia(new Date())
    const limite = new Date(hoje)
    limite.setDate(limite.getDate() + JANELA_DIAS)
    const vistos = new Set<string>()
    const itens = []

    for (const ordem of (data ?? []) as OrdemPreventiva[]) {
      const categoria = nomeRelacao(ordem.categorias)
      const regra = regraPreventiva(categoria)
      const baseIso = ordem.equipamento_entregue_em || ordem.finalizada_em
      if (!regra || !baseIso) continue
      const chave = ordem.equipamento_id
        ? `eq:${ordem.equipamento_id}`
        : [ordem.cliente_id ?? 0, categoria, ordem.numero_serie ?? '', ordem.modelo ?? ''].join('|')
      if (vistos.has(chave)) continue
      vistos.add(chave)
      const vencimento = somarMeses(baseIso, regra.meses)
      if (!vencimento || inicioDoDia(vencimento) > limite) continue

      const cliente = primeiraRelacao(ordem.clientes)
      const equipamento = [categoria, nomeRelacao(ordem.marcas), ordem.modelo].filter(Boolean).join(' / ')
      const quando = new Date(baseIso).toLocaleDateString('pt-BR')
      const whatsapp = linkWhatsApp(cliente?.whatsapp)
      const texto = mensagemPreventiva(cliente?.nome, equipamento, quando)

      itens.push({
        id: ordem.id,
        numeroOs: ordem.numero_os,
        tipo: regra.tipo,
        rotulo: regra.rotulo,
        cliente: cliente?.nome ?? 'Cliente',
        whatsapp: cliente?.whatsapp ?? '',
        equipamento,
        atendidoEm: baseIso,
        avisarEm: inicioDoDia(vencimento).toISOString(),
        agora: inicioDoDia(vencimento) <= hoje,
        linkWhatsapp: whatsapp ? `${whatsapp}?text=${encodeURIComponent(texto)}` : '',
      })
    }

    itens.sort((a, b) => new Date(a.avisarEm).getTime() - new Date(b.avisarEm).getTime())
    return NextResponse.json({ data: itens })
  } catch (error) {
    console.error('Erro ao montar preventivas:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao carregar as preventivas.' },
      { status: 500 }
    )
  }
}

function colunaExiste(supabase: { from: (tabela: string) => { select: (coluna: string) => { limit: (n: number) => PromiseLike<{ error: unknown }> } } }, coluna: string) {
  return supabase.from('ordens_servico').select(coluna).limit(0).then(({ error }) => !error)
}

function primeiraRelacao(relacao?: Relacao) {
  return Array.isArray(relacao) ? relacao[0] : relacao
}

function nomeRelacao(relacao?: Relacao) {
  return primeiraRelacao(relacao)?.nome ?? ''
}

function inicioDoDia(data: Date) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate())
}
