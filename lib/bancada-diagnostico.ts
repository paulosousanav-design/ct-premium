export type LinhaBancada = 'Ar-condicionado' | 'Refrigerador' | 'Lava e seca'
export type MarcaBancada = 'LG' | 'TCL'

export type PassoBancada = {
  id: string
  titulo: string
  onde: string
  esperado: string
  unidade: string
}

export type RoteiroBancada = {
  marca: MarcaBancada
  linha: LinhaBancada
  codigo: string
  titulo: string
  passos: PassoBancada[]
  trava: string[]
}

const INICIO_LEITURA = '--- Bancada ---'
const FIM_LEITURA = '--- fim da bancada ---'

const TRAVA = [
  'Rede conferida na faixa',
  'Sensores e conexões revisados',
  'Pode fechar o equipamento',
]

const SENSOR = [
  passo('conector', 'Conector do sensor', 'No ponto indicado pelo código', 'Firme, sem oxidação', ''),
  passo('leitura', 'Leitura do sensor', 'No conector, aparelho desligado', 'Anotar o valor', ''),
  passo('tensao', 'Alimentação', 'Tomada ou bornes', '198–242 V', 'V'),
]

const COMUNICACAO = [
  passo('tensao', 'Alimentação', 'Bornes da evaporadora', '198–242 V', 'V'),
  passo('cabo', 'Cabo de comunicação', 'Entre interna e externa', 'Continuidade', ''),
  passo('fusivel', 'Fusível de proteção', 'Fio de alimentação', 'Inteiro', ''),
]

const VENTILADOR = [
  passo('giro', 'Giro do ventilador', 'Com o aparelho desligado', 'Livre', ''),
  passo('conector', 'Conector do motor', 'Na placa', 'Firme', ''),
  passo('gelo', 'Gelo ou sujeira', 'Ao redor do ventilador', 'Livre', ''),
]

const CONDENSADORA = [
  passo('tensao', 'Alimentação', 'Bornes da condensadora', '198–242 V', 'V'),
  passo('ventilador', 'Ventilador da condensadora', 'Unidade externa', 'Gira livre', ''),
  passo('codigo', 'Código no visor', 'Depois da conferência', 'Anotar se permanece', ''),
]

const PRESSAO_GAS = [
  passo('pressao', 'Pressão do gás', 'Manifold na linha', 'Anotar o valor', ''),
  passo('valvulas', 'Válvulas de serviço', 'Unidade externa', 'Abertas por inteiro', ''),
  passo('vazamento', 'Óleo ou gelo nas conexões', 'Porcas, soldas e serpentinas', 'Anotar se houver', ''),
  passo('codigo', 'Código no visor', 'Depois da conferência', 'Anotar se permanece', ''),
]

const DRENO = [
  passo('filtro', 'Filtro e mangueira', 'Saída de água', 'Livre, sem dobra', ''),
  passo('bomba', 'Bomba de drenagem', 'Parte inferior', 'Parte, sem travar', ''),
  passo('codigo', 'Código no painel', 'Depois da conferência', 'Anotar se permanece', ''),
]

const ENTRADA = [
  passo('torneira', 'Torneira e mangueira', 'Entrada de água', 'Aberta, sem dobra', ''),
  passo('filtro', 'Filtro da entrada', 'Na mangueira', 'Limpo', ''),
  passo('valvula', 'Válvula de entrada', 'Parte traseira', 'Aciona ao encher', ''),
]

const MOTOR = [
  passo('carga', 'Carga e nivelamento', 'Cuba', 'Sem roupa travando o giro', ''),
  passo('conector', 'Conector do motor', 'Parte inferior', 'Firme', ''),
  passo('giro', 'Giro manual', 'Cuba com o aparelho desligado', 'Livre', ''),
]

const PORTA = [
  passo('fechamento', 'Fechamento da porta', 'Trava', 'Fecha e trava', ''),
  passo('roupa', 'Roupa na borracha', 'Porta', 'Nada preso', ''),
  passo('codigo', 'Código no painel', 'Depois de fechar', 'Anotar se permanece', ''),
]

