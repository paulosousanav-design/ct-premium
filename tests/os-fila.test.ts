import assert from 'node:assert/strict'
import test from 'node:test'
import { getGrupoEquipamento } from '../lib/grupo-equipamento.ts'
import { destinoStatusGarantia, ordemEmGarantia } from '../lib/os-garantia.ts'

test('separa linha branca, linha marrom e informatica pela categoria', () => {
  assert.equal(getGrupoEquipamento('Televisores'), 'LINHA_MARROM')
  assert.equal(getGrupoEquipamento('Som e Áudio'), 'LINHA_MARROM')
  assert.equal(getGrupoEquipamento('Refrigerador'), 'LINHA_BRANCA')
  assert.equal(getGrupoEquipamento('Fogão'), 'LINHA_BRANCA')
  assert.equal(getGrupoEquipamento('Lava e seca'), 'LINHA_BRANCA')
  assert.equal(getGrupoEquipamento('Informática'), 'INFORMATICA')
  assert.equal(getGrupoEquipamento('Outros'), 'GERAIS')
})

test('garantia e garantidor nao seguem para a aprovacao do cliente', () => {
  assert.equal(ordemEmGarantia({ garantia: true }), true)
  assert.equal(ordemEmGarantia({ garantidorId: 12 }), true)
  assert.equal(ordemEmGarantia({ origem: 'GARANTIA_ASC' }), true)
  assert.equal(ordemEmGarantia({ garantia: false, origem: 'ABERTURA_INTERNA' }), false)
  assert.equal(destinoStatusGarantia('AGUARDANDO_APROVACAO', true), 'AGUARDANDO_REVISAO')
  assert.equal(destinoStatusGarantia('AGUARDANDO_APROVACAO', false), 'AGUARDANDO_APROVACAO')
  assert.equal(destinoStatusGarantia('EM_ATENDIMENTO', true), 'EM_ATENDIMENTO')
})
