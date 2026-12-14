import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminUnidade } from '@/lib/admin-unidade'
import { pemDoPfx } from '@/lib/dfe-certificado'
import { descriptografarSegredo } from '@/lib/google-drive'
import { assinarDps } from '@/lib/nfse-assinatura'
import {
  ALIQUOTA_NOTA_PADRAO,
  acharMunicipio,
  ehEmpresaSmart,
  INSCRICAO_MUNICIPAL_SMART,
  montarDps,
  somenteDigitos,
  validarPedidoNfse,
  type CodigoNfse,
} from '@/lib/nfse-dps'
import { enviarDps, lerRespostaNfse } from '@/lib/nfse-envio'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function banco() {
  if (!supabaseUrl || !serviceRoleKey) throw new Error('Configuracao do Supabase ausente no servidor.')
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminUnidade(request, 'financeiro')
    if (!auth.ok) return auth.response
    const supabase = banco()
    if (!(await tabelaPronta(supabase))) {
      return NextResponse.json({ error: 'Execute o arquivo supabase-add-nfse.sql no Supabase.' }, { status: 503 })
    }
    const unidade = await carregarUnidade(supabase, auth.unidadeId)
    const { data: configuracao } = await supabase.from('nfse_configuracoes').select('inscricao_municipal, aliquota_nota, ambiente, proximo_numero, ativa').eq('unidade_id', auth.unidadeId).maybeSingle()
    const { data: certificado } = await supabase.from('dfe_configuracoes').select('id').eq('unidade_id', auth.unidadeId).maybeSingle()
    const busca = request.nextUrl.searchParams.get('busca')?.trim() ?? ''
    const clientes = busca.length >= 2 ? await buscarClientes(supabase, auth.organizacaoId, busca) : []
    const { data: notas } = await supabase.from('nfse_emissoes').select('id, codigo_servico, descricao, valor, aliquota_nota, ambiente, status, chave_acesso, mensagem, criado_em, clientes:cliente_id(nome)').eq('unidade_id', auth.unidadeId).order('criado_em', { ascending: false }).limit(20)
    return NextResponse.json({
      unidade,
      smart: ehEmpresaSmart(unidade.nome_fantasia, unidade.razao_social),
      certificado: Boolean(certificado),
      configuracao,
      clientes,
      notas: notas ?? [],
    })
  } catch (error) {
    console.error('Erro ao carregar NFS-e:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Erro ao carregar a NFS-e.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminUnidade(request, 'financeiro')
    if (!auth.ok) return auth.response
    const supabase = banco()
    if (!(await tabelaPronta(supabase))) {
      return NextResponse.json({ error: 'Execute o arquivo supabase-add-nfse.sql no Supabase.' }, { status: 503 })
    }
    const body = await request.json().catch(() => null)
    const acao = String(body?.acao ?? '')
    if (acao === 'ativar') return ativar(supabase, auth.unidadeId)
    if (acao === 'ambiente') return alterarAmbiente(supabase, auth.unidadeId, Number(body?.ambiente))
    if (acao === 'aliquota') return alterarAliquota(supabase, auth.unidadeId, body?.aliquota)
    if (acao === 'emitir') return emitir(supabase, auth, body)
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  } catch (error) {
    console.error('Erro na NFS-e:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Erro ao emitir a NFS-e.' }, { status: 500 })
  }
}

async function ativar(supabase: ReturnType<typeof banco>, unidadeId: number) {
  const unidade = await carregarUnidade(supabase, unidadeId)
  if (!ehEmpresaSmart(unidade.nome_fantasia, unidade.razao_social)) {
    return NextResponse.json({ error: 'Selecione a empresa Smart. A NFS-e começa por ela.' }, { status: 400 })
  }
  const { error } = await supabase.from('nfse_configuracoes').upsert({
    unidade_id: unidadeId,
    inscricao_municipal: INSCRICAO_MUNICIPAL_SMART,
    aliquota_nota: ALIQUOTA_NOTA_PADRAO,
    serie: 1,
    ambiente: 2,
    ativa: true,
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'unidade_id' })
  if (error) throw error
  return NextResponse.json({ ok: true })
}

async function alterarAmbiente(supabase: ReturnType<typeof banco>, unidadeId: number, ambiente: number) {
  if (ambiente !== 1 && ambiente !== 2) return NextResponse.json({ error: 'Ambiente inválido.' }, { status: 400 })
  const { error } = await supabase.from('nfse_configuracoes').update({ ambiente, atualizado_em: new Date().toISOString() }).eq('unidade_id', unidadeId)
  if (error) throw error
  return NextResponse.json({ ok: true })
}

