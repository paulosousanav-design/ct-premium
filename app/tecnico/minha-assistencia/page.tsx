'use client'

import Image from 'next/image'
import Link from 'next/link'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { linkMapa, linkWhatsApp } from '@/lib/tecnico-contato'
import {
  clientesDaAssistencia,
  dinheiroAssistencia,
  exemploAssistenciaLocal,
  formatarDinheiroAssistencia,
  gravarOsAssistencia,
  lerOsAssistencia,
  mesmoDia,
  nestaSemana,
  osCombinaBusca,
  proximoNumeroAssistencia,
  rotuloStatusAssistencia,
  type ClienteAssistencia,
  type OsAssistencia,
} from '@/lib/tecnico-assistencia-local'

const campo = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none focus:border-[#ff6b00]'

type Aba = 'servicos' | 'clientes' | 'agenda'

const vazio = {
  cliente: '',
  whatsapp: '',
  endereco: '',
  equipamento: '',
  defeito: '',
  agenda: '',
  valor: '',
}

export default function MinhaAssistenciaPage() {
  const [liberado, setLiberado] = useState(false)
  const [ordens, setOrdens] = useState<OsAssistencia[]>([])
  const [form, setForm] = useState(vazio)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [aba, setAba] = useState<Aba>('servicos')
  const [busca, setBusca] = useState('')
  const [osAberta, setOsAberta] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const host = window.location.hostname
    const liberar = () => {
      const atuais = lerOsAssistencia()
      if (atuais.length === 0 && (host === 'localhost' || host === '127.0.0.1')) {
        const exemplo = exemploAssistenciaLocal()
        gravarOsAssistencia(exemplo)
        setOrdens(exemplo)
      } else {
        setOrdens(atuais)
      }
      setLiberado(true)
    }

    if (host === 'localhost' || host === '127.0.0.1') {
      liberar()
      return
    }

    void fetch('/api/tecnico/login').then((response) => {
      if (response.status === 401) {
        window.location.href = '/tecnico/login'
        return
      }
      liberar()
    })
  }, [])

  const clientes = useMemo(() => clientesDaAssistencia(ordens), [ordens])
  const filtradas = ordens.filter((item) => osCombinaBusca(item, busca))
  const osFicha = ordens.find((item) => item.id === osAberta) ?? null
  const visitasHoje = ordens.filter((item) => mesmoDia(item.agenda) && item.status !== 'FINALIZADA')
  const visitasSemana = ordens.filter((item) => nestaSemana(item.agenda) && item.status !== 'FINALIZADA')
  const combinado = ordens.reduce((soma, item) => soma + dinheiroAssistencia(item.valor), 0)
  const recebido = ordens.reduce((soma, item) => soma + dinheiroAssistencia(item.recebido), 0)

  function persistir(lista: OsAssistencia[]) {
    gravarOsAssistencia(lista)
    setOrdens(lista)
  }

  function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setAviso('')
    if (!form.cliente.trim() || !form.whatsapp.trim() || !form.equipamento.trim() || !form.defeito.trim()) {
      setErro('Preencha cliente, WhatsApp, equipamento e defeito.')
      return
    }

    const nova: OsAssistencia = {
      id: `${Date.now()}`,
      numero: proximoNumeroAssistencia(ordens),
      cliente: form.cliente.trim(),
      whatsapp: form.whatsapp.trim(),
      endereco: form.endereco.trim(),
      equipamento: form.equipamento.trim(),
      defeito: form.defeito.trim(),
      agenda: form.agenda,
      valor: form.valor.trim(),
      recebido: '',
      observacao: '',
      status: form.agenda ? 'AGENDADA' : 'ABERTA',
      criadaEm: new Date().toISOString(),
    }
    persistir([nova, ...ordens])
    setForm(vazio)
    setMostrarForm(false)
    setAba('servicos')
    setOsAberta(nova.id)
    setAviso(`${nova.numero} entrou na sua assistência. Esta demonstração fica só neste navegador.`)
  }

  function atualizarOs(id: string, parcial: Partial<OsAssistencia>) {
    persistir(ordens.map((item) => (item.id === id ? { ...item, ...parcial } : item)))
  }

  function abrirCliente(cliente: ClienteAssistencia) {
    setForm({
      ...vazio,
      cliente: cliente.nome,
      whatsapp: cliente.whatsapp,
      endereco: cliente.endereco,
    })
    setMostrarForm(true)
    setAba('servicos')
    setOsAberta(null)
  }

  if (!liberado) {
    return (
      <main className="tecnico-page px-4 py-8">
        <p className="text-center text-sm font-semibold text-slate-600">Abrindo sua assistência...</p>
      </main>
    )
  }

  return (
    <main className="tecnico-page px-3 py-3 pb-24 sm:px-4 sm:py-5">
      <div className="mx-auto max-w-5xl space-y-3">
        <header className="tecnico-header overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/logo-header.png" alt="Chame o Técnico" width={644} height={174} className="h-auto w-[148px] sm:w-[176px]" />
              <div className="min-w-0 text-white">
                <p className="text-sm font-black sm:text-base">Minha assistência</p>
                <p className="hidden text-[10px] font-semibold text-sky-100 sm:block sm:text-xs">Serviços particulares do técnico</p>
              </div>
            </div>
            <Link href="/tecnico/painel" className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white">
              Voltar
            </Link>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-white/15 px-3 py-2">
            <AbaBotao label="Serviços" ativo={aba === 'servicos' && !osFicha} onClick={() => { setAba('servicos'); setOsAberta(null) }} />
            <AbaBotao label="Clientes" ativo={aba === 'clientes' && !osFicha} onClick={() => { setAba('clientes'); setOsAberta(null) }} />
            <AbaBotao label="Agenda" ativo={aba === 'agenda' && !osFicha} onClick={() => { setAba('agenda'); setOsAberta(null) }} />
          </nav>
        </header>

        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
          Demonstração local. Rede inclusa. Uso particular ainda sem cobrança. Nada disso entra na fila da Chame o Técnico.
        </p>

        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Resumo rotulo="Hoje" valor={String(visitasHoje.length)} />
          <Resumo rotulo="Em aberto" valor={String(ordens.filter((item) => item.status !== 'FINALIZADA').length)} />
          <Resumo rotulo="A receber" valor={formatarDinheiroAssistencia(Math.max(0, combinado - recebido))} />
          <Resumo rotulo="Recebido" valor={formatarDinheiroAssistencia(recebido)} />
        </section>

        {erro ? <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{erro}</p> : null}
        {aviso ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{aviso}</p> : null}

        {osFicha ? (
          <FichaOs
            os={osFicha}
            onVoltar={() => setOsAberta(null)}
            onAtualizar={(parcial) => atualizarOs(osFicha.id, parcial)}
          />
        ) : (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                placeholder="Buscar OS, cliente, WhatsApp ou equipamento"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff6b00]"
              />
              <button
                type="button"
                onClick={() => { setMostrarForm((atual) => !atual); setAba('servicos') }}
                className="whitespace-nowrap rounded-lg bg-[#ff6b00] px-4 py-2.5 text-sm font-black text-white"
              >
                {mostrarForm ? 'Fechar' : 'Novo serviço'}
              </button>
            </div>

            {mostrarForm ? (
              <form onSubmit={salvar} className="rounded-xl bg-white p-4 shadow-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-black uppercase text-slate-600">Cliente<input value={form.cliente} onChange={(evento) => setForm({ ...form, cliente: evento.target.value })} className={campo} /></label>
                  <label className="text-xs font-black uppercase text-slate-600">WhatsApp<input value={form.whatsapp} onChange={(evento) => setForm({ ...form, whatsapp: evento.target.value })} className={campo} /></label>
                  <label className="text-xs font-black uppercase text-slate-600 sm:col-span-2">Endereço<input value={form.endereco} onChange={(evento) => setForm({ ...form, endereco: evento.target.value })} className={campo} /></label>
                  <label className="text-xs font-black uppercase text-slate-600">Equipamento<input value={form.equipamento} onChange={(evento) => setForm({ ...form, equipamento: evento.target.value })} className={campo} placeholder="Geladeira, ar, lava e seca..." /></label>
                  <label className="text-xs font-black uppercase text-slate-600">Valor combinado<input value={form.valor} onChange={(evento) => setForm({ ...form, valor: evento.target.value })} className={campo} placeholder="Opcional" /></label>
                  <label className="text-xs font-black uppercase text-slate-600 sm:col-span-2">Defeito<textarea value={form.defeito} onChange={(evento) => setForm({ ...form, defeito: evento.target.value })} className={campo} rows={3} /></label>
                  <label className="text-xs font-black uppercase text-slate-600">Agenda<input type="datetime-local" value={form.agenda} onChange={(evento) => setForm({ ...form, agenda: evento.target.value })} className={campo} /></label>
                </div>
                <button type="submit" className="mt-4 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-black text-white">Salvar OS particular</button>
              </form>
            ) : null}

            {aba === 'servicos' ? (
              <ListaOs ordens={filtradas} onAbrir={setOsAberta} />
            ) : null}

            {aba === 'clientes' ? (
              <ListaClientes clientes={clientes.filter((item) => `${item.nome} ${item.whatsapp}`.toLowerCase().includes(busca.trim().toLowerCase()))} onNovaOs={abrirCliente} />
            ) : null}

            {aba === 'agenda' ? (
              <AgendaAssistencia hoje={visitasHoje} semana={visitasSemana.filter((item) => !mesmoDia(item.agenda))} onAbrir={setOsAberta} />
            ) : null}
          </>
        )}
      </div>
    </main>
  )
}

