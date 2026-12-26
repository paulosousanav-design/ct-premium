import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { ufValida } from './estados-brasil.ts'

export const CAMPO_ARMADILHA = 'empresa_site'
export const ESPECIALIDADES_AUTOCADASTRO = [
  'Ar-condicionado',
  'Refrigerador',
  'Lava e seca',
  'Televisor',
  'Cooktop',
  'Forno',
  'Micro-ondas',
  'Adega',
  'Informática',
  'Outros',
] as const

const IDADE_MINIMA_MS = 4000
const IDADE_MAXIMA_MS = 2 * 60 * 60 * 1000
const NOME_VALIDO = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s'.-]{1,78}[A-Za-zÀ-ÿ.]$/
const LINK_OU_HTML = /(https?:\/\/|www\.|href\s*=|<\s*a\b|<\/?[a-z][^>]*>|\[url=)/i

export type DadosAutocadastro = {
  nome: string
  empresa: string
  cpfCnpj: string
  chavePix: string
  whatsapp: string
  email: string
  cep: string
  logradouro: string
  numero: string
  referencia: string
  bairro: string
  cidade: string
  estado: string
  especialidades: string[]
  experiencia: string
  aceiteLgpd: boolean
  aceitePrestador: boolean
  armadilha: string
  desafio: string
}

export function soDigitos(valor: string) {
  return valor.replace(/\D/g, '')
}

export function whatsappValido(valor: string) {
  const digitos = soDigitos(valor)
  if (digitos.length !== 10 && digitos.length !== 11) return false
  const ddd = Number(digitos.slice(0, 2))
  return ddd >= 11 && ddd <= 99
}

export function textoPareceSpam(valor: string) {
  return LINK_OU_HTML.test(valor)
}

export function armadilhaPreenchida(valor: string) {
  return valor.trim().length > 0
}

export function criarDesafioAutocadastro(agora = Date.now()) {
  const nonce = randomBytes(8).toString('hex')
  const payload = `${agora}.${nonce}`
  return `${payload}.${assinar(payload)}`
}

export function conferirDesafioAutocadastro(token: string, agora = Date.now()) {
  const partes = token.split('.')
  if (partes.length !== 3) return false
  const [inicio, nonce, assinatura] = partes
  if (!/^\d{10,16}$/.test(inicio) || !/^[a-f0-9]{16}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(assinatura)) {
    return false
  }

  const payload = `${inicio}.${nonce}`
  const esperada = Buffer.from(assinar(payload), 'hex')
  const recebida = Buffer.from(assinatura, 'hex')
  if (esperada.length !== recebida.length || !timingSafeEqual(esperada, recebida)) return false

  const idade = agora - Number(inicio)
  return idade >= IDADE_MINIMA_MS && idade <= IDADE_MAXIMA_MS
}

export function lerDadosAutocadastro(body: Record<string, unknown>, especialidades: string[]): DadosAutocadastro {
  return {
    nome: texto(body.nome),
    empresa: texto(body.empresa),
    cpfCnpj: texto(body.cpfCnpj),
    chavePix: texto(body.chavePix),
    whatsapp: texto(body.whatsapp),
    email: texto(body.email),
    cep: texto(body.cep),
    logradouro: texto(body.logradouro),
    numero: texto(body.numero),
    referencia: texto(body.referencia),
    bairro: texto(body.bairro),
    cidade: texto(body.cidade),
    estado: texto(body.estado).toUpperCase(),
    especialidades: especialidades.map((item) => item.trim()).filter(Boolean),
    experiencia: texto(body.experiencia),
    aceiteLgpd: aceitou(body.aceiteLgpd),
    aceitePrestador: aceitou(body.aceitePrestador),
    armadilha: texto(body[CAMPO_ARMADILHA]),
    desafio: texto(body.desafio),
  }
}

export function validarAutocadastro(dados: DadosAutocadastro) {
  if (!dados.nome || !dados.whatsapp) return 'Informe seu nome e WhatsApp.'
  if (!NOME_VALIDO.test(dados.nome) || textoPareceSpam(dados.nome)) {
    return 'Informe o nome do técnico, sem link ou código.'
  }
  if (!whatsappValido(dados.whatsapp)) return 'Informe um WhatsApp válido com DDD.'
  if (dados.email && (!dados.email.includes('@') || textoPareceSpam(dados.email) || dados.email.length > 160)) {
    return 'Informe um e-mail válido.'
  }
  if (dados.cpfCnpj) {
    const documento = soDigitos(dados.cpfCnpj)
    if (documento.length !== 11 && documento.length !== 14) return 'Informe um CPF ou CNPJ válido.'
  }
  if (dados.cep && soDigitos(dados.cep).length !== 8) return 'Informe um CEP válido.'
  if (dados.estado && !ufValida(dados.estado)) return 'Informe um estado válido.'
  if (dados.especialidades.length === 0) return 'Selecione pelo menos um tipo de aparelho atendido.'
  if (dados.especialidades.some((item) => !ESPECIALIDADES_AUTOCADASTRO.includes(item as (typeof ESPECIALIDADES_AUTOCADASTRO)[number]))) {
    return 'Selecione apenas os tipos de aparelho da lista.'
  }
  if (!dados.aceiteLgpd) return 'Confirme a autorização de uso dos dados para enviar o cadastro.'
  if (!dados.aceitePrestador) return 'Confirme o aceite de prestador de serviço terceirizado para enviar o cadastro.'

  const camposLivres = [
    dados.empresa,
    dados.chavePix,
    dados.logradouro,
    dados.numero,
    dados.referencia,
    dados.bairro,
    dados.cidade,
    dados.experiencia,
  ]
  if (camposLivres.some((campo) => textoPareceSpam(campo))) {
    return 'O cadastro não pode ter link ou código.'
  }
  if (dados.experiencia.length > 800) return 'A experiência ficou longa demais.'
  return null
}

function texto(valor: unknown) {
  return String(valor ?? '').trim()
}

function aceitou(valor: unknown) {
  if (valor === true) return true
  const textoValor = String(valor ?? '').trim().toUpperCase()
  return textoValor === 'SIM' || textoValor === 'TRUE' || textoValor === 'ON' || textoValor === '1'
}

function assinar(payload: string) {
  return createHmac('sha256', segredoAutocadastro()).update(payload).digest('hex')
}

function segredoAutocadastro() {
  return process.env.AUTOCADASTRO_SEGREDO || process.env.SUPABASE_SERVICE_ROLE_KEY || 'ct-autocadastro-local'
}
