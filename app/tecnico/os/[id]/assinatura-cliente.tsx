'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'

type Props = {
  osId: number
  tecnicoId: string
  url?: string | null
  em?: string | null
  onSalva: (url: string, em: string) => void
}

export function AssinaturaCliente({ osId, tecnicoId, url, em, onSalva }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const tracando = useRef(false)
  const desenhou = useRef(false)
  const ultimo = useRef({ x: 0, y: 0 })
  const [aberto, setAberto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!aberto) return
    const quadro = window.requestAnimationFrame(() => prepararTela(tela.current))
    return () => window.cancelAnimationFrame(quadro)
  }, [aberto])

  function ponto(event: PointerEvent<HTMLCanvasElement>) {
    const caixa = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - caixa.left, y: event.clientY - caixa.top }
  }

  function iniciar(event: PointerEvent<HTMLCanvasElement>) {
    const ctx = event.currentTarget.getContext('2d')
    if (!ctx) return
    tracando.current = true
    desenhou.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    const atual = ponto(event)
    ultimo.current = atual
    ctx.beginPath()
    ctx.arc(atual.x, atual.y, 1.1, 0, Math.PI * 2)
    ctx.fill()
  }

  function mover(event: PointerEvent<HTMLCanvasElement>) {
    if (!tracando.current) return
    const ctx = event.currentTarget.getContext('2d')
    if (!ctx) return
    const atual = ponto(event)
    ctx.beginPath()
    ctx.moveTo(ultimo.current.x, ultimo.current.y)
    ctx.lineTo(atual.x, atual.y)
    ctx.stroke()
    ultimo.current = atual
  }

  function soltar() {
    tracando.current = false
  }

  function limpar() {
    desenhou.current = false
    prepararTela(tela.current)
  }

  async function confirmar() {
    const canvas = tela.current
    if (!canvas || !desenhou.current) {
      setErro('Peça para o cliente assinar no quadro antes de confirmar.')
      return
    }
    setSalvando(true)
    setErro('')
    try {
      const response = await fetch('/api/tecnico/os/assinatura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ osId, tecnicoId, imagem: canvas.toDataURL('image/png') }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Não foi possível salvar a assinatura.')
      onSalva(String(payload.url), String(payload.assinadaEm))
      setAberto(false)
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar a assinatura.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-slate-900">Assinatura do cliente</h3>
      <p className="mt-1 text-xs text-slate-500">O cliente assina aqui com o dedo. A folha impressa continua com o espaço em branco.</p>

      {url && !aberto && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Assinatura do cliente" className="h-24 w-full rounded-lg border border-slate-200 bg-white object-contain" />
          {em && <p className="mt-2 text-xs font-semibold text-slate-500">Assinado em {new Date(em).toLocaleString('pt-BR')}</p>}
        </div>
      )}

      {!aberto && (
        <button type="button" onClick={() => { setErro(''); setAberto(true) }} className="mt-3 rounded-lg bg-slate-950 px-4 py-2 text-sm font-bold text-white">
          {url ? 'Assinar de novo' : 'Cliente assinar'}
        </button>
      )}

      {aberto && (
        <div className="mt-3">
          <canvas
            ref={tela}
            onPointerDown={iniciar}
            onPointerMove={mover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className="h-40 w-full touch-none rounded-lg border border-slate-300 bg-white"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={limpar} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">Limpar</button>
            <button type="button" onClick={() => setAberto(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">Cancelar</button>
            <button type="button" onClick={() => void confirmar()} disabled={salvando} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
              {salvando ? 'Salvando...' : 'Confirmar assinatura'}
            </button>
          </div>
        </div>
      )}

      {erro && <p className="mt-3 text-sm font-semibold text-red-700">{erro}</p>}
    </div>
  )
}

function prepararTela(canvas: HTMLCanvasElement | null) {
  if (!canvas) return
  const largura = canvas.clientWidth
  const altura = canvas.clientHeight
  if (!largura || !altura) return
  const escala = window.devicePixelRatio || 1
  canvas.width = Math.floor(largura * escala)
  canvas.height = Math.floor(altura * escala)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(escala, 0, 0, escala, 0, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, largura, altura)
  ctx.fillStyle = '#0f172a'
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}
