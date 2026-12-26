export type StatusAssistencia = 'ABERTA' | 'AGENDADA' | 'EM_ATENDIMENTO' | 'FINALIZADA'

export type OsAssistencia = {
  id: string
  numero: string
  cliente: string
  whatsapp: string
  endereco: string
  equipamento: string
  defeito: string
  agenda: string
  valor: string
  recebido: string
  observacao: string
  status: StatusAssistencia
  criadaEm: string
}

export type ClienteAssistencia = {
  chave: string
  nome: string
  whatsapp: string
  endereco: string
  ultimaOs: string
  totalOs: number
}

const CHAVE = 'ct-tecnico-minha-assistencia'

export function lerOsAssistencia(): OsAssistencia[] {
  if (typeof window === 'undefined') return []
  try {
    const bruto = window.localStorage.getItem(CHAVE)
    const lista = bruto ? (JSON.parse(bruto) as Array<Partial<OsAssistencia> & { fotos?: unknown }>) : []
    const normalizada = Array.isArray(lista) ? lista.map(normalizarOs) : []
    if (bruto && bruto.includes('"fotos"')) gravarOsAssistencia(normalizada)
    return normalizada
  } catch {
    return []
  }
}

export function gravarOsAssistencia(lista: OsAssistencia[]) {
  window.localStorage.setItem(CHAVE, JSON.stringify(lista))
}

export function proximoNumeroAssistencia(lista: OsAssistencia[]) {
  const maior = lista.reduce((atual, item) => {
    const numero = Number(String(item.numero).replace(/\D/g, ''))
    return Number.isFinite(numero) ? Math.max(atual, numero) : atual
  }, 0)
  return `PA-${String(maior + 1).padStart(4, '0')}`
}

export function rotuloStatusAssistencia(status: StatusAssistencia) {
  if (status === 'AGENDADA') return 'Agendada'
  if (status === 'EM_ATENDIMENTO') return 'Em atendimento'
  if (status === 'FINALIZADA') return 'Finalizada'
  return 'Aberta'
}

export function clientesDaAssistencia(ordens: OsAssistencia[]): ClienteAssistencia[] {
  const mapa = new Map<string, ClienteAssistencia>()
  for (const os of ordens) {
    const chave = chaveCliente(os)
    const atual = mapa.get(chave)
    if (!atual) {
      mapa.set(chave, {
        chave,
        nome: os.cliente,
        whatsapp: os.whatsapp,
        endereco: os.endereco,
        ultimaOs: os.numero,
        totalOs: 1,
      })
      continue
    }
    atual.totalOs += 1
  }
  return [...mapa.values()]
}

export function osCombinaBusca(os: OsAssistencia, busca: string) {
  const termo = busca.trim().toLowerCase()
  if (!termo) return true
  return [os.numero, os.cliente, os.whatsapp, os.equipamento, os.defeito, os.endereco]
    .join(' ')
    .toLowerCase()
    .includes(termo)
}

export function dinheiroAssistencia(valor: string) {
  const limpo = valor.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')
  const numero = Number(limpo)
  return Number.isFinite(numero) ? numero : 0
}

export function formatarDinheiroAssistencia(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function mesmoDia(agenda: string, referencia = new Date()) {
  if (!agenda) return false
  const data = new Date(agenda)
  return data.getFullYear() === referencia.getFullYear()
    && data.getMonth() === referencia.getMonth()
    && data.getDate() === referencia.getDate()
}

export function exemploAssistenciaLocal(referencia = new Date()): OsAssistencia[] {
  const hoje = new Date(referencia)
  hoje.setHours(14, 0, 0, 0)
  const amanha = new Date(hoje)
  amanha.setDate(hoje.getDate() + 1)
  amanha.setHours(9, 30, 0, 0)
  const ontem = new Date(hoje)
  ontem.setDate(hoje.getDate() - 1)
  ontem.setHours(16, 0, 0, 0)

  return [
    {
      id: 'exemplo-1',
      numero: 'PA-0001',
      cliente: 'Maria Souza',
      whatsapp: '67999990001',
      endereco: 'Rua Bahia, 120 - Centro, Campo Grande',
      equipamento: 'Geladeira',
      defeito: 'Não gela e faz barulho no motor.',
      agenda: paraAgendaLocal(hoje),
      valor: '180',
      recebido: '80',
      observacao: 'Cliente pediu visita no período da tarde.',
      status: 'AGENDADA',
      criadaEm: referencia.toISOString(),
    },
    {
      id: 'exemplo-2',
      numero: 'PA-0002',
      cliente: 'João Lima',
      whatsapp: '67999990002',
      endereco: 'Av. Afonso Pena, 450 - Jardim dos Estados, Campo Grande',
      equipamento: 'Ar-condicionado',
      defeito: 'Pingando água na sala.',
      agenda: paraAgendaLocal(amanha),
      valor: '250',
      recebido: '',
      observacao: '',
      status: 'AGENDADA',
      criadaEm: referencia.toISOString(),
    },
    {
      id: 'exemplo-3',
      numero: 'PA-0003',
      cliente: 'Maria Souza',
      whatsapp: '67999990001',
      endereco: 'Rua Bahia, 120 - Centro, Campo Grande',
      equipamento: 'Micro-ondas',
      defeito: 'Não esquenta.',
      agenda: paraAgendaLocal(ontem),
      valor: '120',
      recebido: '120',
      observacao: 'Serviço particular já pago.',
      status: 'FINALIZADA',
      criadaEm: referencia.toISOString(),
    },
  ]
}

export function paraAgendaLocal(data: Date) {
  const pad = (valor: number) => String(valor).padStart(2, '0')
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`
}

export function nestaSemana(agenda: string, referencia = new Date()) {
  if (!agenda) return false
  const data = new Date(agenda)
  const inicio = new Date(referencia)
  inicio.setHours(0, 0, 0, 0)
  const dia = inicio.getDay()
  const recuo = dia === 0 ? 6 : dia - 1
  inicio.setDate(inicio.getDate() - recuo)
  const fim = new Date(inicio)
  fim.setDate(fim.getDate() + 7)
  return data >= inicio && data < fim
}

function chaveCliente(os: OsAssistencia) {
  return `${os.cliente.trim().toLowerCase()}|${os.whatsapp.replace(/\D/g, '')}`
}

function normalizarOs(item: Partial<OsAssistencia> & { fotos?: unknown }): OsAssistencia {
  return {
    id: String(item.id ?? Date.now()),
    numero: String(item.numero ?? 'PA-0000'),
    cliente: String(item.cliente ?? ''),
    whatsapp: String(item.whatsapp ?? ''),
    endereco: String(item.endereco ?? ''),
    equipamento: String(item.equipamento ?? ''),
    defeito: String(item.defeito ?? ''),
    agenda: String(item.agenda ?? ''),
    valor: String(item.valor ?? ''),
    recebido: String(item.recebido ?? ''),
    observacao: String(item.observacao ?? ''),
    status: statusValido(item.status),
    criadaEm: String(item.criadaEm ?? new Date().toISOString()),
  }
}

function statusValido(status: unknown): StatusAssistencia {
  if (status === 'AGENDADA' || status === 'EM_ATENDIMENTO' || status === 'FINALIZADA') return status
  return 'ABERTA'
}
