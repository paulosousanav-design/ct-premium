import { lerSessaoTecnico, tecnicoSessionCookie } from '@/lib/tecnico-auth'
import { requireAdminUser } from '@/lib/admin-auth'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function getSupabaseAdmin() {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuracao do Supabase ausente no servidor.')
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

async function colunaExiste(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  tabela: string,
  coluna: string
) {
  const { error } = await supabase.from(tabela).select(coluna).limit(0)
  return !error
}

export async function GET(request: NextRequest) {
  try {
    const tecnicoId = getTecnicoId(request)
    const osId = Number(request.nextUrl.searchParams.get('osId'))

    if (!tecnicoId) {
      return NextResponse.json({ error: 'Acesso do tecnico nao autenticado.' }, { status: 401 })
    }

    const supabase = getSupabaseAdmin()
    const colunasOrcamentoTecnicoExistem = await colunaExiste(supabase, 'ordens_servico', 'tecnico_total')
    const colunaPagamentoTecnicoExiste = await colunaExiste(supabase, 'ordens_servico', 'tecnico_status_pagamento')
    const colunaAgendamentoTecnicoExiste = await colunaExiste(supabase, 'ordens_servico', 'tecnico_agendado_para')
    const colunaAssinaturaClienteExiste = await colunaExiste(supabase, 'ordens_servico', 'assinatura_cliente_url')
    const colunaOrigemOsExiste = await colunaExiste(supabase, 'ordens_servico', 'origem_os')
    const selectOrcamentoTecnico = colunasOrcamentoTecnicoExistem
      ? `
        tecnico_valor_mao_obra,
        tecnico_total,`
      : ''
    const selectPagamentoTecnico = colunaPagamentoTecnicoExiste
      ? `
        tecnico_status_pagamento,
        tecnico_pago_em,`
      : ''
    const selectAgendamentoTecnico = colunaAgendamentoTecnicoExiste ? 'tecnico_agendado_para,' : ''
    const selectAssinaturaCliente = colunaAssinaturaClienteExiste ? 'assinatura_cliente_url, assinatura_cliente_em,' : ''
    const selectOrigemOs = colunaOrigemOsExiste ? 'origem_os,' : ''

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseLoose = supabase as any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = supabaseLoose
      .from('ordens_servico')
      .select(`
        id,
        numero_os,
        created_at,
        status,
        prioridade,
        garantia,
        ${selectOrigemOs}
        referencia_garantidor,
        ${selectAssinaturaCliente}
        data_compra,
        numero_nf,
        local_compra,
        modelo,
        numero_serie,
        defeito,
        diagnostico_tecnico,
        servico_executado,
        pecas_utilizadas,
        ${selectAgendamentoTecnico}
        ${selectOrcamentoTecnico}
        ${selectPagamentoTecnico}
        status_financeiro,
        observacao_tecnica,
        orcamento_status,
        parceiro_id,
        clientes:cliente_id (
          nome,
          cpf_cnpj,
          whatsapp,
          cep,
          logradouro,
          numero,
          bairro,
          cidade,
          estado
        ),
        parceiros:parceiro_id (
          responsavel,
          nome_fantasia,
          razao_social
        ),
        categorias:categoria_id ( nome ),
        marcas:marca_id ( nome ),
        garantidores:garantidor_id ( nome )
      `)
      .eq('parceiro_id', tecnicoId)
      .order('created_at', { ascending: false })

    if (osId) query = query.eq('id', osId)

    const { data, error } = await query
    if (error) throw error

    const osPagasPorDocumento = await carregarOsPagasPorDocumento(supabase, tecnicoId)
    const ordensData = (data ?? []) as unknown as Record<string, unknown>[]
    const ordensNormalizadas = ordensData
      .map(ocultarValoresDasPecas)
      .map((ordem) => normalizarPagamentoTecnico(ordem, osPagasPorDocumento))

    if (osId) {
      const item = ordensNormalizadas[0] ?? null
      if (!item) return NextResponse.json({ error: 'OS nao localizada para este tecnico.' }, { status: 404 })

      const { data: fotos, error: fotosError } = await supabase
        .from('os_fotos')
        .select('id, nome_arquivo, url, criado_em')
        .eq('os_id', osId)
        .order('criado_em', { ascending: false })

      if (fotosError) throw fotosError

      return NextResponse.json({
        data: {
          ...item,
          fotos: fotos ?? [],
          fotos_count: fotos?.length ?? 0,
        },
      })
    }

    const selectResumoTecnico = [
      colunasOrcamentoTecnicoExistem ? 'tecnico_valor_mao_obra, tecnico_total' : '',
      colunaPagamentoTecnicoExiste ? 'tecnico_status_pagamento' : '',
    ].filter(Boolean).join(', ')
    const { data: resumoData, error: resumoError } = await supabase
      .from('ordens_servico')
      .select(`id, status, status_financeiro${selectResumoTecnico ? `, ${selectResumoTecnico}` : ''}`)
      .eq('parceiro_id', tecnicoId)

    if (resumoError) throw resumoError

    const resumoRows = (resumoData ?? []) as unknown as Record<string, unknown>[]
    const resumoItens = resumoRows
      .map((ordem) => normalizarPagamentoTecnico(ordem, osPagasPorDocumento)) as Parameters<typeof calcularResumo>[0]
    const resumo = calcularResumo(resumoItens)

    return NextResponse.json({ data: ordensNormalizadas, resumo })
  } catch (error) {
    console.error('Erro no painel do tecnico:', error)
    return NextResponse.json(
      { error: formatarErro(error, 'Erro ao carregar OS do tecnico.') },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const admin = await requireAdminUser(request)
    const nomeAdmin = admin.ok ? `${admin.nome} (${admin.email})` : ''
    const tecnicoId = Number(body?.tecnicoId) || getTecnicoId(request)
    const osId = Number(body?.osId)
    const tipo = String(body?.tipo ?? 'ATENDIMENTO').trim().toUpperCase()
    const status = String(body?.status ?? 'EM_ATENDIMENTO').trim().toUpperCase()

    if (!tecnicoId || !osId) {
      return NextResponse.json({ error: 'Informe OS e tecnico autenticado.' }, { status: 400 })
    }

    if (!['AGUARDANDO_COLETA', 'EM_ATENDIMENTO', 'AGUARDANDO_REVISAO', 'AGUARDANDO_PECA', 'PRONTO_AGUARDANDO_ENTREGA', 'CRITICA'].includes(status)) {
      return NextResponse.json({ error: 'Status invalido para atendimento tecnico.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    if (tipo === 'AGENDAMENTO') {
      const colunaAgendamentoTecnicoExiste = await colunaExiste(supabase, 'ordens_servico', 'tecnico_agendado_para')
      if (!colunaAgendamentoTecnicoExiste) {
        return NextResponse.json({ error: 'Rode o SQL de agendamento tecnico antes de salvar no sistema.' }, { status: 400 })
      }

      const dataAgenda = new Date(String(body?.dataHora ?? ''))
      if (!Number.isFinite(dataAgenda.getTime())) {
        return NextResponse.json({ error: 'Informe uma data e hora validas para o agendamento.' }, { status: 400 })
      }

      const { data: osAtual, error: osAtualError } = await supabase
        .from('ordens_servico')
        .select('id, numero_os, status, prioridade, parceiro_id')
        .eq('id', osId)
        .eq('parceiro_id', tecnicoId)
        .maybeSingle()

      if (osAtualError) throw osAtualError
      if (!osAtual) {
        return NextResponse.json({ error: 'OS nao localizada para este tecnico.' }, { status: 404 })
      }

      const { error: updateError } = await supabase
        .from('ordens_servico')
        .update({ tecnico_agendado_para: dataAgenda.toISOString() })
        .eq('id', osId)
        .eq('parceiro_id', tecnicoId)

      if (updateError) throw updateError

      const { data: tecnico } = await supabase
        .from('parceiros')
        .select('responsavel, nome_fantasia, razao_social')
        .eq('id', tecnicoId)
        .maybeSingle()

      const nomeTecnico =
        tecnico?.responsavel ?? tecnico?.nome_fantasia ?? tecnico?.razao_social ?? `Tecnico #${tecnicoId}`

      const { error: historicoError } = await supabase.from('os_historico').insert({
        os_id: osId,
        acao: 'AGENDAMENTO_TECNICO',
        status_anterior: osAtual.status,
        status_novo: osAtual.status,
        prioridade_anterior: osAtual.prioridade,
        prioridade_nova: osAtual.prioridade,
        descricao: `${osAtual.numero_os ?? `OS #${osId}`} agendada para ${dataAgenda.toLocaleString('pt-BR')}.${nomeAdmin ? ' Alterado pelo administrativo no portal do tecnico.' : ''}`,
        responsavel: nomeAdmin || nomeTecnico,
      })

      if (historicoError) throw historicoError

      return NextResponse.json({ ok: true, tecnico_agendado_para: dataAgenda.toISOString() })
    }

    const { data: osAtual, error: osAtualError } = await supabase
      .from('ordens_servico')
      .select('id, status, prioridade, parceiro_id, pecas_utilizadas')
      .eq('id', osId)
      .eq('parceiro_id', tecnicoId)
      .maybeSingle()

    if (osAtualError) throw osAtualError
    if (!osAtual) {
      return NextResponse.json({ error: 'OS nao localizada para este tecnico.' }, { status: 404 })
    }

    if (status === 'AGUARDANDO_REVISAO') {
      const { count: fotosCount, error: fotosCountError } = await supabase
        .from('os_fotos')
        .select('id', { count: 'exact', head: true })
        .eq('os_id', osId)

      if (fotosCountError) throw fotosCountError

      if ((fotosCount ?? 0) < 4) {
        return NextResponse.json(
          { error: 'Para enviar o orçamento ao admin, anexe no mínimo 4 fotos da OS.' },
          { status: 400 }
        )
      }
    }

    const updatePayload: Record<string, unknown> = {
      status,
      diagnostico_tecnico: String(body?.diagnosticoTecnico ?? '').trim() || null,
      servico_executado: String(body?.servicoExecutado ?? '').trim() || null,
      observacao_tecnica: String(body?.observacaoTecnica ?? '').trim() || null,
    }
    const pecasInformadas = String(body?.pecasUtilizadas ?? '').trim()
    const pecasAtuaisSemValores = removerValoresDoTextoDePecas(osAtual.pecas_utilizadas)
    if (pecasInformadas !== pecasAtuaisSemValores) {
      updatePayload.pecas_utilizadas = pecasInformadas || null
    }

    if (status === 'AGUARDANDO_REVISAO') updatePayload.orcamento_status = 'PENDENTE'
    if (status === 'PRONTO_AGUARDANDO_ENTREGA') {
      updatePayload.orcamento_status = 'APROVADO'
      updatePayload.orcamento_resposta_em = new Date().toISOString()
    }

    const { error: updateError } = await supabase
      .from('ordens_servico')
      .update(updatePayload)
      .eq('id', osId)
      .eq('parceiro_id', tecnicoId)

    if (updateError) throw updateError

    const { data: tecnico } = await supabase
      .from('parceiros')
      .select('responsavel, nome_fantasia, razao_social')
      .eq('id', tecnicoId)
      .maybeSingle()

    const nomeTecnico =
      tecnico?.responsavel ?? tecnico?.nome_fantasia ?? tecnico?.razao_social ?? `Tecnico #${tecnicoId}`

    const resumo = [
      `Status: ${osAtual.status ?? '-'} -> ${status}`,
      status === 'PRONTO_AGUARDANDO_ENTREGA' ? 'Orcamento aprovado automaticamente.' : '',
      status === 'AGUARDANDO_REVISAO' ? 'Orcamento enviado para revisao administrativa.' : '',
      String(body?.diagnosticoTecnico ?? '').trim() ? `Diagnostico: ${String(body.diagnosticoTecnico).trim()}` : '',
      String(body?.servicoExecutado ?? '').trim() ? `Servico: ${String(body.servicoExecutado).trim()}` : '',
      String(body?.pecasUtilizadas ?? '').trim() ? `Pecas: ${String(body.pecasUtilizadas).trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ')

    const { error: historicoError } = await supabase.from('os_historico').insert({
      os_id: osId,
      acao: status === 'AGUARDANDO_REVISAO' ? 'ORCAMENTO_ENVIADO_ADMIN' : 'ATENDIMENTO_TECNICO',
      status_anterior: osAtual.status,
      status_novo: status,
      prioridade_anterior: osAtual.prioridade,
      prioridade_nova: osAtual.prioridade,
      descricao: `${resumo}${nomeAdmin ? ' | Alterado pelo administrativo no portal do tecnico.' : ''}`,
      responsavel: nomeAdmin || nomeTecnico,
    })

    if (historicoError) throw historicoError

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Erro ao salvar atendimento do tecnico:', error)
    return NextResponse.json(
      { error: formatarErro(error, 'Erro ao salvar atendimento do tecnico.') },
      { status: 500 }
    )
  }
}

function toNumber(value: number | string | null | undefined) {
  return Number(value ?? 0)
}

function ocultarValoresDasPecas<T extends Record<string, unknown>>(ordem: T) {
  return {
    ...ordem,
    pecas_utilizadas: removerValoresDoTextoDePecas(ordem.pecas_utilizadas),
  }
}

function removerValoresDoTextoDePecas(value: unknown) {
  return String(value ?? '')
    .replace(/\(\s*(\d+(?:[.,]\d+)?)\s*x\s*R\$\s*[\d.]+(?:,\d{1,2})?\s*\)/gi, '($1x)')
    .replace(/\s*(?:[-–—]\s*)?R\$\s*[\d.]+(?:,\d{1,2})?/gi, '')
    .replace(/\(\s*(\d+(?:[.,]\d+)?)\s*x\s*\)/gi, '($1x)')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function normalizarPagamentoTecnico<T extends Record<string, unknown>>(ordem: T, osPagasPorDocumento: Set<number>) {
  if (ordem.tecnico_status_pagamento === 'RECEBIDO') return ordem

  const osId = Number(ordem.id)
  if (!osPagasPorDocumento.has(osId)) return ordem

  return {
    ...ordem,
    tecnico_status_pagamento: 'RECEBIDO',
  }
}

async function carregarOsPagasPorDocumento(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  tecnicoId: number
) {
  const ids = new Set<number>()
  const { data, error } = await supabase
    .from('tecnico_documentos')
    .select('id, os_id, status')
    .eq('parceiro_id', tecnicoId)
    .eq('status', 'PAGO')

  if (error) return ids

  const documentosIds: number[] = []
  for (const doc of data ?? []) {
    const documentoId = Number((doc as { id?: number }).id)
    if (documentoId) documentosIds.push(documentoId)
    const osId = Number((doc as { os_id?: number | null }).os_id)
    if (osId) ids.add(osId)
  }

  if (documentosIds.length > 0) {
    const { data: vinculos, error: vinculosError } = await supabase
      .from('tecnico_documentos_os')
      .select('os_id')
      .in('documento_id', documentosIds)

    if (!vinculosError) {
      for (const vinculo of vinculos ?? []) {
        const osId = Number((vinculo as { os_id?: number }).os_id)
        if (osId) ids.add(osId)
      }
    }
  }

  return ids
}

function getTecnicoId(request: NextRequest) {
  const tecnicoQuery = Number(request.nextUrl.searchParams.get('tecnico'))
  if (tecnicoQuery) return tecnicoQuery

  return lerSessaoTecnico(request.cookies.get(tecnicoSessionCookie)?.value) ?? 0
}

function calcularResumo(
  ordens: Array<{
    id: number
    status: string | null
    tecnico_valor_mao_obra?: number | string | null
    tecnico_total?: number | string | null
    tecnico_status_pagamento?: string | null
    status_financeiro?: string | null
  }>
) {
  const executados = ordens.filter((os) => ['PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA'].includes(String(os.status))).length
  const abertas = ordens.filter((os) => !['PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA', 'ENCERRADA_SEM_REPARO'].includes(String(os.status))).length
  const emRevisao = ordens.filter((os) => os.status === 'AGUARDANDO_REVISAO').length
  const recebido = ordens
    .filter(tecnicoRecebido)
    .reduce((acc, os) => acc + valorTotalTecnico(os), 0)
  const aReceber = ordens
    .filter((os) => !tecnicoRecebido(os))
    .reduce((acc, os) => acc + valorTotalTecnico(os), 0)
  const total = recebido + aReceber

  return {
    executados,
    abertas,
    emRevisao,
    recebido,
    aReceber,
    total,
  }
}

function valorTotalTecnico(os: { tecnico_valor_mao_obra?: number | string | null; tecnico_total?: number | string | null }) {
  if (os.tecnico_total !== undefined && os.tecnico_total !== null && String(os.tecnico_total) !== '') {
    return toNumber(os.tecnico_total)
  }
  return toNumber(os.tecnico_valor_mao_obra)
}

function tecnicoRecebido(os: { tecnico_status_pagamento?: string | null; status_financeiro?: string | null }) {
  if (typeof os.tecnico_status_pagamento === 'string') return os.tecnico_status_pagamento === 'RECEBIDO'
  return os.status_financeiro === 'RECEBIDO'
}

function formatarErro(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message

  if (typeof error === 'object' && error !== null) {
    const obj = error as Record<string, unknown>
    const possiveis = [obj.message, obj.details, obj.hint, obj.code]
      .filter(Boolean)
      .map(String)

    if (possiveis.length > 0) return possiveis.join(' | ')
  }

  return fallback
}
