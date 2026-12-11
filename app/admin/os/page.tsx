'use client'

import {
  type ChangeEvent,
  type ChangeEventHandler,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import { getGrupoEquipamento } from '@/lib/grupo-equipamento'
import { adminFetch } from '@/lib/admin-fetch'
import {
  abrirWhatsApp,
  atendimentoGarantiaOuSeguro,
  confirmacaoClientePronta,
  juntarEndereco,
  mensagemAberturaCliente,
  mensagemAprovacaoCliente,
  mensagemTecnico,
  statusRecebeAvisoAbertura,
} from '@/lib/whatsapp-os'

type Categoria = {
  id: number
  nome: string
}

type Marca = {
  id: number
  nome: string
  categoria_id: number | null
}

type OrdemServico = {
  id: number
  numero_os: string | null
  origem_os?: string | null
  garantia?: boolean | null
  garantidor_id?: number | null
  garantidor_nome?: string | null
  referencia_garantidor?: string | null
  created_at: string
  status: string | null
  prioridade: string | null
  modelo: string | null
  numero_serie?: string | null
  defeito: string | null
  parceiro_id?: number | null
  cliente_whatsapp?: string | null
  cliente_endereco?: string | null
  cliente_cidade?: string | null
  cliente_nome?: string | null
  categoria_nome?: string | null
  marca_nome?: string | null
  tecnico_nome?: string | null
  tecnico_whatsapp?: string | null
  fotos_count?: number
  total?: number | string | null
  tecnico_resposta?: TecnicoResposta | null
  tecnico_sugeridos?: TecnicoSugerido[]
  grupo_equipamento?: string | null
}

type TecnicoResposta = {
  acao: string | null
  descricao: string | null
  criado_em: string | null
}

type TecnicoSugerido = {
  id: number
  nome: string
  whatsapp: string | null
  cidade: string | null
  estado: string | null
  distancia_km: number | null
  criterio: string
}

type EmpresaDestino = { id: number; nome_fantasia: string | null }

type ClienteSugestao = {
  id: number
  nome: string | null
  cpf_cnpj: string | null
  whatsapp: string | null
  email: string | null
  cep: string | null
  logradouro: string | null
  numero: string | null
  bairro: string | null
  cidade: string | null
  estado: string | null
  total_os: number
  ultima_os: string | null
  ultimo_atendimento: string | null
}

type EquipamentoCliente = {
  id: number
  cliente_id: number
  categoria_id: number | null
  marca_id: number | null
  modelo: string
  numero_serie: string | null
  total_os: number
  ultima_os: string | null
  ultimo_atendimento: string | null
  categorias?: { nome?: string | null } | Array<{ nome?: string | null }> | null
  marcas?: { nome?: string | null } | Array<{ nome?: string | null }> | null
  garantia_asc?: {
    ativa: boolean
    ate: string
    origem_os_id: number
    origem_numero_os: string | null
    servico_executado: string | null
  } | null
  historico: Array<{
    id: number
    numero_os: string | null
    created_at: string | null
    status: string | null
    defeito: string | null
    diagnostico_tecnico: string | null
    servico_executado: string | null
  }>
}

type OrdemServicoTriagemApi = {
  id: number
  numero_os: string | null
  origem_os?: string | null
  garantia?: boolean | null
  garantidor_id?: number | null
  referencia_garantidor?: string | null
  created_at: string
  status: string | null
  prioridade: string | null
  modelo: string | null
  numero_serie?: string | null
  defeito: string | null
  parceiro_id: number | null
  fotos_count?: number
  total?: number | string | null
  grupo_equipamento?: string | null
  clientes?: {
    nome: string | null
    whatsapp: string | null
    cep: string | null
    logradouro: string | null
    numero: string | null
    bairro: string | null
    cidade: string | null
    estado: string | null
  } | null
  parceiros?: {
    responsavel: string | null
    nome_fantasia: string | null
    razao_social: string | null
    whatsapp: string | null
  } | null
  garantidores?: { nome: string | null } | null
  tecnico_resposta?: TecnicoResposta | null
  categorias?: { nome: string | null } | null
  marcas?: { nome: string | null } | null
  tecnico_sugeridos?: TecnicoSugerido[]
}

type FormState = {
  nomeCliente: string
  cpfCnpj: string
  whatsapp: string
  email: string
  cep: string
  rua: string
  numero: string
  bairro: string
  cidade: string
  estado: string
  categoriaId: string
  marcaId: string
  modelo: string
  numeroSerie: string
  garantia: 'SIM' | 'NAO'
  dataCompra: string
  numeroNf: string
  localCompra: string
  defeito: string
  prioridade: 'NORMAL' | 'URGENTE'
  observacaoInterna: string
  garantiaAsc: 'SIM' | 'NAO'
  garantiaAscOrigemOsId: number | null
}

const formInicial: FormState = {
  nomeCliente: '',
  cpfCnpj: '',
  whatsapp: '',
  email: '',
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  cidade: '',
  estado: '',
  categoriaId: '',
  marcaId: '',
  modelo: '',
  numeroSerie: '',
  garantia: 'NAO',
  dataCompra: '',
  numeroNf: '',
  localCompra: '',
  defeito: '',
  prioridade: 'NORMAL',
  observacaoInterna: '',
  garantiaAsc: 'NAO',
  garantiaAscOrigemOsId: null,
}

const STATUS_FILTROS = [
  { value: 'TODAS', label: 'Todas' },
  { value: 'NOVA', label: 'Novas' },
  { value: 'EM_TRIAGEM', label: 'Triagem' },
  { value: 'AGUARDANDO_COLETA', label: 'Aguard. coleta' },
  { value: 'EM_ATENDIMENTO', label: 'Atendimento' },
  { value: 'PRONTO_AGUARDANDO_ENTREGA', label: 'Pronto/entrega' },
  { value: 'AGUARDANDO_REVISAO', label: 'Revisao admin' },
  { value: 'AGUARDANDO_APROVACAO', label: 'Aguard. aprovação' },
  { value: 'AGUARDANDO_PECA', label: 'Aguard. peça' },
  { value: 'CRITICA', label: 'Críticas' },
] as const

const STATUS_BOARD = [
  { value: 'NOVA', label: 'Novas', accent: 'bg-slate-500' },
  { value: 'EM_TRIAGEM', label: 'Triagem', accent: 'bg-amber-500' },
  { value: 'AGUARDANDO_COLETA', label: 'Aguardando coleta', accent: 'bg-orange-500' },
  { value: 'EM_ATENDIMENTO', label: 'Atendimento', accent: 'bg-blue-500' },
  { value: 'PRONTO_AGUARDANDO_ENTREGA', label: 'Pronto / Entrega', accent: 'bg-emerald-500' },
  { value: 'AGUARDANDO_REVISAO', label: 'Revisao Admin', accent: 'bg-indigo-500' },
  { value: 'AGUARDANDO_APROVACAO', label: 'Aguardando Aprovação', accent: 'bg-cyan-500' },
  { value: 'AGUARDANDO_PECA', label: 'Aguardando Peça', accent: 'bg-violet-500' },
  { value: 'CRITICA', label: 'Críticas', accent: 'bg-red-500' },
] as const

const GRUPOS_FILTRO = [
  { value: 'TODAS', label: 'Todas as linhas' },
  { value: 'LINHA_BRANCA', label: 'Linha branca' },
  { value: 'LINHA_MARROM', label: 'Linha marrom' },
  { value: 'INFORMATICA', label: 'Informática' },
  { value: 'GERAIS', label: 'Gerais' },
] as const

const ORIGEM_FILTROS = [
  { value: 'TODAS', label: 'Todas origens' },
  { value: 'PORTAL_CLIENTE', label: 'Portal Cliente' },
  { value: 'ABERTURA_INTERNA', label: 'Abertura Interna' },
  { value: 'GARANTIA_ASC', label: 'Garantia ASC' },
  { value: 'GARANTIA_SEGURADORA', label: 'Garantia/Seguradora' },
  { value: 'AVULSO_ADMIN', label: 'Avulso/Admin' },
] as const

function lerFiltroInicialDaOs() {
  if (typeof window === 'undefined') return { status: 'TODAS', fila: '' }
  const params = new URLSearchParams(window.location.search)
  const status = params.get('status') ?? ''
  const statusValido = STATUS_FILTROS.some((item) => item.value === status)
  return {
    status: statusValido ? status : 'TODAS',
    fila: params.get('fila') === 'sem-tecnico' ? 'sem-tecnico' : '',
  }
}

export default function OrdensServicoPage() {
  const router = useRouter()

  const [form, setForm] = useState<FormState>(formInicial)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [marcas, setMarcas] = useState<Marca[]>([])
  const [ordens, setOrdens] = useState<OrdemServico[]>([])
  const [fotos, setFotos] = useState<File[]>([])
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [atribuindoId, setAtribuindoId] = useState<number | null>(null)
  const [atualizandoStatusId, setAtualizandoStatusId] = useState<number | null>(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [linkAberturaCriada, setLinkAberturaCriada] = useState<{ href: string, rotulo: string } | null>(null)
  const [clienteSelecionado, setClienteSelecionado] = useState<ClienteSugestao | null>(null)
  const [clientesSugeridos, setClientesSugeridos] = useState<ClienteSugestao[]>([])
  const [buscandoClientes, setBuscandoClientes] = useState(false)
  const [equipamentosCliente, setEquipamentosCliente] = useState<EquipamentoCliente[]>([])
  const [equipamentoSelecionado, setEquipamentoSelecionado] = useState<EquipamentoCliente | null>(null)
  const [buscandoEquipamentos, setBuscandoEquipamentos] = useState(false)
  const [erroEquipamentos, setErroEquipamentos] = useState('')
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState(() => lerFiltroInicialDaOs().status)
  const [filaFiltro, setFilaFiltro] = useState(() => lerFiltroInicialDaOs().fila)
  const [origemFiltro, setOrigemFiltro] = useState('TODAS')
  const [garantidorFiltro, setGarantidorFiltro] = useState('TODAS')
  const [grupoFiltro, setGrupoFiltro] = useState('TODAS')
  const [cidadeFiltro, setCidadeFiltro] = useState('TODAS')
  const [notificacoesAberta, setNotificacoesAberta] = useState(false)
  const [empresasDestino, setEmpresasDestino] = useState<EmpresaDestino[]>([])
  const [osTransferencia, setOsTransferencia] = useState<OrdemServico | null>(null)
  const [unidadeDestinoId, setUnidadeDestinoId] = useState('')
  const [motivoTransferencia, setMotivoTransferencia] = useState('')
  const [transferindoId, setTransferindoId] = useState<number | null>(null)

  useEffect(() => {
    void carregarDados()
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('nova') !== '1') return

    const clienteId = Number(params.get('clienteId'))
    const equipamentoId = Number(params.get('equipamentoId'))
    if (!Number.isInteger(clienteId) || clienteId <= 0) return

    queueMicrotask(() => {
      setMostrarFormulario(true)
      setBuscandoEquipamentos(true)
      setErroEquipamentos('')

      void adminFetch(`/api/admin/clientes/equipamentos?clienteId=${clienteId}`, { cache: 'no-store' })
        .then(async (response) => {
          const payload = await response.json().catch(() => null)
          if (!response.ok) throw new Error(payload?.error ?? 'Erro ao carregar cliente e equipamento.')

          const cliente = payload?.cliente as ClienteSugestao | null
          const equipamentos = (payload?.equipamentos ?? []) as EquipamentoCliente[]
          const equipamento = equipamentos.find((item) => item.id === equipamentoId) ?? null

          if (!cliente) throw new Error('Cliente não encontrado.')
          setClienteSelecionado(cliente)
          setEquipamentosCliente(equipamentos)
          setEquipamentoSelecionado(equipamento)
          setForm((prev) => ({
            ...prev,
            nomeCliente: cliente.nome ?? '',
            cpfCnpj: cliente.cpf_cnpj ?? '',
            whatsapp: cliente.whatsapp ?? '',
            email: cliente.email ?? '',
            cep: cliente.cep ?? '',
            rua: cliente.logradouro ?? '',
            numero: cliente.numero ?? '',
            bairro: cliente.bairro ?? '',
            cidade: cliente.cidade ?? '',
            estado: cliente.estado ?? '',
            categoriaId: equipamento?.categoria_id ? String(equipamento.categoria_id) : '',
            marcaId: equipamento?.marca_id ? String(equipamento.marca_id) : '',
            modelo: equipamento?.modelo ?? '',
            numeroSerie: equipamento?.numero_serie ?? '',
            garantiaAsc: 'NAO',
            garantiaAscOrigemOsId: equipamento?.garantia_asc?.ativa
              ? equipamento.garantia_asc.origem_os_id
              : null,
          }))
          setMensagem(equipamento
            ? 'Cliente e equipamento carregados. Confira os dados e informe o novo defeito.'
            : 'Cliente carregado. Selecione ou cadastre o equipamento.')
        })
        .catch((error) => setErroEquipamentos(error instanceof Error ? error.message : 'Erro ao carregar equipamento.'))
        .finally(() => setBuscandoEquipamentos(false))
    })
  }, [])

  useEffect(() => {
    const cepLimpo = form.cep.replace(/\D/g, '')
    if (cepLimpo.length !== 8) return

    const timer = setTimeout(() => {
      void buscarCep(cepLimpo)
    }, 500)

    return () => clearTimeout(timer)
  }, [form.cep])

  const clienteTermoBusca = useMemo(
    () => getTermoBuscaCliente(form.cpfCnpj, form.nomeCliente, form.whatsapp),
    [form.cpfCnpj, form.nomeCliente, form.whatsapp]
  )

  useEffect(() => {
    if (!mostrarFormulario || clienteSelecionado || clienteTermoBusca.length < 3) {
      const timer = setTimeout(() => {
        setClientesSugeridos([])
        setBuscandoClientes(false)
      }, 0)

      return () => clearTimeout(timer)
    }

    const timer = setTimeout(() => {
      void buscarClientesExistentes(clienteTermoBusca)
    }, 450)

    return () => clearTimeout(timer)
  }, [clienteSelecionado, clienteTermoBusca, mostrarFormulario])

  const marcasFiltradas = useMemo(() => {
    if (!form.categoriaId) return []
    return marcas.filter((marca) => String(marca.categoria_id) === form.categoriaId)
  }, [marcas, form.categoriaId])

  const ordensFiltradas = useMemo(() => {
    return ordens.filter((os) => {
      const texto =
        `${os.numero_os ?? ''} ${os.referencia_garantidor ?? ''} ${os.numero_serie ?? ''} ${formatarOrigemOs(os.origem_os)} ${os.garantidor_nome ?? ''} ${os.cliente_nome ?? ''} ${os.cliente_endereco ?? ''} ${os.categoria_nome ?? ''} ${os.marca_nome ?? ''} ${os.modelo ?? ''} ${os.tecnico_nome ?? ''}`.toLowerCase()

      const bateBusca = texto.includes(busca.toLowerCase().trim())
      const bateStatus = statusFiltro === 'TODAS' || os.status === statusFiltro
      const bateFila = filaFiltro !== 'sem-tecnico' || getDiasSemTecnico(os) >= 3
      const bateOrigem = origemFiltro === 'TODAS' || getOrigemOsVisual(os) === origemFiltro
      const bateGarantidor = garantidorFiltro === 'TODAS' || String(os.garantidor_id ?? '') === garantidorFiltro
      const bateGrupo = grupoFiltro === 'TODAS' || os.grupo_equipamento === grupoFiltro
      const bateCidade = cidadeFiltro === 'TODAS' || os.cliente_cidade === cidadeFiltro

      return bateBusca && bateStatus && bateFila && bateOrigem && bateGarantidor && bateGrupo && bateCidade
    })
  }, [ordens, busca, statusFiltro, filaFiltro, origemFiltro, garantidorFiltro, grupoFiltro, cidadeFiltro])

  const garantidorasDisponiveis = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const os of ordens) {
      if (!os.garantidor_id || getOrigemOsVisual(os) !== 'GARANTIA_SEGURADORA') continue
      mapa.set(String(os.garantidor_id), os.garantidor_nome?.trim() || `Garantidor #${os.garantidor_id}`)
    }
    return Array.from(mapa, ([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [ordens])

  const cidadesDisponiveis = useMemo(() => {
    return Array.from(
      new Set(
        ordens
          .map((ordem) => ordem.cliente_cidade?.trim())
          .filter((cidade): cidade is string => Boolean(cidade))
      )
    ).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [ordens])

  const resumoStatus = useMemo(() => {
    return STATUS_FILTROS.map((status) => ({
      ...status,
      total:
        status.value === 'TODAS'
          ? ordens.length
        : ordens.filter((ordem) => ordem.status === status.value).length,
    }))
  }, [ordens])

  const colunasStatus = useMemo(() => {
    return STATUS_BOARD
      .map((status) => ({
        ...status,
        ordens: ordensFiltradas.filter((ordem) => ordem.status === status.value),
      }))
      .filter((coluna) => statusFiltro === 'TODAS' || coluna.value === statusFiltro)
  }, [ordensFiltradas, statusFiltro])

  const notificacoesOperacionais = useMemo(() => {
    const semTecnicoTresDias = ordens.filter((os) => getDiasSemTecnico(os) >= 3).length
    const novas = ordens.filter((os) => os.status === 'NOVA').length
    const revisaoAdmin = ordens.filter((os) => os.status === 'AGUARDANDO_REVISAO').length
    const aguardandoAprovacao = ordens.filter((os) => os.status === 'AGUARDANDO_APROVACAO').length
    const prontoEntrega = ordens.filter((os) => os.status === 'PRONTO_AGUARDANDO_ENTREGA').length
    const criticas = ordens.filter((os) => os.status === 'CRITICA').length

    return [
      { label: 'OS novas para triagem', total: novas, tone: 'bg-emerald-100 text-emerald-700', filtro: 'NOVA' },
      { label: 'OS há 3 dias ou mais sem técnico', total: semTecnicoTresDias, tone: 'bg-red-100 text-red-700', filtro: 'TODAS', fila: 'sem-tecnico' },
      { label: 'Aguardando revisao admin', total: revisaoAdmin, tone: 'bg-indigo-100 text-indigo-700', filtro: 'AGUARDANDO_REVISAO' },
      { label: 'Aguardando aprovacao', total: aguardandoAprovacao, tone: 'bg-cyan-100 text-cyan-700', filtro: 'AGUARDANDO_APROVACAO' },
      { label: 'Prontas aguardando entrega', total: prontoEntrega, tone: 'bg-emerald-100 text-emerald-700', filtro: 'PRONTO_AGUARDANDO_ENTREGA' },
      { label: 'OS criticas', total: criticas, tone: 'bg-orange-100 text-orange-700', filtro: 'CRITICA' },
    ].filter((item) => item.total > 0)
  }, [ordens])

  const totalNotificacoes = notificacoesOperacionais.reduce((acc, item) => acc + item.total, 0)
  const totalCriticas = ordens.filter((os) => os.status === 'CRITICA').length

  async function carregarDados() {
    setLoading(true)
    setErro('')

    try {
      const [opcoesResponse] = await Promise.all([
        adminFetch('/api/admin/os/criar?opcoes=1'),
        carregarOrdensTriagem(),
      ])
      const opcoes = await opcoesResponse.json().catch(() => null)
      if (!opcoesResponse.ok) throw new Error(opcoes?.error ?? 'Erro ao carregar categorias e marcas.')
      setCategorias((opcoes?.categorias ?? []) as Categoria[])
      setMarcas((opcoes?.marcas ?? []) as Marca[])
    } catch (err) {
      console.error('Erro no carregarDados:', err)
      setErro(formatarErro(err, 'Erro ao carregar a OS.'))
    } finally {
      setLoading(false)
    }
  }

  async function carregarOrdensTriagem() {
    const response = await adminFetch('/api/admin/os/triagem')
    const data = await response.json().catch(() => null)

    if (!response.ok) throw new Error(data?.error ?? 'Erro ao carregar as OS.')

    setEmpresasDestino((data?.empresasDestino ?? []) as EmpresaDestino[])

    setOrdens(
      (data?.data ?? []).map((item: OrdemServicoTriagemApi) => ({
        id: item.id,
        numero_os: item.numero_os,
        origem_os: getOrigemOsVisual(item),
        garantia: item.garantia ?? null,
        garantidor_id: item.garantidor_id ?? null,
        garantidor_nome: item.garantidores?.nome ?? null,
        referencia_garantidor: item.referencia_garantidor ?? null,
        created_at: item.created_at,
        status: item.status,
        prioridade: item.prioridade,
        modelo: item.modelo,
        numero_serie: item.numero_serie ?? null,
        defeito: item.defeito,
        parceiro_id: item.parceiro_id,
        cliente_nome: item.clientes?.nome ?? null,
        cliente_whatsapp: item.clientes?.whatsapp ?? null,
        cliente_endereco: formatarEnderecoCliente(item.clientes),
        cliente_cidade: item.clientes?.cidade?.trim() || null,
        categoria_nome: item.categorias?.nome ?? null,
        marca_nome: item.marcas?.nome ?? null,
        tecnico_nome: getNomeTecnico(item.parceiros),
        tecnico_whatsapp: item.parceiros?.whatsapp ?? null,
        fotos_count: item.fotos_count ?? 0,
        total: item.total ?? null,
        grupo_equipamento: item.grupo_equipamento || getGrupoEquipamento(item.categorias?.nome ?? null),
        tecnico_resposta: item.tecnico_resposta ?? null,
        tecnico_sugeridos: item.tecnico_sugeridos ?? [],
      }))
    )
  }

  const recarregarOrdensRef = useRef(carregarOrdensTriagem)
  recarregarOrdensRef.current = carregarOrdensTriagem

  useEffect(() => {
    function aoVoltar() {
      if (document.visibilityState !== 'visible') return
      void recarregarOrdensRef.current()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [])

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target

    if (['nomeCliente', 'cpfCnpj', 'whatsapp', 'email', 'cep', 'rua', 'numero', 'bairro', 'cidade', 'estado'].includes(name)) {
      setClienteSelecionado(null)
    }

    if (name === 'categoriaId') {
      setForm((prev) => ({
        ...prev,
        categoriaId: value,
        marcaId: '',
      }))
      return
    }

    if (name === 'cep') {
      setForm((prev) => ({ ...prev, cep: formatarCEP(value) }))
      return
    }

    if (name === 'whatsapp') {
      setForm((prev) => ({ ...prev, whatsapp: formatarTelefone(value) }))
      return
    }

    if (name === 'cpfCnpj') {
      setForm((prev) => ({ ...prev, cpfCnpj: formatarCpfCnpj(value) }))
      return
    }

    if (name === 'garantia' && value === 'NAO') {
      setForm((prev) => ({
        ...prev,
        garantia: 'NAO',
        dataCompra: '',
        numeroNf: '',
        localCompra: '',
      }))
      return
    }

    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleFotosChange(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    setFotos(Array.from(files))
  }

  async function buscarClientesExistentes(termo: string) {
    setBuscandoClientes(true)
    try {
      const response = await adminFetch(`/api/admin/os/criar?q=${encodeURIComponent(termo)}`)
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Erro ao buscar clientes.')

      setClientesSugeridos((data?.data ?? []) as ClienteSugestao[])
    } catch (err) {
      console.error('Erro ao buscar clientes:', err)
      setClientesSugeridos([])
    } finally {
      setBuscandoClientes(false)
    }
  }

  function usarCliente(cliente: ClienteSugestao) {
    setClienteSelecionado(cliente)
    setClientesSugeridos([])
    setForm((prev) => ({
      ...prev,
      nomeCliente: cliente.nome ?? prev.nomeCliente,
      cpfCnpj: cliente.cpf_cnpj ?? prev.cpfCnpj,
      whatsapp: cliente.whatsapp ?? prev.whatsapp,
      email: cliente.email ?? prev.email,
      cep: cliente.cep ?? prev.cep,
      rua: cliente.logradouro ?? prev.rua,
      numero: cliente.numero ?? prev.numero,
      bairro: cliente.bairro ?? prev.bairro,
      cidade: cliente.cidade ?? prev.cidade,
      estado: cliente.estado ?? prev.estado,
    }))
    void buscarEquipamentosCliente(cliente.id)
  }

  function limparClienteSelecionado() {
    setClienteSelecionado(null)
    setClientesSugeridos([])
    setEquipamentosCliente([])
    setEquipamentoSelecionado(null)
    setErroEquipamentos('')
    setForm((prev) => ({
      ...prev,
      garantiaAsc: 'NAO',
      garantiaAscOrigemOsId: null,
    }))
  }

  async function buscarEquipamentosCliente(clienteId: number) {
    setBuscandoEquipamentos(true)
    setErroEquipamentos('')
    setEquipamentosCliente([])
    setEquipamentoSelecionado(null)

    try {
      const response = await adminFetch(`/api/admin/clientes/equipamentos?clienteId=${clienteId}`)
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Erro ao carregar equipamentos.')
      setEquipamentosCliente((payload?.equipamentos ?? []) as EquipamentoCliente[])
    } catch (error) {
      setErroEquipamentos(error instanceof Error ? error.message : 'Erro ao carregar equipamentos.')
    } finally {
      setBuscandoEquipamentos(false)
    }
  }

  function usarEquipamento(equipamento: EquipamentoCliente) {
    setEquipamentoSelecionado(equipamento)
    setForm((prev) => ({
      ...prev,
      categoriaId: equipamento.categoria_id ? String(equipamento.categoria_id) : '',
      marcaId: equipamento.marca_id ? String(equipamento.marca_id) : '',
      modelo: equipamento.modelo ?? '',
      numeroSerie: equipamento.numero_serie ?? '',
      garantiaAsc: 'NAO',
      garantiaAscOrigemOsId: equipamento.garantia_asc?.ativa
        ? equipamento.garantia_asc.origem_os_id
        : null,
    }))
  }

  function cadastrarOutroEquipamento() {
    setEquipamentoSelecionado(null)
    setForm((prev) => ({
      ...prev,
      categoriaId: '',
      marcaId: '',
      modelo: '',
      numeroSerie: '',
      garantiaAsc: 'NAO',
      garantiaAscOrigemOsId: null,
    }))
  }

  async function buscarCep(cepInformado?: string) {
    const cepLimpo = (cepInformado ?? form.cep).replace(/\D/g, '')

    if (cepLimpo.length !== 8) return

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
      const data = await response.json()

      if (data.erro) {
        setErro('CEP não encontrado.')
        return
      }

      setForm((prev) => ({
        ...prev,
        rua: data.logradouro || prev.rua,
        bairro: data.bairro || prev.bairro,
        cidade: data.localidade || prev.cidade,
        estado: data.uf || prev.estado,
      }))
    } catch {
      setErro('Falha ao buscar o CEP.')
    }
  }

  async function salvarOS(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    setMensagem('')
    setLinkAberturaCriada(null)
    setSalvando(true)

    try {
      if (
        !form.nomeCliente.trim() ||
        !form.cpfCnpj.trim() ||
        !form.whatsapp.trim() ||
        !form.cep.trim() ||
        !form.categoriaId ||
        !form.marcaId ||
        !form.modelo.trim() ||
        !form.defeito.trim()
      ) {
        throw new Error('Preencha os campos obrigatórios da OS.')
      }

      if (
        form.garantia === 'SIM' &&
        (!form.dataCompra.trim() || !form.numeroNf.trim() || !form.localCompra.trim())
      ) {
        throw new Error('Para garantia/seguradora, informe a revenda, o número da NF e a data da compra.')
      }

      const response = await adminFetch('/api/admin/os/criar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          clienteId: clienteSelecionado?.id ?? null,
          equipamentoId: equipamentoSelecionado?.id ?? null,
        }),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Erro ao criar a OS.')

      const numeroOS = data.numeroOS
      const osCriada = { id: data.id }

      if (!osCriada?.id) throw new Error('A OS foi criada, mas o ID não retornou.')

      const categoriaNome = categorias.find((item) => String(item.id) === form.categoriaId)?.nome ?? ''
      const marcaNome = marcas.find((item) => String(item.id) === form.marcaId)?.nome ?? ''
      const enderecoCriado = juntarEndereco({
        logradouro: form.rua,
        numero: form.numero,
        bairro: form.bairro,
        cidade: form.cidade,
        estado: form.estado,
        cep: form.cep,
      })
      const garantiaCriada = form.garantia === 'SIM'
      const hrefAbertura = abrirWhatsApp(form.whatsapp, mensagemAberturaCliente({
        garantia: garantiaCriada,
        nome: form.nomeCliente,
        numeroOs: numeroOS ? String(numeroOS) : null,
        equipamento: [categoriaNome, marcaNome, form.modelo].filter(Boolean).join(' / '),
        defeito: form.defeito,
        endereco: enderecoCriado,
        fotos: 0,
      }))
      const aberturaPronta = garantiaCriada
        ? confirmacaoClientePronta({
          nome: form.nomeCliente,
          endereco: enderecoCriado,
          defeito: form.defeito,
          whatsapp: form.whatsapp,
        })
        : Boolean(hrefAbertura)
      setLinkAberturaCriada(aberturaPronta && hrefAbertura
        ? {
          href: hrefAbertura,
          rotulo: garantiaCriada ? 'Enviar confirmação ao cliente' : 'Avisar cliente no WhatsApp',
        }
        : null)
      setMensagem(`OS criada com sucesso: ${numeroOS}`)
      setForm(formInicial)
      setFotos([])
      setClienteSelecionado(null)
      setClientesSugeridos([])
      setEquipamentosCliente([])
      setEquipamentoSelecionado(null)
      setErroEquipamentos('')
      await carregarDados()
    } catch (err) {
      console.error('Erro ao salvar OS:', err)
      setErro(formatarErro(err, 'Ocorreu um erro ao salvar a OS.'))
    } finally {
      setSalvando(false)
    }
  }

  async function atribuirTecnico(osId: number, parceiroId: number) {
    setAtribuindoId(osId)
    setErro('')
    setMensagem('')

    try {
      const response = await adminFetch('/api/admin/os/triagem', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ osId, parceiroId }),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Erro ao atribuir técnico.')

      setMensagem('Técnico atribuído com sucesso.')
      await carregarDados()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao atribuir técnico.'))
    } finally {
      setAtribuindoId(null)
    }
  }

  async function atualizarStatusOS(osId: number, status: string) {
    setAtualizandoStatusId(osId)
    setErro('')
    setMensagem('')

    try {
      const response = await adminFetch('/api/admin/os/triagem', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ osId, status }),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Erro ao atualizar status.')

      setMensagem(data?.aviso || 'Status atualizado com sucesso.')
      await carregarDados()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao atualizar status.'))
    } finally {
      setAtualizandoStatusId(null)
    }
  }

  async function transferirOS() {
    if (!osTransferencia) return
    if (osTransferencia.status !== 'EM_TRIAGEM') {
      setErro('Por segurança, a transferência só é permitida enquanto a OS estiver em triagem.')
      setOsTransferencia(null)
      return
    }
    setTransferindoId(osTransferencia.id)
    setErro('')
    try {
      const response = await adminFetch('/api/admin/os/triagem', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId: osTransferencia.id,
          unidadeDestinoId: Number(unidadeDestinoId),
          motivoTransferencia,
        }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Erro ao transferir OS.')

      setMensagem(`OS ${osTransferencia.numero_os ?? ''} transferida para triagem da empresa destino.`)
      setOsTransferencia(null)
      setUnidadeDestinoId('')
      setMotivoTransferencia('')
      await carregarDados()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao transferir OS.'))
    } finally {
      setTransferindoId(null)
    }
  }

  return (
    <main className="min-h-screen bg-[#c7d3cf] p-4 md:p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Ordens de Serviço</h1>
            <p className="text-slate-500">Fila de triagem e gerenciamento dos chamados abertos</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => setMostrarFormulario((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              type="button"
            >
              <SaveIcon />
              {mostrarFormulario ? 'Fechar abertura' : 'Nova OS'}
            </button>

            <button
              onClick={() => router.push('/admin/dashboard')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-sm"
              type="button"
            >
              <HomeIcon />
              Dashboard
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificacoesAberta((prev) => !prev)}
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#edf3f0] px-4 py-3 text-sm text-slate-700 shadow-sm"
              >
                Notificacoes
                <span className={`ml-2 rounded-full px-2 py-0.5 text-xs text-white ${totalNotificacoes > 0 ? 'bg-orange-500' : 'bg-slate-400'}`}>
                  {totalNotificacoes}
                </span>
              </button>

              {notificacoesAberta && (
                <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-black text-slate-950">Alertas operacionais</p>
                    <button
                      type="button"
                      onClick={() => setNotificacoesAberta(false)}
                      className="rounded-md px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Fechar
                    </button>
                  </div>

                  {notificacoesOperacionais.length === 0 ? (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">
                      Nenhum alerta no momento.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notificacoesOperacionais.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setStatusFiltro(item.filtro)
                            setFilaFiltro(item.fila ?? '')
                            setNotificacoesAberta(false)
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-orange-300 hover:bg-orange-50"
                        >
                          <span className="text-xs font-bold text-slate-700">{item.label}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-black ${item.tone}`}>
                            {item.total}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button className="hidden items-center justify-center rounded-lg bg-[#edf3f0] px-4 py-3 text-sm text-slate-700 shadow-sm">
              Notificações
              <span className="ml-2 rounded-full bg-orange-500 px-2 py-0.5 text-xs text-white">
                7
              </span>
            </button>

            <button className="inline-flex items-center justify-center rounded-lg bg-slate-950 px-5 py-3 text-sm font-medium text-white shadow-sm">
              Paulo
            </button>
          </div>
        </header>

        {erro && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 whitespace-pre-wrap">
            {erro}
          </div>
        )}

        {mensagem && (
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <p>{mensagem}</p>
            {mensagem.startsWith('OS criada') && linkAberturaCriada && (
              <a
                href={linkAberturaCriada.href}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
              >
                {linkAberturaCriada.rotulo}
              </a>
            )}
          </div>
        )}

        {totalCriticas > 0 && (
          <button
            type="button"
            onClick={() => setStatusFiltro('CRITICA')}
            className="flex w-full items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-left shadow-sm"
          >
            <span>
              <strong className="block text-sm text-red-800">Atenção: existem OS críticas</strong>
              <span className="text-xs font-medium text-red-600">Clique para visualizar e priorizar o atendimento.</span>
            </span>
            <span className="rounded-full bg-red-600 px-3 py-1 text-sm font-black text-white">{totalCriticas}</span>
          </button>
        )}

        <section className="rounded-2xl bg-[#e8efec] p-4 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {resumoStatus.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setStatusFiltro(item.value)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                  statusFiltro === item.value
                    ? 'border-orange-500 bg-orange-50 text-orange-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {item.total}
                </span>
              </button>
            ))}
          </div>
        </section>

        {mostrarFormulario && (
        <form onSubmit={salvarOS} className="rounded-2xl bg-[#e8efec] p-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Nova Ordem de Serviço</h2>
              <p className="text-sm text-slate-500">Formulário espelhado da abertura do cliente</p>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-6 py-3 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <SaveIcon />
              {salvando ? 'Salvando...' : 'Salvar OS'}
            </button>
          </div>

          <div className="space-y-8">
            <section>
              <SectionTitle title="Dados do Cliente" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Input label="Nome Completo *" name="nomeCliente" value={form.nomeCliente} onChange={handleChange} />
                <Input label="CPF/CNPJ *" name="cpfCnpj" value={form.cpfCnpj} onChange={handleChange} />
                <Input label="WhatsApp *" name="whatsapp" value={form.whatsapp} onChange={handleChange} />
                <Input label="E-mail" name="email" value={form.email} onChange={handleChange} />
              </div>

              {clienteSelecionado ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-black">Cliente selecionado: {clienteSelecionado.nome ?? '-'}</p>
                      <p className="mt-1 font-semibold">
                        {clienteSelecionado.total_os} OS anterior(es)
                        {clienteSelecionado.ultima_os ? ` - ultima: ${clienteSelecionado.ultima_os}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={limparClienteSelecionado}
                      className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-black text-emerald-800 transition hover:bg-emerald-100"
                    >
                      Trocar cliente
                    </button>
                  </div>
                </div>
              ) : (
                (clientesSugeridos.length > 0 || buscandoClientes) && (
                  <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-black text-orange-900">Clientes encontrados</p>
                        <p className="text-xs font-semibold text-orange-800">
                          Use um cadastro existente para abrir OS de outro equipamento sem duplicar cliente.
                        </p>
                      </div>
                      {buscandoClientes && <span className="text-xs font-bold text-orange-700">Buscando...</span>}
                    </div>

                    <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {clientesSugeridos.map((cliente) => (
                        <button
                          key={cliente.id}
                          type="button"
                          onClick={() => usarCliente(cliente)}
                          className="rounded-lg border border-orange-200 bg-white p-3 text-left text-sm transition hover:border-orange-400 hover:shadow-sm"
                        >
                          <p className="truncate font-black text-slate-950">{cliente.nome ?? '-'}</p>
                          <p className="mt-1 text-xs font-semibold text-slate-600">{cliente.whatsapp ?? '-'}</p>
                          <p className="mt-1 truncate text-xs text-slate-500">{cliente.cpf_cnpj ?? 'Documento nao informado'}</p>
                          <p className="mt-2 text-xs font-bold text-orange-700">
                            {cliente.total_os} OS
                            {cliente.ultima_os ? ` - ultima ${cliente.ultima_os}` : ''}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </section>

            <section>
              <SectionTitle title="Endereço" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Input label="CEP *" name="cep" value={form.cep} onChange={handleChange} />
                <Input label="Rua" name="rua" value={form.rua} onChange={handleChange} />
                <Input label="Número" name="numero" value={form.numero} onChange={handleChange} />
                <Input label="Bairro" name="bairro" value={form.bairro} onChange={handleChange} />
                <Input label="Cidade" name="cidade" value={form.cidade} onChange={handleChange} />
                <Input label="Estado" name="estado" value={form.estado} onChange={handleChange} />
              </div>
            </section>

            <section>
              <SectionTitle title="Equipamento" />
              {clienteSelecionado && (
                <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-black text-blue-950">Equipamentos deste cliente</p>
                      <p className="text-xs font-semibold text-blue-700">
                        Selecione um equipamento para preencher os dados e manter o histórico.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={cadastrarOutroEquipamento}
                      className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-black text-blue-800"
                    >
                      + Cadastrar outro equipamento
                    </button>
                  </div>

                  {buscandoEquipamentos && (
                    <p className="mt-3 text-sm font-bold text-blue-700">Carregando equipamentos...</p>
                  )}
                  {erroEquipamentos && (
                    <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
                      {erroEquipamentos}
                    </p>
                  )}
                  {!buscandoEquipamentos && !erroEquipamentos && equipamentosCliente.length === 0 && (
                    <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-600">
                      Nenhum equipamento permanente cadastrado. Preencha os campos abaixo para criar o primeiro.
                    </p>
                  )}

                  {equipamentosCliente.length > 0 && (
                    <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {equipamentosCliente.map((equipamento) => (
                        <button
                          key={equipamento.id}
                          type="button"
                          onClick={() => usarEquipamento(equipamento)}
                          className={`rounded-lg border bg-white p-3 text-left transition ${
                            equipamentoSelecionado?.id === equipamento.id
                              ? 'border-blue-600 ring-2 ring-blue-200'
                              : 'border-blue-200 hover:border-blue-400'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-black text-slate-950">{equipamento.modelo}</p>
                            {equipamento.garantia_asc?.ativa && (
                              <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-black text-emerald-800">
                                GARANTIA ASC
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs font-semibold text-slate-600">
                            {nomeRelacao(equipamento.categorias)} · {nomeRelacao(equipamento.marcas)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Série: {equipamento.numero_serie || 'não informada'}
                          </p>
                          <p className="mt-2 text-xs font-bold text-blue-700">
                            {equipamento.total_os} OS
                            {equipamento.ultima_os ? ` · última ${equipamento.ultima_os}` : ''}
                          </p>
                          {equipamento.garantia_asc?.ativa && (
                            <p className="mt-2 text-xs font-black text-emerald-700">
                              Cobertura até {formatarDataCurta(equipamento.garantia_asc.ate)}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {equipamentoSelecionado && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-black text-emerald-900">
                        Equipamento selecionado: {equipamentoSelecionado.modelo}
                      </p>
                      <p className="text-xs font-semibold text-emerald-700">
                        Histórico preservado com {equipamentoSelecionado.total_os} atendimento(s).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={cadastrarOutroEquipamento}
                      className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-black text-emerald-800"
                    >
                      Trocar / novo
                    </button>
                  </div>
                  {equipamentoSelecionado.historico.length > 0 && (
                    <details className="mt-3 rounded-lg border border-emerald-200 bg-white p-3">
                      <summary className="cursor-pointer text-xs font-black text-emerald-800">
                        Ver histórico completo deste equipamento
                      </summary>
                      <div className="mt-3 grid gap-2 md:grid-cols-2">
                        {equipamentoSelecionado.historico.map((ordem) => (
                          <a
                            key={ordem.id}
                            href={`/admin/os/${ordem.id}`}
                            className="rounded-lg border border-slate-200 p-3 text-xs transition hover:border-orange-300"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-slate-950">{ordem.numero_os ?? `OS #${ordem.id}`}</span>
                              <span className="rounded-full bg-slate-100 px-2 py-1 font-bold text-slate-600">
                                {String(ordem.status ?? '-').replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="mt-2 font-semibold text-slate-600">
                              Defeito: {ordem.defeito || '-'}
                            </p>
                            {ordem.servico_executado && (
                              <p className="mt-1 text-slate-500">Serviço: {ordem.servico_executado}</p>
                            )}
                          </a>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Select
                  label="Categoria *"
                  name="categoriaId"
                  value={form.categoriaId}
                  onChange={handleChange}
                  options={categorias.map((categoria) => ({
                    value: String(categoria.id),
                    label: categoria.nome,
                  }))}
                  placeholder={loading ? 'Carregando...' : 'Selecione a categoria'}
                />

                <Select
                  label="Marca *"
                  name="marcaId"
                  value={form.marcaId}
                  onChange={handleChange}
                  options={marcasFiltradas.map((marca) => ({
                    value: String(marca.id),
                    label: marca.nome,
                  }))}
                  placeholder={
                    !form.categoriaId
                      ? 'Selecione a categoria primeiro'
                      : marcasFiltradas.length
                        ? 'Selecione a marca'
                        : 'Sem marcas para esta categoria'
                  }
                  disabled={!form.categoriaId}
                />

                <Input label="Modelo *" name="modelo" value={form.modelo} onChange={handleChange} />
                <Input label="Número de Série" name="numeroSerie" value={form.numeroSerie} onChange={handleChange} />
              </div>
            </section>

            {equipamentoSelecionado?.garantia_asc?.ativa && (
              <section className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
                <p className="text-xs font-black uppercase tracking-wide text-amber-700">Atenção à garantia ASC</p>
                <h3 className="mt-1 text-lg font-black text-amber-950">
                  Este equipamento possui serviço dentro dos 90 dias
                </h3>
                <p className="mt-1 text-sm font-semibold text-amber-800">
                  Origem: {equipamentoSelecionado.garantia_asc.origem_numero_os ?? `OS #${equipamentoSelecionado.garantia_asc.origem_os_id}`}
                  {' · '}válida até {formatarDataCurta(equipamentoSelecionado.garantia_asc.ate)}
                </p>
                {equipamentoSelecionado.garantia_asc.servico_executado && (
                  <p className="mt-2 rounded-lg bg-white px-3 py-2 text-sm text-slate-700">
                    Serviço anterior: {equipamentoSelecionado.garantia_asc.servico_executado}
                  </p>
                )}
                <label className="mt-3 block text-sm font-black text-amber-950">
                  Classificação desta nova OS
                  <select
                    value={form.garantiaAsc}
                    onChange={(event) => setForm((prev) => ({
                      ...prev,
                      garantiaAsc: event.target.value as 'SIM' | 'NAO',
                      garantiaAscOrigemOsId: equipamentoSelecionado.garantia_asc?.origem_os_id ?? null,
                    }))}
                    className="mt-1 h-11 w-full rounded-lg border border-amber-300 bg-white px-3 text-sm outline-none md:max-w-xl"
                  >
                    <option value="NAO">Novo defeito / fora da cobertura ASC</option>
                    <option value="SIM">Confirmar retorno em garantia ASC</option>
                  </select>
                </label>
                <p className="mt-2 text-xs font-semibold text-amber-700">
                  O sistema apenas alerta. A confirmação continua sendo decisão do administrativo.
                </p>
              </section>
            )}

            <section>
              <SectionTitle title="Garantia/Seguradora" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Select
                  label="OS em garantia?"
                  name="garantia"
                  value={form.garantia}
                  onChange={handleChange}
                  options={[
                    { value: 'NAO', label: 'Não' },
                    { value: 'SIM', label: 'Sim' },
                  ]}
                  placeholder="Selecione"
                />

                {form.garantia === 'SIM' && (
                  <div className="grid gap-4 rounded-xl border border-blue-200 bg-blue-50 p-4 md:col-span-2 md:grid-cols-3 xl:col-span-4">
                    <p className="text-xs font-black uppercase tracking-wide text-blue-800 md:col-span-3">Dados da compra</p>
                    <Input
                      label="Data da compra"
                      name="dataCompra"
                      value={form.dataCompra}
                      onChange={handleChange}
                      type="date"
                    />
                    <Input label="Número da NF" name="numeroNf" value={form.numeroNf} onChange={handleChange} />
                    <Input label="Revenda/Loja de origem" name="localCompra" value={form.localCompra} onChange={handleChange} />
                  </div>
                )}
              </div>
            </section>

            <section>
              <SectionTitle title="Fotos da OS" />
              <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFotosChange}
                  className="block w-full text-sm"
                />

                {fotos.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    {fotos.length} arquivo(s) selecionado(s)
                  </p>
                )}
              </div>
            </section>

            <section>
              <SectionTitle title="Defeito Relatado" />
              <textarea
                name="defeito"
                value={form.defeito}
                onChange={handleChange}
                rows={5}
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500"
                placeholder="Descreva o defeito informado pelo cliente..."
              />
            </section>

            <section>
              <SectionTitle title="Triagem Administrativa" />
              <div className="grid gap-4 md:grid-cols-2">
                <Select
                  label="Prioridade"
                  name="prioridade"
                  value={form.prioridade}
                  onChange={handleChange}
                  options={[
                    { value: 'NORMAL', label: 'Normal' },
                    { value: 'URGENTE', label: 'Urgente' },
                  ]}
                  placeholder="Selecione"
                />

                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                  Upload de fotos da OS para o bucket os-fotos.
                </div>
              </div>

              <textarea
                name="observacaoInterna"
                value={form.observacaoInterna}
                onChange={handleChange}
                rows={4}
                className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500"
                placeholder="Observação interna da triagem..."
              />
            </section>
          </div>
        </form>
        )}

        <section className="rounded-2xl bg-[#e8efec] p-6 shadow-sm">
          <div className="mb-4 space-y-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Triagem de Ordens de Serviço</h2>
              <p className="text-sm text-slate-500">
                OS novas e abertas para análise, priorização e atribuição de técnico externo
              </p>
              {filaFiltro === 'sem-tecnico' && (
                <button
                  type="button"
                  onClick={() => setFilaFiltro('')}
                  className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                >
                  Mostrando OS sem técnico há 3 dias ou mais. Ver todas
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar OS, série, cliente, equipamento..."
                className={`w-full rounded-lg border px-4 py-2 outline-none focus:border-orange-500 sm:w-72 ${busca.trim() ? 'border-orange-400 bg-orange-50' : 'border-slate-300 bg-white'}`}
              />

              <select
                value={statusFiltro}
                onChange={(e) => {
                  setStatusFiltro(e.target.value)
                  setFilaFiltro('')
                }}
                className={classeFiltroOs(statusFiltro !== 'TODAS')}
              >
                <option value="TODAS">Todas</option>
                <option value="NOVA">Nova</option>
                <option value="EM_TRIAGEM">Em Triagem</option>
                <option value="AGUARDANDO_COLETA">Aguardando coleta</option>
                <option value="EM_ATENDIMENTO">Em Atendimento</option>
                <option value="PRONTO_AGUARDANDO_ENTREGA">Pronto aguardando entrega</option>
                <option value="AGUARDANDO_REVISAO">Revisão da equipe</option>
                <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                <option value="AGUARDANDO_PECA">Aguardando Peça</option>
                <option value="CRITICA">Crítica</option>
                <option value="FINALIZADA">Finalizada</option>
                <option value="ENCERRADA_SEM_REPARO">Encerrada sem reparo</option>
              </select>

              <select
                value={origemFiltro}
                onChange={(e) => {
                  const valor = e.target.value
                  setOrigemFiltro(valor)
                  if (valor !== 'TODAS' && valor !== 'GARANTIA_SEGURADORA') setGarantidorFiltro('TODAS')
                }}
                aria-label="Filtrar por origem"
                className={classeFiltroOs(origemFiltro !== 'TODAS')}
              >
                {ORIGEM_FILTROS.map((origem) => (
                  <option key={origem.value} value={origem.value}>
                    {origem.label}
                  </option>
                ))}
              </select>

              <select
                value={garantidorFiltro}
                onChange={(e) => {
                  const valor = e.target.value
                  setGarantidorFiltro(valor)
                  if (valor !== 'TODAS') setOrigemFiltro('GARANTIA_SEGURADORA')
                }}
                aria-label="Filtrar por garantidora"
                className={classeFiltroOs(garantidorFiltro !== 'TODAS', true)}
              >
                <option value="TODAS">Todas as garantidoras</option>
                {garantidorasDisponiveis.map((garantidora) => (
                  <option key={garantidora.id} value={garantidora.id}>
                    {garantidora.nome}
                  </option>
                ))}
              </select>

              <select
                value={grupoFiltro}
                onChange={(e) => setGrupoFiltro(e.target.value)}
                aria-label="Filtrar por linha"
                className={classeFiltroOs(grupoFiltro !== 'TODAS')}
              >
                {GRUPOS_FILTRO.map((grupo) => (
                  <option key={grupo.value} value={grupo.value}>
                    {grupo.label}
                  </option>
                ))}
              </select>

              <select
                value={cidadeFiltro}
                onChange={(e) => setCidadeFiltro(e.target.value)}
                aria-label="Filtrar por cidade"
                className={classeFiltroOs(cidadeFiltro !== 'TODAS')}
              >
                <option value="TODAS">Todas as cidades</option>
                {cidadesDisponiveis.map((cidade) => (
                  <option key={cidade} value={cidade}>
                    {cidade}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <KanbanOSBoard
            colunas={colunasStatus}
            atribuindoId={atribuindoId}
            atualizandoStatusId={atualizandoStatusId}
            onAtribuirTecnico={atribuirTecnico}
            onAtualizarStatus={atualizarStatusOS}
            onTransferir={(os) => {
              setOsTransferencia(os)
              setUnidadeDestinoId('')
              setMotivoTransferencia('')
            }}
            onAbrirDetalhes={(osId) => router.push(`/admin/os/${osId}`)}
          />

          {osTransferencia && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
              <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
                <p className="text-xs font-black uppercase tracking-wide text-orange-600">Transferência controlada</p>
                <h2 className="mt-1 text-xl font-black text-slate-950">Transferir {osTransferencia.numero_os ?? 'OS'}</h2>
                <p className="mt-2 text-sm text-slate-600">A OS vai para a triagem da empresa destino e ficará sem técnico atribuído.</p>
                <label className="mt-4 block text-sm font-bold text-slate-700">Empresa destino
                  <select value={unidadeDestinoId} onChange={(event) => setUnidadeDestinoId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5">
                    <option value="">Selecione</option>
                    {empresasDestino.map((empresa) => <option key={empresa.id} value={empresa.id}>{empresa.nome_fantasia ?? `Empresa #${empresa.id}`}</option>)}
                  </select>
                </label>
                <label className="mt-4 block text-sm font-bold text-slate-700">Motivo da transferência
                  <textarea value={motivoTransferencia} onChange={(event) => setMotivoTransferencia(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Ex.: atendimento será realizado pela Eletrônica Paulista." />
                </label>
                <div className="mt-5 flex justify-end gap-3">
                  <button type="button" onClick={() => setOsTransferencia(null)} disabled={transferindoId === osTransferencia.id} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">Cancelar</button>
                  <button type="button" onClick={() => void transferirOS()} disabled={!unidadeDestinoId || !motivoTransferencia.trim() || transferindoId === osTransferencia.id} className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-black text-white disabled:opacity-50">{transferindoId === osTransferencia.id ? 'Transferindo...' : 'Confirmar transferência'}</button>
                </div>
              </div>
            </div>
          )}

          <div className="hidden overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-[1600px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3">OS</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Endereço</th>
                  <th className="px-4 py-3">Equipamento</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Técnico</th>
                  <th className="px-4 py-3">3 mais próximos</th>
                  <th className="px-4 py-3">Ações</th>
                </tr>
              </thead>

              <tbody>
                {ordensFiltradas.map((os) => (
                  <tr key={os.id} className="border-t align-top">
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{os.numero_os ?? '-'}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{os.cliente_nome ?? '-'}</div>
                      <div className="text-xs text-slate-500">{os.cliente_whatsapp ?? '-'}</div>
                    </td>
                    <td className="px-4 py-3 max-w-[280px] text-slate-600">
                      {os.cliente_endereco ?? '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{os.modelo ?? '-'}</div>
                      <div className="text-xs text-slate-500">
                        {[os.categoria_nome, os.marca_nome].filter(Boolean).join(' / ') || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={os.status ?? 'NOVA'} />
                      <div className="mt-1 text-xs text-slate-500">{os.prioridade ?? 'NORMAL'}</div>
                      <select
                        value={os.status ?? 'NOVA'}
                        disabled={atualizandoStatusId === os.id}
                        onChange={(event) => atualizarStatusOS(os.id, event.target.value)}
                        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        <option value="NOVA">Nova</option>
                        <option value="EM_TRIAGEM">Em Triagem</option>
                        <option value="AGUARDANDO_COLETA">Aguardando coleta</option>
                        <option value="EM_ATENDIMENTO">Em Atendimento</option>
                        <option value="PRONTO_AGUARDANDO_ENTREGA">Pronto aguardando entrega</option>
                        <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                        <option value="AGUARDANDO_PECA">Aguardando Peça</option>
                        <option value="CRITICA">Crítica</option>
                        <option value="FINALIZADA">Finalizada</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {os.tecnico_nome ? (
                        <span className="font-medium text-emerald-700">{os.tecnico_nome}</span>
                      ) : (
                        <span className="text-slate-400">Não atribuído</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="grid gap-2">
                        {(os.tecnico_sugeridos ?? []).map((tecnico) => (
                          <button
                            key={tecnico.id}
                            type="button"
                            disabled={atribuindoId === os.id}
                            onClick={() => atribuirTecnico(os.id, tecnico.id)}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-orange-300 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <TecnicoSugestao tecnico={tecnico} />
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">
                              atribuir
                            </span>
                          </button>
                        ))}

                        {!os.tecnico_sugeridos?.length && (
                          <span className="text-sm text-slate-500">Nenhum técnico ativo.</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => router.push(`/admin/os/${os.id}`)}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white"
                        >
                          <OpenIcon />
                          Ver detalhes
                        </button>

                        {os.tecnico_whatsapp && (
                          <a
                            href={criarLinkWhatsAppTecnico(os)}
                            target="_blank"
                            rel="noreferrer"
                            title="Enviar OS, endereço e mapa ao técnico"
                            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
                          >
                            WhatsApp técnico
                          </a>
                        )}
                        <BotaoAvisoCliente os={os} />
                        <BotaoAprovacaoCliente os={os} />
                        <BotaoVerTecnico os={os} />

                        <span className="text-xs text-slate-500">
                          {new Date(os.created_at).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}

                {!ordensFiltradas.length && (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-500" colSpan={8}>
                      Nenhuma OS encontrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  )
}

function Input({
  label,
  name,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  name: string
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  type?: string
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500"
      />
    </div>
  )
}

function TecnicoSugestao({
  tecnico,
  index,
  compact = false,
}: {
  tecnico: TecnicoSugerido
  index?: number
  compact?: boolean
}) {
  const distancia = formatarDistanciaTecnico(tecnico)
  const criterio = formatarLocalidadeTecnico(tecnico)

  return (
    <span className="block min-w-0">
      <span className={`${compact ? 'text-[11px]' : 'text-xs'} block truncate font-semibold text-slate-800`}>
        {typeof index === 'number' ? `${index + 1}. ` : ''}
        {tecnico.nome}
      </span>
      <span className="mt-1 flex min-w-0 items-center gap-1.5">
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-bold ${
            distancia ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
          } ${compact ? 'text-[10px]' : 'text-[11px]'}`}
        >
          {distancia ?? 'sem km'}
        </span>
        {criterio && (
          <span className={`${compact ? 'text-[10px]' : 'text-[11px]'} truncate text-slate-500`}>
            {criterio}
          </span>
        )}
      </span>
    </span>
  )
}

function KanbanOSBoard({
  colunas,
  atribuindoId,
  atualizandoStatusId,
  onAtribuirTecnico,
  onAtualizarStatus,
  onTransferir,
  onAbrirDetalhes,
}: {
  colunas: Array<(typeof STATUS_BOARD)[number] & { ordens: OrdemServico[] }>
  atribuindoId: number | null
  atualizandoStatusId: number | null
  onAtribuirTecnico: (osId: number, parceiroId: number) => void
  onAtualizarStatus: (osId: number, status: string) => void
  onTransferir: (os: OrdemServico) => void
  onAbrirDetalhes: (osId: number) => void
}) {
  const [tecnicoAbertoId, setTecnicoAbertoId] = useState<number | null>(null)
  const ordensHorizontais = colunas.flatMap((coluna) =>
    coluna.ordens.map((os) => ({
      ...os,
      colunaLabel: coluna.label,
      colunaAccent: coluna.accent,
    }))
  )
  const alertasSemTecnico = ordensHorizontais.filter((os) => getDiasSemTecnico(os) >= 3).length

  return (
    <div className="rounded-xl border border-slate-300 bg-[#cfdad6] p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Relação horizontal de OS</h3>
          <p className="text-xs text-slate-600">
            Cards compactos para visualizar mais chamados por tela
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {alertasSemTecnico > 0 && (
            <span className="animate-pulse rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
              {alertasSemTecnico} OS +3 dias sem tecnico
            </span>
          )}
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600">
            {ordensHorizontais.length} OS
          </span>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
        {ordensHorizontais.map((os) => {
          const diasSemTecnico = getDiasSemTecnico(os)
          const temAlertaSemTecnico = diasSemTecnico >= 3

          return (
          <article
            key={os.id}
            className={`relative min-h-[230px] overflow-hidden rounded-lg border bg-[#f4f7f5] p-2 pl-3 shadow-sm transition-shadow hover:shadow-md ${
              temAlertaSemTecnico ? 'border-red-500 ring-2 ring-red-200' : 'border-slate-300'
            }`}
          >
            <span className={`absolute inset-y-0 left-0 w-1 ${faixaOrigemCard(os)}`} aria-hidden="true" />
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                {os.referencia_garantidor?.trim() && (
                  <p className="truncate text-[10px] font-bold text-amber-700">{os.referencia_garantidor.trim()}</p>
                )}
                <p className="truncate text-xs font-bold text-slate-950">{os.numero_os ?? '-'}</p>
                <p className="truncate text-[11px] text-slate-500">{os.colunaLabel}</p>
              </div>
              {os.status === 'NOVA' ? (
                <span className="mt-1 h-3 w-3 shrink-0 animate-ping rounded-full bg-emerald-500 shadow-sm" />
              ) : (
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${os.colunaAccent}`} />
              )}
            </div>

            <OrigemBadge origem={os.origem_os} compact />
            {os.garantidor_nome && (
              <p className="mt-1 truncate text-[10px] font-bold text-amber-700">
                Garantidor: {os.garantidor_nome}
              </p>
            )}

            {os.status === 'NOVA' && (
              <div className="mt-2 mb-2 animate-pulse rounded-md border border-emerald-500 bg-emerald-100 px-2 py-1 text-center text-[11px] font-bold text-emerald-800 shadow-sm">
                NOVA OS
              </div>
            )}

            {temAlertaSemTecnico && (
              <div className="mb-2 animate-pulse rounded-md bg-red-600 px-2 py-1 text-center text-[11px] font-bold text-white">
                {diasSemTecnico} dias sem tecnico
              </div>
            )}

            <div className="space-y-1">
              <p className="truncate text-xs font-semibold text-slate-900">{os.cliente_nome ?? '-'}</p>
              <p className="truncate text-[11px] text-slate-500">{os.cliente_whatsapp ?? '-'}</p>
              <p className="line-clamp-2 text-[11px] leading-4 text-slate-600">{os.cliente_endereco ?? '-'}</p>
              <p className="truncate rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-950 shadow-sm">
                {formatarEquipamentoResumo(os)}
              </p>
            </div>

            <select
              value={os.status ?? 'NOVA'}
              disabled={atualizandoStatusId === os.id}
              onChange={(event) => onAtualizarStatus(os.id, event.target.value)}
              className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] outline-none focus:border-orange-500"
            >
              <option value="NOVA">Nova</option>
              <option value="EM_TRIAGEM">Em Triagem</option>
              <option value="AGUARDANDO_COLETA">Aguardando coleta</option>
              <option value="EM_ATENDIMENTO">Em Atendimento</option>
              <option value="PRONTO_AGUARDANDO_ENTREGA">Pronto aguardando entrega</option>
              <option value="AGUARDANDO_APROVACAO">Aguard. Aprov.</option>
              <option value="AGUARDANDO_PECA">Aguard. Peça</option>
              <option value="CRITICA">Crítica</option>
              <option value="FINALIZADA">Finalizada</option>
            </select>

            {tecnicoAceitou(os) && (
              <div className="mt-2 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                Aceito pelo técnico
              </div>
            )}

            <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={tecnicoAbertoId === os.id}
                onChange={() => setTecnicoAbertoId((atual) => (atual === os.id ? null : os.id))}
                className="h-3.5 w-3.5 accent-orange-500"
              />
              Técnico
            </label>

            {tecnicoAbertoId === os.id && (
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-md border border-slate-300 bg-[#eef3f1] p-1">
                {(os.tecnico_sugeridos ?? []).map((tecnico, index) => (
                  <button
                    key={tecnico.id}
                    type="button"
                    disabled={atribuindoId === os.id}
                    onClick={() => onAtribuirTecnico(os.id, tecnico.id)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-left text-[11px] hover:border-orange-400 hover:bg-orange-50"
                  >
                    <TecnicoSugestao tecnico={tecnico} index={index} compact />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onAbrirDetalhes(os.id)}
                className="rounded-md bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-white"
              >
                Detalhes
              </button>

              {os.tecnico_whatsapp ? (
                <a
                  href={criarLinkWhatsAppTecnico(os)}
                  target="_blank"
                  rel="noreferrer"
                  title="Enviar OS, endereço e mapa ao técnico"
                  className="rounded-md bg-emerald-600 px-2 py-1.5 text-center text-[11px] font-medium text-white"
                >
                  Técnico
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="rounded-md bg-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-400"
                >
                  Técnico
                </button>
              )}
            </div>
            <BotaoAvisoCliente os={os} className="mt-1.5 block w-full" />
            <BotaoAprovacaoCliente os={os} className="mt-1.5 block w-full" />
            <BotaoVerTecnico os={os} className="mt-1.5 block w-full" />
            {os.status === 'EM_TRIAGEM' && (
              <button type="button" onClick={() => onTransferir(os)} className="mt-1.5 w-full rounded-md border border-orange-300 bg-orange-50 px-2 py-1.5 text-[11px] font-bold text-orange-800 hover:bg-orange-100">
                Transferir OS
              </button>
            )}
          </article>
          )
        })}

        {!ordensHorizontais.length && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-8 text-center text-sm text-slate-500">
            Nenhuma OS encontrada.
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-[1320px] gap-4">
        {colunas.map((coluna) => (
          <section
            key={coluna.value}
            className="min-h-[520px] w-[270px] shrink-0 rounded-xl border border-slate-300 bg-[#cfdad6]"
          >
            <div className="sticky top-0 z-10 rounded-t-xl border-b border-slate-300 bg-[#c7d3cf] px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${coluna.accent}`} />
                  <h3 className="text-sm font-semibold text-slate-800">{coluna.label}</h3>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {coluna.ordens.length}
                </span>
              </div>
            </div>

            <div className="space-y-3 p-3">
              {coluna.ordens.map((os) => (
                <article
                  key={os.id}
                  className="rounded-lg border border-slate-300 bg-[#f4f7f5] p-3 shadow-sm"
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">{os.numero_os ?? '-'}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(os.created_at).toLocaleString('pt-BR')}
                      </div>
                      <div className="mt-2">
                        <OrigemBadge origem={os.origem_os} />
                        {os.garantidor_nome && (
                          <p className="mt-1 truncate text-xs font-bold text-amber-700">
                            Garantidor: {os.garantidor_nome}
                          </p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={os.status ?? 'NOVA'} />
                  </div>

                  <div className="space-y-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">{os.cliente_nome ?? '-'}</p>
                      <p className="text-xs text-slate-500">{os.cliente_whatsapp ?? '-'}</p>
                    </div>

                    <p className="line-clamp-2 text-xs text-slate-600">{os.cliente_endereco ?? '-'}</p>

                    <div className="rounded-lg bg-slate-100 px-3 py-2">
                      <p className="font-medium text-slate-800">{os.modelo ?? '-'}</p>
                      <p className="text-xs text-slate-500">
                        {[os.categoria_nome, os.marca_nome].filter(Boolean).join(' / ') || '-'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2">
                    <select
                      value={os.status ?? 'NOVA'}
                      disabled={atualizandoStatusId === os.id}
                      onChange={(event) => onAtualizarStatus(os.id, event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                    >
                      <option value="NOVA">Nova</option>
                      <option value="EM_TRIAGEM">Em Triagem</option>
                      <option value="AGUARDANDO_COLETA">Aguardando coleta</option>
                      <option value="EM_ATENDIMENTO">Em Atendimento</option>
                      <option value="PRONTO_AGUARDANDO_ENTREGA">Pronto aguardando entrega</option>
                      <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                      <option value="AGUARDANDO_PECA">Aguardando Peça</option>
                      <option value="CRITICA">Crítica</option>
                      <option value="FINALIZADA">Finalizada</option>
                    </select>

                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <p className="mb-2 text-xs font-semibold text-slate-500">Técnico</p>
                      {os.tecnico_nome ? (
                        <div>
                          <p className="text-sm font-semibold text-emerald-700">{os.tecnico_nome}</p>
                          {tecnicoAceitou(os) && (
                            <p className="mt-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                              Aceito pelo técnico
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400">Não atribuído</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={tecnicoAbertoId === os.id}
                        onChange={() =>
                          setTecnicoAbertoId((atual) => (atual === os.id ? null : os.id))
                        }
                        className="h-4 w-4 accent-orange-500"
                      />
                      Selecionar técnico
                    </label>

                    {tecnicoAbertoId === os.id && (
                      <div className="space-y-2 rounded-lg border border-slate-300 bg-[#eef3f1] p-2">
                        {(os.tecnico_sugeridos ?? []).map((tecnico, index) => (
                          <button
                            key={tecnico.id}
                            type="button"
                            disabled={atribuindoId === os.id}
                            onClick={() => onAtribuirTecnico(os.id, tecnico.id)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left transition hover:border-orange-400 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <TecnicoSugestao tecnico={tecnico} index={index} />
                          </button>
                        ))}

                        {!os.tecnico_sugeridos?.length && (
                          <span className="text-xs text-slate-500">Nenhum técnico ativo.</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onAbrirDetalhes(os.id)}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white"
                    >
                      <OpenIcon />
                      Detalhes
                    </button>

                    {os.tecnico_whatsapp ? (
                      <a
                        href={criarLinkWhatsAppTecnico(os)}
                        target="_blank"
                        rel="noreferrer"
                        title="Enviar OS, endereço e mapa ao técnico"
                        className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
                      >
                        Técnico
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-400"
                      >
                        Técnico
                      </button>
                    )}
                  </div>
                  <BotaoAvisoCliente os={os} className="mt-2 block w-full" />
                  <BotaoAprovacaoCliente os={os} className="mt-2 block w-full" />
                  <BotaoVerTecnico os={os} className="mt-2 block w-full" />
                </article>
              ))}

              {!coluna.ordens.length && (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-8 text-center text-sm text-slate-500">
                  Nenhuma OS neste status.
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function Select({
  label,
  name,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
}: {
  label: string
  name: string
  value: string
  onChange: ChangeEventHandler<HTMLSelectElement>
  options: Array<{ value: string; label: string }>
  placeholder: string
  disabled?: boolean
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <select
        name={name}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function classeFiltroOs(ativo: boolean, largo = false) {
  return `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-orange-500 sm:w-auto ${largo ? 'sm:max-w-[18rem]' : 'sm:max-w-[14rem]'} ${
    ativo ? 'border-orange-400 bg-orange-50 font-semibold text-slate-900' : 'border-slate-300 bg-white text-slate-700'
  }`
}

function faixaOrigemCard(os: { origem_os?: string | null; garantia?: boolean | null; garantidor_id?: number | null }) {
  const origem = getOrigemOsVisual(os)
  if (origem === 'PORTAL_CLIENTE') return 'bg-blue-500'
  if (origem === 'GARANTIA_SEGURADORA') return 'bg-amber-400'
  if (origem === 'AVULSO_ADMIN') return 'bg-violet-500'
  return 'bg-slate-400'
}

function OrigemBadge({ origem, compact = false }: { origem?: string | null; compact?: boolean }) {
  const origemNormalizada = normalizarOrigemOs(origem)
  const cls =
    origemNormalizada === 'PORTAL_CLIENTE'
      ? 'border-blue-200 bg-blue-50 text-blue-700'
      : origemNormalizada === 'GARANTIA_SEGURADORA'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : origemNormalizada === 'AVULSO_ADMIN'
          ? 'border-violet-200 bg-violet-50 text-violet-700'
          : 'border-slate-200 bg-slate-50 text-slate-700'

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full border font-bold ${cls} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      }`}
    >
      <span className="truncate">{formatarOrigemOs(origemNormalizada)}</span>
    </span>
  )
}

function normalizarOrigemOs(origem?: string | null) {
  const valor = String(origem ?? '').trim().toUpperCase()
  if (valor === 'PORTAL_CLIENTE') return valor
  if (valor === 'GARANTIA_ASC') return valor
  if (valor === 'GARANTIA_SEGURADORA') return valor
  if (valor === 'AVULSO_ADMIN') return valor
  return 'ABERTURA_INTERNA'
}

function getOrigemOsVisual(os: {
  origem_os?: string | null
  garantia?: boolean | null
  garantidor_id?: number | null
}) {
  if (os.garantia || os.garantidor_id) return 'GARANTIA_SEGURADORA'
  return normalizarOrigemOs(os.origem_os)
}

function formatarOrigemOs(origem?: string | null) {
  const valor = normalizarOrigemOs(origem)
  if (valor === 'PORTAL_CLIENTE') return 'Portal Cliente'
  if (valor === 'GARANTIA_ASC') return 'Garantia ASC'
  if (valor === 'GARANTIA_SEGURADORA') return 'Garantia/Seguradora'
  if (valor === 'AVULSO_ADMIN') return 'Avulso/Admin'
  return 'Abertura Interna'
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === 'NOVA'
      ? 'animate-pulse bg-emerald-500 text-white shadow-sm shadow-emerald-300'
      : status === 'FINALIZADA'
      ? 'bg-emerald-100 text-emerald-700'
      : status === 'ENCERRADA_SEM_REPARO'
        ? 'bg-slate-200 text-slate-700'
      : status === 'EM_ATENDIMENTO'
        ? 'bg-blue-100 text-blue-700'
        : status === 'EM_TRIAGEM'
          ? 'bg-amber-100 text-amber-700'
          : status === 'AGUARDANDO_COLETA'
            ? 'bg-orange-100 text-orange-700'
          : status === 'PRONTO_AGUARDANDO_ENTREGA'
            ? 'bg-emerald-100 text-emerald-700'
          : status === 'AGUARDANDO_APROVACAO'
            ? 'bg-cyan-100 text-cyan-700'
            : status === 'AGUARDANDO_PECA'
              ? 'bg-violet-100 text-violet-700'
              : status === 'CRITICA'
                ? 'bg-red-100 text-red-700'
                : 'bg-slate-100 text-slate-700'

  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>{formatarStatusOs(status)}</span>
}

function formatarStatusOs(status?: string | null) {
  const labels: Record<string, string> = {
    NOVA: 'Nova',
    EM_TRIAGEM: 'Em triagem',
    AGUARDANDO_COLETA: 'Aguardando coleta',
    EM_ATENDIMENTO: 'Em atendimento',
    AGUARDANDO_REVISAO: 'Revisao admin',
    AGUARDANDO_APROVACAO: 'Aguardando aprovacao',
    AGUARDANDO_PECA: 'Aguardando peca',
    PRONTO_AGUARDANDO_ENTREGA: 'Pronto/entrega',
    CRITICA: 'Critica',
    FINALIZADA: 'Finalizada',
    ENCERRADA_SEM_REPARO: 'Encerrada sem reparo',
  }

  return labels[String(status ?? '')] ?? String(status ?? '-')
}

function formatarCEP(valor: string) {
  const apenasNumeros = valor.replace(/\D/g, '').slice(0, 8)
  if (apenasNumeros.length <= 5) return apenasNumeros
  return `${apenasNumeros.slice(0, 5)}-${apenasNumeros.slice(5)}`
}

function formatarTelefone(valor: string) {
  const apenasNumeros = valor.replace(/\D/g, '').slice(0, 11)

  if (apenasNumeros.length <= 2) return apenasNumeros
  if (apenasNumeros.length <= 6) return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(2)}`
  if (apenasNumeros.length <= 10) {
    return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(2, 6)}-${apenasNumeros.slice(6)}`
  }
  return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(2, 7)}-${apenasNumeros.slice(7)}`
}

function formatarCpfCnpj(valor: string) {
  const numeros = valor.replace(/\D/g, '').slice(0, 14)

  if (numeros.length <= 11) {
    return numeros
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }

  return numeros
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1.$2')
    .replace(/(\d{4})(\d)/, '$1/$2')
    .replace(/(\d{2})$/, '-$1')
}

function getTermoBuscaCliente(cpfCnpj: string, nomeCliente: string, whatsappCliente: string) {
  const documento = cpfCnpj.replace(/\D/g, '')
  if (documento.length >= 3) return cpfCnpj.trim()

  const whatsapp = whatsappCliente.replace(/\D/g, '')
  if (whatsapp.length >= 3) return whatsappCliente.trim()

  return nomeCliente.trim()
}

function formatarEnderecoCliente(cliente: OrdemServicoTriagemApi['clientes']) {
  return juntarEndereco(cliente) || null
}

function getNomeTecnico(tecnico: OrdemServicoTriagemApi['parceiros']) {
  if (!tecnico) return null
  return tecnico.responsavel ?? tecnico.nome_fantasia ?? tecnico.razao_social ?? null
}

function formatarEquipamentoResumo(os: OrdemServico) {
  const tipo = os.categoria_nome || 'Equipamento'
  const modelo = os.modelo?.trim()

  if (!modelo) return tipo
  return `${tipo} - ${modelo}`
}

function getDiasSemTecnico(os: OrdemServico) {
  if (os.status === 'FINALIZADA' || os.tecnico_nome) return 0

  const criadaEm = new Date(os.created_at).getTime()
  if (Number.isNaN(criadaEm)) return 0

  const dias = Math.floor((Date.now() - criadaEm) / (1000 * 60 * 60 * 24))
  return Math.max(0, dias)
}

function tecnicoAceitou(os: OrdemServico) {
  return os.tecnico_resposta?.acao === 'ACEITE_TECNICO'
}

function formatarDistanciaTecnico(tecnico: TecnicoSugerido) {
  if (tecnico.distancia_km === null) return null

  return `${tecnico.distancia_km.toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  })} km`
}

function formatarLocalidadeTecnico(tecnico: TecnicoSugerido) {
  const local = [tecnico.cidade, tecnico.estado].filter(Boolean).join(' / ')
  return local || tecnico.criterio || ''
}

function criarLinkWhatsAppTecnico(os: OrdemServico) {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
  const linkChamado =
    os.numero_os && os.parceiro_id
      ? `${baseUrl}/tecnico/chamado?os=${encodeURIComponent(os.numero_os)}&tecnico=${os.parceiro_id}`
      : ''
  return abrirWhatsApp(os.tecnico_whatsapp, mensagemTecnico({
    tecnicoNome: os.tecnico_nome,
    numeroOs: os.numero_os ?? `OS #${os.id}`,
    clienteNome: os.cliente_nome,
    endereco: os.cliente_endereco,
    equipamento: [os.categoria_nome, os.marca_nome, os.modelo].filter(Boolean).join(' / '),
    defeito: os.defeito,
    linkChamado,
    linkPainel: `${baseUrl}/tecnico/painel`,
  }))
}

function linkAvisoCliente(os: OrdemServico) {
  return abrirWhatsApp(os.cliente_whatsapp, mensagemAberturaCliente({
    garantia: atendimentoGarantiaOuSeguro(os.garantia, os.origem_os),
    nome: os.cliente_nome,
    numeroOs: os.numero_os,
    equipamento: [os.categoria_nome, os.marca_nome, os.modelo].filter(Boolean).join(' / '),
    defeito: os.defeito,
    endereco: os.cliente_endereco,
    fotos: os.fotos_count ?? 0,
  }))
}

function BotaoAvisoCliente({ os, className = 'block w-full' }: { os: OrdemServico, className?: string }) {
  if (!statusRecebeAvisoAbertura(os.status)) return null
  const garantia = atendimentoGarantiaOuSeguro(os.garantia, os.origem_os)
  const temWhatsapp = Boolean(abrirWhatsApp(os.cliente_whatsapp))
  if (!garantia && !temWhatsapp) return null
  const pronto = garantia
    ? confirmacaoClientePronta({
      nome: os.cliente_nome,
      endereco: os.cliente_endereco,
      defeito: os.defeito,
      whatsapp: os.cliente_whatsapp,
    })
    : temWhatsapp
  const rotulo = garantia ? 'Confirmar cliente' : 'Avisar cliente'
  const motivo = !temWhatsapp
    ? 'Cliente sem WhatsApp cadastrado.'
    : 'Preencha nome, endereço e defeito antes de confirmar com o cliente.'
  if (!pronto) {
    return (
      <button type="button" disabled title={motivo} className={`${className} cursor-not-allowed rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-400`}>
        {rotulo}
      </button>
    )
  }
  return (
    <a
      href={linkAvisoCliente(os)}
      target="_blank"
      rel="noreferrer"
      title={garantia ? 'Enviar confirmação da OS ao cliente' : 'Avisar o cliente que a OS foi aberta'}
      className={`${className} rounded-lg bg-sky-700 px-3 py-2 text-center text-xs font-medium text-white hover:bg-sky-800`}
    >
      {rotulo}
    </a>
  )
}

function linkAprovacaoCliente(os: OrdemServico) {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3020'
  const url = new URL('/consulta', baseUrl)
  if (os.numero_os) url.searchParams.set('os', os.numero_os)
  if (os.cliente_whatsapp) url.searchParams.set('whatsapp', os.cliente_whatsapp)
  const valor = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(os.total ?? 0) || 0)
  return abrirWhatsApp(os.cliente_whatsapp, mensagemAprovacaoCliente({
    nome: os.cliente_nome,
    numeroOs: os.numero_os,
    equipamento: [os.categoria_nome, os.marca_nome, os.modelo].filter(Boolean).join(' / '),
    valor,
    garantia: os.garantia === true,
    linkConsulta: url.toString(),
  }))
}

function BotaoAprovacaoCliente({ os, className = 'block w-full' }: { os: OrdemServico, className?: string }) {
  if (os.status !== 'AGUARDANDO_APROVACAO' || atendimentoGarantiaOuSeguro(os.garantia, os.origem_os)) return null
  const href = linkAprovacaoCliente(os)
  if (!href) {
    return (
      <button type="button" disabled title="Cliente sem WhatsApp cadastrado." className={`${className} cursor-not-allowed rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-400`}>
        Cliente
      </button>
    )
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Enviar ao cliente o link para aprovar ou recusar"
      className={`${className} rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-medium text-white hover:bg-blue-700`}
    >
      Cliente
    </a>
  )
}

function BotaoVerTecnico({ os, className = 'block w-full' }: { os: OrdemServico, className?: string }) {
  if (!os.parceiro_id) return null
  return (
    <a
      href={`/tecnico/painel?tecnico=${os.parceiro_id}`}
      target="_blank"
      rel="noreferrer"
      title="Abrir a fila deste técnico com o seu acesso administrativo"
      className={`${className} rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-xs font-medium text-slate-700 hover:bg-slate-50`}
    >
      Ver técnico
    </a>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <h3 className="mb-4 text-lg font-semibold text-slate-800">
      {title}
    </h3>
  )
}

function nomeRelacao(
  relacao?: { nome?: string | null } | Array<{ nome?: string | null }> | null
) {
  const item = Array.isArray(relacao) ? relacao[0] : relacao
  return item?.nome ?? '-'
}

function formatarDataCurta(value?: string | null) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value))
}

function formatarErro(err: unknown, fallback: string) {
  if (err instanceof Error) return err.message

  if (typeof err === 'string') return err

  if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>

    const possiveis = [
      obj.message,
      obj.details,
      obj.hint,
      obj.code,
      obj.error,
      obj.statusText,
    ]
      .filter(Boolean)
      .map(String)

    if (possiveis.length > 0) return possiveis.join(' | ')

    try {
      return JSON.stringify(err, null, 2)
    } catch {
      return fallback
    }
  }

  return fallback
}

function SvgIcon({
  children,
  className = 'h-4 w-4',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      {children}
    </svg>
  )
}

function HomeIcon() {
  return (
    <SvgIcon>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10.5V20h14v-9.5" />
      <path d="M9 20v-6h6v6" />
    </SvgIcon>
  )
}

function SaveIcon() {
  return (
    <SvgIcon>
      <path d="M4 4h12l4 4v12H4z" />
      <path d="M8 4v6h8V4" />
      <path d="M8 20v-5h8v5" />
    </SvgIcon>
  )
}

function OpenIcon() {
  return (
    <SvgIcon>
      <path d="M14 3h7v7" />
      <path d="M10 14 21 3" />
      <path d="M21 14v7h-7" />
      <path d="M3 10v11h11" />
    </SvgIcon>
  )
}
