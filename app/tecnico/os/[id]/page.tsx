'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { linkMapa, linkWhatsApp } from '@/lib/tecnico-contato'
import { adminFetch } from '@/lib/admin-fetch'
import { type ChangeEvent, useCallback, useEffect, useState } from 'react'
import { BancadaDiagnostico } from '@/components/bancada-diagnostico'
import { aplicarLeituraNoDiagnostico } from '@/lib/bancada-diagnostico'
import { AssinaturaCliente } from './assinatura-cliente'

type OSDetalhe = {
  id: number
  numero_os: string | null
  status: string | null
  prioridade: string | null
  modelo: string | null
  numero_serie: string | null
  defeito: string | null
  diagnostico_tecnico: string | null
  servico_executado: string | null
  pecas_utilizadas: string | null
  tecnico_valor_mao_obra?: number | string | null
  tecnico_total?: number | string | null
  observacao_tecnica: string | null
  assinatura_cliente_url?: string | null
  assinatura_cliente_em?: string | null
  fotos_count?: number
  fotos?: OSFoto[]
  clientes?: {
    nome: string | null
    whatsapp: string | null
    logradouro: string | null
    numero: string | null
    bairro: string | null
    cidade: string | null
    estado: string | null
  } | null
  categorias?: { nome: string | null } | null
  marcas?: { nome: string | null } | null
}

type OSFoto = {
  id: number
  nome_arquivo: string | null
  url: string | null
  criado_em: string | null
}

type FormState = {
  status: string
  diagnosticoTecnico: string
  servicoExecutado: string
  pecasUtilizadas: string
  observacaoTecnica: string
}

const statusOptions = [
  { value: 'AGUARDANDO_COLETA', label: 'Aguardando coleta' },
  { value: 'EM_ATENDIMENTO', label: 'Em atendimento' },
  { value: 'PRONTO_AGUARDANDO_ENTREGA', label: 'Pronto aguardando entrega' },
  { value: 'AGUARDANDO_REVISAO', label: 'Aguardando revisão do admin' },
  { value: 'AGUARDANDO_PECA', label: 'Aguardando peça' },
  { value: 'CRITICA', label: 'Crítica' },
]

