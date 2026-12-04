import assert from 'node:assert/strict'
import test from 'node:test'
import { blocosChecklistLinhaBranca, htmlChecklistLinhaBranca } from '../lib/checklist-linha-branca.ts'

test('linha branca leva só tensão e aterramento, e as outras linhas não levam checklist', () => {
  assert.equal(blocosChecklistLinhaBranca('Televisor').length, 0)
  assert.equal(htmlChecklistLinhaBranca('Informática'), '')

  const fogao = blocosChecklistLinhaBranca('Fogão')
  assert.deepEqual(fogao.map((bloco) => bloco.titulo), ['Ponto de ligação'])
  assert.equal(htmlChecklistLinhaBranca('Micro-ondas').includes('Tomada exclusiva'), false)
  assert.equal(htmlChecklistLinhaBranca('Fogão').includes('Cabo PP'), false)
})

test('refrigerador, geladeira e freezer levam a instalação do frio', () => {
  const refrigerador = blocosChecklistLinhaBranca('Refrigerador')
  assert.deepEqual(refrigerador.map((bloco) => bloco.titulo), ['Ponto de ligação', 'Refrigerador'])
  assert.deepEqual(refrigerador[1]?.itens, [
    'Tomada exclusiva, sem extensão',
    'Nivelado, com folga nas laterais',
    'Borracha da porta inteira',
    'Compressor parte',
  ])
  assert.equal(blocosChecklistLinhaBranca('Geladeira')[1]?.titulo, 'Geladeira')
  assert.equal(blocosChecklistLinhaBranca('Freezer')[1]?.titulo, 'Freezer')
})

test('cada item cabe em uma linha', () => {
  for (const categoria of ['Refrigerador', 'Ar-condicionado', 'Lava e seca', 'Fogão']) {
    for (const bloco of blocosChecklistLinhaBranca(categoria)) {
      for (const item of bloco.itens) {
        assert.ok(item.length <= 36, `${categoria}: ${item}`)
      }
    }
  }
})

test('ar-condicionado inclui tubulação e cabo PP', () => {
  const blocos = blocosChecklistLinhaBranca('Ar-condicionado')
  assert.deepEqual(blocos.map((bloco) => bloco.titulo), ['Ponto de ligação', 'Ar-condicionado'])
  const itens = blocos[1]?.itens.join(' ') ?? ''
  assert.equal(itens.includes('Tubulação no comprimento mínimo'), true)
  assert.equal(itens.includes('Cabo PP com terminal'), true)
  assert.equal(itens.includes('cano'), false)
})

test('lava e seca inclui a secagem e a lavadora fica sem esse item', () => {
  const lavaESeca = blocosChecklistLinhaBranca('Lava e seca')
  const lavadora = blocosChecklistLinhaBranca('Lavadora')
  assert.equal(lavaESeca[1]?.titulo, 'Lava e seca')
  assert.equal(lavaESeca[1]?.itens.includes('Secagem com respiro'), true)
  assert.equal(lavadora[1]?.titulo, 'Lavadora')
  assert.equal(lavadora[1]?.itens.includes('Parafusos de transporte retirados'), true)
  assert.equal(lavadora[1]?.itens.some((item) => item.startsWith('Secagem')), false)
  assert.equal(lavadora[1]?.itens.includes('Tomada exclusiva, sem extensão'), true)
})
