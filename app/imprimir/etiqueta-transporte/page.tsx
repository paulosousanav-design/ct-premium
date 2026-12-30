'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { adminFetch } from '@/lib/admin-fetch'
import {
  camposFaltandoEtiquetaTransporte,
  enderecoTecnicoEtiqueta,
  type DadosEtiquetaTransporte,
} from '@/lib/etiqueta-transporte'

export default function ImprimirEtiquetaTransportePage() {
  const [dados, setDados] = useState<DadosEtiquetaTransporte | null>(null)
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const osId = Number(new URLSearchParams(window.location.search).get('osId'))
    if (!osId) {
      setErro('Informe a OS para gerar a etiqueta de transporte.')
      setCarregando(false)
      return
    }

    void carregar(osId)
  }, [])

  async function carregar(osId: number) {
    setCarregando(true)
    setErro('')
    try {
      const response = await adminFetch(`/api/admin/etiqueta-transporte?osId=${osId}`)
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.error ?? 'Não foi possível montar a etiqueta de transporte.')
      }

      const etiqueta = payload?.data as DadosEtiquetaTransporte | undefined
      if (!etiqueta?.tecnico) {
        throw new Error('A OS não trouxe os dados do técnico parceiro.')
      }

      const faltando = camposFaltandoEtiquetaTransporte(etiqueta.tecnico)
      if (faltando.length > 0) {
        throw new Error(`Complete o cadastro do técnico antes de imprimir: ${faltando.join(', ')}.`)
      }

      setDados(etiqueta)
      try {
        const consultaUrl = new URL('/consulta', window.location.origin)
        consultaUrl.searchParams.set('os', etiqueta.numeroOs)
        setQrCodeUrl(await QRCode.toDataURL(consultaUrl.toString(), { errorCorrectionLevel: 'M', margin: 1, width: 280 }))
      } catch {
        setQrCodeUrl('')
      }
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível montar a etiqueta de transporte.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-950 print:bg-white print:p-0">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          .nao-imprimir { display: none !important; }
        }
      `}</style>

      <div className="nao-imprimir mx-auto mb-4 flex max-w-xl flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-[#0a63b8]">Chame o Técnico</p>
          <h1 className="text-xl font-black">Etiqueta de transporte</h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!dados}
          className="rounded-lg bg-[#ff6b00] px-4 py-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Imprimir etiqueta
        </button>
      </div>

      {carregando ? (
        <p className="mx-auto max-w-xl rounded-2xl bg-white p-5 text-sm font-semibold text-slate-600 shadow-sm">
          Gerando etiqueta de transporte...
        </p>
      ) : null}

      {erro ? (
        <p className="nao-imprimir mx-auto max-w-xl rounded-2xl bg-red-50 p-5 text-sm font-semibold text-red-700">
          {erro}
        </p>
      ) : null}

      {dados ? (
        <article className="mx-auto w-full max-w-[380px] border-2 border-slate-950 bg-white p-4 print:mx-0 print:max-w-none print:w-[100mm]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-950 pb-3">
            <img src="/logo-chame-o-tecnico.png" alt="Chame o Técnico" className="h-10 w-auto" />
            <div className="text-right">
              <p className="text-sm font-black">Etiqueta de transporte</p>
              <p className="text-[11px] font-bold text-slate-600">Colar na encomenda de despacho</p>
            </div>
          </div>

          <p className="mt-3 text-2xl font-black tracking-wide">OS {dados.numeroOs}</p>

          <section className="mt-3 border border-slate-300 p-3">
            <p className="text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">Destinatário · técnico parceiro</p>
            <p className="mt-1 text-lg font-black">{dados.tecnico.nome}</p>
            <p className="text-sm font-bold leading-snug">{enderecoTecnicoEtiqueta(dados.tecnico)}</p>
            <p className="text-sm font-bold">WhatsApp {dados.tecnico.whatsapp || '-'}</p>
          </section>

          <section className="mt-3 border border-slate-300 p-3">
            <p className="text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">Remetente</p>
            <p className="mt-1 text-sm font-black">Chame o Técnico</p>
            <p className="text-sm font-bold">www.chameotecnico.com.br</p>
          </section>

          <div className="mt-3 grid grid-cols-[1fr_88px] items-end gap-3">
            <section className="border border-slate-300 p-3">
              <p className="text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">Conteúdo</p>
              <p className="mt-1 text-sm font-bold">{dados.equipamento}</p>
              <p className="text-sm font-bold">Série {dados.numeroSerie || 'Não informado'}</p>
              <p className="text-sm font-bold">Cliente {dados.cliente}</p>
            </section>
            {qrCodeUrl ? (
              <div className="text-center">
                <img src={qrCodeUrl} alt="QR Code da OS" className="mx-auto h-[88px] w-[88px]" />
                <p className="mt-1 text-[10px] font-black">Consultar OS</p>
              </div>
            ) : null}
          </div>

          <p className="mt-3 text-center text-[11px] font-bold">Uso interno da operação Chame o Técnico</p>
        </article>
      ) : null}
    </main>
  )
}
