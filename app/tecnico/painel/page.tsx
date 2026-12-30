'use client'
/* eslint-disable @next/next/no-img-element */

import Image from 'next/image'
import Link from 'next/link'
import QRCode from 'qrcode'
import { htmlChecklistLinhaBranca } from '@/lib/checklist-linha-branca'
import { abrirEtiquetaTransporteAdmin } from '@/lib/etiqueta-transporte-impressao'
import { linkMapa, linkWhatsApp } from '@/lib/tecnico-contato'
import { adminFetch } from '@/lib/admin-fetch'
import { type ChangeEvent, type CSSProperties, type FormEvent, useCallback, useEffect, useState } from 'react'

type OSItem = {
  id: number
  numero_os: string | null
  created_at: string
  status: string | null
  prioridade: string | null
  garantia?: boolean | string | null
  origem_os?: string | null
  referencia_garantidor?: string | null
  data_compra?: string | null
  numero_nf?: string | null
  local_compra?: string | null
  modelo: string | null
  numero_serie?: string | null
  defeito: string | null
  diagnostico_tecnico?: string | null
  servico_executado?: string | null
  pecas_utilizadas?: string | null
  observacao_tecnica?: string | null
  tecnico_valor_mao_obra?: number | string | null
  tecnico_total?: number | string | null
  tecnico_status_pagamento?: string | null
  tecnico_pago_em?: string | null
  tecnico_agendado_para?: string | null
  status_financeiro?: string | null
  orcamento_status?: string | null
  clientes?: {
    nome: string | null
    cpf_cnpj?: string | null
    whatsapp: string | null
    cep?: string | null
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
  } | null
  categorias?: { nome: string | null } | null
  marcas?: { nome: string | null } | null
  garantidores?: { nome: string | null } | null
}

type ResumoTecnico = {
  executados: number
  abertas: number
  emRevisao: number
  recebido: number
  aReceber: number
  total: number
}

type TecnicoLogado = {
  id: number
  nome: string
  whatsapp: string | null
}

type DocumentoTecnico = {
  id: number
  os_id?: number | null
  os_ids?: number[]
  tipo: string | null
  valor: number | string | null
  nome_arquivo: string | null
  url: string | null
  observacao: string | null
  status: string | null
  criado_em: string | null
  pago_em?: string | null
}

type AlertaAcademia = {
  novos: number
  obrigatorios: number
}

type FiltroOperacional = 'TODOS' | 'SEM_AGENDA' | 'PENDENCIAS' | 'AGUARDANDO_EQUIPE' | 'LIBERADO_CLIENTE' | 'AGENDADAS'
type AbaPortal = 'tratamento' | 'executados' | 'pagamentos'
type FiltroPagamento = 'TODOS' | 'PENDENTE' | 'AGUARDANDO_NF' | 'A_RECEBER' | 'PAGO'

