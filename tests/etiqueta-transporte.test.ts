import assert from 'node:assert/strict'
import test from 'node:test'
import {
  camposFaltandoEtiquetaTransporte,
  enderecoTecnicoEtiqueta,
  htmlEtiquetaTransporte,
  montarTecnicoEtiqueta,
} from '../lib/etiqueta-transporte.ts'
import { urlEtiquetaTransporteAdmin } from '../lib/etiqueta-transporte-impressao.ts'

test('etiqueta de transporte monta destinatário com endereço do técnico parceiro', () => {
  const tecnico = montarTecnicoEtiqueta({
    responsavel: 'Carlos Mendes',
    whatsapp: '67999990000',
    cep: '79002-000',
    logradouro: 'Avenida Calógeras',
    numero: '2100',
    bairro: 'Centro',
    cidade: 'Campo Grande',
    estado: 'ms',
  })

  assert.equal(tecnico.nome, 'Carlos Mendes')
  assert.equal(tecnico.estado, 'MS')
  assert.equal(
    enderecoTecnicoEtiqueta(tecnico),
    'Avenida Calógeras, 2100 - Centro / Campo Grande / MS - CEP 79002-000'
  )
  assert.deepEqual(camposFaltandoEtiquetaTransporte(tecnico), [])
})

test('etiqueta de transporte aponta cadastro incompleto do técnico', () => {
  const tecnico = montarTecnicoEtiqueta({
    nome_fantasia: 'Assistência Central',
    cidade: 'Dourados',
  })

  assert.equal(tecnico.nome, 'Assistência Central')
  assert.deepEqual(camposFaltandoEtiquetaTransporte(tecnico), ['endereço', 'UF', 'CEP'])
})

test('html da etiqueta de transporte traz OS, técnico e remetente', () => {
  const html = htmlEtiquetaTransporte({
    numeroOs: 'CT000123',
    cliente: 'Marina Costa',
    equipamento: 'Refrigerador / Consul / CRM44',
    numeroSerie: 'CSL2100',
    tecnico: montarTecnicoEtiqueta({
      responsavel: 'Carlos Mendes',
      whatsapp: '67999990000',
      cep: '79002-000',
      logradouro: 'Avenida Calógeras',
      numero: '2100',
      bairro: 'Centro',
      cidade: 'Campo Grande',
      estado: 'MS',
    }),
  }, { logoUrl: '/logo-chame-o-tecnico.png' })

  assert.match(html, /Etiqueta de transporte/)
  assert.match(html, /OS CT000123/)
  assert.match(html, /Carlos Mendes/)
  assert.match(html, /Chame o Técnico/)
  assert.match(html, /Marina Costa/)
})

test('impressão da etiqueta de transporte abre a página da OS', () => {
  assert.equal(urlEtiquetaTransporteAdmin(520), '/imprimir/etiqueta-transporte?osId=520')
})
