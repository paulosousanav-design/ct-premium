import assert from 'node:assert/strict'
import forge from 'node-forge'
import test from 'node:test'
import { assinarDps } from '../lib/nfse-assinatura.ts'
import { lerRespostaNfse } from '../lib/nfse-envio.ts'
import {
  ALIQUOTA_NOTA_PADRAO,
  acharMunicipio,
  ehEmpresaSmart,
  identificadorDps,
  montarDps,
  validarPedidoNfse,
  type DadosDps,
} from '../lib/nfse-dps.ts'

const base: DadosDps = {
  ambiente: 2,
  emitidoEm: new Date('2026-12-12T22:00:00.000Z'),
  codigoMunicipio: '5005707',
  serie: 1,
  numero: 42,
  cnpjPrestador: '11.444.777/0001-61',
  inscricaoMunicipal: '13688',
  nomePrestador: 'Smart Electro',
  aliquotaNota: ALIQUOTA_NOTA_PADRAO,
  codigoServico: '140101',
  descricao: 'Mão de obra de manutenção do refrigerador',
  valor: 180,
  tomador: {
    documento: '123.456.789-09',
    nome: 'Maria Eduarda',
    codigoMunicipio: '5005707',
    cep: '79950-000',
    logradouro: 'Rua A',
    numero: '10',
    bairro: 'Centro',
  },
}

test('o identificador da DPS usa CNPJ, município, série e número', () => {
  const id = identificadorDps(base)
  assert.equal(id.length, 45)
  assert.equal(id, 'DPS500570721144477700016100001000000000000042')
})

test('a nota leva a mão de obra digitada, o código escolhido e 11,20 por cento', () => {
  const xml = montarDps(base)
  assert.match(xml, /<vServ>180\.00<\/vServ>/)
  assert.match(xml, /<cTribNac>140101<\/cTribNac>/)
  assert.match(xml, /<pTotTribSN>11\.20<\/pTotTribSN>/)
  assert.match(xml, /<opSimpNac>3<\/opSimpNac><regApTribSN>1<\/regApTribSN>/)
  assert.equal(xml.includes('<IM>'), false)
  assert.equal(xml.includes('Smart Electro'), false)
  assert.match(xml, /<xNome>Maria Eduarda<\/xNome>/)
  assert.match(xml, /versao="1\.02"/)
  assert.match(xml, /<tpEmit>1<\/tpEmit><finNFSe>0<\/finNFSe>/)
  assert.match(xml, /<\/toma><indDest>0<\/indDest><serv>/)
  assert.match(xml, /<cNBS>120011000<\/cNBS><xDescServ>/)
  assert.match(xml, /<IBSCBS><indFinal>0<\/indFinal><cIndOp>030101<\/cIndOp><valores><trib><CST>000<\/CST><cClassTrib>000001<\/cClassTrib><\/trib><\/valores><\/IBSCBS>/)
  const producao = montarDps({ ...base, ambiente: 1 })
  assert.match(producao, /versao="1\.01"/)
  assert.match(producao, /<IBSCBS><finNFSe>0<\/finNFSe><indFinal>0<\/indFinal><cIndOp>030101<\/cIndOp><indDest>0<\/indDest>/)
  assert.equal(producao.includes('<tpEmit>1</tpEmit><finNFSe>'), false)
  assert.equal(xml.includes('tecnico_valor'), false)
  assert.equal(xml.includes('<pAliq>'), false)
})

test('rejeita nota sem documento, sem valor ou com código fora dos dois combinados', () => {
  const erros = validarPedidoNfse({
    codigoServico: '999999',
    descricao: 'curta',
    valor: 0,
    documento: '123',
    nome: '',
    cep: '123',
    logradouro: '',
    cidade: '',
    estado: '',
  })
  assert.equal(erros.length, 8)
})

test('reconhece a Smart e o município pelo nome', () => {
  assert.equal(ehEmpresaSmart('SMART ELECTRO', 'Outra Razao'), true)
  assert.equal(ehEmpresaSmart('Chame o Técnico', 'Chame o Técnico LTDA'), false)
  assert.equal(acharMunicipio('Naviraí', [{ nome: 'Naviraí', codigo_ibge: 5005707 }]), '5005707')
})

test('a assinatura entra na DPS sem prefixo de namespace', () => {
  const chaves = forge.pki.rsa.generateKeyPair(1024)
  const certificado = forge.pki.createCertificate()
  certificado.publicKey = chaves.publicKey
  certificado.serialNumber = '01'
  certificado.validity.notBefore = new Date()
  certificado.validity.notAfter = new Date(Date.now() + 86400000)
  certificado.setSubject([{ name: 'commonName', value: 'Teste' }])
  certificado.setIssuer([{ name: 'commonName', value: 'Teste' }])
  certificado.sign(chaves.privateKey, forge.md.sha256.create())
  const assinado = assinarDps(
    montarDps(base),
    forge.pki.privateKeyToPem(chaves.privateKey),
    forge.pki.certificateToPem(certificado),
  )
  assert.match(assinado, /<Signature xmlns="http:\/\/www.w3.org\/2000\/09\/xmldsig#">/)
  assert.equal(assinado.includes('<ds:'), false)
})

test('traduz a falha de revogação quando o servidor da Receita está fora', () => {
  const resposta = lerRespostaNfse(400, JSON.stringify({
    erros: [{
      Codigo: 'E0715',
      Descricao: 'Certificado Digital da assinatura inválido.',
      Complemento: '{"Status":"OfflineRevocation","StatusInformation":"revocation server was offline"}',
    }],
  }))
  assert.equal(resposta.autorizada, false)
  assert.match(resposta.mensagem, /lista de revogação da Receita/)
})
