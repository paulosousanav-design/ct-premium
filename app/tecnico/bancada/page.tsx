'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { BancadaDiagnostico } from '@/components/bancada-diagnostico'
import { aplicarLeituraNoDiagnostico } from '@/lib/bancada-diagnostico'

const amostras = [
  { id: 'lg-ar', categoria: 'Ar-condicionado', marca: 'LG' },
  { id: 'tcl-ar', categoria: 'Ar-condicionado', marca: 'TCL' },
  { id: 'lg-geladeira', categoria: 'Geladeira', marca: 'LG' },
  { id: 'tcl-geladeira', categoria: 'Geladeira', marca: 'TCL' },
  { id: 'lg-lava', categoria: 'Lava e seca', marca: 'LG' },
  { id: 'tcl-lava', categoria: 'Lava e seca', marca: 'TCL' },
  { id: 'tv', categoria: 'Televisor', marca: 'LG' },
  { id: 'samsung', categoria: 'Ar-condicionado', marca: 'Samsung' },
]

export default function BancadaTecnicoPage() {
  const [tecnicoId, setTecnicoId] = useState('')
  const [liberado, setLiberado] = useState(false)
  const [amostraId, setAmostraId] = useState(amostras[0].id)
  const [diagnostico, setDiagnostico] = useState('')
  const amostra = amostras.find((item) => item.id === amostraId) ?? amostras[0]
  const painel = tecnicoId ? `/tecnico/painel?tecnico=${encodeURIComponent(tecnicoId)}` : '/tecnico/painel'

  useEffect(() => {
    const host = window.location.hostname
    const id = new URLSearchParams(window.location.search).get('tecnico') ?? ''
    setTecnicoId(id)
    if (id || host === 'localhost' || host === '127.0.0.1') {
      setLiberado(true)
      return
    }

    void fetch('/api/tecnico/login').then((response) => {
      if (response.status === 401) {
        window.location.href = '/tecnico/login'
        return
      }
      setLiberado(true)
    })
  }, [])

  return (
    <main className="tecnico-page px-3 py-3 sm:px-4 sm:py-5">
      <div className="mx-auto max-w-lg space-y-4">
        <header className="tecnico-header overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <Image src="/logo-header.png" alt="Chame o Técnico" width={644} height={174} className="h-auto w-[148px]" />
              <div className="text-white">
                <p className="text-sm font-black">Bancada</p>
                <p className="text-[10px] font-semibold text-sky-100">Prévia no portal do técnico</p>
              </div>
            </div>
            <Link href={painel} className="rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white">
              Painel
            </Link>
          </div>
        </header>

        {!liberado && <p className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-600">Carregando...</p>}

        {liberado && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {amostras.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAmostraId(item.id)
                    setDiagnostico('')
                  }}
                  className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold ${item.id === amostra.id ? 'bg-[#ff6b00] text-white' : 'bg-white text-slate-600'}`}
                >
                  {item.marca} · {item.categoria}
                </button>
              ))}
            </div>

            <BancadaDiagnostico
              key={amostra.id}
              categoria={amostra.categoria}
              marca={amostra.marca}
              mostrarIndisponivel
              onRegistrar={(leitura) => {
                setDiagnostico((atual) => aplicarLeituraNoDiagnostico(atual, leitura))
              }}
            />

            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="text-sm font-black text-slate-950">Assim fica no diagnóstico da OS</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {diagnostico || 'A leitura aparece aqui quando a trava estiver marcada.'}
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
