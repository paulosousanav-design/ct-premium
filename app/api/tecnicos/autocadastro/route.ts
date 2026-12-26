import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import {
  armadilhaPreenchida,
  conferirDesafioAutocadastro,
  criarDesafioAutocadastro,
  lerDadosAutocadastro,
  soDigitos,
  validarAutocadastro,
} from '@/lib/autocadastro-protecao'
import { limitarChavePublica, limitarRotaPublica } from '@/lib/rate-limit'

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
  coluna: string
) {
  const { error } = await supabase.from('parceiros').select(coluna).limit(0)
  return !error
}

export async function GET(request: NextRequest) {
  const bloqueio = await limitarRotaPublica(request, 'autocadastro-desafio', 20, 3600)
  if (bloqueio) return bloqueio
  return NextResponse.json(
    { desafio: criarDesafioAutocadastro() },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}

export async function POST(request: NextRequest) {
  try {
    const bloqueio = await limitarRotaPublica(request, 'autocadastro-tecnico', 3, 3600)
    if (bloqueio) return bloqueio
    const dadosBrutos = await lerCorpoAutocadastro(request)
    const dados = lerDadosAutocadastro(dadosBrutos.body, dadosBrutos.especialidades)

    if (armadilhaPreenchida(dados.armadilha)) {
      return respostaSucesso(dadosBrutos.redirectHtml, request, [], new Date().toISOString())
    }

    if (!conferirDesafioAutocadastro(dados.desafio)) {
      return NextResponse.json(
        { error: 'Atualize a página e envie o cadastro novamente.' },
        { status: 400 }
      )
    }

    const erroValidacao = validarAutocadastro(dados)
    if (erroValidacao) {
      return NextResponse.json({ error: erroValidacao }, { status: 400 })
    }

    const whatsappDigitos = soDigitos(dados.whatsapp)
    const bloqueioWhatsapp = await limitarChavePublica(
      `autocadastro-whatsapp:${createHash('sha256').update(whatsappDigitos).digest('hex')}`,
      2,
      86400
    )
    if (bloqueioWhatsapp) return bloqueioWhatsapp

    const supabase = getSupabaseAdmin()
    if (await whatsappJaCadastrado(supabase, whatsappDigitos)) {
      return NextResponse.json(
        { error: 'Este WhatsApp já tem cadastro em análise ou ativo.' },
        { status: 409 }
      )
    }

    const { data: organizacao, error: organizacaoError } = await supabase
      .from('saas_organizacoes')
      .select('id')
      .eq('slug', 'grupo-interno')
      .maybeSingle()
    if (organizacaoError) throw organizacaoError
    if (!organizacao?.id) throw new Error('Organização interna não localizada para receber o cadastro.')

    const avisos: string[] = []
    const payload: Record<string, unknown> = {
      organizacao_id: organizacao.id,
      responsavel: dados.nome,
      razao_social: dados.empresa || dados.nome,
      nome_fantasia: dados.empresa || dados.nome,
      cnpj: dados.cpfCnpj || null,
      whatsapp: dados.whatsapp,
      email: dados.email || null,
      cep: dados.cep || null,
      logradouro: dados.logradouro || null,
      numero: dados.referencia ? `${dados.numero} - Ref: ${dados.referencia}` : dados.numero || null,
      bairro: dados.bairro || null,
      cidade: dados.cidade || null,
      estado: dados.estado || null,
      status: 'PENDENTE',
    }

    if (dados.chavePix) {
      const colunaPixExiste = await colunaExiste(supabase, 'chave_pix')
      if (colunaPixExiste) payload.chave_pix = dados.chavePix
      else avisos.push("Chave PIX nao salva: falta a coluna 'chave_pix' no Supabase.")
    }

    if (dados.experiencia) {
      const colunaObservacoesExiste = await colunaExiste(supabase, 'observacoes')
      if (colunaObservacoesExiste) payload.observacoes = dados.experiencia
      else avisos.push("Experiencia nao salva: falta a coluna 'observacoes' no Supabase.")
    }

    if (dados.especialidades.length > 0) {
      const colunaEspecialidadesExiste = await colunaExiste(supabase, 'especialidades')
      if (colunaEspecialidadesExiste) payload.especialidades = dados.especialidades
      else avisos.push("Especialidades nao salvas: falta a coluna 'especialidades' no Supabase.")
    }

    const colunaTipoVinculoExiste = await colunaExiste(supabase, 'tipo_vinculo')
    if (colunaTipoVinculoExiste) payload.tipo_vinculo = 'TERCEIRIZADO'
    else avisos.push("Tipo de vinculo nao salvo: falta a coluna 'tipo_vinculo' no Supabase.")

    const { data: criado, error } = await supabase.from('parceiros').insert(payload).select('created_at').maybeSingle()
    if (error) throw error

    return respostaSucesso(dadosBrutos.redirectHtml, request, avisos, criado?.created_at ?? new Date().toISOString())
  } catch (error) {
    console.error('Erro no auto cadastro do tecnico:', error)
    return NextResponse.json(
      { error: formatarErro(error, 'Erro ao enviar cadastro.') },
      { status: 500 }
    )
  }
}

async function whatsappJaCadastrado(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  whatsappDigitos: string
) {
  const { data, error } = await supabase
    .from('parceiros')
    .select('whatsapp, status')
    .ilike('whatsapp', `%${whatsappDigitos.slice(-8)}%`)
    .limit(20)
  if (error) throw error
  return (data ?? []).some((item) => {
    const status = String(item.status ?? 'PENDENTE').toUpperCase()
    return soDigitos(String(item.whatsapp ?? '')) === whatsappDigitos && status !== 'REPROVADO'
  })
}

function respostaSucesso(redirectHtml: boolean, request: NextRequest, avisos: string[], cadastradoEm: string) {
  if (redirectHtml) {
    const destino = new URL('/cadastro-tecnico?sucesso=1', request.url)
    destino.searchParams.set('em', cadastradoEm)
    return NextResponse.redirect(destino, { status: 303 })
  }
  return NextResponse.json({ ok: true, avisos, cadastradoEm })
}

async function lerCorpoAutocadastro(request: NextRequest) {
  const contentType = request.headers.get('content-type') ?? ''
  const accept = request.headers.get('accept') ?? ''

  if (contentType.includes('application/json')) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const especialidades = Array.isArray(body.especialidades)
      ? body.especialidades.map(String).filter(Boolean)
      : []

    return { body, especialidades, redirectHtml: false }
  }

  const formData = await request.formData()
  const body = Object.fromEntries(formData.entries()) as Record<string, unknown>
  const especialidades = formData.getAll('especialidades').map(String).filter(Boolean)

  return {
    body,
    especialidades,
    redirectHtml: accept.includes('text/html'),
  }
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