const REDE = [
  passo('tomada', 'Tomada e disjuntor', 'Ponto do equipamento', 'Exclusivo, sem extensão', ''),
  passo('tensao', 'Tensão', 'Na tomada', '198–242 V', 'V'),
  passo('codigo', 'Código no painel', 'Depois de religar', 'Anotar se permanece', ''),
]

const DEGELO = [
  passo('gelo', 'Gelo no evaporador', 'Compartimento', 'Anotar se há bloco de gelo', ''),
  passo('dreno', 'Dreno de degelo', 'Saída do gabinete', 'Livre', ''),
  passo('vedacao', 'Vedação da porta', 'Borracha', 'Inteira e encostada', ''),
]

const PAINEL = [
  passo('conector', 'Conectores do painel', 'Entre placa e display', 'Firmes', ''),
  passo('tensao', 'Alimentação', 'Tomada', '198–242 V', 'V'),
  passo('codigo', 'Código no painel', 'Depois de religar', 'Anotar se permanece', ''),
]

const SECAGEM = [
  passo('filtro', 'Filtro e duto', 'Saída de ar da secagem', 'Livre', ''),
  passo('porta', 'Porta', 'Fechamento', 'Fecha e trava', ''),
  passo('codigo', 'Código no painel', 'Depois da conferência', 'Anotar se permanece', ''),
]

