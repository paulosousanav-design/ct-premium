import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clientesDaAssistencia,
  dinheiroAssistencia,
  exemploAssistenciaLocal,
  mesmoDia,
  nestaSemana,
  osCombinaBusca,
  proximoNumeroAssistencia,
} from '../lib/tecnico-assistencia-local.ts'

const referencia = new Date('2026-12-26T10:00:00')

test('exemplo local monta clientes, agenda do dia e busca', () => {
  const ordens = exemploAssistenciaLocal(referencia)
  assert.equal(ordens.length, 3)
  assert.equal(clientesDaAssistencia(ordens).length, 2)
  assert.equal(ordens.filter((item) => mesmoDia(item.agenda, referencia)).length, 1)
  assert.equal(ordens.filter((item) => nestaSemana(item.agenda, referencia)).length, 3)
  assert.equal(osCombinaBusca(ordens[0], 'geladeira'), true)
  assert.equal(osCombinaBusca(ordens[0], 'joao'), false)
  assert.equal(proximoNumeroAssistencia(ordens), 'PA-0004')
  assert.equal(dinheiroAssistencia('180,50'), 180.5)
})