export default function AtendimentoTecnicoPage() {
  const params = useParams()
  const osId = String(params?.id ?? '')
  const [tecnicoId] = useState(() => getTecnicoId())
  const [os, setOs] = useState<OSDetalhe | null>(null)
  const [form, setForm] = useState<FormState>({
    status: 'EM_ATENDIMENTO',
    diagnosticoTecnico: '',
    servicoExecutado: '',
    pecasUtilizadas: '',
    observacaoTecnica: '',
  })
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [novasPorEspaco, setNovasPorEspaco] = useState<Record<number, File>>({})
  const [fotos, setFotos] = useState<OSFoto[]>([])
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const carregarOS = useCallback(async () => {
    setLoading(true)
    setErro('')

    try {
      const query = new URLSearchParams({ osId })
      if (tecnicoId) query.set('tecnico', tecnicoId)

      const response = await fetch(`/api/tecnico/os?${query.toString()}`)
      const data = await response.json().catch(() => null)

      if (response.status === 401) {
        window.location.href = '/tecnico/login'
        return
      }

      if (!response.ok) throw new Error(data?.error ?? 'Não foi possível carregar a OS.')

      const item = data?.data as OSDetalhe
      setOs(item)
      setFotos(item.fotos ?? [])
      setForm({
        status: item.status ?? 'EM_ATENDIMENTO',
        diagnosticoTecnico: item.diagnostico_tecnico ?? '',
        servicoExecutado: item.servico_executado ?? '',
        pecasUtilizadas: item.pecas_utilizadas ?? '',
        observacaoTecnica: item.observacao_tecnica ?? '',
      })
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao carregar OS.')
    } finally {
      setLoading(false)
    }
  }, [osId, tecnicoId])

  useEffect(() => {
    void Promise.resolve().then(carregarOS)
  }, [carregarOS])

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function escolherFotoNoEspaco(index: number, event: ChangeEvent<HTMLInputElement>) {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo || index < fotos.length) return
    setNovasPorEspaco((prev) => ({ ...prev, [index]: arquivo }))
  }

  function removerFotoSelecionada(index: number) {
    setNovasPorEspaco((prev) => {
      const proximas = { ...prev }
      delete proximas[index]
      return proximas
    })
  }

  async function uploadFotos() {
    const arquivos = Object.entries(novasPorEspaco)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, arquivo]) => arquivo)
    if (arquivos.length === 0) return []

    const formData = new FormData()
    formData.append('osId', osId)
    if (tecnicoId) formData.append('tecnicoId', tecnicoId)
    arquivos.forEach((arquivo) => formData.append('fotos', arquivo))

    const response = await fetch('/api/tecnico/os/fotos', {
      method: 'POST',
      body: formData,
    })
    const data = await response.json().catch(() => null)

    if (!response.ok) throw new Error(data?.error ?? 'Não foi possível enviar as fotos.')
    setNovasPorEspaco({})
    return (data?.fotos ?? []) as OSFoto[]
  }

  async function salvar(statusOverride?: string) {
    setSalvando(true)
    setErro('')
    setMensagem('')

    try {
      const statusFinal = statusOverride ?? form.status
      const totalFotosAposSelecao = fotos.length + Object.keys(novasPorEspaco).length

      if (!statusOptions.some((item) => item.value === statusFinal)) {
        throw new Error('Escolha um status de atendimento para atualizar a ordem.')
      }

      if (statusFinal === 'AGUARDANDO_REVISAO' && totalFotosAposSelecao < 4) {
        throw new Error('Para enviar o orçamento ao admin, anexe no mínimo 4 fotos da OS.')
      }

      const fotosEnviadas = await uploadFotos()
      const response = await adminFetch('/api/tecnico/os', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          osId,
          tecnicoId: tecnicoId || undefined,
          ...form,
          status: statusFinal,
        }),
      })
      const data = await response.json().catch(() => null)

      if (!response.ok) throw new Error(data?.error ?? 'Não foi possível salvar o atendimento.')
      if (fotosEnviadas.length > 0) setFotos((prev) => [...fotosEnviadas, ...prev])
      setMensagem(
        statusFinal === 'AGUARDANDO_REVISAO'
          ? 'Orçamento enviado para revisão do administrativo.'
          : `Status da ordem atualizado para ${rotuloStatus(statusFinal)}.`
      )
      await carregarOS()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao salvar atendimento.')
    } finally {
      setSalvando(false)
    }
  }

  const equipamento = os ? [os.categorias?.nome, os.marcas?.nome, os.modelo].filter(Boolean).join(' / ') : '-'
  const totalFotos = fotos.length + Object.keys(novasPorEspaco).length
  const podeEnviarRevisao = totalFotos >= 4

  return (
    <main className="tecnico-page px-4 py-5">
      <div className="mx-auto max-w-5xl space-y-4">
        <header className="tecnico-header p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Image src="/logo-header.png" alt="Chame o Técnico" width={644} height={174} className="h-auto w-[168px]" />
              <div>
                <h1 className="text-2xl font-bold text-white">Atendimento da OS</h1>
                <p className="text-sm text-sky-100">{os?.numero_os ?? 'Carregando...'}</p>
              </div>
            </div>
            <Link href={tecnicoId ? `/tecnico/painel?tecnico=${encodeURIComponent(tecnicoId)}` : '/tecnico/painel'} className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white">
              Voltar ao painel
            </Link>
          </div>
        </header>

        {loading && <Notice text="Carregando OS..." tone="neutral" />}
        {erro && <Notice text={erro} tone="error" />}
        {mensagem && <Notice text={mensagem} tone="success" />}

        {!loading && os && (
          <>
            <section className="rounded-xl bg-white p-5 shadow-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <Info label="Cliente" value={os.clientes?.nome ?? '-'} />
                <Info label="WhatsApp" value={os.clientes?.whatsapp ?? '-'} href={linkWhatsApp(os.clientes?.whatsapp)} />
                <Info label="Equipamento" value={equipamento || '-'} />
                <Info label="Status atual" value={rotuloStatus(os.status)} />
                <Info label="Endereço" value={formatarEndereco(os)} wide href={linkMapa(formatarEndereco(os))} />
                <Info label="Defeito informado" value={os.defeito ?? '-'} wide />
              </div>
            </section>

            <BancadaDiagnostico
              categoria={os.categorias?.nome}
              marca={os.marcas?.nome}
              onRegistrar={(leitura) => {
                setForm((prev) => ({
                  ...prev,
                  diagnosticoTecnico: aplicarLeituraNoDiagnostico(prev.diagnosticoTecnico, leitura),
                }))
                setMensagem('Leitura colocada no diagnóstico. Salve o rascunho para gravar na OS.')
              }}
            />

            <section className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-950">Tratativa técnica</h2>
              <p className="mt-1 text-sm text-slate-500">
                O orçamento vai para revisão do administrativo. O cliente só recebe após a equipe liberar.
              </p>
              <div className="mt-4 grid gap-4">
                <label className="text-sm font-semibold text-slate-700">
                  Status da ordem
                  <select name="status" value={form.status} onChange={handleChange} className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#ff6b00]">
                    {!statusOptions.some((item) => item.value === form.status) && (
                      <option value={form.status}>{rotuloStatus(form.status)} (status atual)</option>
                    )}
                    {statusOptions.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs font-medium text-slate-500">Este é o status da ordem. A lista administrativa mostra a mesma alteração.</span>
                </label>

                <TextArea label="Diagnóstico técnico" name="diagnosticoTecnico" value={form.diagnosticoTecnico} onChange={handleChange} />
                <TextArea label="Serviço executado / orientação" name="servicoExecutado" value={form.servicoExecutado} onChange={handleChange} />
                <TextArea label="Peças utilizadas ou necessárias" name="pecasUtilizadas" value={form.pecasUtilizadas} onChange={handleChange} />
                <TextArea label="Observação técnica" name="observacaoTecnica" value={form.observacaoTecnica} onChange={handleChange} />

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-slate-700">Valor do seu serviço</p>
                  <p className="mt-1 text-2xl font-black text-emerald-800">{formatCurrency(valorAcordadoTecnico(os))}</p>
                  <p className="mt-2 text-xs font-semibold text-emerald-700">Valor definido pelo administrativo. Não pode ser alterado neste portal.</p>
                </div>

                <AssinaturaCliente
                  osId={os.id}
                  tecnicoId={tecnicoId}
                  url={os.assinatura_cliente_url}
                  em={os.assinatura_cliente_em}
                  onSalva={(url, em) => setOs((atual) => atual ? { ...atual, assinatura_cliente_url: url, assinatura_cliente_em: em } : atual)}
                />

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Fotos obrigatórias</h3>
                      <p className="text-xs text-slate-500">Preencha no mínimo 4 dos 6 espaços para enviar o orçamento ao admin.</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${podeEnviarRevisao ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {Math.min(totalFotos, 6)}/4 obrigatórias
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-600">
                    Toque em um espaço vazio para escolher a foto. Cada espaço concluído fica verde.
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, index) => {
                      const fotoSalva = fotos[index]
                      const fotoNova = novasPorEspaco[index]
                      const preenchido = Boolean(fotoSalva || fotoNova)
                      const classe = `relative min-h-28 overflow-hidden rounded-xl border-2 p-3 transition ${
                        preenchido
                          ? 'border-emerald-300 bg-emerald-50'
                          : 'cursor-pointer border-dashed border-slate-300 bg-white'
                      }`
                      const cabecalho = (
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-black uppercase ${index < 4 ? 'text-[#e85f00]' : 'text-slate-400'}`}>
                            {index < 4 ? 'Obrigatória' : 'Opcional'}
                          </span>
                          <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                            preenchido ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {preenchido ? '✓' : index + 1}
                          </span>
                        </div>
                      )

                      if (!preenchido) {
                        return (
                          <label key={`espaco-foto-${index}`} className={classe}>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(event) => escolherFotoNoEspaco(index, event)}
                            />
                            {cabecalho}
                            <div className="flex min-h-14 items-center justify-center text-center text-xs font-semibold text-slate-500">
                              Toque para enviar
                            </div>
                          </label>
                        )
                      }

                      return (
                        <div key={`espaco-foto-${index}`} className={classe}>
                          {cabecalho}

                          {fotoSalva ? (
                            <a href={fotoSalva.url ?? '#'} target="_blank" rel="noreferrer" className="block">
                              <div className="aspect-video overflow-hidden rounded-lg bg-slate-200">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={fotoSalva.url ?? ''} alt={fotoSalva.nome_arquivo ?? 'Foto da OS'} className="h-full w-full object-cover" />
                              </div>
                              <p className="mt-1 truncate text-[10px] font-bold text-emerald-800">Foto enviada</p>
                            </a>
                          ) : (
                            <div>
                              <p className="line-clamp-2 text-xs font-bold text-emerald-800">{fotoNova?.name}</p>
                              <button
                                type="button"
                                onClick={() => removerFotoSelecionada(index)}
                                className="mt-2 rounded-md bg-white px-2 py-1 text-[10px] font-bold text-red-600 shadow-sm"
                              >
                                Remover
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {totalFotos >= 6 && (
                    <p className="mt-3 rounded-lg bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-700">
                      Todos os 6 espaços foram preenchidos.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => salvar()}
                  disabled={salvando}
                  className="rounded-xl bg-[#ff6b00] px-5 py-4 text-base font-bold text-white transition hover:bg-[#e85f00] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar rascunho técnico'}
                </button>

                <button
                  type="button"
                  onClick={() => salvar('AGUARDANDO_REVISAO')}
                  disabled={salvando || !podeEnviarRevisao}
                  className="rounded-xl bg-slate-900 px-5 py-4 text-base font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Enviar orçamento para revisão do admin
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}

function Info({ label, value, wide = false, href = '' }: { label: string; value: string; wide?: boolean; href?: string }) {
  const classe = `mt-1 whitespace-pre-wrap text-sm font-semibold text-slate-900 ${href ? 'text-blue-800 underline decoration-blue-200 underline-offset-2' : ''}`
  return (
    <div className={`rounded-lg bg-slate-50 px-4 py-3 ${wide ? 'md:col-span-2' : ''}`}>
      <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className={classe}>{value}</a>
      ) : (
        <p className={classe}>{value}</p>
      )}
    </div>
  )
}

function rotuloStatus(status?: string | null) {
  return statusOptions.find((item) => item.value === status)?.label
    ?? ({
      NOVA: 'Nova',
      EM_TRIAGEM: 'Em triagem',
      TRIAGEM: 'Triagem',
      AGUARDANDO_APROVACAO: 'Aguardando aprovação',
      FINALIZADA: 'Finalizada',
      ENCERRADA_SEM_REPARO: 'Encerrada sem reparo',
    } as Record<string, string>)[status ?? '']
    ?? status
    ?? '-'
}

function TextArea({ label, name, value, onChange }: { label: string; name: string; value: string; onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void }) {
  return (
    <label className="text-sm font-semibold text-slate-700">
      {label}
      <textarea name={name} value={value} onChange={onChange} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#ff6b00]" />
    </label>
  )
}

function Notice({ text, tone }: { text: string; tone: 'neutral' | 'error' | 'success' }) {
  const cls =
    tone === 'error'
      ? 'bg-red-50 text-red-700'
      : tone === 'success'
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-white text-slate-700'

  return <div className={`rounded-xl px-4 py-3 text-sm font-semibold shadow-sm ${cls}`}>{text}</div>
}

function getTecnicoId() {
  if (typeof window === 'undefined') return ''
  return String(new URLSearchParams(window.location.search).get('tecnico') ?? '').trim()
}

function formatarEndereco(os: OSDetalhe) {
  const c = os.clientes
  const linha1 = [c?.logradouro, c?.numero].filter(Boolean).join(', ')
  const linha2 = [c?.bairro, c?.cidade, c?.estado].filter(Boolean).join(' / ')
  return [linha1, linha2].filter(Boolean).join(' - ') || '-'
}

function toNumber(value: number | string | null | undefined) {
  return Number(value ?? 0)
}

function valorAcordadoTecnico(item: OSDetalhe) {
  if (item.tecnico_total !== undefined && item.tecnico_total !== null && String(item.tecnico_total) !== '') {
    return toNumber(item.tecnico_total)
  }
  return toNumber(item.tecnico_valor_mao_obra)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0)
}