const roteiros: RoteiroBancada[] = [
  roteiro('LG', 'Ar-condicionado', 'CH01', 'Sensor de temperatura da evaporadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH02', 'Sensor do tubo da evaporadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH05', 'Comunicação entre as unidades', COMUNICACAO),
  roteiro('LG', 'Ar-condicionado', 'CH06', 'Sensor do tubo de saída da evaporadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH09', 'Ventilador da evaporadora', VENTILADOR),
  roteiro('LG', 'Ar-condicionado', 'CH10', 'Motor do ventilador da evaporadora', VENTILADOR),
  roteiro('LG', 'Ar-condicionado', 'CH12', 'Sensor do tubo médio da evaporadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH21', 'Pico de corrente no compressor', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH22', 'Corrente alta na condensadora', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH23', 'Baixa tensão no circuito da condensadora', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH26', 'Alimentação do compressor', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH27', 'Alimentação do compressor', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH29', 'Fase do compressor', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH32', 'Alta temperatura no tubo de descarga', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH38', 'Vazamento de gás refrigerante', PRESSAO_GAS),
  roteiro('LG', 'Ar-condicionado', 'CH40', 'Sensor de corrente da condensadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH41', 'Sensor do tubo de descarga', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH44', 'Sensor de ar externo', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH45', 'Sensor do tubo da condensadora', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH53', 'Comunicação entre as unidades', COMUNICACAO),
  roteiro('LG', 'Ar-condicionado', 'CH60', 'Memória da placa da condensadora', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH61', 'Alta temperatura do tubo de descarga', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH62', 'Superaquecimento da condensadora', CONDENSADORA),
  roteiro('LG', 'Ar-condicionado', 'CH65', 'Sensor do dissipador', SENSOR),
  roteiro('LG', 'Ar-condicionado', 'CH67', 'Motor da condensadora travado', VENTILADOR),

  roteiro('LG', 'Refrigerador', 'Er FF', 'Ventilador do freezer', VENTILADOR),
  roteiro('LG', 'Refrigerador', 'Er rF', 'Ventilador da geladeira', VENTILADOR),
  roteiro('LG', 'Refrigerador', 'Er FS', 'Sensor do freezer', SENSOR),
  roteiro('LG', 'Refrigerador', 'Er rS', 'Sensor da geladeira', SENSOR),
  roteiro('LG', 'Refrigerador', 'Er dS', 'Sensor de degelo', SENSOR),
  roteiro('LG', 'Refrigerador', 'Er dH', 'Degelo', DEGELO),
  roteiro('LG', 'Refrigerador', 'Er CF', 'Ventilador do condensador', VENTILADOR),
  roteiro('LG', 'Refrigerador', 'Er CO', 'Comunicação entre placa e painel', PAINEL),
  roteiro('LG', 'Refrigerador', 'Er CH', 'Vazamento no lado de alta', CONDENSADORA),
  roteiro('LG', 'Refrigerador', 'Er CL', 'Vazamento no lado de baixa', CONDENSADORA),
  roteiro('LG', 'Refrigerador', 'Er gF', 'Sensor de fluxo de água', ENTRADA),

  roteiro('LG', 'Lava e seca', 'IE', 'Entrada de água', ENTRADA),
  roteiro('LG', 'Lava e seca', '1E', 'Entrada de água', ENTRADA),
  roteiro('LG', 'Lava e seca', 'OE', 'Drenagem', DRENO),
  roteiro('LG', 'Lava e seca', 'UE', 'Desequilíbrio da carga', MOTOR),
  roteiro('LG', 'Lava e seca', 'dE', 'Porta', PORTA),
  roteiro('LG', 'Lava e seca', 'LE', 'Motor travado', MOTOR),
  roteiro('LG', 'Lava e seca', 'FE', 'Transbordamento', ENTRADA),
  roteiro('LG', 'Lava e seca', 'PE', 'Sensor de nível de água', SENSOR),
  roteiro('LG', 'Lava e seca', 'tE', 'Controle', REDE),
  roteiro('LG', 'Lava e seca', 'vS', 'Sensor de vibração', SENSOR),
  roteiro('LG', 'Lava e seca', 'dHE', 'Secagem', SECAGEM),
  roteiro('LG', 'Lava e seca', 'PF', 'Queda de energia', REDE),
  roteiro('LG', 'Lava e seca', 'PS', 'Tensão de alimentação', REDE),

  roteiro('TCL', 'Ar-condicionado', 'E0', 'Comunicação entre as unidades', COMUNICACAO),
  roteiro('TCL', 'Ar-condicionado', 'E5', 'Comunicação entre as unidades', COMUNICACAO),
  roteiro('TCL', 'Ar-condicionado', 'EC', 'Comunicação da condensadora', COMUNICACAO),
  roteiro('TCL', 'Ar-condicionado', 'E1', 'Sensor de temperatura da interna', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'E2', 'Sensor da serpentina da evaporadora', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'E3', 'Sensor da serpentina da condensadora', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'E4', 'Funcionamento anormal do sistema', CONDENSADORA),
  roteiro('TCL', 'Ar-condicionado', 'E6', 'Ventilador da evaporadora', VENTILADOR),
  roteiro('TCL', 'Ar-condicionado', 'E7', 'Sensor da unidade externa', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'E8', 'Sensor do tubo de descarga', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'E9', 'Módulo de potência', CONDENSADORA),
  roteiro('TCL', 'Ar-condicionado', 'EF', 'Ventilador da condensadora', VENTILADOR),
  roteiro('TCL', 'Ar-condicionado', 'EA', 'Sensor de corrente', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'EE', 'Memória da placa', CONDENSADORA),
  roteiro('TCL', 'Ar-condicionado', 'EP', 'Interruptor de temperatura do compressor', CONDENSADORA),
  roteiro('TCL', 'Ar-condicionado', 'EU', 'Sensor de tensão', SENSOR),
  roteiro('TCL', 'Ar-condicionado', 'EH', 'Sensor de entrada de ar da externa', SENSOR),

  roteiro('TCL', 'Refrigerador', 'E1', 'Sensor da geladeira', SENSOR),
  roteiro('TCL', 'Refrigerador', 'E2', 'Sensor do freezer', SENSOR),

  roteiro('TCL', 'Lava e seca', 'E1', 'Entrada de água', ENTRADA),
  roteiro('TCL', 'Lava e seca', 'E2', 'Drenagem', DRENO),
  roteiro('TCL', 'Lava e seca', 'E3', 'Trava da porta', PORTA),
  roteiro('TCL', 'Lava e seca', 'E4', 'Transbordamento', ENTRADA),
  roteiro('TCL', 'Lava e seca', 'E5', 'Motor', MOTOR),
  roteiro('TCL', 'Lava e seca', 'E6', 'Aquecimento', PAINEL),
  roteiro('TCL', 'Lava e seca', 'E7', 'Sensor de temperatura', SENSOR),
  roteiro('TCL', 'Lava e seca', 'E9', 'Comunicação', PAINEL),
  roteiro('TCL', 'Lava e seca', 'E10', 'Inversor', MOTOR),
  roteiro('TCL', 'Lava e seca', 'EP', 'Ciclo diferente do seletor', PORTA),
]

function roteiro(
  marca: MarcaBancada,
  linha: LinhaBancada,
  codigo: string,
  titulo: string,
  passos: PassoBancada[],
): RoteiroBancada {
  return { marca, linha, codigo, titulo, passos, trava: TRAVA }
}

function passo(id: string, titulo: string, onde: string, esperado: string, unidade: string): PassoBancada {
  return { id, titulo, onde, esperado, unidade }
}

function normalizar(valor?: string | null) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function linhaBancada(categoria?: string | null): LinhaBancada | null {
  const nome = normalizar(categoria)
  if (!nome) return null
  if (nome.includes('ar condicionado') || nome.includes('ar-condicionado')) return 'Ar-condicionado'
  if (nome.includes('refrigerador') || nome.includes('geladeira') || nome.includes('freezer')) return 'Refrigerador'
  if (nome.includes('lava e seca') || nome.includes('lava-e-seca') || nome.includes('lavadora')) return 'Lava e seca'
  return null
}

export function marcaBancada(marca?: string | null): MarcaBancada | null {
  const nome = normalizar(marca)
  if (nome === 'lg' || nome.startsWith('lg ')) return 'LG'
  if (nome === 'tcl' || nome.startsWith('tcl ')) return 'TCL'
  return null
}

export function bancadaDisponivel(categoria?: string | null, marca?: string | null) {
  return Boolean(linhaBancada(categoria) && marcaBancada(marca))
}

export function listarRoteiros(marca: MarcaBancada, linha: LinhaBancada) {
  return roteiros.filter((item) => item.marca === marca && item.linha === linha)
}

export function buscarRoteiro(marca: MarcaBancada, linha: LinhaBancada, codigo: string) {
  const alvo = normalizar(codigo)
  return listarRoteiros(marca, linha).find((item) => normalizar(item.codigo) === alvo) ?? null
}

export function textoLeituraBancada(input: {
  marca: MarcaBancada
  linha: string
  codigo: string
  titulo: string
  passos: Array<{ titulo: string; medicao: string; feito: boolean; unidade: string }>
  trava: Array<{ titulo: string; feito: boolean }>
  valorConversado: string
}) {
  const linhas = [
    `${input.marca} · ${input.linha} · ${input.codigo}`,
    input.titulo,
    ...input.passos
      .filter((passo) => passo.feito)
      .map((passo) => {
        const medicao = passo.medicao.trim()
        if (!medicao) return `${passo.titulo}: conferido`
        return `${passo.titulo}: ${medicao}${passo.unidade ? ` ${passo.unidade}` : ''}`
      }),
    ...input.trava.filter((item) => item.feito).map((item) => `Trava: ${item.titulo}`),
  ]

  const valor = input.valorConversado.trim()
  if (valor) linhas.push(`Valor informado ao administrativo, sem lançamento: ${valor}`)

  return linhas.join('\n')
}

export function aplicarLeituraNoDiagnostico(atual: string, leitura: string) {
  const bloco = `${INICIO_LEITURA}\n${leitura.trim()}\n${FIM_LEITURA}`
  const texto = String(atual ?? '').replace(/\r\n/g, '\n')
  const inicio = texto.indexOf(INICIO_LEITURA)
  const fim = texto.indexOf(FIM_LEITURA)

  if (inicio >= 0 && fim > inicio) {
    const antes = texto.slice(0, inicio).trim()
    const depois = texto.slice(fim + FIM_LEITURA.length).trim()
    return [antes, bloco, depois].filter(Boolean).join('\n\n')
  }

  const base = texto.trim()
  return base ? `${base}\n\n${bloco}` : bloco
}
