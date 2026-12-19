'use client'

import { useMemo, useState } from 'react'
import {
  buscarRoteiro,
  linhaBancada,
  listarRoteiros,
  marcaBancada,
  textoLeituraBancada,
} from '@/lib/bancada-diagnostico'

type BancadaDiagnosticoProps = {
  categoria?: string | null
  marca?: string | null
  mostrarIndisponivel?: boolean
  onRegistrar?: (leitura: string) => void
}

export function BancadaDiagnostico({
  categoria,
  marca,
  mostrarIndisponivel = false,
  onRegistrar,
}: BancadaDiagnosticoProps) {
  const linha = linhaBancada(categoria)
  const marcaOk = marcaBancada(marca)
  const [busca, setBusca] = useState('')
  const [codigo, setCodigo] = useState('')
  const [modo, setModo] = useState<'preencher' | 'leitura'>('preencher')
  const [respostas, setRespostas] = useState<Record<string, { feito: boolean; medicao: string }>>({})
  const [travaMarcada, setTravaMarcada] = useState<Record<string, boolean>>({})
  const [valorConversado, setValorConversado] = useState('')
  const [registrada, setRegistrada] = useState(false)

  const roteiros = useMemo(
    () => (linha && marcaOk ? listarRoteiros(marcaOk, linha) : []),
    [linha, marcaOk],
  )
  const visiveis = useMemo(() => {
    const termo = normalizar(busca)
    if (!termo) return roteiros
    return roteiros.filter((item) => normalizar(`${item.codigo} ${item.titulo}`).includes(termo))
  }, [busca, roteiros])
  const roteiro = linha && marcaOk ? buscarRoteiro(marcaOk, linha, codigo) : null

  if (!linha || !marcaOk) {
    if (!mostrarIndisponivel) return null

    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-700 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Bancada</p>
        <h2 className="mt-1 text-lg font-black text-slate-950">Esta ordem segue o atendimento atual</h2>
        <p className="mt-2 text-sm leading-6">
          A bancada abre em ar-condicionado, refrigerador e lava e seca das marcas LG e TCL.
          Televisor e as demais marcas continuam com diagnóstico livre.
        </p>
      </section>
    )
  }

  const tituloLinha = categoria?.trim() || linha
  const passosProntos = roteiro ? roteiro.passos.every((passo) => respostas[passo.id]?.feito) : false
  const travaPronta = roteiro ? roteiro.trava.every((item) => travaMarcada[item]) : false
  const podeRegistrar = Boolean(roteiro && passosProntos && travaPronta)

  function escolherCodigo(proximo: string) {
    setCodigo(proximo)
    setRespostas({})
    setTravaMarcada({})
    setRegistrada(false)
    setModo('preencher')
  }

  function registrar() {
    if (!roteiro || !podeRegistrar || !marcaOk) return
    const leitura = textoLeituraBancada({
      marca: marcaOk,
      linha: tituloLinha,
      codigo: roteiro.codigo,
      titulo: roteiro.titulo,
      passos: roteiro.passos.map((passo) => ({
        titulo: passo.titulo,
        medicao: respostas[passo.id]?.medicao ?? '',
        feito: Boolean(respostas[passo.id]?.feito),
        unidade: passo.unidade,
      })),
      trava: roteiro.trava.map((item) => ({ titulo: item, feito: Boolean(travaMarcada[item]) })),
      valorConversado,
    })
    onRegistrar?.(leitura)
    setRegistrada(true)
    setModo('leitura')
  }

  return (
    <section className="overflow-hidden rounded-2xl bg-[#041228] text-white shadow-sm">
      <div className="border-b border-white/10 px-4 py-4 sm:px-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#ff6b00]">Bancada</p>
        <h2 className="mt-1 text-xl font-black">{marcaOk} · {tituloLinha}</h2>
        <p className="mt-1 max-w-xl text-sm leading-6 text-slate-300">
          {roteiros.length} códigos desta linha. O sentido pode mudar conforme o modelo. A leitura fica na OS. O preço continua com o administrativo.
        </p>
        <div className="mt-4 grid grid-cols-2 rounded-xl bg-white/5 p-1 text-sm font-bold">
          <button
            type="button"
            onClick={() => setModo('preencher')}
            className={`rounded-lg px-3 py-2 ${modo === 'preencher' ? 'bg-[#ff6b00] text-white' : 'text-slate-300'}`}
          >
            Preencher
          </button>
          <button
            type="button"
            onClick={() => setModo('leitura')}
            className={`rounded-lg px-3 py-2 ${modo === 'leitura' ? 'bg-white text-[#041228]' : 'text-slate-300'}`}
          >
            Leitura
          </button>
        </div>
      </div>

      {modo === 'preencher' ? (
        <div className="space-y-4 px-4 py-4 sm:px-5">
          <label className="block text-sm font-semibold text-slate-200">
            Código ou sintoma
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Ex.: CH05"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#071a33] px-4 py-3 text-base text-white outline-none placeholder:text-slate-500"
            />
          </label>

          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {visiveis.map((item) => {
              const ativo = item.codigo === roteiro?.codigo
              return (
                <button
                  key={item.codigo}
                  type="button"
                  onClick={() => escolherCodigo(item.codigo)}
                  className={`rounded-xl border px-3 py-3 text-left ${ativo ? 'border-[#ff6b00] bg-[#ff6b00]/15' : 'border-white/10 bg-white/5'}`}
                >
                  <span className="block text-sm font-black">{item.codigo}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-300">{item.titulo}</span>
                </button>
              )
            })}
          </div>
          {visiveis.length === 0 && (
            <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-slate-300">Nenhum código com esse texto nesta linha.</p>
          )}

          {roteiro && (
            <div className="space-y-3">
              <h3 className="text-sm font-black text-white">{roteiro.codigo} · {roteiro.titulo}</h3>
              {roteiro.passos.map((passo, index) => {
                const resposta = respostas[passo.id] ?? { feito: false, medicao: '' }
                return (
                  <article key={passo.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={resposta.feito}
                        aria-label={`Conferir ${passo.titulo}`}
                        onClick={() => setRespostas((atual) => ({
                          ...atual,
                          [passo.id]: { ...resposta, feito: !resposta.feito },
                        }))}
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black ${resposta.feito ? 'bg-[#ff6b00] text-white' : 'bg-[#071a33] text-slate-500'}`}
                      >
                        {resposta.feito ? '✓' : index + 1}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{passo.titulo}</p>
                        <p className="text-xs leading-5 text-slate-400">{passo.onde}</p>
                        <p className="mt-1 text-xs font-bold text-[#ffb27a]">Esperado: {passo.esperado}</p>
                        <input
                          value={resposta.medicao}
                          onChange={(event) => setRespostas((atual) => ({
                            ...atual,
                            [passo.id]: { feito: true, medicao: event.target.value },
                          }))}
                          placeholder={passo.unidade ? `Anotar em ${passo.unidade}` : 'Anotar a medição'}
                          className="mt-2 w-full rounded-lg border border-white/10 bg-[#071a33] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                  </article>
                )
              })}

              <div className="rounded-xl border border-[#ff6b00]/40 bg-[#ff6b00]/10 p-3">
                <p className="text-sm font-black">Trava de fechamento</p>
                <p className="mt-1 text-xs leading-5 text-slate-300">Marque antes de fechar o equipamento.</p>
                <div className="mt-3 space-y-2">
                  {roteiro.trava.map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="checkbox"
                      aria-checked={Boolean(travaMarcada[item])}
                      onClick={() => setTravaMarcada((atual) => ({ ...atual, [item]: !atual[item] }))}
                      className="flex w-full items-center gap-3 rounded-lg bg-[#041228] px-3 py-3 text-left text-sm font-semibold"
                    >
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black ${travaMarcada[item] ? 'bg-emerald-500 text-white' : 'bg-white/10 text-transparent'}`}>✓</span>
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-sm font-semibold text-slate-200">
                Valor para o administrativo
                <input
                  value={valorConversado}
                  onChange={(event) => setValorConversado(event.target.value)}
                  inputMode="decimal"
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#071a33] px-4 py-3 text-base text-white outline-none placeholder:text-slate-500"
                />
                <span className="mt-1 block text-xs font-medium leading-5 text-slate-400">
                  O técnico informa este valor ao administrativo. O orçamento ao cliente sai pelo administrativo. Não entra na conta nem na mão de obra.
                </span>
              </label>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 px-4 py-4 sm:px-5">
          {roteiro ? (
            <>
              <p className="text-sm font-black">{roteiro.codigo} · {roteiro.titulo}</p>
              <ul className="space-y-2">
                {roteiro.passos.filter((passo) => respostas[passo.id]?.feito).map((passo) => {
                  const medicao = respostas[passo.id]?.medicao.trim()
                  return (
                    <li key={passo.id} className="rounded-xl bg-white px-4 py-3 text-[#041228]">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{passo.titulo}</p>
                      <p className="mt-1 text-base font-black">
                        {medicao ? `${medicao}${passo.unidade ? ` ${passo.unidade}` : ''}` : 'Conferido'}
                      </p>
                    </li>
                  )
                })}
                {roteiro.trava.filter((item) => travaMarcada[item]).map((item) => (
                  <li key={item} className="rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold">{item}</li>
                ))}
              </ul>
              {roteiro.passos.every((passo) => !respostas[passo.id]?.feito) && (
                <p className="text-sm text-slate-300">Nenhuma medição marcada ainda.</p>
              )}
              {valorConversado.trim() && (
                <p className="text-xs leading-5 text-slate-400">O valor para o administrativo fica só no registro interno da OS.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-300">Escolha um código para ver a leitura.</p>
          )}
        </div>
      )}

      <div className="border-t border-white/10 px-4 py-4 sm:px-5">
        <button
          type="button"
          onClick={registrar}
          disabled={!podeRegistrar}
          className="w-full rounded-xl bg-[#ff6b00] px-4 py-4 text-base font-black text-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
        >
          Registrar leitura na OS
        </button>
        <p className="mt-2 text-center text-xs leading-5 text-slate-400">
          {registrada
            ? 'Leitura colocada no diagnóstico. Salve o rascunho para gravar.'
            : 'A trava precisa estar marcada para registrar.'}
        </p>
      </div>
    </section>
  )
}

function normalizar(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}
