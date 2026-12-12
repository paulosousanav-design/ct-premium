import assert from 'node:assert/strict'
import test from 'node:test'
import { mensagemPreventiva, regraPreventiva, somarMeses } from '../lib/preventiva-equipamento.ts'

test('separa ar-condicionado, geladeira e lava e seca, e deixa lavadora e freezer de fora', () => {
  assert.equal(regraPreventiva('Ar Condicionado')?.tipo, 'AR')
  assert.equal(regraPreventiva('Ar-condicionado Split')?.meses, 6)
  assert.equal(regraPreventiva('Geladeira')?.tipo, 'GELADEIRA')
  assert.equal(regraPreventiva('Refrigerador')?.meses, 12)
  assert.equal(regraPreventiva('Lava e Seca')?.tipo, 'LAVA_E_SECA')
  assert.equal(regraPreventiva('Lavadora'), null)
  assert.equal(regraPreventiva('Freezer'), null)
  assert.equal(regraPreventiva('Televisor'), null)
})

test('soma os meses da preventiva sem estourar o dia', () => {
  const seis = somarMeses('2026-01-31T15:00:00.000Z', 6)
  assert.ok(seis)
  assert.equal(seis?.getMonth(), 6)
  assert.equal(somarMeses('data-invalida', 6), null)
})

test('a mensagem leva o primeiro nome, o aparelho e a data do atendimento', () => {
  const texto = mensagemPreventiva('MARIA EDUARDA', 'Ar-condicionado / LG', '31/01/2026')
  assert.match(texto, /Olá Maria/)
  assert.match(texto, /31\/01\/2026/)
  assert.match(texto, /Ar-condicionado \/ LG/)
  assert.match(texto, /limpeza e revisão preventiva/)
})
