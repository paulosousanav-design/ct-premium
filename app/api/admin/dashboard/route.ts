import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminEscopoGerencial } from '@/lib/admin-unidade'
import { AVISO_GARANTIA_REVISAO, destinoStatusGarantia, ordemEmGarantia } from '@/lib/os-garantia'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const STATUS_EXIGEM_TECNICO = new Set([
  'AGUARDANDO_COLETA', 'EM_ATENDIMENTO', 'AGUARDANDO_REVISAO', 'AGUARDANDO_APROVACAO',
  'AGUARDANDO_PECA', 'PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA',
])

function resumirOsRecente(item: {
  id: number
  numero_os: string | null
  status: string | null
  prioridade: string | null
  created_at: string
  clientes?: { nome?: string | null; cidade?: string | null } | { nome?: string | null; cidade?: string | null }[] | null
}) {
  const cliente = Array.isArray(item.clientes) ? item.clientes[0] : item.clientes
  return {
    id: item.id,
    numero_os: item.numero_os,
    status: item.status,
    prioridade: item.prioridade,
    created_at: item.created_at,
    cliente_nome: cliente?.nome?.trim() || null,
    cliente_cidade: cliente?.cidade?.trim() || null,
  }
}

function db() {
  if (!supabaseUrl || !serviceRoleKey) throw new Error('Configuracao do Supabase ausente no servidor.')
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

function escopo<T>(query: T, unidadeId: number | null, permitidas: number[]) {
  const builder = query as T & { eq: (column: string, value: unknown) => T; in: (column: string, values: number[]) => T }
  return unidadeId ? builder.eq('unidade_id', unidadeId) : builder.in('unidade_id', permitidas)
}

function filtros<T>(query: T, origem: string, garantidorId: number) {
  const builder = query as T & { eq: (column: string, value: unknown) => T; or: (value: string) => T }
  let result = query
  if (origem === 'CLIENTE') result = builder.or('garantia.is.false,garantia.is.null')
  if (origem === 'GARANTIDOR') result = (result as typeof builder).eq('garantia', true)
  if (garantidorId) result = (result as typeof builder).eq('garantidor_id', garantidorId)
  return result
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminEscopoGerencial(request, 'dashboard')
    if (!auth.ok) return auth.response
    const supabase = db()
    const origem = String(request.nextUrl.searchParams.get('origem') ?? 'TODOS').toUpperCase()
    const garantidorId = Number(request.nextUrl.searchParams.get('garantidor') ?? 0) || 0
    const limite = new Date()
    limite.setDate(limite.getDate() - 3)

    let resumoQuery = supabase.from('ordens_servico').select('cliente_id, parceiro_id').limit(5000)
    resumoQuery = escopo(resumoQuery, auth.unidadeId, auth.unidadesPermitidas)
    let semTecnicoQuery = supabase.from('ordens_servico').select('*', { count: 'exact', head: true })
      .is('parceiro_id', null).lte('created_at', limite.toISOString())
      .not('status', 'in', '("FINALIZADA","CANCELADA","ENCERRADA_SEM_REPARO")')
    semTecnicoQuery = filtros(semTecnicoQuery, origem, garantidorId)
    semTecnicoQuery = escopo(semTecnicoQuery, auth.unidadeId, auth.unidadesPermitidas)
    let pendentesQuery = supabase.from('ordens_servico').select('*', { count: 'exact', head: true }).eq('status', 'AGUARDANDO_APROVACAO')
    pendentesQuery = filtros(pendentesQuery, origem, garantidorId)
    pendentesQuery = escopo(pendentesQuery, auth.unidadeId, auth.unidadesPermitidas)
    let criticasQuery = supabase.from('ordens_servico').select('*', { count: 'exact', head: true }).eq('status', 'CRITICA')
    criticasQuery = filtros(criticasQuery, origem, garantidorId)
    criticasQuery = escopo(criticasQuery, auth.unidadeId, auth.unidadesPermitidas)
    const camposOsRecente = 'id, numero_os, status, prioridade, created_at, clientes:cliente_id(nome, cidade)'
    let criticasRecentesQuery = supabase.from('ordens_servico').select(camposOsRecente)
      .eq('status', 'CRITICA').order('created_at', { ascending: false }).limit(8)
    criticasRecentesQuery = filtros(criticasRecentesQuery, origem, garantidorId)
    criticasRecentesQuery = escopo(criticasRecentesQuery, auth.unidadeId, auth.unidadesPermitidas)
    let ultimasQuery = supabase.from('ordens_servico').select(camposOsRecente)
      .order('created_at', { ascending: false }).limit(8)
    ultimasQuery = filtros(ultimasQuery, origem, garantidorId)
    ultimasQuery = escopo(ultimasQuery, auth.unidadeId, auth.unidadesPermitidas)
    let volumeQuery = supabase.from('ordens_servico').select('id, created_at').order('created_at', { ascending: false }).limit(500)
    volumeQuery = filtros(volumeQuery, origem, garantidorId)
    volumeQuery = escopo(volumeQuery, auth.unidadeId, auth.unidadesPermitidas)

    const [resumo, notificacoes, semTecnico, pendentes, criticas, criticasRecentes, ultimas, volume, historico, garantidores] = await Promise.all([
      resumoQuery,
      supabase.from('notificacoes').select('*', { count: 'exact', head: true }),
      semTecnicoQuery,
      pendentesQuery,
      criticasQuery,
      criticasRecentesQuery,
      ultimasQuery,
      volumeQuery,
      supabase.from('os_historico').select('id, os_id, acao, status_anterior, status_novo, prioridade_anterior, prioridade_nova, descricao, responsavel, criado_em')
        .order('criado_em', { ascending: false }).limit(100),
      supabase.from('garantidores').select('id, nome').order('nome'),
    ])
    for (const resultado of [resumo, notificacoes, semTecnico, pendentes, criticas, criticasRecentes, ultimas, volume, historico, garantidores]) {
      if (resultado.error) throw resultado.error
    }
    const idsEscopo = new Set((volume.data ?? []).map((item) => Number(item.id)))
    const osDestacadas = [...(criticasRecentes.data ?? []), ...(ultimas.data ?? [])]
      .filter((item, index, itens) => itens.findIndex((candidato) => candidato.id === item.id) === index)
      .slice(0, 8)
      .map(resumirOsRecente)
    return NextResponse.json({
      resumoEscopo: {
        clientes: new Set((resumo.data ?? []).map((item) => Number(item.cliente_id)).filter(Boolean)).size,
        tecnicos: new Set((resumo.data ?? []).map((item) => Number(item.parceiro_id)).filter(Boolean)).size,
      },
      notificacoes: notificacoes.count ?? 0,
      osSemTecnico3Dias: semTecnico.count ?? 0,
      orcamentosPendentes: pendentes.count ?? 0,
      criticas: criticas.count ?? 0,
      ultimasOs: osDestacadas,
      volume: volume.data ?? [],
      historico: (historico.data ?? []).filter((item) => item.os_id && idsEscopo.has(Number(item.os_id))).slice(0, 6),
      garantidores: garantidores.data ?? [],
    })
  } catch (error) {
    return respostaErro(error, 'Erro ao carregar o dashboard.')
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdminEscopoGerencial(request, 'dashboard')
    if (!auth.ok) return auth.response
    const body = await request.json().catch(() => null)
    const id = Number(body?.id)
    const statusNovo = String(body?.status ?? '').trim().toUpperCase()
    if (!id || !statusNovo) return NextResponse.json({ error: 'OS ou status invalido.' }, { status: 400 })
    const supabase = db()
    let ordemQuery = supabase.from('ordens_servico').select('id, numero_os, status, prioridade, unidade_id, parceiro_id, tecnico_avulso_nome, garantia, garantidor_id').eq('id', id)
    ordemQuery = escopo(ordemQuery, auth.unidadeId, auth.unidadesPermitidas)
    const { data: ordem, error } = await ordemQuery.maybeSingle()
    if (error) throw error
    if (!ordem) return NextResponse.json({ error: 'OS nao encontrada no escopo autorizado.' }, { status: 404 })
    if (
      STATUS_EXIGEM_TECNICO.has(statusNovo) &&
      !ordem.parceiro_id && !String(ordem.tecnico_avulso_nome ?? '').trim()
    ) {
      return NextResponse.json(
        { error: 'Selecione um tecnico antes de iniciar o tratamento da OS.' },
        { status: 400 }
      )
    }
    const statusAnterior = String(ordem.status ?? 'NOVA')
    const garantia = ordemEmGarantia({
      garantia: (ordem as { garantia?: boolean | null }).garantia,
      garantidorId: (ordem as { garantidor_id?: number | null }).garantidor_id,
    })
    const statusAplicado = destinoStatusGarantia(statusNovo, garantia)
    const avisoGarantia = statusNovo === 'AGUARDANDO_APROVACAO' && statusAplicado === 'AGUARDANDO_REVISAO'
      ? AVISO_GARANTIA_REVISAO
      : ''
    if (statusAnterior === statusAplicado) return NextResponse.json({ ok: true, aviso: avisoGarantia || undefined })
    const update: Record<string, unknown> = { status: statusAplicado }
    if (statusAplicado === 'PRONTO_AGUARDANDO_ENTREGA') {
      update.orcamento_status = 'APROVADO'
      update.orcamento_resposta_em = new Date().toISOString()
    }
    const { error: updateError } = await supabase.from('ordens_servico').update(update).eq('id', id).eq('unidade_id', ordem.unidade_id)
    if (updateError) throw updateError
    const prioridade = String(ordem.prioridade ?? 'NORMAL')
    const { error: historicoError } = await supabase.from('os_historico').insert({
      os_id: id, acao: 'ALTERACAO_STATUS', status_anterior: statusAnterior, status_novo: statusAplicado,
      prioridade_anterior: prioridade, prioridade_nova: prioridade,
      descricao: avisoGarantia || `Status alterado de ${statusAnterior} para ${statusAplicado}${statusAplicado === 'PRONTO_AGUARDANDO_ENTREGA' ? '. Orcamento aprovado automaticamente.' : ''}`,
      responsavel: `${auth.nome} (${auth.email})`,
    })
    if (historicoError) throw historicoError
    return NextResponse.json({ ok: true, aviso: avisoGarantia || undefined, status: statusAplicado })
  } catch (error) {
    return respostaErro(error, 'Erro ao atualizar o status da OS.')
  }
}

function respostaErro(error: unknown, fallback: string) {
  console.error(fallback, error)
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status: 500 })
}
