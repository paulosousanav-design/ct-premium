'use client'

import { type ChangeEvent, type FormEvent, useEffect, useMemo, useState } from 'react'
import { HomeHeader } from '@/components/home-header'

type ConsultaForm = {
  numeroOs: string
  whatsapp: string
}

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
}

type PecaItem = {
  id: number
  descricao: string | null
  quantidade: number | string | null
  valor_unitario: number | string | null
  total_item: number | string | null
  criado_em: string | null
}

type ConsultaResultado = {
  os: {
    id: number
    numero_os: string | null
    created_at: string
    status: string | null
    modelo: string | null
    numero_serie: string | null
    defeito: string | null
    sem_valores?: boolean | null
    referencia_garantidor?: string | null
    diagnostico_tecnico?: string | null
    servico_executado?: string | null
    pecas_utilizadas?: string | null
    data_compra?: string | null
    numero_nf?: string | null
    local_compra?: string | null
    valor_pecas?: number | string | null
    valor_mao_obra?: number | string | null
    desconto?: number | string | null
    total?: number | string | null
    orcamento_status?: string | null
    orcamento_resposta_em?: string | null
    cliente: Cliente
    categoria: Categoria | null
    marca: Marca | null
    garantidor?: { nome: string | null } | null
  }
  pecas: PecaItem[]
}