function ListaOs({ ordens, onAbrir }: { ordens: OsAssistencia[]; onAbrir: (id: string) => void }) {
  if (ordens.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm font-bold text-slate-600">Nenhum serviço particular nesta busca.</p>
  }

  return (
    <div className="grid gap-2">
      {ordens.map((os) => (
        <button key={os.id} type="button" onClick={() => onAbrir(os.id)} className="rounded-xl bg-white p-4 text-left shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-black text-slate-950">{os.numero} · {os.cliente}</p>
              <p className="text-xs font-semibold text-slate-500">{os.equipamento}</p>
            </div>
            <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-black text-orange-800">{rotuloStatusAssistencia(os.status)}</span>
          </div>
          <p className="mt-2 line-clamp-2 text-sm text-slate-700">{os.defeito}</p>
          <p className="mt-1 text-xs text-slate-500">{os.agenda ? formatarAgenda(os.agenda) : 'Sem agenda'} · {os.valor || 'Sem valor'}</p>
        </button>
      ))}
    </div>
  )
}

function ListaClientes({ clientes, onNovaOs }: { clientes: ClienteAssistencia[]; onNovaOs: (cliente: ClienteAssistencia) => void }) {
  if (clientes.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm font-bold text-slate-600">Nenhum cliente particular ainda.</p>
  }

  return (
    <div className="grid gap-2">
      {clientes.map((cliente) => (
        <article key={cliente.chave} className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-sm font-black text-slate-950">{cliente.nome}</p>
          <p className="text-xs text-slate-500">{cliente.whatsapp} · {cliente.totalOs} OS · última {cliente.ultimaOs}</p>
          <p className="mt-1 text-xs text-slate-500">{cliente.endereco || 'Endereço não informado'}</p>
          <button type="button" onClick={() => onNovaOs(cliente)} className="mt-3 rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Nova OS deste cliente</button>
        </article>
      ))}
    </div>
  )
}

