import assert from 'node:assert/strict'
import test from 'node:test'
import { mensagemPinPortalTecnico } from '../lib/mensagem-pin-tecnico.ts'

test('mensagem do PIN tambem explica o acesso com codigo no WhatsApp', () => {
  const texto = mensagemPinPortalTecnico('Carlos Mendes', '482910', 'https://www.chameotecnico.com.br/tecnico/login')

  assert.match(texto, /PIN: 482910/)
  assert.match(texto, /https:\/\/www\.chameotecnico\.com\.br\/tecnico\/login/)
  assert.match(texto, /Código no WhatsApp/)
  assert.match(texto, /Receber código no WhatsApp/)
  assert.match(texto, /O código de acesso chega no seu WhatsApp/)
})