export default function ConsultaPage() {
  const [form, setForm] = useState<ConsultaForm>(() => getConsultaInicial().form)
  const [resultado, setResultado] = useState<ConsultaResultado | null>(null)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [processandoAcao, setProcessandoAcao] = useState<'APROVAR' | 'REPROVAR' | null>(null)
  const [ultimaConsulta, setUltimaConsulta] = useState<ConsultaForm | null>(null)
  const [acaoSugerida] = useState<'APROVAR' | 'REPROVAR' | null>(() => getConsultaInicial().acao)

  useEffect(() => {
    const inicial = getConsultaInicial()
    if (!inicial.form.numeroOs || !inicial.form.whatsapp) return

    void (async () => {
      const data = await consultarChamado(inicial.form)

      if (inicial.acao && !data?.os.sem_valores) {
        setMensagem(
          inicial.acao === 'APROVAR'
            ? 'Confira o orçamento abaixo e confirme no botão Aprovar orçamento.'
            : 'Confira o orçamento abaixo e confirme no botão Reprovar orçamento.'
        )
      }
    })()
  }, [])

  const totalPecas = useMemo(() => {
    if (!resultado?.pecas?.length) return 0
    return resultado.pecas.reduce((acc, item) => acc + toNumber(item.total_item), 0)
  }, [resultado])

  const totalGeral = useMemo(() => {
    const valorPecas = toNumber(resultado?.os.valor_pecas) || totalPecas
    const maoObra = toNumber(resultado?.os.valor_mao_obra)
    const desconto = toNumber(resultado?.os.desconto)
    const total = toNumber(resultado?.os.total)

    return total > 0 ? total : Math.max(0, valorPecas + maoObra - desconto)
  }, [resultado, totalPecas])

  async function consultarChamado(payload: ConsultaForm) {
    setLoading(true)
    setErro('')
    setMensagem('')
    setResultado(null)

    try {
      const response = await fetch('/api/consulta', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          numeroOs: payload.numeroOs.trim(),
          whatsapp: payload.whatsapp.trim(),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error ?? 'Não foi possível consultar a OS.')
      }

      const consulta = data as ConsultaResultado
      setResultado(consulta)
      setUltimaConsulta(payload)
      return consulta
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao consultar a OS.')
      return null
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    await consultarChamado(form)
  }

  async function responderOrcamento(acao: 'APROVAR' | 'REPROVAR') {
    if (!ultimaConsulta) {
      setErro('Consulte a OS antes de aprovar ou reprovar o orçamento.')
      return
    }

    setProcessandoAcao(acao)
    setErro('')
    setMensagem('')

    try {
      const response = await fetch('/api/consulta/orcamento', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          numeroOs: ultimaConsulta.numeroOs,
          whatsapp: ultimaConsulta.whatsapp,
          acao,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error ?? 'Não foi possível responder o orçamento.')
      }

      setMensagem(
        acao === 'APROVAR'
          ? 'Orçamento aprovado com sucesso.'
          : 'Orçamento reprovado com sucesso.'
      )

      await consultarChamado(ultimaConsulta)
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao responder o orçamento.')
    } finally {
      setProcessandoAcao(null)
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target

    if (name === 'numeroOs') {
      setForm((prev) => ({ ...prev, numeroOs: value.toUpperCase() }))
      return
    }

    if (name === 'whatsapp') {
      setForm((prev) => ({ ...prev, whatsapp: formatarTelefone(value) }))
      return
    }

    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const atendimentoEncerrado = atendimentoJaEncerrado(resultado?.os.status)
  const semValores = Boolean(resultado?.os.sem_valores)
  const podeResponderOrcamento =
    !semValores && resultado?.os.orcamento_status === 'PENDENTE' && totalGeral > 0 && !atendimentoEncerrado

  const rastro = rastroDaOs(resultado?.os.status, podeResponderOrcamento)

  return (
    <main className="home-page">
      <HomeHeader ativo="consulta" />
      <div className="home-shell consulta">
        <section className="consulta-card">
          <div className="consulta-topo">
            <div>
              <span>Acompanhamento</span>
              <h1>Acompanhar OS</h1>
              <p>Informe o número da OS e o WhatsApp usado no cadastro.</p>
            </div>
            <p className="consulta-nota">A consulta é privada e mostra apenas o seu chamado.</p>
          </div>

          <form onSubmit={handleSubmit} className="consulta-form">
            <Input
              label="Número da OS"
              name="numeroOs"
              value={form.numeroOs}
              onChange={handleChange}
              placeholder="CT000000"
            />

            <Input
              label="WhatsApp"
              name="whatsapp"
              value={form.whatsapp}
              onChange={handleChange}
              placeholder="(00) 00000-0000"
            />

            <button type="submit" disabled={loading}>
              {loading ? 'Consultando...' : 'Consultar'}
            </button>
          </form>

          {erro && (
            <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {erro}
            </div>
          )}

          {mensagem && (
            <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {mensagem}
            </div>
          )}
        </section>

        {resultado && (
          <div className="consulta-resultado">
            <section className="os-exemplo consulta-os">
              <div className="os-ficha">
                <p>Sua ordem</p>
                <strong>{resultado.os.numero_os ?? 'OS'}</strong>
                <span>{podeResponderOrcamento ? 'Aguardando a sua aprovação' : formatarStatusOs(resultado.os.status)}</span>
                <dl>
                  <div>
                    <dt>Equipamento</dt>
                    <dd>
                      {[resultado.os.categoria?.nome, resultado.os.marca?.nome, resultado.os.modelo]
                        .filter(Boolean)
                        .join(' · ') || 'Não informado'}
                    </dd>
                  </div>
                  <div>
                    <dt>Situação</dt>
                    <dd>{textoDoAndamento(resultado.os.status, podeResponderOrcamento, semValores)}</dd>
                  </div>
                </dl>
              </div>
              <ol className="os-rastro">
                {rastro.map((passo) => (
                  <li key={passo.titulo} data-estado={passo.estado}>
                    <h3>{passo.titulo}</h3>
                    <p>{passo.detalhe}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-slate-900">Equipamento</h2>
              <p className="mt-3 text-lg font-black text-slate-950">
                {[resultado.os.categoria?.nome, resultado.os.marca?.nome, resultado.os.modelo]
                  .filter(Boolean)
                  .join(' · ') || 'Equipamento não informado'}
              </p>
              {resultado.os.numero_serie && (
                <p className="mt-1 text-sm text-slate-500">Número de série: {resultado.os.numero_serie}</p>
              )}
              <p className="mt-4 text-sm font-medium leading-relaxed text-slate-700">
                {resultado.os.defeito || 'Nenhum defeito informado.'}
              </p>
            </section>

            {semValores ? (
              <section className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-xl font-semibold text-slate-900">Atendimento em garantia</h2>
                  <p className="text-sm text-slate-500">Serviço dentro da garantia. Esta consulta não mostra valores.</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {resultado.os.garantidor?.nome && <InfoBlock label="Garantidor" value={resultado.os.garantidor.nome} />}
                  {resultado.os.referencia_garantidor?.trim() && (
                    <InfoBlock label="OS/Sinistro do garantidor" value={resultado.os.referencia_garantidor} />
                  )}
                  {resultado.os.local_compra?.trim() && <InfoBlock label="Loja de compra" value={resultado.os.local_compra} />}
                  {formatarDataSomente(resultado.os.data_compra) && (
                    <InfoBlock label="Data da compra" value={formatarDataSomente(resultado.os.data_compra)} />
                  )}
                  {resultado.os.numero_nf?.trim() && <InfoBlock label="Número da nota fiscal" value={resultado.os.numero_nf} />}
                  <div className="md:col-span-2">
                    <InfoBlock label="Diagnóstico técnico" value={textoInformado(resultado.os.diagnostico_tecnico)} />
                  </div>
                  <div className="md:col-span-2">
                    <InfoBlock label="Serviço executado" value={textoInformado(resultado.os.servico_executado)} />
                  </div>
                  <div className="md:col-span-2">
                    <InfoBlock label="Peças utilizadas" value={textoInformado(resultado.os.pecas_utilizadas)} />
                  </div>
                </div>
              </section>
            ) : (
            <section className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Orçamento</h2>
                  <p className="text-sm text-slate-500">
                    {atendimentoEncerrado && resultado.os.orcamento_status === 'PENDENTE'
                      ? 'Valores registrados neste atendimento.'
                      : formatarStatusOrcamento(resultado.os.orcamento_status)}
                  </p>
                </div>
                <span className="rounded-full bg-slate-50 px-3 py-1 text-sm font-semibold text-slate-700">
                  Total: {formatCurrency(totalGeral)}
                </span>
              </div>

              {resultado.pecas.length > 0 && (
                <div className="mb-4 space-y-3">
                  {resultado.pecas.map((peca) => (
                    <div key={peca.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{peca.descricao ?? 'Peça'}</p>
                        <p className="text-sm text-slate-500">
                          {toNumber(peca.quantidade)}x • {formatCurrency(toNumber(peca.valor_unitario))} cada
                        </p>
                      </div>
                      <p className="font-bold text-slate-900">{formatCurrency(toNumber(peca.total_item))}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-4">
                <InfoBlock label="Peças" value={formatCurrency(toNumber(resultado.os.valor_pecas) || totalPecas)} />
                <InfoBlock label="Mão de obra" value={formatCurrency(toNumber(resultado.os.valor_mao_obra))} />
                <InfoBlock label="Desconto" value={formatCurrency(toNumber(resultado.os.desconto))} />
                <InfoBlock label="Total" value={formatCurrency(totalGeral)} />
              </div>

              {podeResponderOrcamento && (
                <div className="mt-6">
                  {acaoSugerida && (
                    <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-medium text-orange-800">
                      Confira o orçamento e confirme sua decisão abaixo.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => responderOrcamento('APROVAR')} disabled={processandoAcao !== null} className="rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-70">
                      {processandoAcao === 'APROVAR' ? 'Processando...' : 'Aprovar orçamento'}
                    </button>
                    <button type="button" onClick={() => responderOrcamento('REPROVAR')} disabled={processandoAcao !== null} className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-70">
                      {processandoAcao === 'REPROVAR' ? 'Processando...' : 'Reprovar orçamento'}
                    </button>
                  </div>
                </div>
              )}
            </section>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

const PASSOS_RASTRO = [
  { titulo: 'Em triagem', detalhe: 'A ordem entra na rede.' },
  { titulo: 'Em atendimento', detalhe: 'O técnico parceiro conduz o serviço.' },
  { titulo: 'Aguardando aprovação', detalhe: 'O orçamento fica registrado na ordem.' },
  { titulo: 'Aguardando peça', detalhe: 'A peça segue no mesmo registro.' },
  { titulo: 'Finalizada', detalhe: 'Garantia e encerramento fecham a OS.' },
]

function indiceRastro(status?: string | null) {
  switch (String(status ?? '')) {
    case 'NOVA':
    case 'EM_TRIAGEM':
      return 0
    case 'AGUARDANDO_COLETA':
    case 'EM_ATENDIMENTO':
    case 'CRITICA':
      return 1
    case 'AGUARDANDO_APROVACAO':
      return 2
    case 'AGUARDANDO_PECA':
      return 3
    case 'PRONTO_AGUARDANDO_ENTREGA':
    case 'FINALIZADA':
    case 'ENCERRADA_SEM_REPARO':
      return 4
    default:
      return 0
  }
}

function rastroDaOs(status?: string | null, aguardandoDecisao = false) {
  const atual = aguardandoDecisao ? 2 : indiceRastro(status)
  const codigo = String(status ?? '')

  return PASSOS_RASTRO.map((passo, indice) => {
    let titulo = passo.titulo
    let detalhe = passo.detalhe

    if (indice === 4 && codigo === 'ENCERRADA_SEM_REPARO') {
      titulo = 'Encerrada sem reparo'
      detalhe = 'O chamado foi encerrado sem o reparo.'
    } else if (indice === 4 && codigo === 'PRONTO_AGUARDANDO_ENTREGA') {
      detalhe = 'O serviço foi concluído e aguarda a entrega.'
    }

    return {
      titulo,
      detalhe,
      estado: indice < atual ? 'feito' : indice === atual ? 'agora' : 'depois',
    }
  })
}

function Input({
  label,
  name,
  value,
  onChange,
  placeholder,
}: {
  label: string
  name: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <input
        type="text"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-orange-500"
      />
    </div>
  )
}

function InfoBlock({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-xs uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900 whitespace-pre-wrap">{value}</p>
    </div>
  )
}

function getConsultaInicial(): { form: ConsultaForm; acao: 'APROVAR' | 'REPROVAR' | null } {
  if (typeof window === 'undefined') {
    return { form: { numeroOs: '', whatsapp: '' }, acao: null }
  }

  const params = new URLSearchParams(window.location.search)
  const numeroOs = params.get('os') || params.get('numeroOs') || ''
  const whatsapp = params.get('whatsapp') || ''
  const acaoParam = params.get('acao')
  const acao =
    acaoParam === 'APROVAR' || acaoParam === 'REPROVAR' ? acaoParam : null

  return {
    form: {
      numeroOs: numeroOs.toUpperCase(),
      whatsapp,
    },
    acao,
  }
}

function atendimentoJaEncerrado(status?: string | null) {
  return ['PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA', 'ENCERRADA_SEM_REPARO'].includes(String(status ?? ''))
}

function formatarStatusOs(status?: string | null) {
  const labels: Record<string, string> = {
    NOVA: 'Recebido',
    EM_TRIAGEM: 'Em triagem',
    AGUARDANDO_COLETA: 'Aguardando coleta',
    EM_ATENDIMENTO: 'Em atendimento',
    AGUARDANDO_APROVACAO: 'Aguardando aprovação',
    AGUARDANDO_PECA: 'Aguardando peça',
    PRONTO_AGUARDANDO_ENTREGA: 'Pronto, aguardando entrega',
    CRITICA: 'Crítica',
    FINALIZADA: 'Finalizada',
    ENCERRADA_SEM_REPARO: 'Encerrada sem reparo',
  }

  return labels[String(status ?? '')] ?? String(status ?? '-')
}

function textoDoAndamento(status: string | null, aguardandoDecisao: boolean, semValores = false) {
  if (semValores) {
    if (String(status ?? '') === 'FINALIZADA') return 'O atendimento em garantia foi concluído.'
    if (String(status ?? '') === 'ENCERRADA_SEM_REPARO') return 'O chamado em garantia foi encerrado sem o reparo.'
    return 'O atendimento segue pela garantia, sem cobrança nesta consulta.'
  }
  if (aguardandoDecisao) return 'Confira o valor e autorize o reparo.'

  const textos: Record<string, string> = {
    NOVA: 'A equipe vai confirmar o atendimento.',
    EM_TRIAGEM: 'A equipe está verificando o chamado.',
    AGUARDANDO_COLETA: 'A equipe vai coletar o equipamento.',
    EM_ATENDIMENTO: 'O técnico está com o serviço.',
    AGUARDANDO_APROVACAO: 'O orçamento está pronto para a sua decisão.',
    AGUARDANDO_PECA: 'O reparo segue quando a peça chegar.',
    PRONTO_AGUARDANDO_ENTREGA: 'O serviço foi concluído e aguarda a entrega.',
    CRITICA: 'A equipe está tratando uma pendência deste chamado.',
    FINALIZADA: 'Este atendimento foi concluído.',
    ENCERRADA_SEM_REPARO: 'O chamado foi encerrado sem o reparo.',
  }

  return textos[String(status ?? '')] ?? 'Acompanhe o andamento por aqui.'
}

function formatarStatusOrcamento(status?: string | null) {
  const labels: Record<string, string> = {
    PENDENTE: 'Pendente',
    APROVADO: 'Aprovado',
    REPROVADO: 'Reprovado',
  }

  return labels[String(status ?? 'PENDENTE')] ?? String(status ?? 'Pendente')
}

function toNumber(value: number | string | null | undefined) {
  return Number(value ?? 0)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0)
}

function textoInformado(value?: string | null) {
  const texto = String(value ?? '').trim()
  return texto || 'Ainda não informado.'
}

function formatarDataSomente(value?: string | null) {
  const data = String(value ?? '').slice(0, 10)
  const [ano, mes, dia] = data.split('-')
  if (!ano || !mes || !dia || ano.length !== 4) return ''
  return `${dia}/${mes}/${ano}`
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
