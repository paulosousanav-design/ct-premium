'use client'
function formatDate(data?: string | null) {
  if (!data) return '-'

  return new Date(data).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

import { type ChangeEvent, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import { adminFetch } from '@/lib/admin-fetch'
import { htmlChecklistLinhaBranca } from '@/lib/checklist-linha-branca'
import { abrirEtiquetaTransporteAdmin } from '@/lib/etiqueta-transporte-impressao'
import { formatarDuracao, montarTempoReparo, type TempoReparo } from '@/lib/tempo-reparo'
import {
  abrirWhatsApp,
  atendimentoGarantiaOuSeguro,
  confirmacaoClientePronta,
  juntarEndereco,
  mensagemAberturaCliente,
  statusRecebeAvisoAbertura,
} from '@/lib/whatsapp-os'

type Cliente = {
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
}

type Categoria = {
  id: number
  nome: string | null
}

type Marca = {
  id: number
  nome: string | null
  categoria_id?: number | null
}

function formatDateOnly(data?: string | null) {
  if (!data) return '-'
  const [ano, mes, dia] = data.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : data
}

type Garantidor = {
  id: number
  nome: string | null
  ativo?: boolean | null
}

type OSFoto = {
  id: number
  nome_arquivo: string | null
  url: string | null
  criado_em: string | null
}

type HistoricoItem = {
  id: number
  os_id: number | null
  acao: string | null
  status_anterior: string | null
  status_novo: string | null
  prioridade_anterior: string | null
  prioridade_nova: string | null
  descricao: string | null
  responsavel: string | null
  criado_em: string | null
}

type PecaItemDb = {
  id: number
  origem?: string | null
  peca_id?: number | string | null
  descricao: string | null
  quantidade: number | string | null
  valor_custo?: number | string | null
  valor_unitario: number | string | null
  total_item: number | string | null
  criado_em: string | null
}

type PecaEstoque = {
  id: number
  codigo: string | null
  descricao: string
  categoria: string | null
  marca: string | null
  valor_venda: number | string | null
  valor_custo?: number | string | null
  estoque: number | string | null
  ativo: boolean | null
}

type OrdemServico = {
  id: number
  numero_os: string | null
  created_at: string
  status: string | null
  prioridade: string | null
  garantia: boolean | null
  data_compra?: string | null
  numero_nf?: string | null
  local_compra?: string | null
  referencia_garantidor?: string | null
  assinatura_cliente_url?: string | null
  assinatura_cliente_em?: string | null
  bloqueada: boolean | null
  finalizada_em: string | null
  encerrada_sem_reparo_em?: string | null
  encerramento_motivo?: string | null
  encerramento_observacao?: string | null
  encerramento_taxa_diagnostico?: number | string | null
  encerrada_sem_reparo_por?: string | null
  equipamento_entrega_status?: string | null
  aguardando_retirada_em?: string | null
  cliente_avisado_em?: string | null
  cliente_aviso_meio?: string | null
  equipamento_entregue_em?: string | null
  entregue_para_nome?: string | null
  entregue_para_documento?: string | null
  entrega_observacao?: string | null
  entrega_registrada_por?: string | null
  modelo: string | null
  numero_serie: string | null
  defeito: string | null
  diagnostico_tecnico: string | null
  servico_executado: string | null
  pecas_utilizadas: string | null
  valor_pecas: number | null
  valor_frete?: number | null
  valor_mao_obra: number | null
  desconto: number | null
  total: number | null
  tecnico_valor_pecas?: number | null
  tecnico_valor_mao_obra?: number | null
  tecnico_desconto?: number | null
  tecnico_total?: number | null
  cliente_valor_pecas?: number | null
  cliente_valor_mao_obra?: number | null
  cliente_desconto?: number | null
  cliente_total?: number | null
  status_financeiro?: string | null
  data_pagamento?: string | null
  data_ultimo_recebimento?: string | null
  forma_recebimento?: string | null
  valor_recebido_cliente?: number | string | null
  observacao_tecnica: string | null
  cliente_id: number | null
  categoria_id: number | null
  marca_id: number | null
  parceiro_id?: number | null
  garantidor_id?: number | null
  tecnico_avulso_nome?: string | null
  tecnico_avulso_whatsapp?: string | null
  tecnico_avulso_cidade?: string | null
  tecnico_avulso_estado?: string | null
  tecnico_avulso_observacao?: string | null
  cliente?: Cliente | null
  categoria?: Categoria | null
  marca?: Marca | null
}

type TecnicoSugerido = {
  id: number
  nome: string
  whatsapp: string | null
  cidade: string | null
  estado: string | null
  distancia_km: number | null
  criterio: string
  grupo_equipamento?: string
  atende_especialidade?: boolean
  cadastrado_em?: string | null
}

type TecnicoAvulsoForm = {
  nome: string
  whatsapp: string
  cidade: string
  estado: string
  observacao: string
}

type FormState = {
  status: string
  prioridade: string
  garantia: string
  garantidorId: string
  referenciaGarantidor: string
  dataCompra: string
  numeroNf: string
  localCompra: string
  categoriaId: string
  marcaId: string
  modelo: string
  numeroSerie: string
  diagnosticoTecnico: string
  servicoExecutado: string
  tecnicoValorMaoObra: number
  valorFrete: number
  valorPecasCliente: number
  valorMaoObra: number
  desconto: number
  observacaoTecnica: string
}

type FreteLinha = {
  valor: string
  transportadora: string
  conhecimento: string
  documento: string
}

type PecaForm = {
  origem: 'ESTOQUE' | 'AVULSA' | 'SERVICO'
  pecaId: string
  descricao: string
  quantidade: string
  valorCusto: string
  valorUnitario: string
}

type RentabilidadeResumo = {
  receita: number
  receitaPecas: number
  receitaMaoObra: number
  custoPecas: number
  custoPecasReconhecido: number
  custoTecnico: number
  custoRota: number
  custoFrete: number
  custosDiretos: number
  lucroBruto: number
  margemPercentual: number
  terceirizadoComCustoCompleto: boolean
}

type RentabilidadeOs = {
  os: RentabilidadeResumo
  historico: {
    tipo: 'CLIENTE' | 'GARANTIDOR'
    nome: string
    totalOs: number
    faturado: number
    recebido: number
    ticketMedio: number
    custoPecas: number
    custoTecnicos: number
    custoRotas: number
    custoFrete: number
    lucroBruto: number
    margemPercentual: number
  }
  rotas: Array<{
    id: number
    finalidade: 'COLETA' | 'ATENDIMENTO' | 'ENTREGA' | 'RETORNO' | 'OUTRA'
    custo_rateado: number
    rotas?: {
      id: number
      numero_rota?: string | null
      origem?: string | null
      destino?: string | null
      data_inicio?: string | null
      status?: string | null
    } | Array<{
      id: number
      numero_rota?: string | null
      origem?: string | null
      destino?: string | null
      data_inicio?: string | null
      status?: string | null
    }> | null
  }>
  observacoes: string[]
}

const STATUS_OPTIONS = [
  { value: 'NOVA', label: 'Nova' },
  { value: 'EM_TRIAGEM', label: 'Em Triagem' },
  { value: 'AGUARDANDO_COLETA', label: 'Aguardando coleta' },
  { value: 'EM_ATENDIMENTO', label: 'Em Atendimento' },
  { value: 'PRONTO_AGUARDANDO_ENTREGA', label: 'Pronto aguardando entrega' },
  { value: 'AGUARDANDO_APROVACAO', label: 'Aguardando Aprovação' },
  { value: 'AGUARDANDO_PECA', label: 'Aguardando Peça' },
  { value: 'CRITICA', label: 'Crítica' },
  { value: 'FINALIZADA', label: 'Finalizada' },
]

const MOTIVOS_ENCERRAMENTO = [
  { value: 'ORCAMENTO_NAO_APROVADO', label: 'Orçamento não aprovado pelo cliente' },
  { value: 'CLIENTE_DESISTIU', label: 'Cliente desistiu do reparo' },
  { value: 'SEM_POSSIBILIDADE_REPARO', label: 'Equipamento sem possibilidade de reparo' },
  { value: 'CLIENTE_NAO_RESPONDEU', label: 'Cliente não respondeu' },
  { value: 'EQUIPAMENTO_NAO_ENTREGUE', label: 'Equipamento não entregue ou não localizado' },
  { value: 'OUTRO', label: 'Outro motivo' },
] as const

const PRIORIDADE_OPTIONS = [
  { value: 'NORMAL', label: 'Normal' },
  { value: 'URGENTE', label: 'Urgente' },
]

const GARANTIA_OPTIONS = [
  { value: 'SIM', label: 'Sim' },
  { value: 'NAO', label: 'Não' },
]

const FORMAS_RECEBIMENTO = [
  { value: 'PIX', label: 'PIX' },
  { value: 'CARTAO', label: 'Cartao' },
  { value: 'DEPOSITO', label: 'Deposito' },
  { value: 'BOLETO', label: 'Boleto' },
  { value: 'DINHEIRO', label: 'Dinheiro' },
]

const STATUS_ATALHOS = [
  { value: 'AGUARDANDO_COLETA', label: 'Aguardando coleta', className: 'border-orange-300 text-orange-700 hover:bg-orange-50' },
  { value: 'EM_ATENDIMENTO', label: 'Em atendimento', className: 'border-emerald-300 text-emerald-700 hover:bg-emerald-50' },
  { value: 'PRONTO_AGUARDANDO_ENTREGA', label: 'Pronto aguardando entrega', className: 'border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600' },
  { value: 'AGUARDANDO_APROVACAO', label: 'Aguardando aprovação', className: 'border-cyan-300 text-cyan-700 hover:bg-cyan-50' },
  { value: 'AGUARDANDO_PECA', label: 'Aguardando peça', className: 'border-violet-300 text-violet-700 hover:bg-violet-50' },
  { value: 'CRITICA', label: 'Crítica', className: 'border-red-500 bg-red-500 text-white hover:bg-red-600' },
  { value: 'FINALIZADA', label: 'Finalizar', className: 'border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600' },
] as const

export default function OrdemServicoAtendimentoPage() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string

  const [os, setOs] = useState<OrdemServico | null>(null)
  const [historico, setHistorico] = useState<HistoricoItem[]>([])
  const [agoraReparo, setAgoraReparo] = useState(() => Date.now())
  const [fotos, setFotos] = useState<OSFoto[]>([])
  const [pecas, setPecas] = useState<PecaItemDb[]>([])
  const [fretes, setFretes] = useState<FreteLinha[]>([])
  const [estoquePecas, setEstoquePecas] = useState<PecaEstoque[]>([])
  const [tecnicosSugeridos, setTecnicosSugeridos] = useState<TecnicoSugerido[]>([])
  const [tecnicosDisponiveis, setTecnicosDisponiveis] = useState<TecnicoSugerido[]>([])
  const [buscaTecnico, setBuscaTecnico] = useState('')
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [marcas, setMarcas] = useState<Marca[]>([])
  const [garantidores, setGarantidores] = useState<Garantidor[]>([])
  const [rentabilidade, setRentabilidade] = useState<RentabilidadeOs | null>(null)
  const [novasFotos, setNovasFotos] = useState<File[]>([])
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [atribuindoTecnicoId, setAtribuindoTecnicoId] = useState<number | null>(null)
  const [salvandoAvulso, setSalvandoAvulso] = useState(false)
  const [avulsoAberto, setAvulsoAberto] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [senhaMaster, setSenhaMaster] = useState('')
  const [desbloqueando, setDesbloqueando] = useState(false)
  const [masterUnlocked, setMasterUnlocked] = useState(false)
  const [adiantamentoValor, setAdiantamentoValor] = useState('')
  const [adiantamentoForma, setAdiantamentoForma] = useState('PIX')
  const [encerramentoAberto, setEncerramentoAberto] = useState(false)
  const [encerramentoMotivo, setEncerramentoMotivo] = useState('ORCAMENTO_NAO_APROVADO')
  const [encerramentoObservacao, setEncerramentoObservacao] = useState('')
  const [encerramentoTaxa, setEncerramentoTaxa] = useState('0')

  const [form, setForm] = useState<FormState>({
    status: 'NOVA',
    prioridade: 'NORMAL',
    garantia: 'NAO',
    garantidorId: '',
    referenciaGarantidor: '',
    dataCompra: '',
    numeroNf: '',
    localCompra: '',
    categoriaId: '',
    marcaId: '',
    modelo: '',
    numeroSerie: '',
    diagnosticoTecnico: '',
    servicoExecutado: '',
    tecnicoValorMaoObra: 0,
    valorFrete: 0,
    valorPecasCliente: 0,
    valorMaoObra: 0,
    desconto: 0,
    observacaoTecnica: '',
  })

  const [novaPeca, setNovaPeca] = useState<PecaForm>({
    origem: 'AVULSA',
    pecaId: '',
    descricao: '',
    quantidade: '1',
    valorCusto: '0',
    valorUnitario: '0',
  })
  const [tecnicoAvulso, setTecnicoAvulso] = useState<TecnicoAvulsoForm>({
    nome: '',
    whatsapp: '',
    cidade: '',
    estado: '',
    observacao: '',
  })

  useEffect(() => {
    if (!id) return
    void carregarOS()
  }, [id])

  useEffect(() => {
    const timer = window.setInterval(() => setAgoraReparo(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const total = useMemo(() => {
    const bruto = (form.valorPecasCliente || 0) + (form.valorMaoObra || 0) - (form.desconto || 0)
    return Math.max(0, bruto)
  }, [form.valorPecasCliente, form.valorMaoObra, form.desconto])
  const valorRecebido = useMemo(() => valorRecebidoCliente(os, total), [os, total])
  const saldoReceber = useMemo(() => Math.max(total - valorRecebido, 0), [total, valorRecebido])

  const custoTecnico = useMemo(() => {
    const valorPecas = toNumber(os?.tecnico_valor_pecas ?? os?.valor_pecas)
    const valorMaoObra = toNumber(form.tecnicoValorMaoObra)
    const desconto = toNumber(os?.tecnico_desconto ?? os?.desconto)

    return {
      valorPecas,
      valorMaoObra,
      desconto,
      total: Math.max(0, valorPecas + valorMaoObra - desconto),
    }
  }, [form.tecnicoValorMaoObra, os])

  const respostaTecnico = useMemo(
    () => historico.find((item) => item.acao === 'ACEITE_TECNICO' || item.acao === 'RECUSA_TECNICO') ?? null,
    [historico]
  )

  const marcasFiltradas = useMemo(() => {
    if (!form.categoriaId) return marcas
    return marcas.filter((marca) => String(marca.categoria_id) === form.categoriaId)
  }, [marcas, form.categoriaId])

  const tecnicosCadastradosFiltrados = useMemo(() => {
    const idsSugeridos = new Set(tecnicosSugeridos.map((tecnico) => tecnico.id))
    const busca = normalizarTexto(buscaTecnico)

    return tecnicosDisponiveis
      .filter((tecnico) => !idsSugeridos.has(tecnico.id))
      .filter((tecnico) => {
        if (!busca) return true
        return normalizarTexto(
          `${tecnico.nome} ${tecnico.cidade ?? ''} ${tecnico.estado ?? ''} ${tecnico.criterio ?? ''} ${tecnico.grupo_equipamento ?? ''}`
        ).includes(busca)
      })
      .slice(0, 12)
  }, [buscaTecnico, tecnicosDisponiveis, tecnicosSugeridos])

  const isLocked =
    os?.status === 'FINALIZADA' || os?.status === 'ENCERRADA_SEM_REPARO'
      ? !masterUnlocked
      : os?.bloqueada === true
  const tecnicoAtribuido = Boolean(os?.parceiro_id || os?.tecnico_avulso_nome)

  async function carregarOS() {
    setLoading(true)
    setErro('')
    setMensagem('')
    setMasterUnlocked(false)
    setSenhaMaster('')

    try {
      const response = await adminFetch(`/api/admin/os/atendimento?osId=${id}`)
      const payload = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(payload?.error ?? 'Erro ao carregar OS.')
      }

      if (!payload?.os) {
        setErro('OS nÃ£o encontrada.')
        setOs(null)
        return
      }

      const osPayloadRelacoes = payload.os as OrdemServico

      setOs(osPayloadRelacoes)
      setFotos((payload.fotos ?? []) as OSFoto[])
      setHistorico((payload.historico ?? []) as HistoricoItem[])
      setPecas((payload.pecas ?? []) as PecaItemDb[])
      setFretes(fretesCarregados(payload.fretes, osPayloadRelacoes.valor_frete))
      setEstoquePecas((payload.estoquePecas ?? []) as PecaEstoque[])
      setTecnicosSugeridos((payload.tecnicosSugeridos ?? []) as TecnicoSugerido[])
      setTecnicosDisponiveis((payload.tecnicosDisponiveis ?? payload.tecnicosSugeridos ?? []) as TecnicoSugerido[])
      setCategorias((payload.categorias ?? []) as Categoria[])
      setMarcas((payload.marcas ?? []) as Marca[])
      setGarantidores((payload.garantidores ?? []) as Garantidor[])
      setRentabilidade((payload.rentabilidade ?? null) as RentabilidadeOs | null)
      setTecnicoAvulso({
        nome: osPayloadRelacoes.tecnico_avulso_nome ?? '',
        whatsapp: osPayloadRelacoes.tecnico_avulso_whatsapp ?? '',
        cidade: osPayloadRelacoes.tecnico_avulso_cidade ?? '',
        estado: osPayloadRelacoes.tecnico_avulso_estado ?? '',
        observacao: osPayloadRelacoes.tecnico_avulso_observacao ?? '',
      })
      setAvulsoAberto(Boolean(osPayloadRelacoes.tecnico_avulso_nome))
      const temOrcamentoCliente =
        toNumber(osPayloadRelacoes.cliente_valor_pecas) > 0 ||
        toNumber(osPayloadRelacoes.cliente_valor_mao_obra) > 0 ||
        toNumber(osPayloadRelacoes.cliente_desconto) > 0 ||
        toNumber(osPayloadRelacoes.cliente_total) > 0
      setForm({
        status: osPayloadRelacoes.status ?? 'NOVA',
        prioridade: osPayloadRelacoes.prioridade ?? 'NORMAL',
        garantia: osPayloadRelacoes.garantia ? 'SIM' : 'NAO',
        garantidorId: osPayloadRelacoes.garantidor_id ? String(osPayloadRelacoes.garantidor_id) : '',
        referenciaGarantidor: osPayloadRelacoes.referencia_garantidor ?? '',
        dataCompra: osPayloadRelacoes.data_compra?.slice(0, 10) ?? '',
        numeroNf: osPayloadRelacoes.numero_nf ?? '',
        localCompra: osPayloadRelacoes.local_compra ?? '',
        categoriaId: osPayloadRelacoes.categoria_id ? String(osPayloadRelacoes.categoria_id) : '',
        marcaId: osPayloadRelacoes.marca_id ? String(osPayloadRelacoes.marca_id) : '',
        modelo: osPayloadRelacoes.modelo ?? '',
        numeroSerie: osPayloadRelacoes.numero_serie ?? '',
        diagnosticoTecnico: osPayloadRelacoes.diagnostico_tecnico ?? '',
        servicoExecutado: osPayloadRelacoes.servico_executado ?? '',
        tecnicoValorMaoObra: toNumber(osPayloadRelacoes.tecnico_valor_mao_obra ?? osPayloadRelacoes.valor_mao_obra),
        valorFrete: toNumber(osPayloadRelacoes.valor_frete),
        valorPecasCliente: temOrcamentoCliente
          ? toNumber(osPayloadRelacoes.cliente_valor_pecas)
          : toNumber(osPayloadRelacoes.valor_pecas) || toNumber(osPayloadRelacoes.tecnico_valor_pecas),
        valorMaoObra: temOrcamentoCliente
          ? toNumber(osPayloadRelacoes.cliente_valor_mao_obra)
          : toNumber(osPayloadRelacoes.valor_mao_obra) || toNumber(osPayloadRelacoes.tecnico_valor_mao_obra),
        desconto: temOrcamentoCliente
          ? toNumber(osPayloadRelacoes.cliente_desconto)
          : toNumber(osPayloadRelacoes.desconto) || toNumber(osPayloadRelacoes.tecnico_desconto),
        observacaoTecnica: osPayloadRelacoes.observacao_tecnica ?? '',
      })
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao carregar OS.'))
    } finally {
      setLoading(false)
    }
  }

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    if (isLocked) return

    const { name, value } = e.target

    if (name === 'categoriaId') {
      setForm((prev) => ({
        ...prev,
        categoriaId: value,
        marcaId: '',
      }))
      return
    }

    if (name === 'valorPecasCliente' || name === 'valorMaoObra' || name === 'desconto' || name === 'tecnicoValorMaoObra' || name === 'valorFrete') {
      setForm((prev) => ({ ...prev, [name]: value === '' ? 0 : Number(value) }))
      return
    }

    if (name === 'garantia' && value === 'NAO') {
      setForm((prev) => ({
        ...prev,
        garantia: value,
        garantidorId: '',
        referenciaGarantidor: '',
        dataCompra: '',
        numeroNf: '',
        localCompra: '',
        valorFrete: 0,
      }))
      setFretes([])
      return
    }

    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function alterarFrete(index: number, campo: keyof FreteLinha, valor: string) {
    setFretes((atual) => atual.map((item, posicao) => posicao === index ? { ...item, [campo]: valor } : item))
  }

  async function atribuirTecnico(parceiroId: number) {
    if (!os || isLocked) return

    setErro('')
    setMensagem('')
    setAtribuindoTecnicoId(parceiroId)

    try {
      const response = await adminFetch('/api/admin/os/triagem', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId: os.id,
          parceiroId,
          status: form.status === 'NOVA' ? 'EM_TRIAGEM' : form.status,
        }),
      })

      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Erro ao atribuir tecnico.')

      setMensagem('Tecnico atribuido com sucesso.')
      await carregarOS()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao atribuir tecnico.'))
    } finally {
      setAtribuindoTecnicoId(null)
    }
  }

  function handleTecnicoAvulsoChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target
    setTecnicoAvulso((prev) => ({
      ...prev,
      [name]: name === 'estado' ? value.toUpperCase().slice(0, 2) : value,
    }))
  }

  async function salvarTecnicoAvulso() {
    if (!os || isLocked) return

    setErro('')
    setMensagem('')
    setSalvandoAvulso(true)

    try {
      const response = await adminFetch('/api/admin/os/atendimento', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acao: 'TECNICO_AVULSO',
          osId: os.id,
          ...tecnicoAvulso,
        }),
      })

      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Erro ao salvar tecnico avulso.')

      setMensagem('Tecnico avulso atribuido com sucesso.')
      await carregarOS()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao salvar tecnico avulso.'))
    } finally {
      setSalvandoAvulso(false)
    }
  }

  function handlePecaChange(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    if (isLocked) return

    const { name, value } = e.target
    if (name === 'origem') {
      setNovaPeca((prev) => ({
        ...prev,
        origem: value === 'ESTOQUE' ? 'ESTOQUE' : value === 'SERVICO' ? 'SERVICO' : 'AVULSA',
        pecaId: '',
        descricao: '',
        valorCusto: '0',
        valorUnitario: '0',
      }))
      return
    }

    if (name === 'pecaId') {
      const peca = estoquePecas.find((item) => String(item.id) === value)
      setNovaPeca((prev) => ({
        ...prev,
        pecaId: value,
        descricao: peca?.descricao ?? '',
        valorCusto: String(toNumber(peca?.valor_custo)),
        valorUnitario: String(toNumber(peca?.valor_venda)),
      }))
      return
    }

    setNovaPeca((prev) => ({ ...prev, [name]: value }))
  }

  function adicionarPeca() {
    if (isLocked) return

    const descricao = novaPeca.descricao.trim()
    const quantidade = Number(novaPeca.quantidade || 0)
    const valorCusto = Number(novaPeca.valorCusto || 0)
    const valorUnitario = Number(novaPeca.valorUnitario || 0)

    if (!descricao || quantidade <= 0 || valorCusto < 0 || valorUnitario < 0) {
      setErro('Preencha descrição, quantidade e valor unitário da peça.')
      return
    }

    const totalItem = quantidade * valorUnitario

    setPecas((prev) => [
      ...prev,
      {
        id: Date.now(),
        origem: novaPeca.origem,
        peca_id: novaPeca.origem === 'ESTOQUE' && novaPeca.pecaId ? Number(novaPeca.pecaId) : null,
        descricao,
        quantidade,
        valor_custo: valorCusto,
        valor_unitario: valorUnitario,
        total_item: totalItem,
        criado_em: new Date().toISOString(),
      },
    ])
    setForm((prev) => ({
      ...prev,
      valorPecasCliente: toMoneyNumber(toNumber(prev.valorPecasCliente) + totalItem),
    }))

    setNovaPeca({
      origem: 'AVULSA',
      pecaId: '',
      descricao: '',
      quantidade: '1',
      valorCusto: '0',
      valorUnitario: '0',
    })
    setErro('')
  }

  function removerPeca(index: number) {
    if (isLocked) return
    setPecas((prev) => {
      const itemRemovido = prev[index]
      const valorRemovido = toNumber(itemRemovido?.total_item)

      setForm((formAtual) => ({
        ...formAtual,
        valorPecasCliente: toMoneyNumber(Math.max(0, toNumber(formAtual.valorPecasCliente) - valorRemovido)),
      }))

      return prev.filter((_, i) => i !== index)
    })
  }

  function handleFotosChange(e: ChangeEvent<HTMLInputElement>) {
    if (isLocked) return

    const files = e.target.files
    if (!files) return
    setNovasFotos(Array.from(files))
  }

  async function salvarAtendimento(statusForcado?: string) {
    if (!os || isLocked) return

    const statusFinal = statusForcado ?? form.status
    if (
      ['AGUARDANDO_COLETA', 'EM_ATENDIMENTO', 'AGUARDANDO_REVISAO', 'AGUARDANDO_APROVACAO', 'AGUARDANDO_PECA', 'PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA'].includes(statusFinal) &&
      !tecnicoAtribuido
    ) {
      setErro('Selecione um técnico antes de iniciar o tratamento da OS.')
      return
    }

    if (form.garantia === 'SIM' && !form.garantidorId) {
      setErro('Selecione o garantidor responsável pelo pagamento da OS em garantia.')
      return
    }

    if (
      form.garantia === 'SIM' &&
      (!form.dataCompra.trim() || !form.numeroNf.trim() || !form.localCompra.trim())
    ) {
      setErro('Para garantia/seguradora, informe a revenda, o número da NF e a data da compra.')
      return
    }

    setSalvando(true)
    setErro('')
    setMensagem('')

    try {
      const response = await adminFetch('/api/admin/os/atendimento', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          osId: os.id,
          status: statusFinal,
          prioridade: form.prioridade,
          garantia: form.garantia,
          garantidorId: form.garantidorId,
          referenciaGarantidor: form.referenciaGarantidor,
          dataCompra: form.dataCompra,
          numeroNf: form.numeroNf,
          localCompra: form.localCompra,
          categoriaId: form.categoriaId,
          marcaId: form.marcaId,
          modelo: form.modelo,
          numeroSerie: form.numeroSerie,
          diagnosticoTecnico: form.diagnosticoTecnico,
          servicoExecutado: form.servicoExecutado,
          tecnicoValorPecas: custoTecnico.valorPecas,
          tecnicoValorMaoObra: form.tecnicoValorMaoObra,
          valorFrete: form.garantia === 'SIM' ? totalFretes(fretes) : 0,
          fretes: form.garantia === 'SIM' ? fretes : [],
          tecnicoDesconto: custoTecnico.desconto,
          observacaoTecnica: form.observacaoTecnica,
          valorPecas: form.valorPecasCliente,
          valorMaoObra: form.valorMaoObra,
          desconto: form.desconto,
          total,
          pecas,
          fotosCount: novasFotos.length,
        }),
      })

      const resultado = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(resultado?.error ?? 'Erro ao salvar atendimento tecnico.')
      }

      if (novasFotos.length > 0) {
        const formData = new FormData()
        formData.set('osId', String(os.id))
        novasFotos.forEach((arquivo) => formData.append('fotos', arquivo))
        const fotosResponse = await adminFetch('/api/admin/os/fotos', { method: 'POST', body: formData })
        const fotosPayload = await fotosResponse.json().catch(() => null)
        if (!fotosResponse.ok) throw new Error(fotosPayload?.error ?? 'Erro ao enviar fotos da OS.')
      }

      if (statusFinal === 'FINALIZADA') {
        setMasterUnlocked(false)
      }

      setMensagem(resultado?.aviso || 'Atendimento técnico salvo com sucesso.')
      setNovasFotos([])
      await carregarOS()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao salvar atendimento técnico.'))
    } finally {
      setSalvando(false)
    }
  }

  async function encerrarSemReparo() {
    if (!os || isLocked) return

    const taxaDiagnostico = Number(String(encerramentoTaxa).replace(',', '.'))
    if (!Number.isFinite(taxaDiagnostico) || taxaDiagnostico < 0) {
      setErro('Informe uma taxa de diagnóstico válida.')
      return
    }
    if (encerramentoMotivo === 'OUTRO' && !encerramentoObservacao.trim()) {
      setErro('Descreva o motivo do encerramento.')
      return
    }

    setSalvando(true)
    setErro('')
    setMensagem('')
    try {
      const response = await adminFetch('/api/admin/os/encerrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId: os.id,
          motivo: encerramentoMotivo,
          observacao: encerramentoObservacao,
          taxaDiagnostico,
        }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Erro ao encerrar a OS sem reparo.')

      setEncerramentoAberto(false)
      await carregarOS()
      setMensagem('OS encerrada sem reparo. O orçamento foi preservado apenas no histórico.')
    } catch (error) {
      setErro(formatarErro(error, 'Erro ao encerrar a OS sem reparo.'))
    } finally {
      setSalvando(false)
    }
  }

  async function registrarAdiantamento() {
    if (!os || isLocked) return

    if (total <= 0) {
      setErro('Informe o orçamento da OS antes de lançar um adiantamento.')
      return
    }

    const saldo = Math.max(total - valorRecebido, 0)
    if (saldo <= 0) {
      setErro('Esta OS nao possui saldo em aberto para adiantamento.')
      return
    }

    const forma = adiantamentoForma
    const valor = parseMoneyInput(adiantamentoValor)
    if (!Number.isFinite(valor) || valor <= 0 || valor > saldo) {
      setErro(`Informe um adiantamento maior que zero e ate ${formatCurrency(saldo)}.`)
      return
    }

    setSalvando(true)
    setErro('')
    setMensagem('')

    try {
      const salvarResponse = await adminFetch('/api/admin/os/atendimento', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId: os.id,
          status: form.status,
          prioridade: form.prioridade,
          garantia: form.garantia,
          garantidorId: form.garantidorId,
          referenciaGarantidor: form.referenciaGarantidor,
          dataCompra: form.dataCompra,
          numeroNf: form.numeroNf,
          localCompra: form.localCompra,
          categoriaId: form.categoriaId,
          marcaId: form.marcaId,
          modelo: form.modelo,
          numeroSerie: form.numeroSerie,
          diagnosticoTecnico: form.diagnosticoTecnico,
          servicoExecutado: form.servicoExecutado,
          tecnicoValorPecas: custoTecnico.valorPecas,
          tecnicoValorMaoObra: form.tecnicoValorMaoObra,
          valorFrete: form.garantia === 'SIM' ? totalFretes(fretes) : 0,
          fretes: form.garantia === 'SIM' ? fretes : [],
          tecnicoDesconto: custoTecnico.desconto,
          observacaoTecnica: form.observacaoTecnica,
          valorPecas: form.valorPecasCliente,
          valorMaoObra: form.valorMaoObra,
          desconto: form.desconto,
          total,
          pecas,
          fotosCount: 0,
        }),
      })
      const salvarPayload = await salvarResponse.json().catch(() => null)
      if (!salvarResponse.ok) throw new Error(salvarPayload?.error ?? 'Erro ao salvar orçamento antes do adiantamento.')

      const financeiroResponse = await adminFetch('/api/admin/financeiro', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'OS', id: os.id, status: 'PARCIAL', forma, valor }),
      })
      const financeiroPayload = await financeiroResponse.json().catch(() => null)
      if (!financeiroResponse.ok) throw new Error(financeiroPayload?.error ?? 'Erro ao registrar adiantamento.')

      setMensagem('Adiantamento registrado com sucesso.')
      setAdiantamentoValor('')
      await carregarOS()
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao registrar adiantamento.'))
    } finally {
      setSalvando(false)
    }
  }

  async function desbloquearComSenhaMaster() {
    if (!os) return

    setDesbloqueando(true)
    setErro('')
    setMensagem('')

    try {
      const response = await adminFetch('/api/admin/os/desbloquear', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          osId: os.id,
          senha: senhaMaster,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error ?? 'Não foi possível desbloquear a OS.')
      }

      setMasterUnlocked(true)
      setSenhaMaster('')
      setMensagem('OS desbloqueada com sucesso para edição temporária.')
      await carregarOS()
      setMasterUnlocked(true)
    } catch (err) {
      setErro(formatarErro(err, 'Erro ao desbloquear a OS.'))
    } finally {
      setDesbloqueando(false)
    }
  }

  async function gerarQrCodeOS() {
    if (!os) return ''

    const consultaUrl = new URL('/consulta', window.location.origin)
    consultaUrl.searchParams.set('os', os.numero_os ?? String(os.id))

    return QRCode.toDataURL(consultaUrl.toString(), {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 280,
    })
  }

  async function imprimirOS() {
    if (!os) return

    const janela = window.open('', '_blank', 'width=900,height=700')
    if (!janela) return

    let qrCodeUrl = ''
    try {
      qrCodeUrl = await gerarQrCodeOS()
    } catch (error) {
      console.error('Erro ao gerar QR Code da OS:', error)
    }

    const logoUrl = `${window.location.origin}/logo-chame-o-tecnico.png`
    const marca = 'Chame o Técnico'
    const contato = 'www.chameotecnico.com.br | atendimento@chameotecnico.com.br'
    const valorPecasImpressao = toNumber(os.cliente_valor_pecas ?? os.valor_pecas)
    const valorMaoObraImpressao = toNumber(os.cliente_valor_mao_obra ?? os.valor_mao_obra)
    const descontoImpressao = toNumber(os.cliente_desconto ?? os.desconto)
    const totalImpressao = toNumber(os.cliente_total ?? os.total)
    const checklistLinhaBranca = htmlChecklistLinhaBranca(os.categoria?.nome)
    const html = `
      <html>
        <head>
          <title>${os.numero_os ?? 'OS'}</title>
          <style>
            @page { size: A4; margin: 10mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; margin: 0; padding-bottom: 96px; color: #111827; font-size: 11px; line-height: 1.25; }
            h1, h2, p { margin: 0; }
            .print-header { display: grid; grid-template-columns: 160px 1fr 150px; align-items: center; gap: 16px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #d1d5db; }
            .logo { width: 150px; height: auto; display: block; }
            .header-title { text-align: center; }
            .header-title p { color: #0f172a; font-size: 15px; font-weight: 700; }
            .header-side { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
            .qr-code { width: 62px; height: 62px; }
            .meta { text-align: right; color: #64748b; font-size: 8px; line-height: 1.35; }
            .meta strong { display: block; margin-bottom: 3px; color: #0f172a; font-size: 12px; }
            .qr-label { display: block; margin-top: 2px; font-size: 7px; font-weight: 700; color: #475569; }
            .box { border: 1px solid #d9e0e7; border-radius: 10px; padding: 11px 12px; margin-bottom: 9px; break-inside: avoid; }
            .box h2 { margin-bottom: 8px; font-size: 17px; line-height: 1.1; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
            .budget-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 14px; }
            .budget-total { display: flex; width: 280px; max-width: 100%; align-items: center; justify-content: space-between; gap: 16px; margin: 7px 0 0 auto; padding: 6px 9px; border: 1px solid #cbd5e1; border-left: 3px solid #64748b; border-radius: 5px; background: #f8fafc; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .budget-total-label { font-size: 10px; font-weight: 700; color: #334155; }
            .budget-total-value { font-size: 13px; line-height: 1; font-weight: 800; color: #0f172a; white-space: nowrap; }
            .wide { grid-column: 1 / -1; }
            .label { font-size: 9px; color: #475569; text-transform: uppercase; margin-bottom: 2px; }
            .value { font-size: 11px; font-weight: 700; white-space: pre-wrap; }
            .muted { color: #475569; font-weight: 600; }
            .service-box .value { min-height: 24px; }
            .service-box .value-tall { min-height: 42px; }
            .service-mode { margin-top: 9px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
            .service-mode-title { margin-bottom: 6px; font-size: 9px; font-weight: 700; color: #475569; text-transform: uppercase; }
            .service-mode-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; }
            .service-mode-option { display: flex; align-items: flex-start; gap: 7px; font-size: 10px; font-weight: 700; color: #1e293b; }
            .service-mode-check { flex: 0 0 auto; font-size: 17px; line-height: 12px; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border-bottom: 1px solid #e5e7eb; text-align: left; padding: 5px 6px; font-size: 10px; }
            th { background: #f9fafb; }
            .parts-title { margin: 10px 0 4px; font-size: 12px; font-weight: 700; }
            .print-footer { position: fixed; left: 0; right: 0; bottom: 0; background: #fff; padding-top: 8px; border-top: 1px solid #d1d5db; }
            .contact-line { margin-bottom: 5px; text-align: center; font-size: 9px; font-weight: 700; color: #0f172a; }
            .terms { margin-bottom: 20px; font-size: 8px; line-height: 1.25; color: #475569; text-align: justify; }
            .signatures { display: grid; grid-template-columns: 0.8fr 1.25fr 1fr; gap: 18px; align-items: end; break-inside: avoid; }
            .signature-line { border-top: 1px solid #111827; padding-top: 5px; text-align: center; font-size: 10px; color: #334155; }
            .signature-tech { width: 78%; justify-self: start; }
            body.com-checklist { padding-bottom: 108px; }
            body.com-checklist .print-header { margin-bottom: 6px; padding-bottom: 6px; gap: 8px; }
            body.com-checklist .box { padding: 6px 8px; margin-bottom: 5px; }
            body.com-checklist .box h2 { margin-bottom: 4px; font-size: 13px; }
            body.com-checklist .grid { gap: 4px 14px; }
            body.com-checklist .service-box .value { min-height: 16px; }
            body.com-checklist .service-box .value-tall { min-height: 22px; }
            body.com-checklist .service-mode { margin-top: 6px; padding-top: 5px; }
            body.com-checklist .terms { margin-bottom: 36px; }
            body.com-checklist .parts-title { margin: 6px 0 2px; }
          </style>
        </head>
        <body class="${checklistLinhaBranca ? 'com-checklist' : ''}">
          <div class="print-header">
            <img class="logo" src="${logoUrl}" alt="${marca}" />
            <div class="header-title">
              <p>Atendimento técnico, garantia e resumo do chamado</p>
            </div>
            <div class="header-side">
              <div class="meta">
                <strong>OS ${os.numero_os ?? '-'}</strong>
                <span>Aberta em ${formatDate(os.created_at)}</span>
                ${qrCodeUrl ? '<span class="qr-label">Escaneie para consultar</span>' : ''}
              </div>
              ${qrCodeUrl ? `<img class="qr-code" src="${qrCodeUrl}" alt="QR Code da OS" />` : ''}
            </div>
          </div>

          <div class="box">
            <h2>Dados do cliente</h2>
            <div class="grid">
              <div><div class="label">Cliente</div><div class="value">${os.cliente?.nome ?? '-'}</div></div>
              <div><div class="label">WhatsApp</div><div class="value">${os.cliente?.whatsapp ?? '-'}</div></div>
              <div><div class="label">CPF/CNPJ</div><div class="value">${os.cliente?.cpf_cnpj ?? '-'}</div></div>
              <div><div class="label">Endereço</div><div class="value">${[
                os.cliente?.logradouro,
                os.cliente?.numero,
                os.cliente?.bairro,
                os.cliente?.cidade,
                os.cliente?.estado,
              ].filter(Boolean).join(', ') || '-'}</div></div>
            </div>
          </div>

          <div class="box">
            <h2>Equipamento</h2>
            <div class="grid">
              <div><div class="label">Categoria</div><div class="value">${os.categoria?.nome ?? '-'}</div></div>
              <div><div class="label">Marca</div><div class="value">${os.marca?.nome ?? '-'}</div></div>
              <div><div class="label">Modelo</div><div class="value">${os.modelo ?? '-'}</div></div>
              <div><div class="label">Número de série</div><div class="value">${os.numero_serie ?? '-'}</div></div>
            </div>
            <div class="service-mode">
              <div class="service-mode-title">Modalidade do atendimento &mdash; marque uma op&ccedil;&atilde;o</div>
              <div class="service-mode-options">
                <div class="service-mode-option"><span class="service-mode-check">&#9633;</span><span>Equipamento retirado para diagn&oacute;stico/reparo em laborat&oacute;rio</span></div>
                <div class="service-mode-option"><span class="service-mode-check">&#9633;</span><span>Atendimento realizado no local, sem retirada do equipamento</span></div>
              </div>
            </div>
          </div>

          ${checklistLinhaBranca}

          <div class="box service-box">
            <h2>Atendimento</h2>
            <div class="grid">
              <div><div class="label">Defeito informado</div><div class="value">${os.defeito ?? '-'}</div></div>
              ${os.garantia ? `<div><div class="label">OS/Sinistro garantidor</div><div class="value">${os.referencia_garantidor ?? '-'}</div></div>` : ''}
              <div><div class="label">Garantia</div><div class="value">${os.garantia ? 'SIM' : 'NÃO'}</div></div>
              <div><div class="label">Diagnóstico técnico</div><div class="value value-tall">${os.diagnostico_tecnico ?? '-'}</div></div>
              <div><div class="label">Serviço executado</div><div class="value value-tall">${os.servico_executado ?? '-'}</div></div>
            </div>
          </div>

          ${
            os.garantia
              ? `
          <div class="box">
            <h2>Registro de garantia</h2>
            <div class="grid">
              <div><div class="label">Condição do atendimento</div><div class="value">Garantia/Seguradora</div></div>
              <div><div class="label">OS/Sinistro do garantidor</div><div class="value">${os.referencia_garantidor ?? '-'}</div></div>
              <div><div class="label">Revenda/Loja de origem</div><div class="value">${os.local_compra ?? '-'}</div></div>
              <div><div class="label">Número da NF</div><div class="value">${os.numero_nf ?? '-'}</div></div>
              <div><div class="label">Data da compra</div><div class="value">${formatDateOnly(os.data_compra)}</div></div>
            </div>
            <div class="grid">
              <div class="wide"><div class="label">Serviço executado</div><div class="value">${os.servico_executado ?? '-'}</div></div>
            </div>
            ${
              pecas.length > 0
                ? `
              <div class="parts-title">Peças substituídas</div>
              <table>
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Qtd.</th>
                  </tr>
                </thead>
                <tbody>
                  ${pecas
                    .map(
                      (p) => `
                      <tr>
                        <td>${p.descricao ?? '-'}</td>
                        <td>${toNumber(p.quantidade)}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            `
                : '<div class="parts-title">Peças substituídas</div><div class="value">-</div>'
            }
          </div>
          `
              : `
          <div class="box">
            <h2>Orçamento</h2>
            <div class="budget-summary">
              <div><div class="label">Peças</div><div class="value">${formatCurrency(valorPecasImpressao)}</div></div>
              <div><div class="label">Mão de obra</div><div class="value">${formatCurrency(valorMaoObraImpressao)}</div></div>
              <div><div class="label">Desconto</div><div class="value">${formatCurrency(descontoImpressao)}</div></div>
            </div>
            <div class="budget-total">
              <div class="budget-total-label">Total:</div>
              <div class="budget-total-value">${formatCurrency(totalImpressao)}</div>
            </div>

            ${
              pecas.length > 0
                ? `
              <div class="parts-title">Peças utilizadas</div>
              <table>
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Qtd.</th>
                    <th>Valor unit.</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${pecas
                    .map(
                      (p) => `
                      <tr>
                        <td>${p.descricao ?? '-'}</td>
                        <td>${toNumber(p.quantidade)}</td>
                        <td>${formatCurrency(toNumber(p.valor_unitario))}</td>
                        <td>${formatCurrency(toNumber(p.total_item))}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            `
                : ''
            }
          </div>
          `
          }

          <div class="print-footer">
            <div class="contact-line">${contato}</div>
            <div class="terms">
              Garantia de 90 dias sobre o serviço executado, limitada ao defeito informado e ao reparo descrito nesta OS, não cobrindo mau uso, queda, umidade, oscilação elétrica, violação por terceiros ou defeitos distintos. Declaro ter recebido o equipamento/atendimento acima descrito e estou ciente das condições de garantia, valores e peças informadas.
            </div>
            <div class="signatures">
              <div class="signature-line signature-tech">Assinatura do técnico</div>
              <div class="signature-line">Local e data</div>
              <div class="signature-line">Assinatura do cliente</div>
            </div>
          </div>

          <script>
            window.onload = () => {
              window.print();
            };
          </script>
        </body>
      </html>
    `

    janela.document.open()
    janela.document.write(html)
    janela.document.close()
  }

  async function imprimirEtiqueta() {
    if (!os) return

    const janela = window.open('', '_blank', 'width=700,height=500')
    if (!janela) return

    try {
      const qrCodeUrl = await gerarQrCodeOS()
      const logoUrl = `${window.location.origin}/logo-chame-o-tecnico.png`
      const marca = 'Chame o Técnico'
      const numeroOs = escapeHtml(os.numero_os ?? String(os.id))
      const cliente = escapeHtml(os.cliente?.nome ?? '-')
      const equipamento = escapeHtml(
        [os.categoria?.nome, os.marca?.nome, os.modelo].filter(Boolean).join(' - ') || '-'
      )
      const numeroSerie = escapeHtml(os.numero_serie ?? 'Não informado')

      janela.document.open()
      janela.document.write(`
        <!doctype html>
        <html>
          <head>
            <title>Etiqueta ${numeroOs}</title>
            <style>
              @page { size: 80mm 40mm; margin: 2mm; }
              * { box-sizing: border-box; }
              html, body { width: 76mm; height: 36mm; margin: 0; }
              body { font-family: Arial, sans-serif; color: #0f172a; }
              .label { display: grid; grid-template-columns: 1fr 23mm; gap: 2mm; width: 100%; height: 100%; overflow: hidden; border: 0.35mm solid #0f172a; border-radius: 1.5mm; padding: 2mm; }
              .content { min-width: 0; display: flex; flex-direction: column; }
              .brand { display: flex; align-items: center; gap: 1.5mm; padding-bottom: 1mm; border-bottom: 0.25mm solid #cbd5e1; }
              .logo { width: 20mm; max-height: 6mm; object-fit: contain; object-position: left center; }
              .os { margin-left: auto; font-size: 9pt; font-weight: 900; white-space: nowrap; }
              .field { margin-top: 1mm; min-width: 0; }
              .field span { display: block; font-size: 4.5pt; font-weight: 700; color: #64748b; text-transform: uppercase; }
              .field strong { display: block; overflow: hidden; font-size: 6.5pt; line-height: 1.1; text-overflow: ellipsis; white-space: nowrap; }
              .qr { display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 0.25mm solid #cbd5e1; padding-left: 2mm; text-align: center; }
              .qr img { width: 20mm; height: 20mm; }
              .qr strong { margin-top: 0.7mm; font-size: 5.5pt; }
              .qr span { margin-top: 0.3mm; font-size: 4.5pt; color: #475569; }
            </style>
          </head>
          <body>
            <div class="label">
              <div class="content">
                <div class="brand">
                  <img class="logo" src="${logoUrl}" alt="${marca}" />
                  <div class="os">OS ${numeroOs}</div>
                </div>
                <div class="field"><span>Cliente</span><strong>${cliente}</strong></div>
                <div class="field"><span>Equipamento</span><strong>${equipamento}</strong></div>
                <div class="field"><span>Número de série</span><strong>${numeroSerie}</strong></div>
              </div>
              <div class="qr">
                <img src="${qrCodeUrl}" alt="QR Code da OS" />
                <strong>Consultar OS</strong>
                <span>${numeroOs}</span>
              </div>
            </div>
            <script>window.onload = () => window.print();</script>
          </body>
        </html>
      `)
      janela.document.close()
    } catch (error) {
      janela.close()
      setErro(error instanceof Error ? error.message : 'Erro ao gerar a etiqueta da OS.')
    }
  }

  function imprimirEtiquetaTransporte() {
    if (!os) return
    setErro('')
    abrirEtiquetaTransporteAdmin(os.id)
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-6xl rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-slate-500">Carregando OS...</p>
        </div>
      </main>
    )
  }

  if (erro && !os) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-6xl rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 whitespace-pre-wrap">
            {erro}
          </div>

          <button
            onClick={() => router.back()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Voltar
          </button>
        </div>
      </main>
    )
  }

  if (!os) return null

  return (
    <main className="min-h-screen overflow-x-hidden bg-slate-100 p-3 md:p-4">
      <div className="mx-auto max-w-[1600px] space-y-4">
        <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Atendimento Técnico da OS</h1>
            <p className="text-slate-500">
              {os.numero_os ?? 'OS'} • Visualização completa do chamado
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => router.push('/admin/finalizadas')}
              className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white shadow-sm"
            >
              Finalizadas
            </button>

            <button
              onClick={() => router.push('/admin/retiradas')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm"
            >
              Retiradas
            </button>

            <button
              onClick={() => router.back()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm"
            >
              Voltar
            </button>

            <AvisoClienteOs os={os} fotos={fotos.length} />

            {os.parceiro_id ? (
              <a
                href={`/tecnico/painel?tecnico=${os.parceiro_id}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm"
              >
                Ver como o técnico
              </a>
            ) : null}

            <button
              onClick={() => void imprimirOS()}
              className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white shadow-sm"
            >
              Imprimir OS
            </button>

            <button
              onClick={() => void imprimirEtiqueta()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm"
            >
              Imprimir etiqueta (opcional)
            </button>

            <button
              onClick={() => imprimirEtiquetaTransporte()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm"
            >
              Imprimir etiqueta de transporte
            </button>

            <button
              onClick={() => salvarAtendimento('EM_ATENDIMENTO')}
              disabled={salvando || isLocked}
              className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-70"
            >
              {salvando ? 'Salvando...' : 'Salvar e assumir'}
            </button>

            <button
              onClick={() => salvarAtendimento('FINALIZADA')}
              disabled={salvando || isLocked}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-70"
            >
              {salvando ? 'Salvando...' : 'Salvar e finalizar'}
            </button>

            <button
              type="button"
              onClick={() => setEncerramentoAberto(true)}
              disabled={salvando || isLocked}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              Encerrar sem reparo
            </button>
          </div>
        </header>

        {os.assinatura_cliente_url && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-bold text-slate-950">Assinatura do cliente no celular</p>
            <p className="mt-1 text-xs text-slate-500">A folha impressa continua com o espaço em branco.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={os.assinatura_cliente_url} alt="Assinatura do cliente" className="mt-3 h-24 rounded-lg border border-slate-200 bg-white object-contain" />
            {os.assinatura_cliente_em && (
              <p className="mt-2 text-xs font-semibold text-slate-500">Assinado em {formatDate(os.assinatura_cliente_em)}</p>
            )}
          </div>
        )}

        {os.status === 'FINALIZADA' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Esta OS está finalizada. Para editar, use a senha master.
            {os.finalizada_em ? ` Finalizada em ${formatDate(os.finalizada_em)}.` : ''}
          </div>
        )}

        {respostaTecnico && (
          <div className={`rounded-xl border px-4 py-3 text-sm ${
            respostaTecnico.acao === 'ACEITE_TECNICO'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}>
            <div className="font-bold">{formatarAcaoHistorico(respostaTecnico.acao)}</div>
            <div className="mt-1">
              {respostaTecnico.descricao ?? 'Resposta registrada pelo técnico.'}
              {respostaTecnico.criado_em ? ` Em ${formatDate(respostaTecnico.criado_em)}.` : ''}
            </div>
          </div>
        )}

        {os.status === 'ENCERRADA_SEM_REPARO' && (
          <div className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
            <p className="font-bold text-slate-950">OS encerrada sem reparo</p>
            <p className="mt-1">
              Motivo: {rotuloMotivoEncerramento(os.encerramento_motivo)}.
              {os.encerrada_sem_reparo_em ? ` Encerrada em ${formatDate(os.encerrada_sem_reparo_em)}.` : ''}
            </p>
            <p className="mt-1">Taxa de diagnóstico: {formatCurrency(toNumber(os.encerramento_taxa_diagnostico))}</p>
            {os.encerramento_observacao && <p className="mt-1">Observação: {os.encerramento_observacao}</p>}
            {os.encerrada_sem_reparo_por && <p className="mt-1 text-xs text-slate-500">Responsável: {os.encerrada_sem_reparo_por}</p>}
          </div>
        )}

        {erro && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 whitespace-pre-wrap">
            {erro}
          </div>
        )}

        {mensagem && (
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {mensagem}
          </div>
        )}

        {isLocked && (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Desbloqueio com senha master</h2>
                <p className="text-sm text-slate-500">
                  A OS encerrada fica bloqueada até usar a senha master.
                </p>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <input
                  type="password"
                  value={senhaMaster}
                  onChange={(e) => setSenhaMaster(e.target.value)}
                  placeholder="Senha master"
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 outline-none focus:border-orange-500 md:w-72"
                />

                <button
                  onClick={desbloquearComSenhaMaster}
                  disabled={desbloqueando}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {desbloqueando ? 'Desbloqueando...' : 'Desbloquear'}
                </button>
              </div>
            </div>
          </section>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <TempoReparoCard
            tempo={montarTempoReparo(
              historico.map((item) => ({
                statusAnterior: item.status_anterior,
                statusNovo: item.status_novo,
                criadoEm: item.criado_em,
              })),
              os.status,
              os.finalizada_em ?? os.encerrada_sem_reparo_em,
              agoraReparo
            )}
          />
          <section className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <InfoCard label="Status" value={form.status} compact />
            <InfoCard label="Prioridade" value={form.prioridade} compact />
            <InfoCard label="Garantia" value={form.garantia} compact />
            <InfoCard label="Modelo" value={os.modelo ?? '-'} compact />
          </section>
        </div>

        {rentabilidade && <RentabilidadeMaster dados={rentabilidade} />}

        {['FINALIZADA', 'ENCERRADA_SEM_REPARO'].includes(String(os.status)) && os.equipamento_entrega_status && os.equipamento_entrega_status !== 'NAO_APLICAVEL' && (
          <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-black">Situação do equipamento: {formatarEntregaStatus(os.equipamento_entrega_status)}</p><p className="mt-1 text-xs">{os.cliente_avisado_em ? `Cliente avisado por ${formatarMeioAviso(os.cliente_aviso_meio)} em ${formatDate(os.cliente_avisado_em)}.` : 'Aviso ao cliente ainda não registrado.'}</p></div>
              <button type="button" onClick={() => router.push('/admin/retiradas')} className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-black text-white">Gerenciar retirada</button>
            </div>
          </section>
        )}

        <section className="grid gap-4 xl:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-4">
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Atendimento Técnico</h2>
                  <p className="text-sm text-slate-500">
                    Preencha o diagnóstico, serviço, peças e orçamento
                  </p>
                </div>

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  disabled={isLocked}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                {STATUS_ATALHOS.map((status) => (
                  <button
                    key={status.value}
                    type="button"
                    onClick={() => salvarAtendimento(status.value)}
                    disabled={salvando || isLocked}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${status.className}`}
                  >
                    {status.label}
                  </button>
                ))}
              </div>

              <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50/60 p-3 shadow-sm ring-1 ring-orange-100">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-orange-700">Selecionar técnico</p>
                    <p className="text-xs text-slate-500">Sugestões por proximidade do endereço do cliente</p>
                  </div>
                  {os.parceiro_id && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                      Técnico atribuído
                    </span>
                  )}
                </div>

                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                  {tecnicosSugeridos.map((tecnico, index) => {
                    const atual = os.parceiro_id === tecnico.id

                    return (
                      <button
                        key={tecnico.id}
                        type="button"
                        onClick={() => atribuirTecnico(tecnico.id)}
                        disabled={isLocked || atribuindoTecnicoId !== null || atual}
                        className={`min-h-[64px] rounded-lg border bg-white px-2 py-1.5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                          atual ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-300 hover:border-orange-400 hover:bg-orange-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-bold text-slate-900">
                              {index + 1}. {tecnico.nome}
                            </p>
                            <p className="truncate text-[10px] leading-3 text-slate-500">
                              {[tecnico.cidade, tecnico.estado].filter(Boolean).join(' / ') || tecnico.criterio}
                            </p>
                          </div>
                          <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            tecnico.distancia_km !== null ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {formatarDistanciaTecnico(tecnico)}
                          </span>
                        </div>
                        <div className="mt-1 flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-semibold text-slate-500">
                            {atual ? 'Selecionado' : atribuindoTecnicoId === tecnico.id ? 'Atribuindo' : 'Atribuir'}
                          </span>
                          {tecnico.grupo_equipamento && (
                            <span className={`min-w-0 max-w-[86px] truncate rounded px-1.5 py-0.5 text-[8px] font-semibold ${
                              tecnico.atende_especialidade === false
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {tecnico.atende_especialidade === false
                                ? 'Fora da linha'
                                : formatarGrupoEquipamento(tecnico.grupo_equipamento)}
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}

                  {!tecnicosSugeridos.length && (
                    <p className="rounded-lg bg-white px-3 py-2 text-sm text-slate-500 xl:col-span-4">
                      Nenhum técnico ativo encontrado.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setAvulsoAberto((atual) => !atual)}
                    disabled={isLocked}
                    className={`min-h-[64px] rounded-lg border border-dashed bg-white px-2 py-1.5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                      avulsoAberto || os.tecnico_avulso_nome
                        ? 'border-blue-400 ring-1 ring-blue-100'
                        : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-bold text-slate-900">
                          Técnico avulso
                        </p>
                        <p className="truncate text-[10px] leading-3 text-slate-500">
                          {os.tecnico_avulso_nome
                            ? `${os.tecnico_avulso_nome} ${os.tecnico_avulso_cidade ? `- ${os.tecnico_avulso_cidade}` : ''}`
                            : 'Atendimento pontual nesta OS'}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                        Avulso
                      </span>
                    </div>
                    <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-semibold text-slate-500">
                      {avulsoAberto ? 'Fechar' : 'Preencher'}
                    </span>
                  </button>

                  <div className="rounded-lg border border-orange-200 bg-white p-2 xl:col-span-4">
                    <div className="mb-2 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                          Outro tecnico cadastrado
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Use quando o profissional nao aparecer nas sugestoes acima.
                        </p>
                      </div>
                      <span className="rounded-full bg-orange-100 px-2 py-1 text-[10px] font-bold text-orange-700">
                        {tecnicosCadastradosFiltrados.length} opcoes
                      </span>
                    </div>
                    <div className="grid gap-2 md:grid-cols-[0.8fr_1.2fr]">
                      <input
                        value={buscaTecnico}
                        onChange={(event) => setBuscaTecnico(event.target.value)}
                        disabled={isLocked}
                        placeholder="Buscar por nome, cidade ou linha"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-orange-500 disabled:bg-slate-100"
                      />
                      <select
                        value=""
                        onChange={(event) => {
                          const parceiroId = Number(event.target.value)
                          if (parceiroId) void atribuirTecnico(parceiroId)
                        }}
                        disabled={isLocked || atribuindoTecnicoId !== null || !tecnicosCadastradosFiltrados.length}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        <option value="">
                          {tecnicosCadastradosFiltrados.length
                            ? 'Selecionar outro tecnico cadastrado'
                            : 'Nenhum outro tecnico encontrado'}
                        </option>
                        {tecnicosCadastradosFiltrados.map((tecnico) => (
                          <option key={tecnico.id} value={tecnico.id}>
                            {tecnico.nome} - {[tecnico.cidade, tecnico.estado].filter(Boolean).join(' / ') || 'sem cidade'} - {formatarDistanciaTecnico(tecnico)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {avulsoAberto && (
                <div className="mt-3 rounded-lg border border-blue-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Técnico avulso nesta OS</p>
                      <p className="text-xs text-slate-500">Preencha somente se for usar um profissional fora do cadastro oficial.</p>
                    </div>
                    {os.tecnico_avulso_nome && (
                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">
                        Avulso atribuído
                      </span>
                    )}
                  </div>

                  <div className="grid gap-2 md:grid-cols-[1.2fr_1fr_0.9fr_80px]">
                    <input
                      name="nome"
                      value={tecnicoAvulso.nome}
                      onChange={handleTecnicoAvulsoChange}
                      disabled={isLocked}
                      placeholder="Nome do técnico"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100"
                    />
                    <input
                      name="whatsapp"
                      value={tecnicoAvulso.whatsapp}
                      onChange={handleTecnicoAvulsoChange}
                      disabled={isLocked}
                      placeholder="WhatsApp"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100"
                    />
                    <input
                      name="cidade"
                      value={tecnicoAvulso.cidade}
                      onChange={handleTecnicoAvulsoChange}
                      disabled={isLocked}
                      placeholder="Cidade"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100"
                    />
                    <input
                      name="estado"
                      value={tecnicoAvulso.estado}
                      onChange={handleTecnicoAvulsoChange}
                      disabled={isLocked}
                      placeholder="UF"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-orange-500 disabled:bg-slate-100"
                    />
                  </div>

                  <div className="mt-2 grid gap-2 md:grid-cols-[1fr_auto]">
                    <input
                      name="observacao"
                      value={tecnicoAvulso.observacao}
                      onChange={handleTecnicoAvulsoChange}
                      disabled={isLocked}
                      placeholder="Observação interna"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100"
                    />
                    <button
                      type="button"
                      onClick={salvarTecnicoAvulso}
                      disabled={isLocked || salvandoAvulso}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {salvandoAvulso ? 'Salvando...' : 'Salvar avulso'}
                    </button>
                  </div>
                </div>
                )}
              </div>

              <div className="mb-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Categoria</label>
                  <select
                    name="categoriaId"
                    value={form.categoriaId}
                    onChange={handleChange}
                    disabled={isLocked}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">Selecione</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nome ?? 'Categoria'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Marca</label>
                  <select
                    name="marcaId"
                    value={form.marcaId}
                    onChange={handleChange}
                    disabled={isLocked || !form.categoriaId}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">
                      {!form.categoriaId ? 'Selecione a categoria' : 'Selecione'}
                    </option>
                    {marcasFiltradas.map((marca) => (
                      <option key={marca.id} value={marca.id}>
                        {marca.nome ?? 'Marca'}
                      </option>
                    ))}
                  </select>
                </div>

                <Field
                  label="Modelo"
                  name="modelo"
                  value={form.modelo}
                  onChange={handleChange}
                  placeholder="Modelo do aparelho"
                  disabled={isLocked}
                />

                <Field
                  label="Numero de serie"
                  name="numeroSerie"
                  value={form.numeroSerie}
                  onChange={handleChange}
                  placeholder="Numero de serie do aparelho"
                  disabled={isLocked}
                />
              </div>

              <div className="grid gap-3 xl:grid-cols-2">
                <Field
                  label="Diagnóstico técnico"
                  name="diagnosticoTecnico"
                  value={form.diagnosticoTecnico}
                  onChange={handleChange}
                  textarea
                  rows={3}
                  placeholder="Descreva o diagnóstico encontrado após a análise..."
                  disabled={isLocked}
                />

                <Field
                  label="Serviço executado"
                  name="servicoExecutado"
                  value={form.servicoExecutado}
                  onChange={handleChange}
                  textarea
                  rows={3}
                  placeholder="Descreva o serviço executado ou planejado..."
                  disabled={isLocked}
                />
              </div>

              <div className="mt-3 grid gap-3">
                <Field
                  label="Observação técnica — uso interno"
                  name="observacaoTecnica"
                  value={form.observacaoTecnica}
                  onChange={handleChange}
                  textarea
                  rows={3}
                  placeholder="Observações internas da manutenção..."
                  disabled={isLocked}
                />

                <div className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-3 text-sm font-semibold uppercase text-slate-500">
                    Peças e serviços adicionais
                  </h3>

                  <div className="grid gap-3 lg:grid-cols-[135px_minmax(230px,1fr)_95px_120px_120px_auto] lg:items-end">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">Origem</label>
                      <select
                        name="origem"
                        value={novaPeca.origem}
                        onChange={handlePecaChange}
                        disabled={isLocked}
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        <option value="AVULSA">Avulsa</option>
                        <option value="ESTOQUE">Estoque</option>
                        <option value="SERVICO">Serviço adicional</option>
                      </select>
                    </div>

                    {novaPeca.origem === 'ESTOQUE' ? (
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">Peca do estoque</label>
                        <select
                          name="pecaId"
                          value={novaPeca.pecaId}
                          onChange={handlePecaChange}
                          disabled={isLocked}
                          className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                        >
                          <option value="">Selecione uma peca</option>
                          {estoquePecas.map((peca) => (
                            <option key={peca.id} value={peca.id}>
                              {peca.descricao} - Est. {toNumber(peca.estoque)} - {formatCurrency(toNumber(peca.valor_venda))}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <Field
                        label="Descrição"
                        name="descricao"
                        value={novaPeca.descricao}
                        onChange={handlePecaChange}
                        placeholder="Ex.: Placa eletrônica"
                        disabled={isLocked}
                      />
                    )}
                    <Field
                      label="Quantidade"
                      name="quantidade"
                      value={novaPeca.quantidade}
                      onChange={handlePecaChange}
                      type="number"
                      min="1"
                      disabled={isLocked}
                    />
                    <Field
                      label="Valor unitário"
                      name="valorCusto"
                      value={novaPeca.valorCusto}
                      onChange={handlePecaChange}
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={isLocked}
                    />
                    <Field
                      label="Valor unitario"
                      name="valorUnitario"
                      value={novaPeca.valorUnitario}
                      onChange={handlePecaChange}
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={isLocked}
                    />
                    <button
                      type="button"
                      onClick={adicionarPeca}
                      disabled={isLocked}
                      className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      Adicionar
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={adicionarPeca}
                    disabled={isLocked}
                    className="hidden"
                  >
                    Adicionar peça
                  </button>

                  <div className="mt-3 space-y-2">
                    {pecas.length > 0 ? (
                      pecas.map((p, index) => (
                        <div
                          key={`${p.id}-${index}`}
                          className="grid gap-2 rounded-lg bg-slate-50 px-3 py-2 md:grid-cols-[minmax(240px,1fr)_90px_120px_96px] md:items-center"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">{p.descricao}</p>
                            <p className="text-xs text-slate-500">
                              {toNumber(p.quantidade)}x • {formatCurrency(toNumber(p.valor_unitario))} un.
                            </p>
                          </div>
                          <span className="text-xs text-slate-500">Qtd. {toNumber(p.quantidade)}</span>
                          <span className="text-sm font-semibold text-slate-900">
                            {formatCurrency(toNumber(p.total_item))}
                          </span>
                          <button
                            type="button"
                            onClick={() => removerPeca(index)}
                            disabled={isLocked}
                            className="rounded-lg border border-red-300 px-3 py-1 text-xs font-medium text-red-700 disabled:cursor-not-allowed disabled:opacity-70"
                          >
                            Remover
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">Nenhuma peça adicionada ainda.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">Orçamento</h2>

              <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-4">
                <InfoCard label="Custo peças técnico" value={formatCurrency(custoTecnico.valorPecas)} />
                <Field
                  label="Mão de obra técnico"
                  name="tecnicoValorMaoObra"
                  value={String(form.tecnicoValorMaoObra)}
                  onChange={handleChange}
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                />
                <InfoCard label="Desconto técnico" value={formatCurrency(custoTecnico.desconto)} />
                <InfoCard label="Total técnico" value={formatCurrency(custoTecnico.total)} />
              </div>

              {form.garantia === 'SIM' && (
                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-amber-950">Frete das peças ao parceiro</h3>
                      <p className="text-xs font-semibold text-amber-900">Despesa interna. Uma linha por envio. Não aparece para o técnico nem na consulta do cliente.</p>
                    </div>
                    <p className="text-sm font-black text-amber-950">Total {formatCurrency(totalFretes(fretes))}</p>
                  </div>
                  <div className="space-y-2">
                    {fretes.map((frete, index) => (
                      <div key={index} className="grid gap-2 rounded-lg bg-white p-2 md:grid-cols-[120px_1fr_1fr_1fr_auto] md:items-end">
                        <label className="text-xs font-bold text-slate-600">Valor
                          <input value={frete.valor} disabled={isLocked} type="number" min="0" step="0.01" onChange={(event) => alterarFrete(index, 'valor', event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-100" />
                        </label>
                        <label className="text-xs font-bold text-slate-600">Transportadora
                          <input value={frete.transportadora} disabled={isLocked} onChange={(event) => alterarFrete(index, 'transportadora', event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-100" />
                        </label>
                        <label className="text-xs font-bold text-slate-600">Conhecimento
                          <input value={frete.conhecimento} disabled={isLocked} onChange={(event) => alterarFrete(index, 'conhecimento', event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-100" />
                        </label>
                        <label className="text-xs font-bold text-slate-600">NF/OS
                          <input value={frete.documento} disabled={isLocked} onChange={(event) => alterarFrete(index, 'documento', event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-100" />
                        </label>
                        <button type="button" disabled={isLocked} onClick={() => setFretes((atual) => atual.filter((_, item) => item !== index))} className="h-10 rounded-lg border border-red-300 px-3 text-xs font-bold text-red-700 disabled:opacity-60">Remover</button>
                      </div>
                    ))}
                  </div>
                  <button type="button" disabled={isLocked} onClick={() => setFretes((atual) => [...atual, freteVazio()])} className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-60">Adicionar envio</button>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Field
                  label="Peças cliente"
                  name="valorPecasCliente"
                  value={String(form.valorPecasCliente)}
                  onChange={handleChange}
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                />
                <Field
                  label="Mão de obra cliente"
                  name="valorMaoObra"
                  value={String(form.valorMaoObra)}
                  onChange={handleChange}
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                />
                <Field
                  label="Desconto"
                  name="desconto"
                  value={String(form.desconto)}
                  onChange={handleChange}
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isLocked}
                />
                <InfoCard label="Total calculado" value={formatCurrency(total)} />
              </div>

              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="grid gap-3 md:grid-cols-3">
                  <InfoCard label="Recebido cliente" value={formatCurrency(valorRecebido)} />
                  <InfoCard label="Saldo cliente" value={formatCurrency(saldoReceber)} />
                  <InfoCard label="Forma recebimento" value={formatarFormaPagamento(os.forma_recebimento)} />
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[160px_170px_auto] md:items-end">
                  <label className="block text-xs font-black text-emerald-900">
                    Receber parcial
                    <input
                      type="number"
                      value={adiantamentoValor}
                      onChange={(event) => setAdiantamentoValor(event.target.value)}
                      step="0.01"
                      min="0"
                      max={saldoReceber}
                      disabled={salvando || isLocked || saldoReceber <= 0}
                      placeholder="0,00"
                      className="mt-1 h-10 w-full rounded-lg border border-emerald-300 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-100"
                    />
                  </label>
                  <label className="block text-xs font-black text-emerald-900">
                    Forma
                    <select
                      value={adiantamentoForma}
                      onChange={(event) => setAdiantamentoForma(event.target.value)}
                      disabled={salvando || isLocked || saldoReceber <= 0}
                      className="mt-1 h-10 w-full rounded-lg border border-emerald-300 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-100"
                    >
                      {FORMAS_RECEBIMENTO.map((forma) => (
                        <option key={forma.value} value={forma.value}>
                          {forma.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={registrarAdiantamento}
                    disabled={salvando || isLocked || total <= 0 || saldoReceber <= 0 || !adiantamentoValor.trim()}
                    className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Registrar recebimento parcial
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-emerald-800">
                    Status financeiro: {os.status_financeiro ?? 'PENDENTE'}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Garantia</label>
                  <select
                    name="garantia"
                    value={form.garantia}
                    onChange={handleChange}
                    disabled={isLocked}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    {GARANTIA_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Garantidor</label>
                  <select
                    name="garantidorId"
                    value={form.garantidorId}
                    onChange={handleChange}
                    disabled={isLocked || form.garantia !== 'SIM'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">
                      {form.garantia === 'SIM' ? 'Selecione quem paga' : 'Somente garantia'}
                    </option>
                    {garantidores
                      .filter((item) => item.ativo !== false)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nome ?? `Garantidor #${item.id}`}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">OS/Sinistro do garantidor</label>
                  <input
                    name="referenciaGarantidor"
                    value={form.referenciaGarantidor}
                    onChange={handleChange}
                    disabled={isLocked || form.garantia !== 'SIM'}
                    placeholder={form.garantia === 'SIM' ? 'Ex.: sinistro, protocolo ou OS externa' : 'Somente garantia'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  />
                </div>
              </div>

              {form.garantia === 'SIM' && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <p className="mb-3 text-xs font-black uppercase tracking-wide text-blue-800">Dados da compra</p>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label>
                      <span className="mb-1 block text-sm font-medium text-slate-700">Revenda/Loja de origem</span>
                      <input name="localCompra" value={form.localCompra} onChange={handleChange} disabled={isLocked} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100" />
                    </label>
                    <label>
                      <span className="mb-1 block text-sm font-medium text-slate-700">Número da nota fiscal</span>
                      <input name="numeroNf" value={form.numeroNf} onChange={handleChange} disabled={isLocked} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100" />
                    </label>
                    <label>
                      <span className="mb-1 block text-sm font-medium text-slate-700">Data da compra</span>
                      <input type="date" name="dataCompra" value={form.dataCompra} onChange={handleChange} disabled={isLocked} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-orange-500 disabled:bg-slate-100" />
                    </label>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => salvarAtendimento(form.status)}
                  disabled={salvando || isLocked}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Salvar atendimento
                </button>

                <button
                  type="button"
                  onClick={() => salvarAtendimento('AGUARDANDO_APROVACAO')}
                  disabled={salvando || isLocked}
                  className="rounded-lg border border-cyan-300 px-4 py-2 text-sm font-medium text-cyan-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Marcar aguardando aprovação
                </button>

                <button
                  type="button"
                  onClick={() => salvarAtendimento('AGUARDANDO_COLETA')}
                  disabled={salvando || isLocked}
                  className="rounded-lg border border-orange-300 px-4 py-2 text-sm font-medium text-orange-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Marcar aguardando coleta
                </button>

                <button
                  type="button"
                  onClick={() => salvarAtendimento('AGUARDANDO_PECA')}
                  disabled={salvando || isLocked}
                  className="rounded-lg border border-violet-300 px-4 py-2 text-sm font-medium text-violet-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Marcar aguardando peça
                </button>

                <button
                  type="button"
                  onClick={() => salvarAtendimento('CRITICA')}
                  disabled={salvando || isLocked}
                  className="rounded-lg border border-red-500 bg-red-500 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Marcar crítica
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">Fotos do reparo</h2>

              <div className="rounded-xl border border-dashed border-slate-300 p-3">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFotosChange}
                  disabled={isLocked}
                  className="block w-full text-sm text-slate-600 disabled:cursor-not-allowed"
                />

                {novasFotos.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    {novasFotos.length} arquivo(s) selecionado(s)
                  </p>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {fotos.map((foto) => (
                  <a
                    key={foto.id}
                    href={foto.url ?? '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <div className="aspect-video bg-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={foto.url ?? ''}
                        alt={foto.nome_arquivo ?? 'Foto da OS'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-slate-800">
                        {foto.nome_arquivo ?? 'Foto'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {foto.criado_em ? new Date(foto.criado_em).toLocaleString('pt-BR') : ''}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">Resumo da OS</h2>

              <div className="space-y-2">
                <SummaryItem label="Cliente" value={os.cliente?.nome ?? '-'} />
                <SummaryItem label="CPF/CNPJ" value={os.cliente?.cpf_cnpj ?? '-'} />
                <SummaryItem label="WhatsApp" value={os.cliente?.whatsapp ?? '-'} />
                <SummaryItem label="E-mail" value={os.cliente?.email ?? '-'} />
                <SummaryItem label="CEP" value={os.cliente?.cep ?? '-'} />
                <SummaryItem
                  label="Endereço"
                  value={[
                    os.cliente?.logradouro,
                    os.cliente?.numero,
                    os.cliente?.bairro,
                    os.cliente?.cidade,
                    os.cliente?.estado,
                  ]
                    .filter(Boolean)
                    .join(', ') || '-'}
                />
                <SummaryItem label="Categoria" value={categorias.find((item) => String(item.id) === form.categoriaId)?.nome ?? os.categoria?.nome ?? '-'} />
                <SummaryItem label="Marca" value={marcas.find((item) => String(item.id) === form.marcaId)?.nome ?? os.marca?.nome ?? '-'} />
                <SummaryItem label="Modelo" value={form.modelo || '-'} />
                <SummaryItem label="Numero de serie" value={form.numeroSerie || '-'} />
                <SummaryItem label="Garantia" value={form.garantia} />
                {form.garantia === 'SIM' && (
                  <SummaryItem label="Garantidor" value={getGarantidorNome(garantidores, form.garantidorId)} />
                )}
                {form.garantia === 'SIM' && (
                  <SummaryItem label="OS/Sinistro garantidor" value={form.referenciaGarantidor || '-'} />
                )}
                {form.garantia === 'SIM' && <SummaryItem label="Revenda/Loja de origem" value={form.localCompra || '-'} />}
                {form.garantia === 'SIM' && <SummaryItem label="Número da NF" value={form.numeroNf || '-'} />}
                {form.garantia === 'SIM' && <SummaryItem label="Data da compra" value={formatDateOnly(form.dataCompra)} />}
                <SummaryItem label="Finalizada em" value={os.finalizada_em ? new Date(os.finalizada_em).toLocaleString('pt-BR') : '-'} />
                <SummaryItem label="Defeito" value={os.defeito ?? '-'} />
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">Histórico da OS</h2>

              <div className="max-h-[640px] space-y-3 overflow-y-auto pr-2">
                {historico.length > 0 ? (
                  historico.map((item) => (
                    <div key={item.id} className={`rounded-xl border p-3 ${getHistoricoCardClass(item.acao)}`}>
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{formatarAcaoHistorico(item.acao)}</p>
                          <p className="text-xs text-slate-500">
                            {item.criado_em ? new Date(item.criado_em).toLocaleString('pt-BR') : ''}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                          {item.responsavel ?? 'Sistema'}
                        </span>
                      </div>

                      {item.descricao && (
                        <p className="mt-3 text-sm text-slate-600">{item.descricao}</p>
                      )}

                      <div className="mt-3 grid gap-2 text-xs text-slate-500">
                        <span>Status: {item.status_anterior ?? '-'} → {item.status_novo ?? '-'}</span>
                        <span>
                          Prioridade: {item.prioridade_anterior ?? '-'} → {item.prioridade_nova ?? '-'}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">Nenhum histórico registrado ainda.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {encerramentoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-encerramento" className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="titulo-encerramento" className="text-xl font-black text-slate-950">Encerrar OS sem reparo</h2>
                <p className="mt-1 text-sm text-slate-500">O orçamento ficará preservado no histórico e não será contabilizado como serviço executado.</p>
              </div>
              <button type="button" onClick={() => setEncerramentoAberto(false)} disabled={salvando} className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100">×</button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-bold text-slate-700">
                Motivo
                <select value={encerramentoMotivo} onChange={(event) => setEncerramentoMotivo(event.target.value)} disabled={salvando} className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500">
                  {MOTIVOS_ENCERRAMENTO.map((motivo) => <option key={motivo.value} value={motivo.value}>{motivo.label}</option>)}
                </select>
              </label>

              <label className="block text-sm font-bold text-slate-700">
                Taxa de diagnóstico ou visita
                <input type="number" min="0" step="0.01" value={encerramentoTaxa} onChange={(event) => setEncerramentoTaxa(event.target.value)} disabled={salvando} className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500" />
                <span className="mt-1 block text-xs font-normal text-slate-500">Deixe R$ 0,00 quando não houver cobrança.</span>
              </label>

              <label className="block text-sm font-bold text-slate-700">
                Observação
                <textarea rows={4} value={encerramentoObservacao} onChange={(event) => setEncerramentoObservacao(event.target.value)} disabled={salvando} placeholder="Ex.: cliente recusou o orçamento pelo WhatsApp em..." className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500" />
              </label>
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Peças não serão baixadas do estoque e não será gerada comissão. Se houver recebimento antecipado, o Financeiro deverá ser regularizado antes do encerramento.
            </div>

            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setEncerramentoAberto(false)} disabled={salvando} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-60">Voltar</button>
              <button type="button" onClick={encerrarSemReparo} disabled={salvando} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{salvando ? 'Encerrando...' : 'Confirmar encerramento'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function getHistoricoCardClass(acao?: string | null) {
  if (acao === 'OS_ENCERRADA_SEM_REPARO') return 'border-slate-400 bg-slate-50'
  if (acao === 'EQUIPAMENTO_ENTREGUE') return 'border-emerald-300 bg-emerald-50'
  if (acao === 'CLIENTE_AVISADO_RETIRADA') return 'border-blue-300 bg-blue-50'
  if (acao === 'EQUIPAMENTO_AGUARDANDO_RETIRADA') return 'border-amber-300 bg-amber-50'
  if (acao === 'ACEITE_TECNICO') return 'border-emerald-300 bg-emerald-50'
  if (acao === 'RECUSA_TECNICO') return 'border-red-300 bg-red-50'
  if (acao === 'ATRIBUICAO_TECNICO') return 'border-orange-200 bg-orange-50'
  return 'border-slate-200 bg-white'
}

function formatarAcaoHistorico(acao?: string | null) {
  if (acao === 'ACEITE_TECNICO') return 'Aceito pelo técnico'
  if (acao === 'RECUSA_TECNICO') return 'Recusado pelo técnico'
  if (acao === 'ATRIBUICAO_TECNICO') return 'Técnico atribuído'
  if (acao === 'ALTERACAO_STATUS') return 'Status alterado'
  if (acao === 'OS_FINALIZADA') return 'OS finalizada'
  if (acao === 'OS_ENCERRADA_SEM_REPARO') return 'OS encerrada sem reparo'
  if (acao === 'EQUIPAMENTO_AGUARDANDO_RETIRADA') return 'Equipamento aguardando retirada'
  if (acao === 'CLIENTE_AVISADO_RETIRADA') return 'Cliente avisado para retirada'
  if (acao === 'EQUIPAMENTO_ENTREGUE') return 'Equipamento entregue'
  if (acao === 'EQUIPAMENTO_SEM_RETIRADA') return 'Atendimento no local/sem retirada'
  if (acao === 'ATENDIMENTO_TECNICO') return 'Atendimento técnico'
  return acao ?? 'Evento'
}

function rotuloMotivoEncerramento(motivo?: string | null) {
  return MOTIVOS_ENCERRAMENTO.find((item) => item.value === motivo)?.label ?? motivo ?? '-'
}

function formatarEntregaStatus(status?: string | null) {
  return ({
    PENDENTE_DEFINICAO: 'definir se ficou na empresa',
    AGUARDANDO_RETIRADA: 'aguardando retirada pelo cliente',
    ENTREGUE: 'entregue ao cliente',
    ATENDIMENTO_LOCAL: 'atendimento no local/sem retirada',
  } as Record<string, string>)[String(status)] ?? String(status ?? '-')
}

function formatarMeioAviso(meio?: string | null) {
  return ({ WHATSAPP: 'WhatsApp', TELEFONE: 'telefone', PRESENCIAL: 'atendimento presencial', EMAIL: 'e-mail' } as Record<string, string>)[String(meio)] ?? '-'
}

function RentabilidadeMaster({ dados }: { dados: RentabilidadeOs }) {
  const margemOsPositiva = dados.os.lucroBruto >= 0
  const margemHistoricoPositiva = dados.historico.lucroBruto >= 0

  return (
    <section className="overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-2 bg-slate-950 px-4 py-3 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-300">Visão Master</p>
          <h2 className="text-lg font-black">Rentabilidade da OS e histórico do pagador</h2>
        </div>
        <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-black text-indigo-200">Restrito</span>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-black text-slate-900">Esta OS</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <RentabilidadeCard label="Faturamento" valor={dados.os.receita} />
            <RentabilidadeCard label="Custo das peças" valor={dados.os.custoPecas} tom="amber" />
            <RentabilidadeCard label="Técnico/comissão" valor={dados.os.custoTecnico} tom="amber" />
            <RentabilidadeCard label="Rota rateada" valor={dados.os.custoRota} tom="amber" />
            <RentabilidadeCard label="Frete de peças" valor={dados.os.custoFrete} tom="amber" />
            <RentabilidadeCard label="Custos diretos" valor={dados.os.custosDiretos} tom="red" />
            <RentabilidadeCard label="Lucro bruto estimado" valor={dados.os.lucroBruto} tom={margemOsPositiva ? 'green' : 'red'} />
            <RentabilidadeCard label="Margem bruta" texto={`${dados.os.margemPercentual.toFixed(1)}%`} tom={margemOsPositiva ? 'green' : 'red'} />
          </div>
          {dados.rotas.length > 0 && (
            <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-blue-700">Rotas relacionadas à OS</p>
              <div className="mt-2 space-y-1.5">
                {dados.rotas.map((vinculo) => {
                  const rota = Array.isArray(vinculo.rotas) ? vinculo.rotas[0] : vinculo.rotas
                  return <div key={vinculo.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white px-3 py-2 text-xs">
                    <span><b>{rota?.numero_rota ?? `Rota #${rota?.id ?? vinculo.id}`}</b> · {labelFinalidadeRota(vinculo.finalidade)} · {rota?.origem ?? '-'} → {rota?.destino ?? '-'}</span>
                    <b className="text-amber-700">{formatCurrency(vinculo.custo_rateado)}</b>
                  </div>
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-black text-slate-900">
            Histórico {dados.historico.tipo === 'GARANTIDOR' ? 'do garantidor' : 'do cliente particular'}: {dados.historico.nome}
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <RentabilidadeCard label="OS finalizadas" texto={String(dados.historico.totalOs)} />
            <RentabilidadeCard label="Total faturado" valor={dados.historico.faturado} />
            <RentabilidadeCard label="Total recebido" valor={dados.historico.recebido} tom="green" />
            <RentabilidadeCard label="Ticket médio" valor={dados.historico.ticketMedio} />
            <RentabilidadeCard label="Rotas rateadas" valor={dados.historico.custoRotas} tom="amber" />
            <RentabilidadeCard label="Frete de peças" valor={dados.historico.custoFrete} tom="amber" />
            <RentabilidadeCard label="Lucro bruto acumulado" valor={dados.historico.lucroBruto} tom={margemHistoricoPositiva ? 'green' : 'red'} />
            <RentabilidadeCard label="Margem acumulada" texto={`${dados.historico.margemPercentual.toFixed(1)}%`} tom={margemHistoricoPositiva ? 'green' : 'red'} />
          </div>
        </div>
      </div>

      {dados.observacoes.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
          {dados.observacoes.map((item) => <p key={item} className="text-xs font-semibold text-slate-600">• {item}</p>)}
        </div>
      )}
    </section>
  )
}

function RentabilidadeCard({
  label,
  valor,
  texto,
  tom = 'slate',
}: {
  label: string
  valor?: number
  texto?: string
  tom?: 'slate' | 'green' | 'amber' | 'red'
}) {
  const cores = {
    slate: 'border-slate-200 bg-slate-50 text-slate-950',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    red: 'border-red-200 bg-red-50 text-red-800',
  }
  return <div className={`rounded-lg border p-3 ${cores[tom]}`}><p className="text-[10px] font-black uppercase tracking-wide opacity-70">{label}</p><p className="mt-1 text-base font-black">{texto ?? formatCurrency(valor ?? 0)}</p></div>
}

function labelFinalidadeRota(value: string) {
  return ({ COLETA: 'Coleta', ATENDIMENTO: 'Atendimento', ENTREGA: 'Entrega', RETORNO: 'Retorno', OUTRA: 'Outra' } as Record<string, string>)[value] ?? value
}

function Field({
  label,
  name,
  value,
  onChange,
  textarea = false,
  rows = 4,
  type = 'text',
  step,
  min,
  placeholder,
  disabled = false,
}: {
  label: string
  name: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void
  textarea?: boolean
  rows?: number
  type?: string
  step?: string
  min?: string
  placeholder?: string
  disabled?: boolean
}) {
  const labelExibido = name === 'valorCusto' ? 'Custo unit.' : label

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{labelExibido}</label>
      {textarea ? (
        <textarea
          name={name}
          value={value}
          onChange={onChange}
          rows={rows}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      ) : (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          step={step}
          min={min}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-orange-500 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      )}
    </div>
  )
}

function TempoReparoCard({ tempo }: { tempo: TempoReparo }) {
  return (
    <section className="flex w-full max-w-[240px] shrink-0 flex-col justify-center gap-1 rounded-xl bg-slate-950 px-3 py-2.5 text-white shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Tempo de reparo</p>
      <p className="text-2xl font-black leading-none tracking-tight">
        {tempo.iniciado ? formatarDuracao(tempo.reparoMs) : '—'}
      </p>
      <p className="text-[11px] font-semibold text-slate-400">
        {tempo.iniciado ? `Parado ${formatarDuracao(tempo.paradoMs)}` : 'Ainda não iniciado'}
      </p>
    </section>
  )
}

function InfoCard({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  return (
    <div className={compact ? 'rounded-xl bg-white px-3 py-2.5 shadow-sm' : 'rounded-2xl bg-white p-5 shadow-sm'}>
      <p className={compact ? 'text-[10px] uppercase text-slate-500' : 'text-xs uppercase text-slate-500'}>{label}</p>
      <p className={compact ? 'mt-0.5 text-sm font-semibold text-slate-900' : 'mt-2 text-lg font-semibold text-slate-900'}>{value}</p>
    </div>
  )
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
      <span className="shrink-0 text-sm text-slate-500">{label}</span>
      <span className="min-w-0 break-all text-right text-sm font-medium text-slate-900">{value}</span>
    </div>
  )
}

function toNumber(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function toMoneyNumber(value: number) {
  return Math.round(value * 100) / 100
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character] ?? character)
}

function valorRecebidoCliente(os: OrdemServico | null, totalAtual: number) {
  if (!os) return 0
  const recebido = toNumber(os.valor_recebido_cliente)
  if (recebido > 0) return Math.min(recebido, totalAtual)
  return os.status_financeiro === 'RECEBIDO' ? totalAtual : 0
}

function parseMoneyInput(value: string) {
  const normalizado = value.trim().replace(/\./g, '').replace(',', '.')
  const valor = Number(normalizado)
  return Number.isFinite(valor) ? valor : Number.NaN
}

function formatarFormaPagamento(forma?: string | null) {
  const value = String(forma ?? '').toUpperCase()
  const labels: Record<string, string> = {
    PIX: 'PIX',
    CARTAO: 'Cartao',
    DEPOSITO: 'Deposito',
    BOLETO: 'Boleto',
    DINHEIRO: 'Dinheiro',
  }

  return labels[value] ?? '-'
}

function normalizarTexto(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function formatarDistanciaTecnico(tecnico: TecnicoSugerido) {
  if (tecnico.distancia_km === null) return 'sem km'

  return `${tecnico.distancia_km.toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  })} km`
}

function formatarGrupoEquipamento(grupo: string) {
  if (grupo === 'LINHA_BRANCA') return 'Linha branca'
  if (grupo === 'LINHA_MARROM') return 'Linha marrom'
  if (grupo === 'INFORMATICA') return 'Informática'
  return 'Gerais'
}

function freteVazio(): FreteLinha {
  return { valor: '', transportadora: '', conhecimento: '', documento: '' }
}

function totalFretes(linhas: FreteLinha[]) {
  return linhas.reduce((acc, item) => acc + toNumber(item.valor), 0)
}

function fretesCarregados(valor: unknown, valorAntigo?: number | null) {
  const linhas = Array.isArray(valor)
    ? valor.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const linha = item as Record<string, unknown>
        const valorLinha = toNumber(typeof linha.valor === 'number' || typeof linha.valor === 'string' ? linha.valor : null)
        return [{
          valor: valorLinha ? String(valorLinha) : '',
          transportadora: String(linha.transportadora ?? ''),
          conhecimento: String(linha.conhecimento ?? ''),
          documento: String(linha.documento ?? ''),
        }]
      })
    : []
  if (linhas.length > 0) return linhas
  return toNumber(valorAntigo) > 0 ? [{ ...freteVazio(), valor: String(toNumber(valorAntigo)) }] : []
}

function getGarantidorNome(garantidores: Garantidor[], id: string) {
  if (!id) return '-'
  const garantidor = garantidores.find((item) => String(item.id) === id)
  return garantidor?.nome ?? `Garantidor #${id}`
}

function formatarErro(err: unknown, fallback: string) {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>
    const possiveis = [obj.message, obj.details, obj.hint, obj.code, obj.error, obj.statusText]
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

function AvisoClienteOs({ os, fotos }: { os: OrdemServico, fotos: number }) {
  if (!statusRecebeAvisoAbertura(os.status)) return null
  const garantia = atendimentoGarantiaOuSeguro(Boolean(os.garantia || os.garantidor_id))
  const endereco = juntarEndereco(os.cliente)
  const temWhatsapp = Boolean(abrirWhatsApp(os.cliente?.whatsapp))
  if (!garantia && !temWhatsapp) return null
  const pronto = garantia
    ? confirmacaoClientePronta({
      nome: os.cliente?.nome,
      endereco,
      defeito: os.defeito,
      whatsapp: os.cliente?.whatsapp,
    })
    : temWhatsapp
  const rotulo = garantia ? 'Confirmar com o cliente' : 'Avisar o cliente'
  const motivo = !temWhatsapp
    ? 'Cliente sem WhatsApp cadastrado.'
    : 'Preencha nome, endereço e defeito antes de confirmar com o cliente.'
  if (!pronto) {
    return (
      <button type="button" disabled title={motivo} className="cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-400">
        {rotulo}
      </button>
    )
  }
  const href = abrirWhatsApp(os.cliente?.whatsapp, mensagemAberturaCliente({
    garantia,
    nome: os.cliente?.nome,
    numeroOs: os.numero_os,
    equipamento: [os.categoria?.nome, os.marca?.nome, os.modelo].filter(Boolean).join(' / '),
    defeito: os.defeito,
    endereco,
    fotos,
  }))
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={garantia ? 'Enviar confirmação da OS ao cliente' : 'Avisar o cliente que a OS foi aberta'}
      className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
    >
      {rotulo}
    </a>
  )
}

