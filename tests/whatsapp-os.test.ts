import assert from 'node:assert/strict'
import test from 'node:test'
import {
  abrirWhatsApp,
  atendimentoGarantiaOuSeguro,
  confirmacaoClientePronta,
  mensagemAberturaCliente,
  mensagemAprovacaoCliente,
  mensagemTecnico,
  statusRecebeAvisoAbertura,
  statusRecebeLinkAprovacao,
} from '../lib/whatsapp-os.ts'

const endereco = 'Rua das Flores, 10 - Centro / Campo Grande / MS - 79000-000'

test('garantia e seguro usam a confirmacao completa', () => {
  assert.equal(atendimentoGarantiaOuSeguro(true, 'ABERTURA_INTERNA'), true)
  assert.equal(atendimentoGarantiaOuSeguro(false, 'GARANTIA_SEGURADORA'), true)
  assert.equal(atendimentoGarantiaOuSeguro(false, 'GARANTIA_ASC'), true)
  assert.equal(atendimentoGarantiaOuSeguro(false, 'ABERTURA_INTERNA'), false)
})

test('confirmacao de garantia so libera com nome, endereco, defeito e whatsapp', () => {
  assert.equal(confirmacaoClientePronta({
    nome: 'Maria',
    endereco,
    defeito: 'Não gela',
    whatsapp: '(67) 99999-1234',
  }), true)
  assert.equal(confirmacaoClientePronta({
    nome: 'Maria',
    endereco: '-',
    defeito: 'Não gela',
    whatsapp: '(67) 99999-1234',
  }), false)
  assert.equal(confirmacaoClientePronta({
    nome: 'Maria',
    endereco,
    defeito: '',
    whatsapp: '(67) 99999-1234',
  }), false)
})

test('abertura em garantia leva mapa e pede foto somente quando nao ha foto salva', () => {
  const semFoto = mensagemAberturaCliente({
    garantia: true,
    nome: 'Maria Aparecida Souza',
    numeroOs: 'CT000123',
    equipamento: 'Refrigerador / Electrolux / DF42',
    defeito: 'Não gela',
    endereco,
    fotos: 0,
  })
  assert.match(semFoto, /Olá, Maria\./)
  assert.doesNotMatch(semFoto, /Aparecida/)
  assert.match(semFoto, /atendimento em garantia/)
  assert.match(semFoto, /OS\nCT000123/)
  assert.match(semFoto, /Equipamento\nRefrigerador\nElectrolux\nDF42/)
  assert.match(semFoto, /Defeito informado\nNão gela/)
  assert.match(semFoto, /Endereço\nRua das Flores, 10\nCentro \/ Campo Grande \/ MS\n79000-000/)
  assert.match(semFoto, /Mapa\nhttps:\/\/www\.google\.com\/maps\/search\//)
  assert.match(semFoto, /envie uma foto do defeito/)
  assert.doesNotMatch(semFoto, /aprova/)

  const comFoto = mensagemAberturaCliente({
    garantia: true,
    nome: 'Maria',
    numeroOs: 'CT000123',
    equipamento: 'Refrigerador',
    defeito: 'Não gela',
    endereco,
    fotos: 2,
  })
  assert.match(comFoto, /Mapa\n/)
  assert.doesNotMatch(comFoto, /foto do defeito/)
})

test('abertura particular fica curta e sem link de aprovacao', () => {
  const texto = mensagemAberturaCliente({
    garantia: false,
    nome: 'João Carlos',
    numeroOs: 'CT000124',
    equipamento: 'Televisor',
    defeito: 'Sem imagem',
    endereco,
    fotos: 0,
  })
  assert.match(texto, /Olá, João\./)
  assert.doesNotMatch(texto, /Carlos/)
  assert.match(texto, /Recebemos seu atendimento\./)
  assert.match(texto, /Defeito informado\nSem imagem/)
  assert.doesNotMatch(texto, /Mapa/)
  assert.doesNotMatch(texto, /consulta/)
  assert.doesNotMatch(texto, /foto do defeito/)
})

test('mensagem do tecnico inclui o endereco com link do Google', () => {
  const texto = mensagemTecnico({
    tecnicoNome: 'Geferson Inácio Gonçalves',
    numeroOs: 'CT000123',
    clienteNome: 'Maria Aparecida Souza',
    endereco,
    equipamento: 'Refrigerador / Electrolux',
    defeito: 'Não gela',
    linkChamado: 'https://www.chameotecnico.com.br/tecnico/chamado?os=CT000123&tecnico=26',
    linkPainel: 'https://www.chameotecnico.com.br/tecnico/painel',
  })
  assert.match(texto, /Olá, Geferson\./)
  assert.doesNotMatch(texto, /Olá, Geferson Inácio/)
  assert.match(texto, /Cliente\nMaria Aparecida Souza/)
  assert.match(texto, /OS\nCT000123/)
  assert.match(texto, /Mapa\nhttps:\/\/www\.google\.com\/maps\/search\//)
  assert.match(texto, /Aceitar ou recusar\nhttps:\/\/www\.chameotecnico\.com\.br\/tecnico\/chamado/)
})

test('aprovacao leva o link da consulta e os avisos respeitam o status', () => {
  const texto = mensagemAprovacaoCliente({
    nome: 'Maria',
    numeroOs: 'CT000123',
    equipamento: 'Refrigerador',
    valor: 'R$ 180,00',
    statusOrcamento: 'PENDENTE',
    garantia: true,
    linkConsulta: 'https://www.chameotecnico.com.br/consulta?os=CT000123',
  })
  assert.match(texto, /Olá, Maria\./)
  assert.match(texto, /orçamento está disponível para análise/)
  assert.match(texto, /OS\nCT000123/)
  assert.match(texto, /Valor\nR\$ 180,00/)
  assert.match(texto, /Aprovar ou recusar\nhttps:\/\/www\.chameotecnico\.com\.br\/consulta\?os=CT000123/)
  assert.match(texto, /aprova ou reprova/)
  assert.equal(statusRecebeLinkAprovacao('AGUARDANDO_APROVACAO'), true)
  assert.equal(statusRecebeLinkAprovacao('AGUARDANDO_REVISAO'), true)
  assert.equal(statusRecebeLinkAprovacao('EM_ATENDIMENTO'), false)
  assert.equal(statusRecebeAvisoAbertura('NOVA'), true)
  assert.equal(statusRecebeAvisoAbertura('EM_ATENDIMENTO'), false)
})

test('abre o whatsapp do cliente com o texto pronto', () => {
  const link = abrirWhatsApp('(67) 99999-1234', 'Olá, Maria.')
  assert.equal(link.startsWith('https://wa.me/5567999991234?text='), true)
  assert.match(decodeURIComponent(link), /Olá, Maria\./)
  assert.equal(abrirWhatsApp('', 'Olá'), '')
})