export default function PainelTecnicoPage() {
  const [tecnicoId] = useState(() => getTecnicoId())
  const [visaoAdmin, setVisaoAdmin] = useState(false)
  const [tecnicoLogado, setTecnicoLogado] = useState<TecnicoLogado | null>(null)
  const [ordens, setOrdens] = useState<OSItem[]>([])
  const [documentos, setDocumentos] = useState<DocumentoTecnico[]>([])
  const [documentosPendentes, setDocumentosPendentes] = useState(false)
  const [alertaAcademia, setAlertaAcademia] = useState<AlertaAcademia>({ novos: 0, obrigatorios: 0 })
  const [resumo, setResumo] = useState<ResumoTecnico>({
    executados: 0,
    abertas: 0,
    emRevisao: 0,
    recebido: 0,
    aReceber: 0,
    total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [abaAtiva, setAbaAtiva] = useState<AbaPortal>('tratamento')
  const [filtroOperacional, setFiltroOperacional] = useState<FiltroOperacional>('TODOS')
  const [filtroPagamento, setFiltroPagamento] = useState<FiltroPagamento>('TODOS')
  const [buscaPortal, setBuscaPortal] = useState('')
  const [mostrarCracha, setMostrarCracha] = useState(false)
  const [osDocumentoIds, setOsDocumentoIds] = useState<string[]>([])
  const [osParaIniciar, setOsParaIniciar] = useState<OSItem | null>(null)
  const [agendaDatas, setAgendaDatas] = useState<Record<string, string>>(() => carregarAgendaLocal(tecnicoId))

  const carregarSessao = useCallback(async () => {
    if (tecnicoId) return

    const response = await fetch('/api/tecnico/login')
    const data = await response.json().catch(() => null)

    if (response.status === 401) {
      window.location.href = '/tecnico/login'
      return
    }

    if (!response.ok) throw new Error(data?.error ?? 'Nao foi possivel validar seu acesso.')
    setTecnicoLogado(data?.tecnico ?? null)
  }, [tecnicoId])

  const carregarDocumentos = useCallback(async () => {
    const url = tecnicoId
      ? `/api/tecnico/documentos?tecnico=${encodeURIComponent(tecnicoId)}`
      : '/api/tecnico/documentos'
    const response = await fetch(url)
    const data = await response.json().catch(() => null)

    if (response.status === 401) return
    if (!response.ok) throw new Error(data?.error ?? 'Nao foi possivel carregar documentos.')

    setDocumentos((data?.data ?? []) as DocumentoTecnico[])
    setDocumentosPendentes(Boolean(data?.tabelaPendente))
  }, [tecnicoId])

  const carregarAlertaAcademia = useCallback(async () => {
    if (tecnicoId) return

    try {
      const response = await fetch('/api/tecnico/academia', { cache: 'no-store' })
      const data = await response.json().catch(() => null)
      if (!response.ok || data?.tabelaPendente) return

      const progressos = new Map<number, { visualizado_em?: string | null; confirmado_em?: string | null }>(
        (data?.progresso ?? []).map((item: { conteudo_id: number; visualizado_em?: string | null; confirmado_em?: string | null }) => [
          Number(item.conteudo_id),
          item,
        ])
      )
      const conteudos = (data?.conteudos ?? []) as Array<{ id: number; obrigatorio?: boolean }>
      const obrigatorios = conteudos.filter((item) => item.obrigatorio && !progressos.get(Number(item.id))?.confirmado_em).length
      const novos = conteudos.filter((item) => {
        const progresso = progressos.get(Number(item.id))
        return item.obrigatorio ? !progresso?.confirmado_em : !progresso?.visualizado_em
      }).length
      setAlertaAcademia({ novos, obrigatorios })
    } catch {
      setAlertaAcademia({ novos: 0, obrigatorios: 0 })
    }
  }, [tecnicoId])

  const carregarOrdens = useCallback(async (silencioso?: boolean) => {
    const quieto = silencioso === true
    if (!quieto) {
      setLoading(true)
      setErro('')
    }

    try {
      await carregarSessao()

      const response = await fetch(tecnicoId ? `/api/tecnico/os?tecnico=${encodeURIComponent(tecnicoId)}` : '/api/tecnico/os')
      const data = await response.json().catch(() => null)

      if (response.status === 401) {
        window.location.href = '/tecnico/login'
        return
      }

      if (!response.ok) throw new Error(data?.error ?? 'Nao foi possivel carregar suas OS.')
      const ordensData = (data?.data ?? []) as OSItem[]
      setOrdens(ordensData)
      setAgendaDatas((atual) => {
        const proximos = { ...atual }
        for (const os of ordensData) {
          if (os.tecnico_agendado_para) proximos[String(os.id)] = toDateTimeLocalValue(new Date(os.tecnico_agendado_para))
        }
        return proximos
      })
      setResumo((data?.resumo ?? resumoInicial()) as ResumoTecnico)
      await Promise.all([carregarDocumentos(), carregarAlertaAcademia()])
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao carregar OS.')
    } finally {
      if (!quieto) setLoading(false)
    }
  }, [carregarAlertaAcademia, carregarDocumentos, carregarSessao, tecnicoId])

  useEffect(() => {
    adminFetch('/api/admin/me').then((response) => {
      if (response.ok) setVisaoAdmin(true)
    }).catch(() => undefined)
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => carregarOrdens())
  }, [carregarOrdens])

  useEffect(() => {
    function aoVoltar() {
      if (document.visibilityState === 'hidden') return
      void carregarOrdens(true)
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('pageshow', aoVoltar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('pageshow', aoVoltar)
    }
  }, [carregarOrdens])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(getAgendaStorageKey(tecnicoId), JSON.stringify(agendaDatas))
  }, [agendaDatas, tecnicoId])

  const tecnicoNome = tecnicoLogado?.nome || getNomeTecnico(ordens[0])
  const statusExecutado = (os: OSItem) => ['PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA'].includes(String(os.status))
  const ordensAbertas = ordens.filter((os) => !['PRONTO_AGUARDANDO_ENTREGA', 'FINALIZADA', 'ENCERRADA_SEM_REPARO'].includes(String(os.status)))
  const ordensExecutadas = ordens.filter(statusExecutado)
  const ordensFinalizadas = ordens.filter((os) => os.status === 'FINALIZADA')
  const documentoNFPorOs = new Map<number, DocumentoTecnico>()
  documentos
    .filter((documento) => String(documento.tipo).toUpperCase() === 'NF')
    .forEach((documento) => {
      const osIds = documento.os_ids?.length ? documento.os_ids : [Number(documento.os_id)].filter(Boolean)
      for (const osId of osIds) {
        if (!documentoNFPorOs.has(osId)) documentoNFPorOs.set(osId, documento)
      }
    })
  const ordensPagamentoPendente = ordensExecutadas.filter((os) => os.status === 'PRONTO_AGUARDANDO_ENTREGA')
  const ordensAguardandoNF = ordensFinalizadas.filter((os) => !tecnicoPago(os) && !documentoNFPorOs.has(os.id))
  const ordensAReceber = ordensFinalizadas.filter((os) => !tecnicoPago(os) && documentoNFPorOs.has(os.id))
  const ordensPagas = ordensFinalizadas.filter(tecnicoPago)
  const ordensExecutadasAtivas = ordensExecutadas.filter((os) => !tecnicoPago(os))
  const ordensSemAgenda = ordensAbertas.filter((os) => !getAgendaDateTime(os, agendaDatas))
  const ordensPendentes = ordensAbertas.filter((os) =>
    ['AGUARDANDO_COLETA', 'EM_ATENDIMENTO', 'CRITICA', 'AGUARDANDO_PECA'].includes(String(os.status))
  )
  const ordensNaEquipe = ordensAbertas.filter((os) => os.status === 'AGUARDANDO_REVISAO')
  const ordensNoCliente = ordensAbertas.filter((os) => os.status === 'AGUARDANDO_APROVACAO')
  const ordensAguardandoEquipe = [...ordensNaEquipe, ...ordensNoCliente]
  const ordensAgendadas = ordensAbertas.filter((os) => Boolean(getAgendaDateTime(os, agendaDatas)))
  const buscaNormalizada = buscaPortal.trim().toLocaleLowerCase('pt-BR')
  const ordensTratamento = filtroOperacional === 'SEM_AGENDA'
    ? ordensSemAgenda
    : filtroOperacional === 'PENDENCIAS'
      ? ordensPendentes
      : filtroOperacional === 'AGUARDANDO_EQUIPE'
        ? ordensAguardandoEquipe
        : filtroOperacional === 'LIBERADO_CLIENTE'
          ? ordensNoCliente
          : filtroOperacional === 'AGENDADAS'
          ? ordensAgendadas
          : ordensAbertas
  const ordensExibidas = ordensTratamento.filter((os) => correspondeBusca(os, buscaNormalizada))
  const ordensExecutadasExibidas = ordensExecutadasAtivas.filter((os) => correspondeBusca(os, buscaNormalizada))
  const ordensPagamentoBase = filtroPagamento === 'PENDENTE'
    ? ordensPagamentoPendente
    : filtroPagamento === 'AGUARDANDO_NF'
      ? ordensAguardandoNF
      : filtroPagamento === 'A_RECEBER'
        ? ordensAReceber
        : filtroPagamento === 'PAGO'
          ? ordensPagas
          : [...ordensPagamentoPendente, ...ordensAguardandoNF, ...ordensAReceber]
  const ordensPagamentoExibidas = ordensPagamentoBase.filter((os) => correspondeBusca(os, buscaNormalizada))
  const tituloLista = filtroOperacional === 'SEM_AGENDA'
    ? 'OS para agendar'
    : filtroOperacional === 'PENDENCIAS'
      ? 'Minhas pendências'
      : filtroOperacional === 'AGUARDANDO_EQUIPE'
        ? 'Aguardando a equipe'
        : filtroOperacional === 'LIBERADO_CLIENTE'
          ? 'Liberados pela equipe'
          : filtroOperacional === 'AGENDADAS'
          ? 'Atendimentos agendados'
          : 'Meus atendimentos'
  async function sair() {
    await fetch('/api/tecnico/login', { method: 'DELETE' }).catch(() => null)
    window.location.href = '/tecnico/login'
  }

  function abrirFiltro(filtro: FiltroOperacional) {
    setAbaAtiva('tratamento')
    setFiltroOperacional(filtro)
    window.setTimeout(() => document.getElementById('minhas-os')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  function abrirExecutados() {
    setAbaAtiva('executados')
    setFiltroOperacional('TODOS')
    window.setTimeout(() => document.getElementById('minhas-os')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  function abrirPagamentos(filtro: FiltroPagamento = 'TODOS') {
    setAbaAtiva('pagamentos')
    setFiltroPagamento(filtro)
    setMostrarCracha(false)
    window.setTimeout(() => document.getElementById('minhas-os')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  async function imprimirOS(os: OSItem, executada: boolean) {
    const popup = window.open('', '_blank', 'width=900,height=720')
    if (!popup) {
      setErro('O navegador bloqueou a janela de impressão. Libere pop-ups e tente novamente.')
      return
    }

    const garantia = emGarantia(os.garantia) ? 'Serviço dentro da garantia' : 'Serviço fora da garantia'
    const mostrarCompra = emGarantia(os.garantia) || [os.local_compra, os.data_compra, os.numero_nf].some((valor) => String(valor ?? '').trim())
    const mostrarGarantidor = emGarantia(os.garantia) || Boolean(os.referencia_garantidor?.trim() || os.garantidores?.nome?.trim())
    let qrCodeUrl = ''
    try {
      const consultaUrl = new URL('/consulta', window.location.origin)
      consultaUrl.searchParams.set('os', os.numero_os ?? String(os.id))
      qrCodeUrl = await QRCode.toDataURL(consultaUrl.toString(), { errorCorrectionLevel: 'M', margin: 1, width: 280 })
    } catch {
      qrCodeUrl = ''
    }
    const diagnostico = String(os.diagnostico_tecnico ?? '').trim()
    const servicoExecutado = String(os.servico_executado ?? '').trim()
    const pecasUtilizadas = String(os.pecas_utilizadas ?? '').trim()
    const data = new Date(os.created_at).toLocaleDateString('pt-BR')
    const checklist = htmlChecklistLinhaBranca(os.categorias?.nome)
    const logo = `${window.location.origin}/logo-ct.png`
    const tituloDocumento = executada ? 'Ordem de serviço executada' : 'Ordem de serviço'
    popup.document.write(`<!doctype html>
      <html lang="pt-BR">
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(os.numero_os ?? `OS #${os.id}`)}</title>
          <style>
            *{box-sizing:border-box}html,body{margin:0;background:#fff}body{font-family:Arial,sans-serif;color:#0f172a;padding:12px 16px}
            .folha{min-height:272mm;display:flex;flex-direction:column}
            .folha.com-checklist{min-height:255mm}
            .folha.com-checklist .grupo{margin-top:4px;break-inside:auto}
            .folha.com-checklist .campo{min-height:32px;padding:3px 8px}
            .folha.com-checklist .grupo.escrita .grid{grid-template-rows:auto auto auto}
            .folha.com-checklist .campo.anotacao{min-height:13mm}
            .folha.com-checklist .campo.anotacao.pecas{min-height:0}
            .folha.com-checklist .assinaturas{margin-top:0;gap:20px}
            .folha.com-checklist .rodape{margin-top:4mm}
            .folha.com-checklist .logo{height:46px}
            .folha.com-checklist .cabecalho{padding-bottom:4px}
            .cabecalho{display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid #0f172a;padding-bottom:8px}
            .logo{height:52px;width:auto}.titulo{text-align:right;flex:1}.titulo h1{font-size:18px;margin:0;line-height:1.15}.titulo p{font-size:11px;color:#64748b;margin:3px 0 0}
            .qr-bloco{display:flex;flex-direction:column;align-items:center;gap:2px}.qr-bloco img{width:62px;height:62px}.qr-bloco span{font-size:8px;font-weight:700;color:#475569}
            .selo{display:inline-block;margin-top:5px;border-radius:999px;background:#ecfdf5;color:#047857;padding:3px 9px;font-size:10px;font-weight:700}
            .grupo{margin-top:8px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;break-inside:avoid}.grupo-titulo{background:#f1f5f9;border-bottom:1px solid #cbd5e1;padding:5px 10px;font-size:9px;text-transform:uppercase;font-weight:800;color:#334155;letter-spacing:.02em}
            .grid{display:grid;grid-template-columns:1fr 1fr}.grid.cols-3{grid-template-columns:1.45fr .8fr .75fr}
            .campo{min-height:42px;padding:6px 10px;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0}
            .grupo.escrita{flex:0 0 auto;display:flex;flex-direction:column;min-height:0;overflow:visible}.grupo.escrita .grid{grid-template-rows:auto auto auto}
            .campo.anotacao{min-height:26mm}
            .campo.pecas,.campo.anotacao.pecas{min-height:0}
            .grid.cols-2 .campo:nth-child(2n){border-right:0}.grid.cols-3 .campo:nth-child(3n){border-right:0}
            .campo.largo{grid-column:1/-1;border-right:0}.grid .campo:last-child{border-bottom:0}
            .rotulo{font-size:9px;text-transform:uppercase;font-weight:700;color:#64748b;line-height:1.15}.valor{font-size:12px;font-weight:600;margin-top:3px;line-height:1.3;white-space:pre-wrap}
            .assinaturas{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:0}.linha{border-top:1px solid #334155;text-align:center;padding-top:5px;font-size:10px}
            .rodape{margin-top:4mm;border-top:1px solid #e2e8f0;padding-top:5px;text-align:center;font-size:9px;line-height:1.4;color:#64748b}
            .contato{font-weight:700;color:#334155}
            .fecho{margin-top:auto;padding-top:18mm}
            @media print{@page{size:A4;margin:7mm}@page linha-branca{size:A4;margin:5mm 7mm}body{padding:0}.no-print{display:none}.folha.com-checklist{page:linha-branca}.fecho{position:fixed;left:0;right:0;bottom:0;margin-top:0;padding-top:16mm;background:#fff}.folha{padding-bottom:38mm}}
          </style>
        </head>
        <body>
          <div class="folha${checklist ? ' com-checklist' : ''}">
          <div class="cabecalho">
            <img class="logo" src="${logo}" alt="Chame o Técnico" />
            <div class="titulo"><h1>${tituloDocumento}</h1><p>${escapeHtml(os.numero_os ?? `OS #${os.id}`)} • ${data}</p><span class="selo">${garantia}</span></div>
            ${qrCodeUrl ? `<div class="qr-bloco"><img src="${qrCodeUrl}" alt="QR Code da OS" /><span>Consultar OS</span></div>` : ''}
          </div>
          ${grupoImpressao('Dados do cliente', [
            campoImpressao('Cliente', os.clientes?.nome),
            campoImpressao('CPF/CNPJ', os.clientes?.cpf_cnpj),
            campoImpressao('Contato', os.clientes?.whatsapp),
            campoImpressao('Endereço completo', formatarEndereco(os), true),
          ], 3)}
          ${grupoImpressao('Dados do equipamento', [
            campoImpressao('Equipamento', formatarEquipamento(os)),
            campoImpressao('Número de série', os.numero_serie),
            ...(mostrarGarantidor
              ? [
                  campoImpressao('Condição do atendimento', garantia),
                  campoImpressao('Garantidor', os.garantidores?.nome),
                  campoImpressao('OS/Sinistro do garantidor', os.referencia_garantidor, true),
                ]
              : [campoImpressao('Condição do atendimento', garantia, true)]),
            campoImpressao('Defeito informado', os.defeito, true),
          ])}
          ${mostrarCompra ? grupoImpressao('Compra e nota', [
            campoImpressao('Loja de compra', os.local_compra),
            campoImpressao('Data da compra', formatarDataSomente(os.data_compra)),
            campoImpressao('Número da nota fiscal', os.numero_nf),
          ], 3) : ''}
          ${checklist}
          ${grupoImpressao('Atendimento técnico', [
            campoImpressao('Diagnóstico técnico', diagnostico, true, !diagnostico),
            campoImpressao('Serviço executado', servicoExecutado, true, !servicoExecutado),
            campoImpressao('Peças utilizadas', pecasUtilizadas, true, !pecasUtilizadas),
          ], 2, 'escrita')}
          ${grupoImpressao('', [
            campoImpressao('Técnico', tecnicoNome),
            campoImpressao('Data da ordem', data),
          ])}
          <div class="fecho">
          <div class="assinaturas"><div class="linha">Assinatura do cliente</div><div class="linha">Assinatura do técnico</div></div>
          <div class="rodape">
            <div class="contato">www.chameotecnico.com.br | atendimento@chameotecnico.com.br</div>
            <div>Documento técnico sem valores • Chame o Técnico</div>
          </div>
          </div>
          </div>
          <script>window.onload=()=>{window.print()}</script>
        </body>
      </html>`)
    popup.document.close()
  }

  function imprimirEtiquetaTransporte(os: OSItem) {
    if (!visaoAdmin) return
    setErro('')
    abrirEtiquetaTransporteAdmin(os.id)
  }

  async function atualizarAgenda(osId: number, dataHora: string) {
    setAgendaDatas((atual) => ({ ...atual, [String(osId)]: dataHora }))
    await salvarAgendaSistema(osId, dataHora).catch((error) => {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar o agendamento no sistema.')
    })
  }

  async function salvarAgendaSistema(osId: number, dataHora: string) {
    const response = await adminFetch('/api/tecnico/os', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'AGENDAMENTO',
        osId,
        tecnicoId: tecnicoId ? Number(tecnicoId) : undefined,
        dataHora,
      }),
    })

    if (response.ok) return

    const data = await response.json().catch(() => null)
    const mensagem = String(data?.error ?? '')
    if (mensagem.includes('SQL de agendamento')) return
    throw new Error(mensagem || 'Nao foi possivel salvar o agendamento no sistema.')
  }

  return (
    <main className="tecnico-page px-3 py-3 pb-24 sm:px-4 sm:py-5 sm:pb-5">
      <div className="mx-auto max-w-7xl space-y-4">
        <header className="tecnico-header overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/logo-header.png" alt="Chame o Técnico" width={644} height={174} className="h-auto w-[148px] sm:w-[176px]" />
              <div className="min-w-0 text-white">
                <p className="truncate text-sm font-black sm:text-base">Portal do Técnico</p>
                <p className="truncate text-[10px] font-semibold text-sky-100 sm:text-xs">Central de atendimentos</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => { void carregarOrdens() }} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/10">Atualizar</button>
              {!tecnicoId && <button type="button" onClick={sair} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/10">Sair</button>}
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-white/15 px-3 py-2 sm:px-5">
            <PortalNavButton label="Atendimentos" active={!mostrarCracha && abaAtiva === 'tratamento' && filtroOperacional !== 'AGENDADAS'} onClick={() => { setMostrarCracha(false); abrirFiltro('TODOS') }} />
            <PortalNavButton label="Agenda" active={!mostrarCracha && filtroOperacional === 'AGENDADAS'} onClick={() => { setMostrarCracha(false); abrirFiltro('AGENDADAS') }} />
            <PortalNavButton label="Serviços executados" active={!mostrarCracha && abaAtiva === 'executados'} onClick={() => { setMostrarCracha(false); abrirExecutados() }} />
            <PortalNavButton label="Pagamentos" active={!mostrarCracha && abaAtiva === 'pagamentos'} onClick={() => abrirPagamentos()} />
            <Link href="/tecnico/minha-assistencia" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#07356f] shadow-sm">
              Minha assistência
            </Link>
            <Link href={tecnicoId ? `/tecnico/bancada?tecnico=${encodeURIComponent(tecnicoId)}` : '/tecnico/bancada'} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#ff6b00] px-3 py-2 text-xs font-bold text-white shadow-sm">
              Bancada
            </Link>
            {!tecnicoId && <Link href="/tecnico/academia" className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition hover:bg-slate-800 hover:text-white ${alertaAcademia.novos ? 'bg-[#ff6b00] text-white shadow-sm animate-pulse' : 'text-slate-300'}`}>Academia{alertaAcademia.novos > 0 && <span className="min-w-5 rounded-full bg-red-600 px-1.5 py-0.5 text-center text-[10px] font-black text-white ring-2 ring-slate-950">{alertaAcademia.novos}</span>}</Link>}
            {!tecnicoId && <button type="button" onClick={() => setMostrarCracha((atual) => !atual)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition ${mostrarCracha ? 'bg-[#ff6b00] text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}>Crachá digital</button>}
          </nav>
        </header>
        {visaoAdmin && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            Você está vendo este portal como administrativo. O status que alterar fica no seu nome.
          </p>
        )}

        {erro && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{erro}</div>}

        {ordensNoCliente.length > 0 && (
          <button
            type="button"
            onClick={() => abrirFiltro('LIBERADO_CLIENTE')}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-left shadow-sm"
          >
            <span>
              <span className="block text-sm font-black text-cyan-900">
                A equipe liberou {ordensNoCliente.length} orçamento{ordensNoCliente.length === 1 ? '' : 's'}
              </span>
              <span className="mt-0.5 block text-xs font-semibold text-slate-600">O cliente está decidindo. Toque para ver as ordens.</span>
            </span>
            <span className="shrink-0 rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Ver</span>
          </button>
        )}

        {!tecnicoId && alertaAcademia.novos > 0 && (
          <Link
            href="/tecnico/academia"
            aria-live="polite"
            className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${alertaAcademia.obrigatorios ? 'border-red-300 bg-red-50' : 'border-orange-300 bg-orange-50'}`}
          >
            <span className={`absolute left-0 top-0 h-full w-1.5 ${alertaAcademia.obrigatorios ? 'bg-red-600' : 'bg-[#ff6b00]'}`} />
            <span className="flex min-w-0 items-center gap-3 pl-2">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lg shadow-sm">
                <span className={`absolute inset-0 rounded-full ${alertaAcademia.obrigatorios ? 'bg-red-400' : 'bg-orange-400'} opacity-30 animate-ping`} />
                <span className="relative" aria-hidden="true">🔔</span>
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-black ${alertaAcademia.obrigatorios ? 'text-red-800' : 'text-orange-800'}`}>
                  {alertaAcademia.obrigatorios
                    ? `${alertaAcademia.obrigatorios} leitura(s) obrigatória(s) pendente(s)`
                    : `${alertaAcademia.novos} novidade(s) na Academia Técnica`}
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-slate-600">
                  {alertaAcademia.obrigatorios ? 'Abra e confirme que leu e compreendeu.' : 'Toque para acessar os novos conteúdos.'}
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-lg bg-slate-950 px-3 py-2 text-xs font-black text-white">Abrir</span>
          </Link>
        )}

        <section className="overflow-hidden rounded-xl bg-gradient-to-br from-white via-white to-orange-50 p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white">{iniciaisNome(tecnicoNome)}</div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-[#ff6b00]">Olá, técnico</p>
                <h1 className="truncate text-lg font-black text-slate-950 sm:text-xl">{tecnicoNome || 'Bem-vindo ao seu portal'}</h1>
                <p className="text-xs text-slate-500">Veja primeiro o que precisa da sua atenção.</p>
              </div>
            </div>
            <div className={`rounded-lg px-3 py-2 text-xs font-bold ${ordensSemAgenda.length ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
              {ordensSemAgenda.length ? `${ordensSemAgenda.length} OS aguardando agendamento` : 'Agenda organizada'}
            </div>
          </div>
        </section>

        <Link
          href="/tecnico/minha-assistencia"
          className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-orange-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-950 sm:text-base">Minha assistência</span>
            </span>
            <span className="mt-1 block text-xs font-semibold leading-5 text-slate-600">
              Use o portal nos seus próprios serviços: cliente, agenda e OS particular.
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-[#ff6b00] px-3 py-2 text-xs font-black text-white">Abrir</span>
        </Link>

        <Link
          href={tecnicoId ? `/tecnico/bancada?tecnico=${encodeURIComponent(tecnicoId)}` : '/tecnico/bancada'}
          className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-[#0a63b8]/25 p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          style={{ background: 'linear-gradient(105deg, #07356f 0%, #0a63b8 100%)' }}
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black sm:text-base">Bancada de diagnóstico</span>
            </span>
            <span className="mt-1 block text-xs font-semibold leading-5 text-sky-100">
              Códigos LG e TCL de ar-condicionado, geladeira e lava e seca. A leitura fica na OS.
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-[#ff6b00] px-3 py-2 text-xs font-black text-white">Abrir</span>
        </Link>

        <section>
          <div className="mb-2">
            <h2 className="text-lg font-black text-slate-950">Minha central de trabalho</h2>
            <p className="text-xs text-slate-600">Escolha uma opção para ver somente o que precisa.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            <PortalActionCard label="Agendar visita" detail="Sem data definida" count={ordensSemAgenda.length} tone="red" icon="calendar" active={filtroOperacional === 'SEM_AGENDA' && abaAtiva === 'tratamento'} onClick={() => abrirFiltro('SEM_AGENDA')} />
            <PortalActionCard label="Minhas pendências" detail="Precisam de ação" count={ordensPendentes.length} tone="cyan" icon="alert" active={filtroOperacional === 'PENDENCIAS' && abaAtiva === 'tratamento'} onClick={() => abrirFiltro('PENDENCIAS')} />
            <PortalActionCard label="Aguardando equipe" detail={detalheAguardandoEquipe(ordensNaEquipe.length, ordensNoCliente.length)} count={ordensAguardandoEquipe.length} tone="slate" icon="hourglass" active={filtroOperacional === 'AGUARDANDO_EQUIPE' && abaAtiva === 'tratamento'} onClick={() => abrirFiltro('AGUARDANDO_EQUIPE')} />
            <PortalActionCard label="Agendados" detail="Com data marcada" count={ordensAgendadas.length} tone="blue" icon="check-calendar" active={filtroOperacional === 'AGENDADAS' && abaAtiva === 'tratamento'} onClick={() => abrirFiltro('AGENDADAS')} />
            <PortalActionCard label="Meus serviços" detail="Todos em aberto" count={ordensAbertas.length} tone="indigo" icon="services" active={filtroOperacional === 'TODOS' && abaAtiva === 'tratamento'} onClick={() => abrirFiltro('TODOS')} />
            <PortalActionCard label="Serviços executados" detail="Concluídos e não pagos" count={ordensExecutadasAtivas.length} tone="green" icon="check" active={abaAtiva === 'executados'} onClick={abrirExecutados} />
          </div>
        </section>

        {!tecnicoId && mostrarCracha && <CrachaDigital />}

        <div className="grid gap-3 xl:grid-cols-3 xl:gap-4">
          <section id="minhas-os" className="scroll-mt-4 rounded-xl bg-white p-3 shadow-sm sm:p-4 xl:col-span-2">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-950">
                  {abaAtiva === 'executados' ? 'Serviços executados' : abaAtiva === 'pagamentos' ? 'Carteira de pagamentos' : tituloLista}
                </h2>
                <p className="text-xs text-slate-500">
                  {abaAtiva === 'executados'
                    ? 'Histórico técnico e impressão da OS sem valores.'
                    : abaAtiva === 'pagamentos'
                      ? 'Acompanhe nota fiscal, valores a receber e pagamentos.'
                      : `${ordensExibidas.length} OS nesta seleção.`}
                </p>
              </div>

              <div className="inline-flex w-full overflow-x-auto rounded-lg bg-slate-100 p-1 sm:w-auto">
                <button
                  type="button"
                  onClick={() => { setAbaAtiva('tratamento'); setFiltroOperacional('TODOS') }}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-black transition sm:flex-none sm:px-3 sm:text-xs ${
                    abaAtiva === 'tratamento' ? 'bg-white text-[#ff6b00] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Em tratamento ({ordensAbertas.length})
                </button>
                <button
                  type="button"
                  onClick={abrirExecutados}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-black transition sm:flex-none sm:px-3 sm:text-xs ${
                    abaAtiva === 'executados' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Executados ({ordensExecutadasAtivas.length})
                </button>
                <button
                  type="button"
                  onClick={() => abrirPagamentos()}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-black transition sm:flex-none sm:px-3 sm:text-xs ${
                    abaAtiva === 'pagamentos' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pagamentos
                </button>
              </div>
            </div>

            <label className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-slate-400" aria-hidden="true">⌕</span>
              <input
                value={buscaPortal}
                onChange={(event) => setBuscaPortal(event.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-slate-800 outline-none"
                placeholder="Buscar por OS, cliente ou equipamento..."
              />
            </label>

            {loading ? (
              <p className="text-sm text-slate-500">Carregando...</p>
            ) : abaAtiva === 'tratamento' && ordensExibidas.length ? (
              <div className="grid gap-2 sm:gap-3 md:grid-cols-2">
                {ordensExibidas.map((os) => {
                  const alerta = getStatusAlerta(os.status, os.orcamento_status)
                  const agendaDataHora = getAgendaDateTime(os, agendaDatas)
                  const agendado = Boolean(agendaDataHora)

                  return (
                    <article
                      key={os.id}
                      className={`relative overflow-hidden rounded-xl border bg-white p-2.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-3 ${agendado ? 'border-slate-200' : 'border-amber-200'}`}
                    >
                      <div className={`absolute inset-y-0 left-0 w-1 sm:w-1.5 ${faixaOrigemTecnico(os)}`} />
                      <div className="mb-1.5 flex items-start justify-between gap-2 sm:mb-2">
                        <div className="min-w-0 pl-2">
                          <p className="text-[10px] font-black leading-tight text-[#ff6b00] sm:text-xs">{os.numero_os ?? `OS #${os.id}`}</p>
                          <h3 className="truncate text-sm font-black leading-tight text-slate-950 sm:text-base">{os.clientes?.nome ?? 'Cliente'}</h3>
                          <p className="text-[10px] font-bold leading-tight text-slate-500 sm:text-[11px]">{rotuloOrigemTecnico(os)} · {new Date(os.created_at).toLocaleString('pt-BR')}</p>
                        </div>
                        <StatusBadge status={os.status ?? 'NOVA'} orcamentoStatus={os.orcamento_status} compact />
                      </div>

                      {textoGarantiaTecnico(os) && (
                        <p className="mb-1.5 truncate pl-2 text-[11px] font-bold text-amber-700 sm:mb-2">{textoGarantiaTecnico(os)}</p>
                      )}

                      <div className={`mb-1.5 rounded-md border px-2 py-1 text-[11px] font-bold leading-tight sm:mb-2 sm:rounded-lg sm:py-1.5 sm:text-xs ${agendado ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-amber-100 bg-amber-50 text-amber-700'}`}>
                        {agendado ? `Agendado para ${formatAgendaLabel(agendaDataHora)}` : 'Agendamento pendente: escolha o dia e toque o horário.'}
                      </div>

                      <div className="mb-1.5 line-clamp-2 rounded-md bg-slate-50 px-2 py-1 text-[11px] font-semibold leading-tight text-slate-600 sm:mb-2 sm:rounded-lg sm:py-1.5 sm:text-xs">
                        {alerta.label}
                      </div>

                      {os.prioridade === 'URGENTE' && (
                        <div className="mb-1.5 animate-pulse rounded-md bg-red-600 px-2 py-1 text-[11px] font-bold text-white sm:mb-2 sm:py-1.5 sm:text-xs">
                          Prioridade urgente
                        </div>
                      )}

                      <div className="space-y-1 text-xs sm:space-y-1.5">
                        <p className="truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-950 sm:text-xs">
                          {formatarEquipamento(os)}
                        </p>
                        <Info label="Endereço" value={formatarEndereco(os)} compact href={linkMapa(formatarEndereco(os))} />
                        {linkWhatsApp(os.clientes?.whatsapp) && (
                          <Info label="WhatsApp" value={os.clientes?.whatsapp ?? 'Conversar'} compact href={linkWhatsApp(os.clientes?.whatsapp)} />
                        )}
                      </div>

                      <div className="mt-2 grid gap-1.5 sm:mt-3 sm:gap-2">
                        {!agendado && <AgendarVisita onConfirm={(valor) => void atualizarAgenda(os.id, valor)} />}

                        {agendado && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => imprimirOS(os, false)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-center text-xs font-bold text-white transition hover:bg-emerald-700 sm:py-2"
                            >
                              Imprimir OS
                            </button>
                            <button
                              type="button"
                              onClick={() => setOsParaIniciar(os)}
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-center text-xs font-bold text-white transition hover:bg-slate-800 sm:py-2"
                            >
                              Iniciar atendimento
                            </button>
                          </div>
                        )}

                        {visaoAdmin && (
                          <button
                            type="button"
                            onClick={() => imprimirEtiquetaTransporte(os)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-center text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:py-2"
                          >
                            Imprimir etiqueta de transporte
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : abaAtiva === 'tratamento' ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
                <p className="text-sm font-bold text-slate-700">Nada pendente nesta opção.</p>
                <button type="button" onClick={() => abrirFiltro('TODOS')} className="mt-2 text-xs font-black text-[#ff6b00]">Ver todos os atendimentos</button>
              </div>
            ) : abaAtiva === 'executados' ? (
              ordensExecutadasExibidas.length ? (
                <div className="grid gap-2 md:grid-cols-2">
                  {ordensExecutadasExibidas.map((os) => (
                    <OSExecutadaCard
                      key={os.id}
                      os={os}
                      tecnicoId={tecnicoId}
                      visaoAdmin={visaoAdmin}
                      onPrint={() => imprimirOS(os, true)}
                      onPrintEtiqueta={() => imprimirEtiquetaTransporte(os)}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-600">
                  Nenhum serviço executado localizado.
                </p>
              )
            ) : (
              <CarteiraPagamentos
                filtro={filtroPagamento}
                onFiltro={setFiltroPagamento}
                pendentes={ordensPagamentoPendente}
                aguardandoNF={ordensAguardandoNF}
                aReceber={ordensAReceber}
                pagas={ordensPagas}
                ordens={ordensPagamentoExibidas}
                documentosPorOs={documentoNFPorOs}
                onEnviarNF={(osId) => {
                  setOsDocumentoIds([String(osId)])
                  window.setTimeout(() => document.getElementById('nota-fiscal')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
                }}
              />
            )}
          </section>

          <aside className="space-y-3 xl:space-y-4">
            {abaAtiva !== 'pagamentos' && <ResumoTecnicoPanel resumo={resumo} />}
            {abaAtiva !== 'pagamentos' && <RelatorioOsFinalizadas ordens={ordensFinalizadas} />}
            {abaAtiva === 'pagamentos' && (
              <DocumentoPagamentoPanel
                tecnicoId={tecnicoId}
                documentos={documentos}
                tabelaPendente={documentosPendentes}
                ordensFinalizadas={ordensFinalizadas}
                osSelecionadasIds={osDocumentoIds}
                onOsSelecionadas={setOsDocumentoIds}
                onUploaded={carregarDocumentos}
              />
            )}
          </aside>
        </div>

        {osParaIniciar && (
          <ConfirmarInicioAtendimento
            os={osParaIniciar}
            tecnicoId={tecnicoId}
            onClose={() => setOsParaIniciar(null)}
          />
        )}

        <MobilePortalNav
          aba={abaAtiva}
          alertaAcademia={alertaAcademia.novos}
          onAtendimentos={() => { setMostrarCracha(false); abrirFiltro('TODOS') }}
          onExecutados={() => { setMostrarCracha(false); abrirExecutados() }}
          onPagamentos={() => abrirPagamentos()}
        />
      </div>
    </main>
  )
}

function OSExecutadaCard({
  os,
  tecnicoId,
  visaoAdmin,
  onPrint,
  onPrintEtiqueta,
}: {
  os: OSItem
  tecnicoId: string
  visaoAdmin: boolean
  onPrint: () => void
  onPrintEtiqueta: () => void
}) {
  const aguardandoEncerramento = os.status === 'PRONTO_AGUARDANDO_ENTREGA'

  return (
    <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="absolute inset-y-0 left-0 w-1.5 bg-emerald-600" />
      <div className="flex items-start justify-between gap-2 pl-2">
        <div className="min-w-0">
          <p className="text-xs font-black text-emerald-700">{os.numero_os ?? `OS #${os.id}`}</p>
          <h3 className="truncate text-base font-black text-slate-950">{os.clientes?.nome ?? 'Cliente'}</h3>
          <p className="line-clamp-1 text-xs text-slate-500">{formatarEquipamento(os)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-black ${aguardandoEncerramento ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
          {aguardandoEncerramento ? 'AGUARDANDO ADMIN' : 'FINALIZADA'}
        </span>
      </div>

      <div className="mt-3 rounded-lg bg-slate-50 p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          <span className={`rounded-full px-2 py-1 text-[10px] font-black ${emGarantia(os.garantia) ? 'bg-blue-100 text-blue-700' : 'bg-violet-100 text-violet-700'}`}>
            {emGarantia(os.garantia) ? 'DENTRO DA GARANTIA' : 'FORA DA GARANTIA'}
          </span>
        </div>
        <p className="text-[10px] font-black uppercase text-slate-500">Serviço executado</p>
        <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs font-semibold leading-relaxed text-slate-700">
          {os.servico_executado?.trim() || 'Serviço executado ainda não descrito.'}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link
          href={tecnicoId ? `/tecnico/os/${os.id}?tecnico=${encodeURIComponent(tecnicoId)}` : `/tecnico/os/${os.id}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-black text-slate-700 transition hover:bg-slate-50"
        >
          Ver detalhes
        </Link>
        <button
          type="button"
          onClick={onPrint}
          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-black text-white transition hover:bg-slate-800"
        >
          Imprimir OS
        </button>
      </div>
      {visaoAdmin && (
        <button
          type="button"
          onClick={onPrintEtiqueta}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-50"
        >
          Imprimir etiqueta de transporte
        </button>
      )}
    </article>
  )
}

function CarteiraPagamentos({
  filtro,
  onFiltro,
  pendentes,
  aguardandoNF,
  aReceber,
  pagas,
  ordens,
  documentosPorOs,
  onEnviarNF,
}: {
  filtro: FiltroPagamento
  onFiltro: (filtro: FiltroPagamento) => void
  pendentes: OSItem[]
  aguardandoNF: OSItem[]
  aReceber: OSItem[]
  pagas: OSItem[]
  ordens: OSItem[]
  documentosPorOs: Map<number, DocumentoTecnico>
  onEnviarNF: (osId: number) => void
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <CarteiraResumoCard label="Pendente" detail="Aguardando conclusão admin" ordens={pendentes} tone="amber" active={filtro === 'PENDENTE'} onClick={() => onFiltro(filtro === 'PENDENTE' ? 'TODOS' : 'PENDENTE')} />
        <CarteiraResumoCard label="Aguardando NF" detail="Nota fiscal não enviada" ordens={aguardandoNF} tone="rose" active={filtro === 'AGUARDANDO_NF'} onClick={() => onFiltro(filtro === 'AGUARDANDO_NF' ? 'TODOS' : 'AGUARDANDO_NF')} />
        <CarteiraResumoCard label="A receber" detail="NF enviada para conferência" ordens={aReceber} tone="blue" active={filtro === 'A_RECEBER'} onClick={() => onFiltro(filtro === 'A_RECEBER' ? 'TODOS' : 'A_RECEBER')} />
        <CarteiraResumoCard label="Histórico pago" detail="Fora das filas do técnico" ordens={pagas} tone="emerald" active={filtro === 'PAGO'} onClick={() => onFiltro(filtro === 'PAGO' ? 'TODOS' : 'PAGO')} />
      </div>

      <div className="mt-4 space-y-2">
        {ordens.length ? ordens.map((os) => {
          const pagamento = getPagamentoInfo(os, documentosPorOs.get(os.id))
          const documento = documentosPorOs.get(os.id)

          return (
            <article key={os.id} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-500">{os.numero_os ?? `OS #${os.id}`}</p>
                  <h3 className="truncate text-sm font-black text-slate-950">{os.clientes?.nome ?? 'Cliente'}</h3>
                  <p className="truncate text-xs text-slate-500">{formatarEquipamento(os)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`inline-block rounded-full px-2 py-1 text-[9px] font-black ${pagamento.classe}`}>{pagamento.label}</span>
                  <p className="mt-1 text-sm font-black text-slate-950">{formatCurrency(valorTotalTecnico(os))}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold text-slate-500">{pagamento.orientacao}</p>
                {pagamento.status === 'AGUARDANDO_NF' && (
                  <button type="button" onClick={() => onEnviarNF(os.id)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-black text-white">
                    Enviar nota fiscal
                  </button>
                )}
                {documento?.url && (
                  <a href={documento.url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-black text-slate-700">
                    Ver nota fiscal
                  </a>
                )}
              </div>
            </article>
          )
        }) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
            <p className="text-sm font-black text-slate-700">Nenhum pagamento nesta situação.</p>
            <p className="mt-1 text-xs text-slate-500">Altere o filtro ou faça uma nova busca.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function CarteiraResumoCard({
  label,
  detail,
  ordens,
  tone,
  active,
  onClick,
}: {
  label: string
  detail: string
  ordens: OSItem[]
  tone: 'amber' | 'rose' | 'blue' | 'emerald'
  active: boolean
  onClick: () => void
}) {
  const tones = {
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    blue: 'border-blue-200 bg-blue-50 text-blue-800',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  }
  const total = ordens.reduce((acc, os) => acc + valorTotalTecnico(os), 0)

  return (
    <button type="button" onClick={onClick} className={`rounded-xl border p-3 text-left transition ${tones[tone]} ${active ? 'ring-2 ring-slate-900 ring-offset-1' : 'hover:-translate-y-0.5'}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-black">{label}</span>
        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-black">{ordens.length}</span>
      </div>
      <p className="mt-2 text-base font-black sm:text-lg">{formatCurrency(total)}</p>
      <p className="mt-1 line-clamp-1 text-[9px] font-semibold opacity-75">{detail}</p>
    </button>
  )
}

function ConfirmarInicioAtendimento({
  os,
  tecnicoId,
  onClose,
}: {
  os: OSItem
  tecnicoId: string
  onClose: () => void
}) {
  const href = tecnicoId ? `/tecnico/os/${os.id}?tecnico=${encodeURIComponent(tecnicoId)}` : `/tecnico/os/${os.id}`

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="inicio-atendimento">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <p className="text-xs font-black uppercase text-blue-700">{os.numero_os ?? `OS #${os.id}`}</p>
            <h2 id="inicio-atendimento" className="mt-1 text-xl font-black text-slate-950">Antes de iniciar o atendimento</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-black text-slate-600" aria-label="Fechar">×</button>
        </div>
        <div className="space-y-4 p-5 text-sm leading-relaxed text-slate-700">
          <p className="font-semibold">Confirme os cuidados necessários para manter o atendimento completo e bem documentado:</p>
          <ul className="space-y-2">
            {[
              'Confirme os dados do cliente e do equipamento.',
              'Realize os testes técnicos necessários antes e depois do reparo.',
              'Registre diagnóstico, serviço executado e peças utilizadas.',
              'Anexe as fotos obrigatórias e mantenha cordialidade no atendimento.',
            ].map((item) => <li key={item} className="flex gap-2"><span className="font-black text-emerald-600">✓</span><span>{item}</span></li>)}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 p-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-black text-slate-700">Cancelar</button>
          <Link href={href} className="rounded-xl bg-blue-800 px-4 py-3 text-center text-sm font-black text-white">Continuar</Link>
        </div>
      </div>
    </div>
  )
}

function MobilePortalNav({
  aba,
  alertaAcademia,
  onAtendimentos,
  onExecutados,
  onPagamentos,
}: {
  aba: AbaPortal
  alertaAcademia: number
  onAtendimentos: () => void
  onExecutados: () => void
  onPagamentos: () => void
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 shadow-[0_-4px_18px_rgba(15,23,42,0.08)] sm:hidden">
      <MobileNavButton label="Atendimentos" icon="⌂" active={aba === 'tratamento'} onClick={onAtendimentos} />
      <MobileNavButton label="Executados" icon="✓" active={aba === 'executados'} onClick={onExecutados} />
      <Link href="/tecnico/minha-assistencia" className="flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[9px] font-bold text-slate-500">
        <span className="text-lg leading-none">＋</span>
        <span className="truncate">Particular</span>
      </Link>
      <MobileNavButton label="Pagamentos" icon="$" active={aba === 'pagamentos'} onClick={onPagamentos} />
      <Link href="/tecnico/academia" className="relative flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[9px] font-bold text-slate-500">
        <span className="text-lg leading-none">A</span>
        <span className="truncate">Academia</span>
        {alertaAcademia > 0 && <span className="absolute right-3 top-0 rounded-full bg-red-600 px-1.5 text-[9px] font-black text-white">{alertaAcademia}</span>}
      </Link>
    </nav>
  )
}

function MobileNavButton({ label, icon, active, onClick }: { label: string; icon: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[9px] font-bold ${active ? 'bg-blue-50 text-blue-800' : 'text-slate-500'}`}>
      <span className="text-lg leading-none">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  )
}

function PortalNavButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition ${active ? 'bg-[#ff6b00] text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}
    >
      {label}
    </button>
  )
}

function PortalActionCard({
  label,
  detail,
  count,
  tone,
  icon,
  active,
  onClick,
}: {
  label: string
  detail: string
  count: number
  tone: 'red' | 'cyan' | 'slate' | 'blue' | 'indigo' | 'green'
  icon: 'calendar' | 'alert' | 'hourglass' | 'check-calendar' | 'services' | 'check'
  active: boolean
  onClick: () => void
}) {
  const tones = {
    red: 'bg-red-50 text-red-600',
    cyan: 'bg-cyan-50 text-cyan-600',
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-50 text-blue-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    green: 'bg-emerald-50 text-emerald-600',
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative min-h-[112px] rounded-xl border bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:min-h-[122px] sm:p-4 ${active ? 'border-orange-400 ring-2 ring-orange-100' : 'border-slate-200'}`}
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}><PortalIcon name={icon} /></span>
      <span className={`absolute right-3 top-3 min-w-6 rounded-full px-1.5 py-1 text-center text-[10px] font-black ${count ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-400'}`}>{count}</span>
      <span className="mt-3 block text-xs font-black leading-tight text-slate-950 sm:text-sm">{label}</span>
      <span className="mt-1 block text-[10px] font-semibold leading-tight text-slate-500">{detail}</span>
    </button>
  )
}

function PortalIcon({ name }: { name: 'calendar' | 'alert' | 'hourglass' | 'check-calendar' | 'services' | 'check' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
      {name === 'calendar' && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>}
      {name === 'alert' && <><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></>}
      {name === 'hourglass' && <><path d="M6 2h12M6 22h12M8 2c0 5 2 6 4 8-2 2-4 3-4 8M16 2c0 5-2 6-4 8 2 2 4 3 4 8" /></>}
      {name === 'check-calendar' && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 15l2 2 4-4" /></>}
      {name === 'services' && <><path d="M12 2 3 7l9 5 9-5-9-5Z" /><path d="m3 12 9 5 9-5M3 17l9 5 9-5" /></>}
      {name === 'check' && <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>}
    </svg>
  )
}

type Cracha = { id: number; responsavel?: string | null; nome_fantasia?: string | null; tipo_vinculo?: string | null; especialidades?: string[] | null; cidade?: string | null; estado?: string | null; foto_cracha_url?: string | null; cracha_codigo?: string | null; cracha_status?: string | null; cracha_validade?: string | null }

function CrachaDigital() {
  const [cracha, setCracha] = useState<Cracha | null>(null)
  const [qr, setQr] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState('')

  const carregar = useCallback(async () => {
    const response = await fetch('/api/tecnico/cracha')
    const payload = await response.json().catch(() => null)
    if (response.ok) setCracha(payload?.data ?? null)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar()
  }, [carregar])
  useEffect(() => {
    if (!cracha?.cracha_codigo) return
    void QRCode.toDataURL(`${window.location.origin}/cracha/${cracha.cracha_codigo}`, { width: 180, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } }).then(setQr)
  }, [cracha?.cracha_codigo])

  async function enviarFoto(event: ChangeEvent<HTMLInputElement>) {
    const foto = event.target.files?.[0]
    if (!foto) return
    setEnviando(true); setMensagem('')
    try {
      const form = new FormData(); form.append('foto', foto)
      const response = await fetch('/api/tecnico/cracha', { method: 'POST', body: form })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Não foi possível enviar a foto.')
      setMensagem('Foto enviada para aprovação administrativa.'); await carregar()
    } catch (error) { setMensagem(error instanceof Error ? error.message : 'Erro ao enviar foto.') }
    finally { setEnviando(false); event.target.value = '' }
  }

  if (!cracha) return null
  const aprovado = cracha.cracha_status === 'APROVADO'
  const nome = cracha.responsavel || cracha.nome_fantasia || 'Técnico'
  return <section className="rounded-xl bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-black text-slate-950">Meu crachá digital</h2><p className="text-xs font-semibold text-slate-500">Foto profissional sujeita à aprovação administrativa.</p></div><label className="cursor-pointer rounded-lg bg-slate-900 px-3 py-2 text-center text-xs font-bold text-white">{enviando ? 'Enviando...' : cracha.foto_cracha_url ? 'Trocar foto' : 'Enviar foto'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={enviando} onChange={enviarFoto} className="hidden" /></label></div>{mensagem && <p className="mb-3 rounded-lg bg-slate-50 p-2 text-xs font-semibold text-slate-700">{mensagem}</p>}<div className="mx-auto grid max-w-[620px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md sm:grid-cols-[180px_1fr]"><div className="flex min-h-[210px] items-center justify-center bg-slate-950 p-4">{cracha.foto_cracha_url ? <img src={cracha.foto_cracha_url} alt={`Foto de ${nome}`} className="h-40 w-32 rounded-lg border-4 border-white object-cover" /> : <div className="flex h-40 w-32 items-center justify-center rounded-lg border-2 border-dashed border-slate-500 text-center text-xs font-bold text-slate-300">Foto pendente</div>}</div><div className="relative p-4"><Image src="/logo-ct.png" alt="Chame o Técnico" width={100} height={44} className="h-auto w-[90px]" /><span className={`absolute right-4 top-4 rounded-full px-2 py-1 text-[9px] font-black ${aprovado ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{aprovado ? 'ATIVO' : cracha.cracha_status === 'REPROVADO' ? 'REPROVADO' : 'AGUARDANDO APROVAÇÃO'}</span><p className="mt-4 text-xl font-black text-slate-950">{nome}</p><p className="text-xs font-bold uppercase tracking-wide text-[#ff6b00]">{cracha.tipo_vinculo === 'PROPRIO' ? 'Técnico próprio' : 'Técnico credenciado'}</p><p className="mt-2 text-xs text-slate-600">{(cracha.especialidades ?? []).join(' • ') || 'Assistência técnica'}</p><p className="mt-1 text-[11px] font-semibold text-slate-500">{[cracha.cidade, cracha.estado].filter(Boolean).join(' / ')}</p><div className="mt-3 flex items-end justify-between gap-3"><div className="text-[9px] font-bold text-slate-500"><p>ID #{String(cracha.id).padStart(5, '0')}</p><p>Validade: {cracha.cracha_validade ? new Date(`${cracha.cracha_validade}T12:00:00`).toLocaleDateString('pt-BR') : 'A definir'}</p></div>{qr && aprovado && <img src={qr} alt="QR Code de validação" className="h-20 w-20" />}</div></div></div></section>
}

function Info({ label, value, compact = false, href = '' }: { label: string; value: string; compact?: boolean; href?: string }) {
  const classe = `font-semibold leading-tight text-slate-900 ${compact ? 'line-clamp-1 text-[11px] sm:text-xs' : ''} ${href ? 'text-blue-800 underline decoration-blue-200 underline-offset-2' : ''}`
  return (
    <div className={`rounded-md bg-white ${compact ? 'px-2 py-1 sm:py-1.5' : 'px-3 py-2'}`}>
      <p className="text-[9px] font-semibold uppercase leading-tight text-slate-500 sm:text-[10px]">{label}</p>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className={classe}>{value}</a>
      ) : (
        <p className={classe}>{value}</p>
      )}
    </div>
  )
}

function StatusBadge({ status, orcamentoStatus, compact = false }: { status: string; orcamentoStatus?: string | null; compact?: boolean }) {
  const alerta = getStatusAlerta(status, orcamentoStatus)

  return <span className={`shrink-0 rounded-md font-bold ${compact ? 'max-w-[120px] truncate px-1.5 py-1 text-[9px] sm:max-w-none sm:px-2 sm:text-[10px]' : 'px-3 py-1 text-xs'}`} style={alerta.badgeStyle}>{alerta.badge}</span>
}

function ResumoTecnicoPanel({ resumo }: { resumo: ResumoTecnico }) {
  const totalFinanceiro = Math.max(resumo.total, 1)
  const recebidoPercent = Math.round((resumo.recebido / totalFinanceiro) * 100)
  const receberPercent = Math.round((resumo.aReceber / totalFinanceiro) * 100)
  const totalServicos = Math.max(resumo.executados + resumo.abertas, 1)
  const executadosPercent = Math.round((resumo.executados / totalServicos) * 100)
  const abertasPercent = Math.round((resumo.abertas / totalServicos) * 100)

  return (
    <>
      <section className="rounded-xl bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-950">Resumo do técnico</h2>
          <p className="text-xs text-slate-500">Serviços executados e em andamento</p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <MiniMetric label="Executados" value={String(resumo.executados)} tone="emerald" />
          <MiniMetric label="Abertas" value={String(resumo.abertas)} tone="amber" />
          <MiniMetric label="Revisão" value={String(resumo.emRevisao)} tone="indigo" />
        </div>
      </section>

      <section className="rounded-xl bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-slate-950">Valores dos seus serviços</h3>
          <p className="text-xs text-slate-500">Somente os valores cadastrados para o técnico</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <FinanceMetric label="Total" value={formatCurrency(resumo.total)} tone="slate" destaque />
          <FinanceMetric label="Recebido" value={formatCurrency(resumo.recebido)} tone="emerald" destaque />
          <FinanceMetric label="A receber" value={formatCurrency(resumo.aReceber)} tone="amber" />
        </div>

        <div className="mt-3 space-y-2">
          <BarraResumo
            label="Recebido"
            value={formatCurrency(resumo.recebido)}
            percent={recebidoPercent}
            color="#059669"
          />
          <BarraResumo
            label="A receber"
            value={formatCurrency(resumo.aReceber)}
            percent={receberPercent}
            color="#f97316"
          />
        </div>
      </section>

      <section className="rounded-xl bg-white p-3 shadow-sm sm:p-4">
        <h3 className="mb-2 text-sm font-bold text-slate-950">Serviços</h3>
        <div className="space-y-2">
          <BarraResumo
            label="Executados"
            value={`${resumo.executados} OS`}
            percent={executadosPercent}
            color="#2563eb"
          />
          <BarraResumo
            label="Em aberto"
            value={`${resumo.abertas} OS`}
            percent={abertasPercent}
            color="#f59e0b"
          />
        </div>
      </section>
    </>
  )
}

function RelatorioOsFinalizadas({ ordens }: { ordens: OSItem[] }) {
  const [aberto, setAberto] = useState(false)
  const limite = 8
  const visiveis = aberto ? ordens : ordens.slice(0, limite)
  const total = ordens.reduce((acc, os) => acc + valorTotalTecnico(os), 0)

  return (
    <section className="rounded-xl bg-white p-3 shadow-sm sm:p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-950">OS finalizadas</h3>
          <p className="text-xs text-slate-500">Número e valor de cada ordem, da mais recente para a mais antiga.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-700">{ordens.length}</span>
      </div>
      <p className="text-lg font-black text-slate-950">{formatCurrency(total)}</p>
      {ordens.length === 0 ? (
        <p className="mt-3 text-xs font-semibold text-slate-500">Nenhuma OS finalizada.</p>
      ) : (
        <ul className={`mt-2 divide-y divide-slate-100 ${aberto ? 'max-h-80 overflow-y-auto pr-1' : ''}`}>
          {visiveis.map((os) => (
            <li key={os.id} className="flex items-center justify-between gap-3 py-2">
              <span className="truncate text-xs font-bold text-slate-700">{os.numero_os ?? `OS #${os.id}`}</span>
              <span className="shrink-0 text-xs font-black text-slate-950">{formatCurrency(valorTotalTecnico(os))}</span>
            </li>
          ))}
        </ul>
      )}
      {ordens.length > limite && (
        <button type="button" onClick={() => setAberto((atual) => !atual)} className="mt-2 text-xs font-black text-[#ff6b00]">
          {aberto ? 'Mostrar as recentes' : `Ver todas (${ordens.length})`}
        </button>
      )}
    </section>
  )
}

function DocumentoPagamentoPanel({
  tecnicoId,
  documentos,
  tabelaPendente,
  ordensFinalizadas,
  osSelecionadasIds,
  onOsSelecionadas,
  onUploaded,
}: {
  tecnicoId: string
  documentos: DocumentoTecnico[]
  tabelaPendente: boolean
  ordensFinalizadas: OSItem[]
  osSelecionadasIds: string[]
  onOsSelecionadas: (ids: string[]) => void
  onUploaded: () => Promise<void>
}) {
  const [valor, setValor] = useState('')
  const [observacao, setObservacao] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const notasFiscais = documentos.filter((documento) => String(documento.tipo).toUpperCase() === 'NF')

  async function enviarDocumento(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    setMensagem('')

    if (!arquivo) {
      setErro('Selecione a nota fiscal para enviar.')
      return
    }

    setEnviando(true)

    try {
      const formData = new FormData()
      formData.append('tipo', 'NF')
      formData.append('valor', valor || '0')
      formData.append('observacao', observacao)
      formData.append('arquivo', arquivo)
      osSelecionadasIds.forEach((osId) => formData.append('osIds', osId))
      if (tecnicoId) formData.append('tecnicoId', tecnicoId)

      const response = await fetch('/api/tecnico/documentos', {
        method: 'POST',
        body: formData,
      })
      const data = await response.json().catch(() => null)

      if (!response.ok) throw new Error(data?.error ?? 'Nao foi possivel enviar o documento.')

      setMensagem('Nota fiscal enviada para conferência financeira.')
      setValor('')
      setObservacao('')
      setArquivo(null)
      onOsSelecionadas([])
      await onUploaded()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao enviar a nota fiscal.')
    } finally {
      setEnviando(false)
    }
  }

  function handleArquivo(event: ChangeEvent<HTMLInputElement>) {
    setArquivo(event.target.files?.[0] ?? null)
  }

  return (
    <section id="nota-fiscal" className="scroll-mt-4 rounded-xl bg-white p-3 shadow-sm">
      <h3 className="text-sm font-bold text-slate-950">Nota fiscal</h3>
      <p className="text-xs text-slate-500">Envie a nota fiscal vinculada ao serviço para conferência e pagamento.</p>

      {tabelaPendente && (
        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          Estrutura pendente no banco. Aplique o SQL atualizado para liberar os envios.
        </div>
      )}

      {erro && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{erro}</div>}
      {mensagem && <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{mensagem}</div>}

      <form onSubmit={enviarDocumento} className="mt-3 space-y-2">
        <fieldset className="rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-xs font-bold text-slate-600">OS incluídas nesta nota fiscal</legend>
          <p className="mb-2 text-[11px] text-slate-500">Marque uma ou várias OS que serão cobradas na mesma NF.</p>
          <div className="max-h-44 space-y-1 overflow-y-auto">
            {ordensFinalizadas.filter((os) => !tecnicoPago(os)).map((os) => {
              const value = String(os.id)
              const checked = osSelecionadasIds.includes(value)
              return (
                <label key={os.id} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs ${checked ? 'border-blue-300 bg-blue-50' : 'border-slate-200 bg-white'}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onOsSelecionadas(
                      checked
                        ? osSelecionadasIds.filter((id) => id !== value)
                        : [...osSelecionadasIds, value]
                    )}
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block font-black text-slate-800">{os.numero_os ?? `OS #${os.id}`}</span>
                    <span className="block truncate text-slate-500">{os.clientes?.nome ?? 'Cliente'} • {formatCurrency(valorTotalTecnico(os))}</span>
                  </span>
                </label>
              )
            })}
          </div>
          {osSelecionadasIds.length > 0 && (
            <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-xs font-black text-white">
              <span>{osSelecionadasIds.length} OS selecionada(s)</span>
              <span>{formatCurrency(ordensFinalizadas.filter((os) => osSelecionadasIds.includes(String(os.id))).reduce((acc, os) => acc + valorTotalTecnico(os), 0))}</span>
            </div>
          )}
        </fieldset>

        <label className="block text-xs font-bold text-slate-600">
          Valor da nota fiscal
          <input
            value={valor}
            onChange={(event) => setValor(event.target.value)}
            type="number"
            min="0"
            step="0.01"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff6b00]"
            placeholder="0,00"
          />
        </label>

        <input
          type="file"
          accept="image/*,.pdf"
          onChange={handleArquivo}
          className="block w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600"
        />

        {arquivo && <p className="text-xs font-semibold text-slate-600">{arquivo.name}</p>}

        <textarea
          value={observacao}
          onChange={(event) => setObservacao(event.target.value)}
          rows={1}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff6b00]"
          placeholder="Observacao opcional..."
        />

        <button
          type="submit"
          disabled={enviando || tabelaPendente || osSelecionadasIds.length === 0}
          className="w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enviando ? 'Enviando...' : 'Enviar nota fiscal'}
        </button>
      </form>

      <div className="mt-3 space-y-2">
        <p className="text-xs font-bold uppercase text-slate-500">Notas fiscais enviadas</p>
        {notasFiscais.length ? (
          notasFiscais.slice(0, 3).map((doc) => (
            <a
              key={doc.id}
              href={doc.url ?? '#'}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">Nota fiscal</span>
                <span className="font-black text-slate-700">{formatCurrency(Number(doc.valor ?? 0))}</span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-slate-500">
                <span className="truncate">{doc.nome_arquivo ?? 'Documento'}</span>
                <span>{doc.status ?? 'PENDENTE'}</span>
              </div>
            </a>
          ))
        ) : (
          <p className="text-xs text-slate-500">Nenhuma nota fiscal enviada ainda.</p>
        )}
      </div>
    </section>
  )
}

function MiniMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'emerald' | 'amber' | 'indigo'
}) {
  const cls =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-700'
      : tone === 'amber'
        ? 'bg-amber-50 text-amber-700'
        : 'bg-indigo-50 text-indigo-700'

  return (
    <div className={`min-w-0 rounded-lg px-3 py-2.5 text-center ${cls}`}>
      <p className="break-words text-xl font-black leading-none sm:text-2xl">{value}</p>
      <p className="mt-1 text-[10px] font-bold uppercase leading-tight sm:text-xs">{label}</p>
    </div>
  )
}

function FinanceMetric({
  label,
  value,
  tone,
  destaque = false,
}: {
  label: string
  value: string
  tone: 'emerald' | 'amber' | 'slate'
  destaque?: boolean
}) {
  const cls =
    tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : tone === 'amber'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-50 text-slate-900'

  return (
    <div className={`min-w-0 rounded-lg border px-3 py-2.5 ${destaque ? 'sm:py-3' : ''} ${cls}`}>
      <p className="text-[10px] font-black uppercase leading-tight opacity-75 sm:text-xs">{label}</p>
      <p className={`${destaque ? 'text-lg sm:text-2xl' : 'text-base sm:text-xl'} mt-1 break-words font-black leading-tight`}>
        {value}
      </p>
    </div>
  )
}

function BarraResumo({
  label,
  value,
  percent,
  color,
}: {
  label: string
  value: string
  percent: number
  color: string
}) {
  const largura = Math.max(0, Math.min(percent, 100))

  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">{label}</span>
        <span className="break-words text-right text-xs font-black text-slate-700 sm:text-sm">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${largura}%`, backgroundColor: color }} />
      </div>
      <p className="mt-0.5 text-right text-xs font-black text-slate-500">{largura}%</p>
    </div>
  )
}

function detalheAguardandoEquipe(naEquipe: number, noCliente: number) {
  if (naEquipe > 0 && noCliente > 0) return `${naEquipe} na equipe · ${noCliente} no cliente`
  if (noCliente > 0) return 'A equipe já liberou'
  if (naEquipe > 0) return 'A equipe ainda vai conferir'
  return 'Nenhum orçamento parado'
}

function getStatusAlerta(status?: string | null, orcamentoStatus?: string | null) {
  switch (status) {
    case 'EM_ATENDIMENTO':
      return orcamentoStatus === 'APROVADO'
        ? {
            label: 'A equipe aprovou o orçamento. Pode seguir o serviço.',
            badge: 'Aprovado',
            accentColor: '#059669',
            cardStyle: statusStyle('#a7f3d0', '#ecfdf5'),
            bannerStyle: alertStyle('#059669', '#ffffff'),
            badgeStyle: alertStyle('#059669', '#ffffff'),
          }
        : {
            label: 'Em atendimento: executar diagnóstico e atualizar a OS.',
            badge: 'Em atendimento',
            accentColor: '#059669',
            cardStyle: statusStyle('#a7f3d0', '#ecfdf5'),
            bannerStyle: alertStyle('#059669', '#ffffff'),
            badgeStyle: alertStyle('#059669', '#ffffff'),
          }
    case 'AGUARDANDO_APROVACAO':
      return {
        label: 'A equipe liberou o orçamento. O cliente está decidindo.',
        badge: 'Aguardando aprovação',
        accentColor: '#0891b2',
        cardStyle: statusStyle('#67e8f9', '#ecfeff'),
        bannerStyle: alertStyle('#0891b2', '#ffffff'),
        badgeStyle: alertStyle('#0891b2', '#ffffff'),
      }
    case 'AGUARDANDO_REVISAO':
      return {
        label: 'Orçamento enviado. A equipe ainda vai conferir.',
        badge: 'Na equipe',
        accentColor: '#4f46e5',
        cardStyle: statusStyle('#818cf8', '#eef2ff'),
        bannerStyle: alertStyle('#4f46e5', '#ffffff'),
        badgeStyle: alertStyle('#4f46e5', '#ffffff'),
      }
    case 'AGUARDANDO_COLETA':
      return {
        label: 'Aguardando coleta: o equipamento ainda está com o cliente.',
        badge: 'Coleta',
        accentColor: '#ea580c',
        cardStyle: statusStyle('#fdba74', '#fff7ed'),
        bannerStyle: alertStyle('#ea580c', '#ffffff'),
        badgeStyle: alertStyle('#ea580c', '#ffffff'),
      }
    case 'AGUARDANDO_PECA':
      return {
        label: 'Aguardando peça: acompanhar compra ou chegada.',
        badge: 'Peça',
        accentColor: '#7c3aed',
        cardStyle: statusStyle('#c4b5fd', '#f5f3ff'),
        bannerStyle: alertStyle('#7c3aed', '#ffffff'),
        badgeStyle: alertStyle('#7c3aed', '#ffffff'),
      }
    case 'PRONTO_AGUARDANDO_ENTREGA':
      return {
        label: 'Pronto: aguardando entrega ou retirada pelo cliente.',
        badge: 'Pronto',
        accentColor: '#059669',
        cardStyle: statusStyle('#34d399', '#ecfdf5'),
        bannerStyle: alertStyle('#059669', '#ffffff'),
        badgeStyle: alertStyle('#059669', '#ffffff'),
      }
    case 'CRITICA':
      return {
        label: 'Crítica: atendimento precisa de prioridade.',
        badge: 'Crítica',
        accentColor: '#dc2626',
        cardStyle: statusStyle('#f87171', '#fef2f2'),
        bannerStyle: alertStyle('#dc2626', '#ffffff'),
        badgeStyle: alertStyle('#dc2626', '#ffffff'),
      }
    default:
      return {
        label: 'Status em triagem: confira as informações da OS.',
        badge: 'Triagem',
        accentColor: '#f59e0b',
        cardStyle: statusStyle('#fcd34d', '#fffbeb'),
        bannerStyle: alertStyle('#f59e0b', '#0f172a'),
        badgeStyle: alertStyle('#f59e0b', '#0f172a'),
      }
  }
}

function statusStyle(borderColor: string, backgroundColor: string): CSSProperties {
  return { borderColor, backgroundColor }
}

function alertStyle(backgroundColor: string, color: string): CSSProperties {
  return { backgroundColor, color }
}

function correspondeBusca(os: OSItem, busca: string) {
  if (!busca) return true
  return [
    os.numero_os,
    os.clientes?.nome,
    os.modelo,
    os.categorias?.nome,
    os.marcas?.nome,
    os.numero_serie,
  ].some((valor) => String(valor ?? '').toLocaleLowerCase('pt-BR').includes(busca))
}

function emGarantia(value: OSItem['garantia']) {
  if (typeof value === 'boolean') return value
  return ['SIM', 'TRUE', '1', 'GARANTIA'].includes(String(value ?? '').trim().toUpperCase())
}

function origemTecnico(os: OSItem) {
  const origem = String(os.origem_os ?? '').trim().toUpperCase()
  if (emGarantia(os.garantia) || origem === 'GARANTIA_SEGURADORA' || origem === 'GARANTIA_ASC' || os.garantidores?.nome) {
    return 'GARANTIA'
  }
  if (origem === 'AVULSO_ADMIN') return 'AVULSO'
  if (origem === 'PORTAL_CLIENTE') return 'CLIENTE'
  return 'INTERNA'
}

function faixaOrigemTecnico(os: OSItem) {
  const origem = origemTecnico(os)
  if (origem === 'GARANTIA') return 'bg-amber-400'
  if (origem === 'AVULSO') return 'bg-violet-500'
  if (origem === 'CLIENTE') return 'bg-blue-500'
  return 'bg-slate-400'
}

function rotuloOrigemTecnico(os: OSItem) {
  const origem = origemTecnico(os)
  if (origem === 'GARANTIA') return String(os.origem_os ?? '').toUpperCase() === 'GARANTIA_ASC' ? 'Garantia ASC' : 'Garantia'
  if (origem === 'AVULSO') return 'Avulso'
  if (origem === 'CLIENTE') return 'Portal do cliente'
  return 'Abertura interna'
}

function textoGarantiaTecnico(os: OSItem) {
  if (origemTecnico(os) !== 'GARANTIA') return ''
  const partes = [
    os.garantidores?.nome ? `Garantidor: ${os.garantidores.nome}` : '',
    os.referencia_garantidor?.trim() ? `Ref. ${os.referencia_garantidor.trim()}` : '',
  ].filter(Boolean)
  return partes.join(' · ') || 'Garantia'
}

function getPagamentoInfo(os: OSItem, documento?: DocumentoTecnico) {
  if (tecnicoPago(os)) {
    return {
      status: 'PAGO' as const,
      label: 'PAGO',
      orientacao: os.tecnico_pago_em
        ? `Pagamento confirmado em ${new Date(os.tecnico_pago_em).toLocaleDateString('pt-BR')}.`
        : 'Pagamento confirmado pelo administrativo.',
      classe: 'bg-emerald-100 text-emerald-700',
    }
  }
  if (os.status === 'PRONTO_AGUARDANDO_ENTREGA') {
    return {
      status: 'PENDENTE' as const,
      label: 'PENDENTE',
      orientacao: 'Serviço executado; aguardando encerramento da OS pelo administrativo.',
      classe: 'bg-amber-100 text-amber-700',
    }
  }
  if (!documento) {
    return {
      status: 'AGUARDANDO_NF' as const,
      label: 'AGUARDANDO NF',
      orientacao: 'Envie a nota fiscal para liberar a conferência do pagamento.',
      classe: 'bg-rose-100 text-rose-700',
    }
  }
  return {
    status: 'A_RECEBER' as const,
    label: 'A RECEBER',
    orientacao: 'Nota fiscal recebida; pagamento em conferência.',
    classe: 'bg-blue-100 text-blue-700',
  }
}

function campoImpressao(label: string, value: unknown, largo = false, anotacao = false) {
  const pecas = label === 'Peças utilizadas' ? ' pecas' : ''
  return `<div class="campo${largo ? ' largo' : ''}${anotacao ? ' anotacao' : ''}${pecas}"><div class="rotulo">${escapeHtml(label)}</div><div class="valor">${escapeHtml(String(value ?? '').trim() || '-')}</div></div>`
}

function grupoImpressao(titulo: string, campos: string[], colunas: 2 | 3 = 2, classe = '') {
  const extra = classe ? ` ${classe}` : ''
  const tituloHtml = titulo ? `<div class="grupo-titulo">${escapeHtml(titulo)}</div>` : ''
  return `<section class="grupo${extra}">${tituloHtml}<div class="grid cols-${colunas}">${campos.join('')}</div></section>`
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[char] ?? char)
}

function getTecnicoId() {
  if (typeof window === 'undefined') return ''
  return String(new URLSearchParams(window.location.search).get('tecnico') ?? '').trim()
}

function resumoInicial(): ResumoTecnico {
  return {
    executados: 0,
    abertas: 0,
    emRevisao: 0,
    recebido: 0,
    aReceber: 0,
    total: 0,
  }
}

function getNomeTecnico(os?: OSItem) {
  const tecnico = os?.parceiros
  return tecnico?.responsavel ?? tecnico?.nome_fantasia ?? tecnico?.razao_social ?? ''
}

function iniciaisNome(nome: string) {
  const partes = String(nome || 'Técnico').trim().split(/\s+/).filter(Boolean)
  return `${partes[0]?.[0] ?? 'T'}${partes.length > 1 ? partes[partes.length - 1]?.[0] ?? '' : ''}`.toUpperCase()
}

function formatarEquipamento(os: OSItem) {
  return [os.categorias?.nome, os.marcas?.nome, os.modelo].filter(Boolean).join(' / ') || '-'
}

function formatarDataSomente(value?: string | null) {
  const data = String(value ?? '').slice(0, 10)
  const [ano, mes, dia] = data.split('-')
  if (!ano || !mes || !dia) return ''
  return `${dia}/${mes}/${ano}`
}

function formatarEndereco(os: OSItem) {
  const c = os.clientes
  const linha1 = [c?.logradouro, c?.numero].filter(Boolean).join(', ')
  const linha2 = [c?.bairro, c?.cidade, c?.estado].filter(Boolean).join(' / ')
  return [linha1, linha2, c?.cep].filter(Boolean).join(' - ') || '-'
}

function valorTotalTecnico(os: OSItem) {
  if (os.tecnico_total !== undefined && os.tecnico_total !== null && String(os.tecnico_total) !== '') {
    return Number(os.tecnico_total)
  }
  return Number(os.tecnico_valor_mao_obra ?? 0)
}

function tecnicoPago(os: OSItem) {
  if (typeof os.tecnico_status_pagamento === 'string') return os.tecnico_status_pagamento === 'RECEBIDO'
  return os.status_financeiro === 'RECEBIDO'
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0)
}

function getAgendaStorageKey(tecnicoId: string) {
  return `ct-premium:agenda-tecnico:${tecnicoId || 'sessao'}`
}

function carregarAgendaLocal(tecnicoId: string) {
  if (typeof window === 'undefined') return {}
  const salvo = window.localStorage.getItem(getAgendaStorageKey(tecnicoId))
  if (!salvo) return {}

  try {
    return JSON.parse(salvo) as Record<string, string>
  } catch {
    return {}
  }
}

function getAgendaDateTime(os: OSItem, agendaDatas: Record<string, string>) {
  const local = agendaDatas[String(os.id)]
  if (local) return local
  if (!os.tecnico_agendado_para) return ''
  return toDateTimeLocalValue(new Date(os.tecnico_agendado_para))
}

function formatAgendaLabel(value: string) {
  const data = new Date(value)
  if (!Number.isFinite(data.getTime())) return 'data invalida'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const HORARIOS_VISITA = ['08:00', '10:00', '14:00', '16:00']

function AgendarVisita({ onConfirm }: { onConfirm: (valor: string) => void }) {
  const hoje = inicioDoDia(new Date())
  const [mesVisivel, setMesVisivel] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1))
  const [diaSelecionado, setDiaSelecionado] = useState(hoje)
  const [horaLivre, setHoraLivre] = useState('')
  const [aberto, setAberto] = useState(false)
  const mesAnteriorBloqueado = mesVisivel.getFullYear() === hoje.getFullYear() && mesVisivel.getMonth() === hoje.getMonth()

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="rounded-lg bg-[#ff6b00] px-3 py-2 text-center text-xs font-black text-white">
        Escolher dia e horário
      </button>
    )
  }

  function confirmar(hora: string) {
    const [horas, minutos] = hora.split(':').map(Number)
    if (!Number.isFinite(horas) || !Number.isFinite(minutos)) return
    const data = new Date(diaSelecionado)
    data.setHours(horas, minutos, 0, 0)
    onConfirm(toDateTimeLocalValue(data))
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button type="button" aria-label="Mês anterior" disabled={mesAnteriorBloqueado} onClick={() => setMesVisivel(new Date(mesVisivel.getFullYear(), mesVisivel.getMonth() - 1, 1))} className="h-7 w-7 rounded-md text-sm font-black text-slate-700 disabled:opacity-30">‹</button>
        <p className="text-xs font-black text-slate-950">{rotuloData(mesVisivel, { month: 'long', year: 'numeric' })}</p>
        <button type="button" aria-label="Próximo mês" onClick={() => setMesVisivel(new Date(mesVisivel.getFullYear(), mesVisivel.getMonth() + 1, 1))} className="h-7 w-7 rounded-md text-sm font-black text-slate-700">›</button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase text-slate-400">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((letra, indice) => <span key={`${letra}-${indice}`}>{letra}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {celulasDoMes(mesVisivel).map((dia, indice) => {
          if (!dia) return <span key={`vazio-${indice}`} />
          const passado = dia < hoje
          const selecionado = mesmoDia(dia, diaSelecionado)
          const ehHoje = mesmoDia(dia, hoje)
          return (
            <button
              key={toDateTimeLocalValue(dia).slice(0, 10)}
              type="button"
              disabled={passado}
              onClick={() => setDiaSelecionado(dia)}
              className={`h-8 rounded-md text-xs font-black ${selecionado ? 'bg-[#ff6b00] text-white' : ehHoje ? 'bg-white text-[#ff6b00] ring-1 ring-orange-400' : 'text-slate-800'} disabled:text-slate-300`}
            >
              {dia.getDate()}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] font-bold text-slate-700">{rotuloData(diaSelecionado, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div className="mt-1.5 grid grid-cols-4 gap-1">
        {HORARIOS_VISITA.map((hora) => (
          <button key={hora} type="button" onClick={() => confirmar(hora)} className="rounded-md bg-slate-950 py-2 text-[11px] font-black text-white">{hora.slice(0, 2)}h</button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1">
        <input type="time" value={horaLivre} onChange={(event) => setHoraLivre(event.target.value)} aria-label="Outro horário" className="h-9 min-w-0 flex-1 rounded-md border border-amber-200 bg-white px-2 text-xs font-bold text-slate-800" />
        <button type="button" disabled={!horaLivre} onClick={() => confirmar(horaLivre)} className="rounded-md bg-[#ff6b00] px-3 text-[11px] font-black text-white disabled:opacity-40">Marcar</button>
      </div>
    </div>
  )
}

function rotuloData(data: Date, opcoes: Intl.DateTimeFormatOptions) {
  const texto = data.toLocaleDateString('pt-BR', opcoes)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function inicioDoDia(data: Date) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate())
}

function mesmoDia(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function celulasDoMes(mes: Date) {
  const primeiro = new Date(mes.getFullYear(), mes.getMonth(), 1)
  const quantidade = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const celulas: Array<Date | null> = Array.from({ length: primeiro.getDay() }, () => null)
  for (let dia = 1; dia <= quantidade; dia += 1) celulas.push(new Date(mes.getFullYear(), mes.getMonth(), dia))
  return celulas
}

function toDateTimeLocalValue(date: Date) {
  const ano = date.getFullYear()
  const mes = String(date.getMonth() + 1).padStart(2, '0')
  const dia = String(date.getDate()).padStart(2, '0')
  const hora = String(date.getHours()).padStart(2, '0')
  const minuto = String(date.getMinutes()).padStart(2, '0')
  return `${ano}-${mes}-${dia}T${hora}:${minuto}`
}
