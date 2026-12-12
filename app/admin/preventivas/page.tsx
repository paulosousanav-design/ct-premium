'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/admin-fetch'

type Preventiva = {
  id: number
  numeroOs: string | null
  tipo: 'AR' | 'GELADEIRA' | 'LAVA_E_SECA'
  rotulo: string
  cliente: string
  equipamento: string
  atendidoEm: string
  avisarEm: string
  agora: boolean
  linkWhatsapp: string
}

const FILTROS = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'AR', label: 'Ar-condicionado' },
  { id: 'GELADEIRA', label: 'Geladeira' },
  { id: 'LAVA_E_SECA', label: 'Lava e seca' },
] as const

export default function PreventivasPage() {
  const [itens, setItens] = useState<Preventiva[]>([])
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('TODOS')
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    setLoading(true)
    setErro('')
    try {
      const response = await adminFetch('/api/admin/preventivas')
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Não foi possível carregar os avisos.')
      setItens(Array.isArray(payload?.data) ? payload.data : [])
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível carregar os avisos.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let ativo = true
    adminFetch('/api/admin/preventivas')
      .then(async (response) => {
        const payload = await response.json().catch(() => null)
        if (!response.ok) throw new Error(payload?.error ?? 'Não foi possível carregar os avisos.')
        return Array.isArray(payload?.data) ? payload.data as Preventiva[] : []
      })
      .then((data) => {
        if (!ativo) return
        setItens(data)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!ativo) return
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar os avisos.')
        setLoading(false)
      })
    return () => { ativo = false }
  }, [])

  const visiveis = filtro === 'TODOS' ? itens : itens.filter((item) => item.tipo === filtro)
  const agora = visiveis.filter((item) => item.agora)
  const emBreve = visiveis.filter((item) => !item.agora)

  return (
    <main className="p-4 md:p-6">
      <div className="mx-auto max-w-[1200px] space-y-5">
        <header className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-black text-slate-950">Preventivas</h1>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">
                Avisos para limpeza e revisão de ar-condicionado, geladeira e lava e seca depois do reparo.
                O WhatsApp só abre quando alguém da equipe toca no botão. A garantia de 90 dias continua separada.
              </p>
            </div>
            <button type="button" onClick={() => void carregar()} disabled={loading} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-black text-white disabled:opacity-50">Atualizar</button>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {FILTROS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFiltro(item.id)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${filtro === item.id ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 shadow-sm'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {erro && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{erro}</div>}
        {loading && <div className="rounded-2xl bg-white p-6 text-sm font-bold text-slate-500 shadow-sm">Carregando...</div>}

        {!loading && (
          <>
            <Lista titulo="Para avisar agora" itens={agora} vazio="Nenhum aparelho desses três chegou na hora da preventiva." />
            <Lista titulo="Nos próximos 30 dias" itens={emBreve} vazio="Nada previsto nos próximos 30 dias." />
          </>
        )}
      </div>
    </main>
  )
}

function Lista({ titulo, itens, vazio }: { titulo: string; itens: Preventiva[]; vazio: string }) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 className="font-black text-slate-950">{titulo}</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">{itens.length}</span>
      </div>
      {itens.length === 0 ? (
        <p className="p-6 text-sm font-semibold text-slate-500">{vazio}</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {itens.map((item) => (
            <article key={item.id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="text-xs font-black uppercase text-amber-700">{item.rotulo}</p>
                <p className="mt-1 font-black text-slate-950">{item.cliente}</p>
                <p className="text-sm text-slate-600">{item.equipamento}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Atendido em {new Date(item.atendidoEm).toLocaleDateString('pt-BR')} · avisar em {new Date(item.avisarEm).toLocaleDateString('pt-BR')} · {item.numeroOs ?? 'OS'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {item.linkWhatsapp ? (
                  <a href={item.linkWhatsapp} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white">WhatsApp</a>
                ) : (
                  <span className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-500">Sem WhatsApp</span>
                )}
                <Link href={`/admin/os/${item.id}`} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-bold text-white">Abrir OS</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