function AgendaAssistencia({
  hoje,
  semana,
  onAbrir,
}: {
  hoje: OsAssistencia[]
  semana: OsAssistencia[]
  onAbrir: (id: string) => void
}) {
  return (
    <div className="space-y-3">
      <BlocoAgenda titulo="Hoje" ordens={hoje} vazio="Nenhuma visita particular hoje." onAbrir={onAbrir} />
      <BlocoAgenda titulo="Resto da semana" ordens={semana} vazio="Nenhuma outra visita nesta semana." onAbrir={onAbrir} />
    </div>
  )
}

function BlocoAgenda({
  titulo,
  ordens,
  vazio,
  onAbrir,
}: {
  titulo: string
  ordens: OsAssistencia[]
  vazio: string
  onAbrir: (id: string) => void
}) {
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className="text-sm font-black text-slate-950">{titulo}</h2>
      {ordens.length === 0 ? <p className="mt-2 text-sm text-slate-500">{vazio}</p> : (
        <div className="mt-2 grid gap-2">
          {ordens.map((os) => (
            <button key={os.id} type="button" onClick={() => onAbrir(os.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-left">
              <p className="text-sm font-black text-slate-950">{formatarAgenda(os.agenda)} · {os.cliente}</p>
              <p className="text-xs text-slate-500">{os.equipamento} · {os.endereco || 'Sem endereço'}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function FichaOs({
  os,
  onVoltar,
  onAtualizar,
}: {
  os: OsAssistencia
  onVoltar: () => void
  onAtualizar: (parcial: Partial<OsAssistencia>) => void
}) {
  const falta = Math.max(0, dinheiroAssistencia(os.valor) - dinheiroAssistencia(os.recebido))
  const whatsapp = linkWhatsApp(os.whatsapp)
  const mapa = linkMapa(os.endereco)

  return (
    <section className="space-y-3">
      <button type="button" onClick={onVoltar} className="text-sm font-black text-[#ff6b00]">← Voltar à lista</button>
      <article className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-black text-slate-950">{os.numero}</p>
            <p className="text-sm font-semibold text-slate-600">{os.cliente}</p>
          </div>
          <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-black text-orange-800">{rotuloStatusAssistencia(os.status)}</span>
        </div>
        <div className="mt-3 grid gap-2 text-sm text-slate-700">
          <p><b>Equipamento:</b> {os.equipamento}</p>
          <p><b>Defeito:</b> {os.defeito}</p>
          <p><b>Endereço:</b> {os.endereco || 'Não informado'}</p>
          <label className="text-xs font-black uppercase text-slate-600">
            Agenda
            <input
              type="datetime-local"
              value={os.agenda}
              onChange={(evento) => onAtualizar({
                agenda: evento.target.value,
                status: os.status === 'ABERTA' && evento.target.value ? 'AGENDADA' : os.status,
              })}
              className={campo}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {whatsapp ? <a href={whatsapp} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white">WhatsApp</a> : null}
          {mapa ? <a href={mapa} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Mapa</a> : null}
          {os.status !== 'EM_ATENDIMENTO' && os.status !== 'FINALIZADA' ? (
            <button type="button" onClick={() => onAtualizar({ status: 'EM_ATENDIMENTO' })} className="rounded-lg bg-[#ff6b00] px-3 py-2 text-xs font-black text-white">Iniciar</button>
          ) : null}
          {os.status !== 'FINALIZADA' ? (
            <button type="button" onClick={() => onAtualizar({ status: 'FINALIZADA' })} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-black text-white">Finalizar</button>
          ) : null}
        </div>
      </article>

      <article className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-black text-slate-950">Valor</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-black uppercase text-slate-600">Combinado<input value={os.valor} onChange={(evento) => onAtualizar({ valor: evento.target.value })} className={campo} /></label>
          <label className="text-xs font-black uppercase text-slate-600">Recebido<input value={os.recebido} onChange={(evento) => onAtualizar({ recebido: evento.target.value })} className={campo} /></label>
        </div>
        <p className="mt-2 text-sm font-bold text-[#07356f]">Falta receber: {formatarDinheiroAssistencia(falta)}</p>
      </article>

      <article className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-black text-slate-950">Observação</h2>
        <label className="mt-3 block text-xs font-black uppercase text-slate-600">
          Anotação do atendimento
          <textarea value={os.observacao} onChange={(evento) => onAtualizar({ observacao: evento.target.value })} className={campo} rows={3} />
        </label>
      </article>
    </section>
  )
}

function AbaBotao({ label, ativo, onClick }: { label: string; ativo: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold ${ativo ? 'bg-[#ff6b00] text-white' : 'text-slate-200 hover:bg-white/10'}`}>
      {label}
    </button>
  )
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-xl bg-white p-3 text-center shadow-sm">
      <p className="truncate text-sm font-black text-slate-950 sm:text-base">{valor}</p>
      <p className="text-[10px] font-bold uppercase text-slate-500">{rotulo}</p>
    </div>
  )
}

function formatarAgenda(valor: string) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return valor
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(data)
}