async function alterarAliquota(supabase: ReturnType<typeof banco>, unidadeId: number, informada: unknown) {
  const aliquota = Number(String(informada ?? '').replace(',', '.'))
  if (!Number.isFinite(aliquota) || aliquota <= 0 || aliquota > 30) {
    return NextResponse.json({ error: 'Informe o percentual da nota entre 0,01 e 30.' }, { status: 400 })
  }
  const { error } = await supabase.from('nfse_configuracoes').update({
    aliquota_nota: Number(aliquota.toFixed(2)),
    atualizado_em: new Date().toISOString(),
  }).eq('unidade_id', unidadeId)
  if (error) throw error
  return NextResponse.json({ ok: true })
}

async function emitir(
  supabase: ReturnType<typeof banco>,
  auth: { unidadeId: number, organizacaoId?: number | null, nome?: string, email?: string },
  body: { clienteId?: number, codigoServico?: string, descricao?: string, valor?: number | string },
) {
  const unidade = await carregarUnidade(supabase, auth.unidadeId)
  const { data: configuracao } = await supabase.from('nfse_configuracoes').select('*').eq('unidade_id', auth.unidadeId).eq('ativa', true).maybeSingle()
  if (!configuracao) return NextResponse.json({ error: 'Ative a NFS-e desta empresa antes de emitir.' }, { status: 400 })
  const { data: certificado } = await supabase.from('dfe_configuracoes').select('cnpj, certificado_pfx_criptografado, certificado_senha_criptografada').eq('unidade_id', auth.unidadeId).maybeSingle()
  if (!certificado) return NextResponse.json({ error: 'Salve o certificado A1 desta empresa em Documentos recebidos.' }, { status: 400 })
  if (somenteDigitos(certificado.cnpj) !== somenteDigitos(unidade.cnpj)) {
    return NextResponse.json({ error: 'O certificado salvo não é do CNPJ desta empresa.' }, { status: 400 })
  }

  const { data: cliente } = await supabase.from('clientes').select('id, nome, cpf_cnpj, cep, logradouro, numero, bairro, cidade, estado, organizacao_id').eq('id', Number(body.clienteId)).maybeSingle()
  if (!cliente || (auth.organizacaoId && Number(cliente.organizacao_id) !== auth.organizacaoId)) {
    return NextResponse.json({ error: 'Cliente não encontrado no cadastro.' }, { status: 404 })
  }
  const valor = Number(String(body.valor ?? '').replace(',', '.'))
  const erros = validarPedidoNfse({
    codigoServico: String(body.codigoServico ?? ''),
    descricao: String(body.descricao ?? ''),
    valor,
    documento: String(cliente.cpf_cnpj ?? ''),
    nome: String(cliente.nome ?? ''),
    cep: String(cliente.cep ?? ''),
    logradouro: String(cliente.logradouro ?? ''),
    cidade: String(cliente.cidade ?? ''),
    estado: String(cliente.estado ?? ''),
  })
  if (erros.length) return NextResponse.json({ error: erros[0] }, { status: 400 })
  if (!unidade.cidade || !unidade.estado || somenteDigitos(unidade.cnpj).length !== 14) {
    return NextResponse.json({ error: 'Complete CNPJ, cidade e UF da empresa antes de emitir.' }, { status: 400 })
  }

  const [municipioEmpresa, municipioCliente] = await Promise.all([
    codigoMunicipio(unidade.cidade, unidade.estado),
    codigoMunicipio(String(cliente.cidade), String(cliente.estado)),
  ])
  if (!municipioEmpresa) return NextResponse.json({ error: 'Não encontrei o município da empresa na tabela do IBGE.' }, { status: 400 })
  if (!municipioCliente) return NextResponse.json({ error: 'Não encontrei o município do cliente na tabela do IBGE.' }, { status: 400 })

  let pfx: Buffer
  let senha: string
  let pem: ReturnType<typeof pemDoPfx>
  try {
    pfx = Buffer.from(descriptografarSegredo(certificado.certificado_pfx_criptografado), 'base64')
    senha = descriptografarSegredo(certificado.certificado_senha_criptografada)
    pem = pemDoPfx(pfx, senha)
  } catch {
    return NextResponse.json({ error: 'Não consegui abrir o certificado A1 salvo desta empresa. Em Documentos recebidos, neste mesmo endereço local, salve de novo o arquivo e a senha da Smart.' }, { status: 400 })
  }

  const numero = await reservarNumero(supabase, auth.unidadeId, Number(configuracao.proximo_numero))
  const agora = new Date()
  const xml = montarDps({
    ambiente: configuracao.ambiente === 1 ? 1 : 2,
    emitidoEm: agora,
    codigoMunicipio: municipioEmpresa,
    serie: Number(configuracao.serie) || 1,
    numero,
    cnpjPrestador: somenteDigitos(unidade.cnpj),
    inscricaoMunicipal: String(configuracao.inscricao_municipal),
    nomePrestador: unidade.razao_social || unidade.nome_fantasia,
    aliquotaNota: Number(configuracao.aliquota_nota),
    codigoServico: String(body.codigoServico) as CodigoNfse,
    descricao: String(body.descricao).trim(),
    valor,
    tomador: {
      documento: String(cliente.cpf_cnpj),
      nome: String(cliente.nome),
      codigoMunicipio: municipioCliente,
      cep: String(cliente.cep),
      logradouro: String(cliente.logradouro),
      numero: String(cliente.numero ?? ''),
      bairro: String(cliente.bairro ?? ''),
    },
  })

  let assinado = ''
  try {
    assinado = assinarDps(xml, pem.chavePem, pem.certificadoPem)
  } catch {
    await devolverNumero(supabase, auth.unidadeId, numero)
    return NextResponse.json({ error: 'Não consegui usar o certificado A1 desta empresa. Confira o arquivo salvo em Documentos recebidos.' }, { status: 400 })
  }
  let resposta: { status: number, corpo: string }
  try {
    resposta = await enviarDps(assinado, pfx, senha, configuracao.ambiente === 1 ? 1 : 2)
  } catch {
    return NextResponse.json({ error: 'Não foi possível falar com o emissor nacional. A numeração desta tentativa já foi reservada.' }, { status: 502 })
  }
  let resultado: ReturnType<typeof lerRespostaNfse>
  try {
    resultado = lerRespostaNfse(resposta.status, resposta.corpo)
  } catch {
    resultado = { autorizada: false, chave: '', xmlNota: '', mensagem: 'O emissor nacional devolveu uma resposta sem nota.' }
  }

  const { error: gravacaoError } = await supabase.from('nfse_emissoes').insert({
    unidade_id: auth.unidadeId,
    cliente_id: cliente.id,
    codigo_servico: body.codigoServico,
    descricao: String(body.descricao).trim(),
    valor,
    aliquota_nota: Number(configuracao.aliquota_nota),
    ambiente: configuracao.ambiente,
    numero_dps: numero,
    status: resultado.autorizada ? 'AUTORIZADA' : 'REJEITADA',
    chave_acesso: resultado.chave || null,
    mensagem: resultado.mensagem,
    xml_dps: assinado,
    xml_nfse: resultado.xmlNota || null,
    emitido_por: `${auth.nome ?? 'Admin'}${auth.email ? ` (${auth.email})` : ''}`,
  })
  if (gravacaoError) {
    const aviso = resultado.autorizada
      ? `A nota foi autorizada (chave ${resultado.chave}), mas não consegui gravar no sistema. Não emita de novo.`
      : 'A nota foi recusada e não consegui gravar o retorno.'
    return NextResponse.json({ error: aviso, chave: resultado.chave || null }, { status: 500 })
  }
  if (!resultado.autorizada) {
    console.error('NFS-e recusada:', resultado.mensagem)
    return NextResponse.json({ error: resultado.mensagem }, { status: 422 })
  }
  return NextResponse.json({ ok: true, chave: resultado.chave })
}

