import { linkMapa, linkWhatsApp } from './tecnico-contato.ts'

export function atendimentoGarantiaOuSeguro(garantia?: boolean | null, origem?: string | null) {
  if (garantia) return true
  const valor = String(origem ?? '').trim().toUpperCase()
  return valor === 'GARANTIA_SEGURADORA' || valor === 'GARANTIA_ASC'
}

export function statusRecebeAvisoAbertura(status?: string | null) {
  return status === 'NOVA' || status === 'EM_TRIAGEM' || status === 'AGUARDANDO_COLETA'
}

export function statusRecebeLinkAprovacao(status?: string | null) {
  return status === 'AGUARDANDO_REVISAO' || status === 'AGUARDANDO_APROVACAO'
}

export function juntarEndereco(partes?: {
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  cidade?: string | null
  estado?: string | null
  cep?: string | null
} | null) {
  if (!partes) return ''
  const linha1 = [partes.logradouro, partes.numero].filter(Boolean).join(', ')
  const linha2 = [partes.bairro, partes.cidade, partes.estado].filter(Boolean).join(' / ')
  return [linha1, linha2, partes.cep].filter(Boolean).join(' - ')
}

export function primeiroNome(nome?: string | null, reserva = '') {
  const parte = String(nome ?? '').trim().split(/\s+/).find(Boolean) ?? ''
  if (!parte) return reserva
  return parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase()
}

function bloco(titulo: string, valor?: string | null) {
  const texto = String(valor ?? '').trim()
  return `${titulo}\n${texto || '-'}`
}

function linhasEquipamento(equipamento?: string | null) {
  const partes = String(equipamento ?? '')
    .split('/')
    .map((parte) => parte.trim())
    .filter(Boolean)
  return partes.length ? partes.join('\n') : '-'
}

function linhasEndereco(endereco?: string | null) {
  const partes = String(endereco ?? '')
    .split(' - ')
    .map((parte) => parte.trim())
    .filter((parte) => parte && parte !== '-')
  return partes.length ? partes.join('\n') : '-'
}

function juntarBlocos(blocos: Array<string | false | null | undefined>) {
  return blocos.filter((bloco): bloco is string => Boolean(bloco)).join('\n\n')
}

export function confirmacaoClientePronta(input: {
  nome?: string | null
  endereco?: string | null
  defeito?: string | null
  whatsapp?: string | null
}) {
  const endereco = String(input.endereco ?? '').trim()
  return Boolean(
    String(input.nome ?? '').trim() &&
    endereco &&
    endereco !== '-' &&
    String(input.defeito ?? '').trim() &&
    linkWhatsApp(input.whatsapp)
  )
}

export function mensagemAberturaCliente(input: {
  garantia: boolean
  nome?: string | null
  numeroOs?: string | null
  equipamento?: string | null
  defeito?: string | null
  endereco?: string | null
  fotos?: number
}) {
  const nome = primeiroNome(input.nome, 'cliente')
  const numero = input.numeroOs?.trim() || '-'
  const equipamento = linhasEquipamento(input.equipamento)
  const defeito = input.defeito?.trim() || '-'

  if (!input.garantia) {
    return juntarBlocos([
      `Olá, ${nome}.`,
      'Recebemos seu atendimento.',
      bloco('OS', numero),
      bloco('Equipamento', equipamento),
      bloco('Defeito informado', defeito),
      'A equipe vai cuidar desta ordem. Se algum dado estiver diferente, responda esta mensagem.',
    ])
  }

  const endereco = input.endereco?.trim() || ''
  const mapa = linkMapa(endereco)
  return juntarBlocos([
    `Olá, ${nome}.`,
    'Recebemos seu atendimento em garantia.\nConfira se os dados abaixo estão corretos.',
    bloco('OS', numero),
    bloco('Equipamento', equipamento),
    bloco('Defeito informado', defeito),
    bloco('Endereço', linhasEndereco(endereco)),
    mapa ? bloco('Mapa', mapa) : null,
    'Se algum dado estiver diferente, responda esta mensagem antes da visita.',
    (input.fotos ?? 0) <= 0 ? 'Se puder, envie uma foto do defeito por aqui.' : null,
  ])
}

export function mensagemTecnico(input: {
  tecnicoNome?: string | null
  numeroOs?: string | null
  clienteNome?: string | null
  endereco?: string | null
  equipamento?: string | null
  defeito?: string | null
  linkChamado?: string | null
  linkPainel?: string | null
}) {
  const endereco = input.endereco?.trim() || ''
  const mapa = linkMapa(endereco)
  return juntarBlocos([
    `Olá, ${primeiroNome(input.tecnicoNome, 'técnico')}.`,
    'Você recebeu um chamado para análise.',
    bloco('OS', input.numeroOs),
    bloco('Cliente', input.clienteNome),
    bloco('Endereço', linhasEndereco(endereco)),
    mapa ? bloco('Mapa', mapa) : null,
    bloco('Equipamento', linhasEquipamento(input.equipamento)),
    bloco('Defeito informado', input.defeito),
    bloco('Aceitar ou recusar', input.linkChamado),
    bloco('Painel do técnico', input.linkPainel),
  ])
}

export function mensagemAprovacaoCliente(input: {
  nome?: string | null
  numeroOs?: string | null
  equipamento?: string | null
  valor: string
  statusOrcamento?: string | null
  garantia: boolean
  linkConsulta: string
}) {
  return juntarBlocos([
    `Olá, ${primeiroNome(input.nome, 'cliente')}.`,
    'Seu orçamento está disponível para análise.',
    bloco('OS', input.numeroOs),
    bloco('Equipamento', linhasEquipamento(input.equipamento)),
    bloco('Valor', input.valor),
    bloco('Garantia', input.garantia ? 'Sim' : 'Não'),
    bloco('Aprovar ou recusar', input.linkConsulta),
    'Ao abrir o link, confira os dados e escolha se aprova ou reprova o orçamento.',
  ])
}

export function abrirWhatsApp(telefone?: string | null, mensagem?: string | null) {
  const base = linkWhatsApp(telefone)
  if (!base) return ''
  const texto = String(mensagem ?? '').trim()
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base
}
