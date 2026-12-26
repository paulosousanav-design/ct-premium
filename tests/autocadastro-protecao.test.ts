import assert from 'node:assert/strict'
import test from 'node:test'
import {
  armadilhaPreenchida,
  conferirDesafioAutocadastro,
  criarDesafioAutocadastro,
  lerDadosAutocadastro,
  textoPareceSpam,
  validarAutocadastro,
  whatsappValido,
} from '../lib/autocadastro-protecao.ts'

const cadastroLimpo = {
  nome: 'André Luis Gonçalves Mendes',
  empresa: '',
  cpfCnpj: '',
  chavePix: '',
  whatsapp: '(67) 99999-0000',
  email: '',
  cep: '',
  logradouro: '',
  numero: '',
  referencia: '',
  bairro: '',
  cidade: 'Campo Grande',
  estado: 'MS',
  especialidades: ['Ar-condicionado'],
  experiencia: '',
  aceiteLgpd: true,
  aceitePrestador: true,
  armadilha: '',
  desafio: 'ok',
}

test('WhatsApp brasileiro com DDD passa e texto de robô fica de fora', () => {
  assert.equal(whatsappValido('(67) 99999-0000'), true)
  assert.equal(whatsappValido('5uf9fv. 704008395649'), false)
  assert.equal(whatsappValido('99999-0000'), false)
})

test('nome com link de golpe é recusado', () => {
  assert.equal(textoPareceSpam('* * * <a href="https://myxa.cc/">SCAM SERVICE 24/7</a> * * *'), true)
  const erro = validarAutocadastro({
    ...cadastroLimpo,
    nome: '* * * <a href="https://myxa.cc/">SCAM SERVICE 24/7</a> * * *',
    whatsapp: '5uf9fv. 704008395649',
  })
  assert.equal(erro, 'Informe o nome do técnico, sem link ou código.')
})

test('cadastro de técnico real passa na validação', () => {
  assert.equal(validarAutocadastro(cadastroLimpo), null)
})

test('estado fora da lista de UF é recusado', () => {
  assert.equal(validarAutocadastro({ ...cadastroLimpo, estado: 'XX' }), 'Informe um estado válido.')
})

test('campo invisível preenchido marca o robô', () => {
  assert.equal(armadilhaPreenchida(''), false)
  assert.equal(armadilhaPreenchida('https://spam.example'), true)
})

test('desafio só vale depois de alguns segundos e com assinatura certa', () => {
  const agora = 1_700_000_000_000
  const desafio = criarDesafioAutocadastro(agora)
  assert.equal(conferirDesafioAutocadastro(desafio, agora + 1000), false)
  assert.equal(conferirDesafioAutocadastro(desafio, agora + 5000), true)
  assert.equal(conferirDesafioAutocadastro(`${desafio}x`, agora + 5000), false)
})

test('lê aceite do formulário e da API', () => {
  const json = lerDadosAutocadastro({ ...cadastroLimpo, aceiteLgpd: true, aceitePrestador: 'SIM' }, ['Outros'])
  assert.equal(json.aceiteLgpd, true)
  assert.equal(json.aceitePrestador, true)
  assert.deepEqual(json.especialidades, ['Outros'])
})
