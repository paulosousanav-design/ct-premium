export const CODIGOS_NFSE = {
  '140101': {
    rotulo: '140101 — conserto, revisão, limpeza e manutenção',
    nbs: '120011000',
  },
  '140201': {
    rotulo: '140201 — assistência técnica',
    nbs: '120011000',
  },
} as const

export type CodigoNfse = keyof typeof CODIGOS_NFSE

export const ALIQUOTA_NOTA_PADRAO = 11.2
export const INSCRICAO_MUNICIPAL_SMART = '13688'

export type DadosDps = {
  ambiente: 1 | 2
  emitidoEm: Date
  codigoMunicipio: string
  serie: number
  numero: number
  cnpjPrestador: string
  inscricaoMunicipal: string
  nomePrestador: string
  aliquotaNota: number
  codigoServico: CodigoNfse
  descricao: string
  valor: number
  tomador: {
    documento: string
    nome: string
    codigoMunicipio: string
    cep: string
    logradouro: string
    numero: string
    bairro: string
  }
}

export function identificadorDps(dados: Pick<DadosDps, 'codigoMunicipio' | 'cnpjPrestador' | 'serie' | 'numero'>) {
  const municipio = somenteDigitos(dados.codigoMunicipio).padStart(7, '0')
  const cnpj = somenteDigitos(dados.cnpjPrestador).padStart(14, '0')
  const serie = String(dados.serie).padStart(5, '0')
  const numero = String(dados.numero).padStart(15, '0')
  return `DPS${municipio}2${cnpj}${serie}${numero}`
}

export function validarPedidoNfse(pedido: {
  codigoServico: string
  descricao: string
  valor: number
  documento: string
  nome: string
  cep: string
  logradouro: string
  cidade: string
  estado: string
}) {
  const erros: string[] = []
  if (!(pedido.codigoServico in CODIGOS_NFSE)) erros.push('Escolha o código 140101 ou 140201.')
  if (pedido.descricao.trim().length < 10) erros.push('Descreva o serviço com pelo menos 10 caracteres.')
  if (!Number.isFinite(pedido.valor) || pedido.valor <= 0) erros.push('Informe o valor da mão de obra.')
  const documento = somenteDigitos(pedido.documento)
  if (documento.length !== 11 && documento.length !== 14) erros.push('O cadastro do cliente precisa ter CPF ou CNPJ.')
  if (!pedido.nome.trim()) erros.push('O cadastro do cliente precisa ter nome.')
  if (somenteDigitos(pedido.cep).length !== 8) erros.push('O cadastro do cliente precisa ter CEP.')
  if (!pedido.logradouro.trim()) erros.push('O cadastro do cliente precisa ter logradouro.')
  if (!pedido.cidade.trim() || pedido.estado.trim().length !== 2) erros.push('O cadastro do cliente precisa ter cidade e UF.')
  return erros
}

