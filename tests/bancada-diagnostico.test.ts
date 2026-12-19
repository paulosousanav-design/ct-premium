import assert from 'node:assert/strict'
import test from 'node:test'
import {
  aplicarLeituraNoDiagnostico,
  bancadaDisponivel,
  buscarRoteiro,
  linhaBancada,
  listarRoteiros,
  marcaBancada,
  textoLeituraBancada,
} from '../lib/bancada-diagnostico.ts'

test('a bancada abre só em ar, refrigerador e lava e seca de LG ou TCL', () => {
  assert.equal(linhaBancada('Ar-condicionado Split'), 'Ar-condicionado')
  assert.equal(linhaBancada('Geladeira'), 'Refrigerador')
  assert.equal(linhaBancada('Freezer'), 'Refrigerador')
  assert.equal(linhaBancada('Lavadora'), 'Lava e seca')
  assert.equal(linhaBancada('Televisor'), null)
  assert.equal(linhaBancada('Micro-ondas'), null)
  assert.equal(linhaBancada('Cooktop'), null)
  assert.equal(marcaBancada('lg'), 'LG')
  assert.equal(marcaBancada('TCL'), 'TCL')
  assert.equal(marcaBancada('Samsung'), null)
  assert.equal(bancadaDisponivel('Televisor', 'LG'), false)
  assert.equal(bancadaDisponivel('Ar-condicionado', 'Samsung'), false)
  assert.equal(bancadaDisponivel('Lava e seca', 'TCL'), true)
})

test('cada combinação tem os códigos publicados e o CH05 pede alimentação, cabo e fusível', () => {
  assert.ok(listarRoteiros('LG', 'Ar-condicionado').length >= 20)
  assert.ok(listarRoteiros('LG', 'Refrigerador').length >= 8)
  assert.ok(listarRoteiros('LG', 'Lava e seca').length >= 10)
  assert.ok(listarRoteiros('TCL', 'Ar-condicionado').length >= 12)
  assert.equal(listarRoteiros('TCL', 'Refrigerador').length, 2)
  assert.ok(listarRoteiros('TCL', 'Lava e seca').length >= 8)

  const ch05 = buscarRoteiro('LG', 'Ar-condicionado', 'ch05')
  assert.equal(ch05?.titulo, 'Comunicação entre as unidades')
  assert.deepEqual(ch05?.passos.map((passo) => passo.titulo), [
    'Alimentação',
    'Cabo de comunicação',
    'Fusível de proteção',
  ])
  assert.equal(buscarRoteiro('LG', 'Refrigerador', 'Er rF')?.titulo, 'Ventilador da geladeira')
  assert.equal(buscarRoteiro('LG', 'Refrigerador', 'Er FF')?.titulo, 'Ventilador do freezer')
  assert.equal(buscarRoteiro('TCL', 'Refrigerador', 'E2')?.titulo, 'Sensor do freezer')
  assert.equal(buscarRoteiro('TCL', 'Ar-condicionado', 'EC')?.titulo, 'Comunicação da condensadora')
  assert.equal(buscarRoteiro('TCL', 'Ar-condicionado', 'E0')?.titulo, 'Comunicação entre as unidades')

  const ch38 = buscarRoteiro('LG', 'Ar-condicionado', 'CH38')
  assert.equal(ch38?.titulo, 'Vazamento de gás refrigerante')
  assert.deepEqual(ch38?.passos.map((passo) => passo.titulo), [
    'Pressão do gás',
    'Válvulas de serviço',
    'Óleo ou gelo nas conexões',
    'Código no visor',
  ])
  assert.equal(ch38?.passos[0]?.esperado, 'Anotar o valor')
})

test('a leitura guarda a medição e o valor informado ao administrativo sem lançar preço', () => {
  const texto = textoLeituraBancada({
    marca: 'LG',
    linha: 'Ar-condicionado',
    codigo: 'CH05',
    titulo: 'Comunicação entre as unidades',
    passos: [
      { titulo: 'Alimentação', medicao: '220', feito: true, unidade: 'V' },
      { titulo: 'Cabo de comunicação', medicao: '', feito: true, unidade: '' },
      { titulo: 'Fusível de proteção', medicao: '', feito: false, unidade: '' },
    ],
    trava: [{ titulo: 'Pode fechar o equipamento', feito: true }],
    valorConversado: '180',
  })

  assert.match(texto, /Alimentação: 220 V/)
  assert.match(texto, /Cabo de comunicação: conferido/)
  assert.equal(texto.includes('Fusível'), false)
  assert.match(texto, /Valor informado ao administrativo, sem lançamento: 180/)
  assert.equal(texto.includes('mão de obra'), false)
})

test('registrar de novo substitui a leitura anterior e preserva o restante do diagnóstico', () => {
  const primeiro = aplicarLeituraNoDiagnostico('Cliente relatou barulho.', 'LG · CH05\nAlimentação: 220 V')
  const segundo = aplicarLeituraNoDiagnostico(`${primeiro}\n\nFoto do cabo.`, 'LG · CH05\nAlimentação: 210 V')

  assert.match(segundo, /Cliente relatou barulho\./)
  assert.match(segundo, /Foto do cabo\./)
  assert.match(segundo, /Alimentação: 210 V/)
  assert.equal(segundo.includes('220 V'), false)
  assert.equal(segundo.split('--- Bancada ---').length, 2)
})
