import { lerSessaoTecnico, tecnicoSessionCookie } from '@/lib/tecnico-auth'
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function getSupabaseAdmin() {
  if (!supabaseUrl || !serviceRoleKey) throw new Error('Configuracao do Supabase ausente no servidor.')
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const osId = Number(body?.osId)
    const tecnicoId = Number(body?.tecnicoId) || getTecnicoId(request)
    const imagem = String(body?.imagem ?? '')

    if (!osId || !tecnicoId) {
      return NextResponse.json({ error: 'Informe OS e tecnico autenticado.' }, { status: 400 })
    }

    const buffer = lerPng(imagem)
    if (!buffer) {
      return NextResponse.json({ error: 'A assinatura precisa ser um desenho válido.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { error: colunaError } = await supabase.from('ordens_servico').select('assinatura_cliente_url').limit(0)
    if (colunaError) {
      return NextResponse.json(
        { error: 'Execute o arquivo supabase-add-assinatura-cliente.sql no Supabase.' },
        { status: 503 }
      )
    }

    const { data: osAtual, error: osError } = await supabase
      .from('ordens_servico')
      .select('id, parceiro_id')
      .eq('id', osId)
      .eq('parceiro_id', tecnicoId)
      .maybeSingle()

    if (osError) throw osError
    if (!osAtual) return NextResponse.json({ error: 'OS nao localizada para este tecnico.' }, { status: 404 })

    const caminho = `${osId}/assinatura-cliente.png`
    const { error: uploadError } = await supabase.storage.from('os-fotos').upload(caminho, buffer, {
      contentType: 'image/png',
      upsert: true,
    })
    if (uploadError) throw uploadError

    const { data: urlData } = supabase.storage.from('os-fotos').getPublicUrl(caminho)
    const assinadaEm = new Date().toISOString()
    const url = `${urlData.publicUrl}?v=${Date.now()}`
    const { error: updateError } = await supabase
      .from('ordens_servico')
      .update({ assinatura_cliente_url: url, assinatura_cliente_em: assinadaEm })
      .eq('id', osId)
      .eq('parceiro_id', tecnicoId)

    if (updateError) throw updateError

    await supabase.from('os_historico').insert({
      os_id: osId,
      acao: 'ASSINATURA_CLIENTE',
      descricao: 'Cliente assinou no celular do tecnico.',
      responsavel: `Tecnico #${tecnicoId}`,
    })

    return NextResponse.json({ ok: true, url, assinadaEm })
  } catch (error) {
    console.error('Erro ao salvar assinatura do cliente:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao salvar a assinatura.' },
      { status: 500 }
    )
  }
}

function lerPng(imagem: string) {
  const match = imagem.match(/^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/)
  if (!match) return null
  const buffer = Buffer.from(match[1], 'base64')
  if (buffer.length < 80 || buffer.length > 1_500_000) return null
  return buffer
}

function getTecnicoId(request: NextRequest) {
  const tecnicoQuery = Number(new URL(request.url).searchParams.get('tecnico'))
  if (tecnicoQuery) return tecnicoQuery
  return lerSessaoTecnico(request.cookies.get(tecnicoSessionCookie)?.value) ?? 0
}
