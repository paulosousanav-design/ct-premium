import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminUnidade } from '@/lib/admin-unidade'
import { montarTecnicoEtiqueta } from '@/lib/etiqueta-transporte'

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
    const auth = await requireAdminUnidade(request, 'os')
    if (!auth.ok) return auth.response
    if (!auth.organizacaoId) {
      return NextResponse.json({ error: 'A organização deste acesso não foi localizada.' }, { status: 403 })
    }

    const osId = Number(request.nextUrl.searchParams.get('osId'))
    if (!osId) {
      return NextResponse.json({ error: 'Informe a OS.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    if (!await colunaExiste(supabase, 'ordens_servico', 'organizacao_id')) {
      return NextResponse.json(
        { error: 'Execute o arquivo supabase-isolamento-ordens-organizacao.sql antes de gerar a etiqueta.' },
        { status: 503 }
      )
    }

    const temUnidade = await colunaExiste(supabase, 'ordens_servico', 'unidade_id')
    const { data, error } = await supabase
      .from('ordens_servico')
      .select(`
        id,
        numero_os,
        modelo,
        numero_serie,
        cliente_id,
        categoria_id,
        marca_id,
        parceiro_id${temUnidade ? ', unidade_id' : ''}
      `)
      .eq('id', osId)
      .eq('organizacao_id', auth.organizacaoId)
      .maybeSingle()

    if (error) throw error
    if (!data) {
      return NextResponse.json({ error: 'OS não encontrada.' }, { status: 404 })
    }

    const ordem = data as unknown as {
      id: number
      numero_os: string | null
      modelo: string | null
      numero_serie: string | null
      cliente_id: number | null
      categoria_id: number | null
      marca_id: number | null
      parceiro_id: number | null
      unidade_id?: number | null
    }

    if (temUnidade && Number(ordem.unidade_id) !== auth.unidadeId) {
      return NextResponse.json({ error: 'OS não encontrada nesta unidade.' }, { status: 404 })
    }

    if (!ordem.parceiro_id) {
      return NextResponse.json(
        { error: 'A OS precisa de um técnico parceiro para gerar a etiqueta de transporte.' },
        { status: 400 }
      )
    }

    const [{ data: tecnico, error: tecnicoError }, cliente, categoria, marca] = await Promise.all([
      supabase
        .from('parceiros')
        .select('id, responsavel, nome_fantasia, razao_social, whatsapp, cep, logradouro, numero, bairro, cidade, estado')
        .eq('id', ordem.parceiro_id)
        .eq('organizacao_id', auth.organizacaoId)
        .maybeSingle(),
      carregarNome(supabase, 'clientes', ordem.cliente_id, auth.organizacaoId),
      carregarNome(supabase, 'categorias', ordem.categoria_id),
      carregarNome(supabase, 'marcas', ordem.marca_id),
    ])

    if (tecnicoError) throw tecnicoError
    if (!tecnico) {
      return NextResponse.json({ error: 'Técnico parceiro da OS não foi localizado.' }, { status: 404 })
    }

    return NextResponse.json({
      data: {
        numeroOs: ordem.numero_os ?? String(ordem.id),
        cliente: cliente || '-',
        equipamento: [categoria, marca, ordem.modelo].filter(Boolean).join(' / ') || '-',
        numeroSerie: ordem.numero_serie ?? '',
        tecnico: montarTecnicoEtiqueta(tecnico),
      },
    })
  } catch (error) {
    console.error('Erro ao montar etiqueta de transporte:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao montar a etiqueta de transporte.' },
      { status: 500 }
    )
  }
}

async function carregarNome(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  tabela: 'clientes' | 'categorias' | 'marcas',
  id: number | null,
  organizacaoId?: number
) {
  if (!id) return ''
  let query = supabase.from(tabela).select('nome').eq('id', id)
  if (tabela === 'clientes' && organizacaoId) query = query.eq('organizacao_id', organizacaoId)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return String((data as { nome?: string | null } | null)?.nome ?? '').trim()
}
