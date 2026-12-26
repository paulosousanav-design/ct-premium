import assert from 'node:assert/strict'
import test from 'node:test'
import {
  agruparPorEstado,
  cadastroNovo,
  rotuloEstadoTecnico,
  ufValida,
} from '../lib/estados-brasil.ts'

test('estado do técnico aceita UF e marca cadastro sem estado', () => {
  assert.equal(ufValida('MS'), true)
  assert.equal(ufValida('ms'), true)
  assert.equal(ufValida('mato grosso'), false)
  assert.equal(rotuloEstadoTecnico(''), 'Sem estado')
  assert.equal(rotuloEstadoTecnico('sp'), 'SP')
})

test('pendentes agrupam MS primeiro e os mais antigos na frente', () => {
  const grupos = agruparPorEstado([
    { estado: 'SP', created_at: '2026-12-26T10:00:00.000Z' },
    { estado: '', created_at: '2026-12-25T10:00:00.000Z' },
    { estado: 'MS', created_at: '2026-12-26T12:00:00.000Z' },
    { estado: 'MS', created_at: '2026-12-24T12:00:00.000Z' },
  ])

  assert.deepEqual(grupos.map((item) => item.estado), ['MS', 'SP', 'Sem estado'])
  assert.equal(grupos[0].itens[0].created_at, '2026-12-24T12:00:00.000Z')
  assert.equal(cadastroNovo('2026-12-26T10:00:00.000Z', Date.parse('2026-12-26T20:00:00.000Z')), true)
  assert.equal(cadastroNovo('2026-12-24T10:00:00.000Z', Date.parse('2026-12-26T20:00:00.000Z')), false)
})