export function montarDps(dados: DadosDps) {
  const id = identificadorDps(dados)
  const codigo = CODIGOS_NFSE[dados.codigoServico]
  const documento = somenteDigitos(dados.tomador.documento)
  const tagDocumento = documento.length === 11 ? 'CPF' : 'CNPJ'
  const competencia = dataLocal(dados.emitidoEm)

  const leiauteNovo = dados.ambiente === 2
  const servico = leiauteNovo
    ? `<cTribNac>${dados.codigoServico}</cTribNac><cNBS>${codigo.nbs}</cNBS><xDescServ>${xmlTexto(dados.descricao)}</xDescServ>`
    : `<cTribNac>${dados.codigoServico}</cTribNac><xDescServ>${xmlTexto(dados.descricao)}</xDescServ><cNBS>${codigo.nbs}</cNBS>`

  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="${leiauteNovo ? '1.02' : '1.01'}">` +
    `<infDPS Id="${id}">` +
    `<tpAmb>${dados.ambiente}</tpAmb>` +
    `<dhEmi>${dataHoraLocal(dados.emitidoEm)}</dhEmi>` +
    `<verAplic>CTPremium1</verAplic>` +
    `<serie>${dados.serie}</serie>` +
    `<nDPS>${dados.numero}</nDPS>` +
    `<dCompet>${competencia}</dCompet>` +
    `<tpEmit>1</tpEmit>` +
    `${leiauteNovo ? '<finNFSe>0</finNFSe>' : ''}` +
    `<cLocEmi>${somenteDigitos(dados.codigoMunicipio)}</cLocEmi>` +
    `<prest>` +
    `<CNPJ>${somenteDigitos(dados.cnpjPrestador)}</CNPJ>` +
    `<regTrib><opSimpNac>3</opSimpNac><regApTribSN>1</regApTribSN><regEspTrib>0</regEspTrib></regTrib>` +
    `</prest>` +
    `<toma>` +
    `<${tagDocumento}>${documento}</${tagDocumento}>` +
    `<xNome>${xmlTexto(dados.tomador.nome)}</xNome>` +
    `<end><endNac><cMun>${somenteDigitos(dados.tomador.codigoMunicipio)}</cMun><CEP>${somenteDigitos(dados.tomador.cep)}</CEP></endNac>` +
    `<xLgr>${xmlTexto(dados.tomador.logradouro)}</xLgr>` +
    `<nro>${xmlTexto(dados.tomador.numero || 'S/N')}</nro>` +
    `<xBairro>${xmlTexto(dados.tomador.bairro || 'Centro')}</xBairro>` +
    `</end></toma>` +
    `${leiauteNovo ? '<indDest>0</indDest>' : ''}` +
    `<serv><locPrest><cLocPrestacao>${somenteDigitos(dados.codigoMunicipio)}</cLocPrestacao></locPrest>` +
    `<cServ>${servico}</cServ>` +
    `</serv>` +
    `<valores><vServPrest><vServ>${dinheiro(dados.valor)}</vServ></vServPrest>` +
    `<trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>1</tpRetISSQN></tribMun>` +
    `<totTrib><pTotTribSN>${dinheiro(dados.aliquotaNota)}</pTotTribSN></totTrib></trib></valores>` +
    grupoIbsCbs(leiauteNovo) +
    `</infDPS></DPS>`
}

export function somenteDigitos(valor: string) {
  return String(valor ?? '').replace(/\D/g, '')
}

export function normalizarTexto(valor: string) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function acharMunicipio(nome: string, lista: Array<{ nome: string, codigo_ibge: string | number }>) {
  const alvo = normalizarTexto(nome)
  const achado = lista.find((item) => normalizarTexto(item.nome) === alvo)
  return achado ? String(achado.codigo_ibge) : ''
}

export function ehEmpresaSmart(nomeFantasia?: string | null, razaoSocial?: string | null) {
  return normalizarTexto(`${nomeFantasia ?? ''} ${razaoSocial ?? ''}`).includes('smart')
}

function dataLocal(data: Date) {
  const partes = partesCuiaba(data)
  return `${partes.ano}-${partes.mes}-${partes.dia}`
}

function dataHoraLocal(data: Date) {
  const partes = partesCuiaba(data)
  return `${partes.ano}-${partes.mes}-${partes.dia}T${partes.hora}:${partes.minuto}:${partes.segundo}-04:00`
}

function partesCuiaba(data: Date) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Cuiaba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(data)
  const ler = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value ?? '00'
  return { ano: ler('year'), mes: ler('month'), dia: ler('day'), hora: ler('hour'), minuto: ler('minute'), segundo: ler('second') }
}

function grupoIbsCbs(leiauteNovo: boolean) {
  const classificacao = leiauteNovo
    ? '<CST>000</CST><cClassTrib>000001</cClassTrib>'
    : '<gIBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib></gIBSCBS>'
  const cabecalho = leiauteNovo
    ? '<indFinal>0</indFinal><cIndOp>030101</cIndOp>'
    : '<finNFSe>0</finNFSe><indFinal>0</indFinal><cIndOp>030101</cIndOp><indDest>0</indDest>'
  return `<IBSCBS>${cabecalho}<valores><trib>${classificacao}</trib></valores></IBSCBS>`
}

function dinheiro(valor: number) {
  return valor.toFixed(2)
}

function xmlTexto(valor: string) {
  return String(valor ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
