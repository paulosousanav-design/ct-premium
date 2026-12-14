'use client'

import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/admin-fetch'
import { CODIGOS_NFSE, type CodigoNfse } from '@/lib/nfse-dps'

type Cliente = { id: number, nome: string | null, cpf_cnpj: string | null, cidade: string | null, estado: string | null }
type Nota = {
  id: number
  codigo_servico: string
  descricao: string
  valor: number
  aliquota_nota: number
  ambiente: number
  status: string
  chave_acesso: string | null
  mensagem: string | null
  criado_em: string
  clientes?: { nome?: string | null } | { nome?: string | null }[] | null
}
type Painel = {
  unidade: { nome_fantasia: string, razao_social: string | null, cnpj: string | null }
  smart: boolean
  certificado: boolean
  configuracao: { inscricao_municipal: string, aliquota_nota: number, ambiente: number } | null
  notas: Nota[]
}

export default function NfsePage() {
  const [painel, setPainel] = useState<Painel | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [busca, setBusca] = useState('')
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [codigo, setCodigo] = useState<CodigoNfse>('140101')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [aliquotaEditada, setAliquotaEditada] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const resposta = await adminFetch('/api/admin/nfse')
    const payload = await resposta.json().catch(() => null)
    if (!resposta.ok) throw new Error(payload?.error ?? 'Não foi possível carregar a NFS-e.')
    setPainel(payload)
  }, [])

  useEffect(() => {
    let ativo = true
    adminFetch('/api/admin/nfse')
      .then(async (resposta) => {
        const payload = await resposta.json().catch(() => null)
        if (!resposta.ok) throw new Error(payload?.error ?? 'Não foi possível carregar a NFS-e.')
        return payload as Painel
      })
      .then((payload) => { if (ativo) setPainel(payload) })
      .catch((error: unknown) => { if (ativo) setErro(error instanceof Error ? error.message : 'Não foi possível carregar a NFS-e.') })
    return () => { ativo = false }
  }, [])

  async function acao(corpo: Record<string, unknown>) {
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      const resposta = await adminFetch('/api/admin/nfse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const payload = await resposta.json().catch(() => null)
      if (!resposta.ok) throw new Error(payload?.error ?? 'Não foi possível concluir.')
      if (payload?.chave) setAviso(`Nota autorizada. Chave ${payload.chave}`)
      if (corpo.acao === 'emitir') {
        setDescricao('')
        setValor('')
      }
      if (corpo.acao === 'aliquota') setAliquotaEditada(null)
      await carregar()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível concluir.')
    } finally {
      setOcupado(false)
    }
  }

  function escolherCliente(item: Cliente) {
    setCliente(item)
    setClientes([])
    setBusca(item.nome ?? '')
  }

  async function procurar() {
    setErro('')
    setCliente(null)
    const resposta = await adminFetch(`/api/admin/nfse?busca=${encodeURIComponent(busca)}`)
    const payload = await resposta.json().catch(() => null)
    if (!resposta.ok) { setErro(payload?.error ?? 'Não foi possível buscar o cliente.'); return }
    setClientes(payload.clientes ?? [])
  }

  const configuracao = painel?.configuracao
  const aliquotaCampo = aliquotaEditada ?? (configuracao ? Number(configuracao.aliquota_nota).toFixed(2).replace('.', ',') : '11,20')
  const aliquotaNota = Number(String(aliquotaCampo).replace(',', '.'))
  const aliquotaTexto = Number.isFinite(aliquotaNota) ? aliquotaNota.toFixed(2).replace('.', ',') : aliquotaCampo
  const informacaoComplementar = `Totais Aproximados dos Tributos cfe. Lei nº 12.741/2012: Alíquota no Simples Nacional: ${aliquotaTexto} %`

  return (
    <main className="p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="rounded-2xl bg-white p-5 shadow-sm">
          <h1 className="text-2xl font-black text-slate-950">NFS-e de mão de obra</h1>
          <p className="mt-1 text-sm text-slate-500">
            {painel ? `${painel.unidade.nome_fantasia}${painel.unidade.cnpj ? ` · ${painel.unidade.cnpj}` : ''}` : 'Carregando a empresa ativa'}
          </p>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            O cliente vem do cadastro. A descrição e o valor da mão de obra são digitados aqui e não são copiados da ordem. A emissão é opcional.
          </p>
        </header>

        {erro && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{erro}</div>}
        {aviso && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">{aviso}</div>}

        {painel && !configuracao && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="font-black text-slate-950">Ativar nesta empresa</h2>
            <p className="mt-2 text-sm text-slate-600">
              A primeira empresa é a Smart. Inscrição municipal 13688, códigos 140101 e 140201, percentual da nota 11,20%. O ambiente inicial é o de teste, sem valor fiscal.
            </p>
            {!painel.certificado && <p className="mt-3 text-sm font-bold text-amber-700">Antes, salve o certificado A1 desta empresa em Documentos recebidos.</p>}
            <button type="button" disabled={ocupado || !painel.smart} onClick={() => void acao({ acao: 'ativar' })} className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
              {painel.smart ? 'Ativar a NFS-e da Smart' : 'Selecione a Smart para ativar'}
            </button>
          </section>
        )}

        {configuracao && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                IM {configuracao.inscricao_municipal} · nota em {Number(configuracao.aliquota_nota).toFixed(2).replace('.', ',')}% · {configuracao.ambiente === 1 ? 'Produção' : 'Teste, sem valor fiscal'}
              </p>
              <button type="button" disabled={ocupado} onClick={() => {
                const producao = configuracao.ambiente !== 1
                if (producao && !window.confirm('Produção emite nota com valor fiscal. Continuar?')) return
                void acao({ acao: 'ambiente', ambiente: producao ? 1 : 2 })
              }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-black text-slate-700">
                {configuracao.ambiente === 1 ? 'Voltar para teste' : 'Usar produção'}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="text-sm font-bold text-slate-700">Percentual da nota
                <input value={aliquotaCampo} onChange={(event) => setAliquotaEditada(event.target.value)} inputMode="decimal" className="mt-1 w-28 rounded-xl border border-slate-300 px-3 py-2" />
              </label>
              <button type="button" disabled={ocupado} onClick={() => void acao({ acao: 'aliquota', aliquota: aliquotaCampo })} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-black text-slate-700">Salvar percentual</button>
              <p className="text-xs text-slate-500">Este número entra na frase abaixo. O DAS continua sendo apurado à parte, no PGDAS.</p>
            </div>
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-black text-slate-950">Informações complementares</p>
              <p className="mt-2 text-sm text-slate-700">{informacaoComplementar}</p>
            </div>
            <div className="mt-5 grid gap-3">
              <label className="text-sm font-bold text-slate-700">Cliente do cadastro
                <div className="mt-1 flex gap-2">
                  <input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome do cliente" className="w-full rounded-xl border border-slate-300 px-3 py-2" />
                  <button type="button" onClick={() => void procurar()} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-black text-white">Buscar</button>
                </div>
              </label>
              {cliente && clientes.length === 0 && (
                <div className="rounded-xl border border-slate-950 bg-slate-50 px-3 py-2 text-sm">
                  <span className="font-black text-slate-950">{cliente.nome}</span>
                  <span className="mt-1 block text-slate-500">{cliente.cpf_cnpj || 'Sem CPF/CNPJ'} · {cliente.cidade}/{cliente.estado}</span>
                </div>
              )}
              {clientes.length > 0 && (
                <div className="grid gap-2">
                  {clientes.map((item) => (
                    <button key={item.id} type="button" onClick={() => escolherCliente(item)} className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm">
                      <span className="font-black text-slate-950">{item.nome}</span>
                      <span className="mt-1 block text-slate-500">{item.cpf_cnpj || 'Sem CPF/CNPJ'} · {item.cidade}/{item.estado}</span>
                    </button>
                  ))}
                </div>
              )}
              <label className="text-sm font-bold text-slate-700">Código do serviço
                <select value={codigo} onChange={(event) => setCodigo(event.target.value as CodigoNfse)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2">
                  {Object.entries(CODIGOS_NFSE).map(([id, item]) => <option key={id} value={id}>{item.rotulo}</option>)}
                </select>
              </label>
              <label className="text-sm font-bold text-slate-700">Descrição da mão de obra
                <textarea value={descricao} onChange={(event) => setDescricao(event.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-bold text-slate-700">Valor da mão de obra
                <input value={valor} onChange={(event) => setValor(event.target.value)} inputMode="decimal" placeholder="0,00" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" />
              </label>
              <button type="button" disabled={ocupado || !cliente} onClick={() => void acao({ acao: 'emitir', clienteId: cliente?.id, codigoServico: codigo, descricao, valor })} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
                {ocupado ? 'Emitindo...' : 'Emitir NFS-e'}
              </button>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-black text-slate-950">Últimas notas desta empresa</h2></div>
          {(painel?.notas ?? []).length === 0 ? <p className="p-5 text-sm font-semibold text-slate-500">Nenhuma nota emitida por aqui.</p> : (
            <div className="divide-y divide-slate-100">
              {painel?.notas.map((nota) => {
                const nome = Array.isArray(nota.clientes) ? nota.clientes[0]?.nome : nota.clientes?.nome
                return (
                  <article key={nota.id} className="p-4">
                    <p className="font-black text-slate-950">{nome || 'Cliente'} · {nota.codigo_servico} · {Number(nota.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                    <p className="mt-1 text-sm text-slate-600">{nota.descricao}</p>
                    <p className="mt-1 text-xs text-slate-500">{nota.status === 'AUTORIZADA' ? 'Autorizada' : 'Recusada'} · {nota.ambiente === 1 ? 'Produção' : 'Teste'} · {new Date(nota.criado_em).toLocaleString('pt-BR')}</p>
                    {nota.mensagem && <p className="mt-1 text-xs font-semibold text-slate-600">{nota.mensagem}</p>}
                    {nota.chave_acesso && <a className="mt-2 inline-block text-sm font-bold text-emerald-700" href={`https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=${nota.chave_acesso}`} target="_blank" rel="noreferrer">Consultar no portal</a>}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