async function devolverNumero(supabase: ReturnType<typeof banco>, unidadeId: number, numero: number) {
  await supabase.from('nfse_configuracoes').update({
    proximo_numero: numero,
    atualizado_em: new Date().toISOString(),
  }).eq('unidade_id', unidadeId).eq('proximo_numero', numero + 1)
}

async function reservarNumero(supabase: ReturnType<typeof banco>, unidadeId: number, esperado: number) {
  const proximo = Number(esperado) || 1
  const { data, error } = await supabase.from('nfse_configuracoes').update({
    proximo_numero: proximo + 1,
    atualizado_em: new Date().toISOString(),
  }).eq('unidade_id', unidadeId).eq('proximo_numero', proximo).select('proximo_numero').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('A numeração da nota mudou. Tente emitir de novo.')
  return proximo
}

async function carregarUnidade(supabase: ReturnType<typeof banco>, unidadeId: number) {
  const { data, error } = await supabase.from('unidades').select('id, nome_fantasia, razao_social, cnpj, cidade, estado').eq('id', unidadeId).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Empresa não encontrada.')
  return data
}

async function buscarClientes(supabase: ReturnType<typeof banco>, organizacaoId: number | null | undefined, busca: string) {
  let consulta = supabase.from('clientes').select('id, nome, cpf_cnpj, cidade, estado').ilike('nome', `%${busca}%`).order('nome').limit(8)
  if (organizacaoId) consulta = consulta.eq('organizacao_id', organizacaoId)
  const { data, error } = await consulta
  if (error) throw error
  return data ?? []
}

async function codigoMunicipio(cidade: string, uf: string) {
  const resposta = await fetch(`https://brasilapi.com.br/api/ibge/municipios/v1/${encodeURIComponent(uf)}`)
  if (!resposta.ok) return ''
  const lista = await resposta.json() as Array<{ nome: string, codigo_ibge: string | number }>
  return acharMunicipio(cidade, Array.isArray(lista) ? lista : [])
}

function tabelaPronta(supabase: ReturnType<typeof banco>) {
  return supabase.from('nfse_configuracoes').select('id').limit(0).then(({ error }) => !error)
}
