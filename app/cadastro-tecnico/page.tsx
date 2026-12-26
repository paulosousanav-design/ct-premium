'use client'

import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react'
import { HomeHeader } from '@/components/home-header'
import { ESTADOS_BRASIL, formatarDataCadastro } from '@/lib/estados-brasil'

const CAMPO_ARMADILHA = 'empresa_site'

type FormState = {
  nome: string
  empresa: string
  cpfCnpj: string
  chavePix: string
  whatsapp: string
  email: string
  cep: string
  logradouro: string
  numero: string
  referencia: string
  bairro: string
  cidade: string
  estado: string
  especialidades: string[]
  experiencia: string
  aceiteLgpd: boolean
  aceitePrestador: boolean
}

const especialidadesDisponiveis = [
  'Ar-condicionado',
  'Refrigerador',
  'Lava e seca',
  'Televisor',
  'Cooktop',
  'Forno',
  'Micro-ondas',
  'Adega',
  'Informática',
  'Outros',
]

const formInicial: FormState = {
  nome: '',
  empresa: '',
  cpfCnpj: '',
  chavePix: '',
  whatsapp: '',
  email: '',
  cep: '',
  logradouro: '',
  numero: '',
  referencia: '',
  bairro: '',
  cidade: '',
  estado: '',
  especialidades: [],
  experiencia: '',
  aceiteLgpd: false,
  aceitePrestador: false,
}

export default function CadastroTecnicoPage() {
  const [form, setForm] = useState<FormState>(formInicial)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [buscandoCep, setBuscandoCep] = useState(false)
  const [desafio, setDesafio] = useState('')
  const [armadilha, setArmadilha] = useState('')
  const [desafioPronto, setDesafioPronto] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('sucesso') !== '1') return

    const quando = formatarDataCadastro(params.get('em') || new Date().toISOString())
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMensagem(`Cadastro recebido em ${quando}. Nossa equipe vai analisar e entrar em contato pelo WhatsApp.`)
  }, [])

  useEffect(() => {
    void fetch('/api/tecnicos/autocadastro', { cache: 'no-store' })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as { desafio?: string } | null
        if (response.ok && data?.desafio) {
          setDesafio(data.desafio)
          window.setTimeout(() => setDesafioPronto(true), 4000)
        }
      })
      .catch(() => undefined)
  }, [])

  const buscarCep = useCallback(async (cep: string) => {
    setBuscandoCep(true)
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const data = await response.json()
      if (data?.erro) return

      setForm((prev) => ({
        ...prev,
        logradouro: data.logradouro ?? prev.logradouro,
        bairro: data.bairro ?? prev.bairro,
        cidade: data.localidade ?? prev.cidade,
        estado: data.uf ?? prev.estado,
      }))
    } finally {
      setBuscandoCep(false)
    }
  }, [])

  useEffect(() => {
    const cepLimpo = form.cep.replace(/\D/g, '')
    if (cepLimpo.length !== 8) return

    const timer = window.setTimeout(() => {
      void buscarCep(cepLimpo)
    }, 350)

    return () => window.clearTimeout(timer)
  }, [buscarCep, form.cep])

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const target = event.currentTarget
    const { name, value } = target

    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      setForm((prev) => ({ ...prev, [name]: target.checked }))
      return
    }

    if (name === 'cpfCnpj') {
      setForm((prev) => ({ ...prev, cpfCnpj: formatarCpfCnpj(value) }))
      return
    }

    if (name === 'whatsapp') {
      setForm((prev) => ({ ...prev, whatsapp: formatarTelefone(value) }))
      return
    }

    if (name === 'cep') {
      setForm((prev) => ({ ...prev, cep: formatarCEP(value) }))
      return
    }

    if (name === 'estado') {
      setForm((prev) => ({ ...prev, estado: value.toUpperCase().slice(0, 2) }))
      return
    }

    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function alternarEspecialidade(especialidade: string) {
    setForm((prev) => {
      const jaSelecionada = prev.especialidades.includes(especialidade)

      return {
        ...prev,
        especialidades: jaSelecionada
          ? prev.especialidades.filter((item) => item !== especialidade)
          : [...prev.especialidades, especialidade],
      }
    })
  }

  async function enviarCadastro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    setMensagem('')

    if (!form.nome.trim() || !form.whatsapp.trim()) {
      setErro('Informe seu nome e WhatsApp para enviar o cadastro.')
      return
    }

    if (form.especialidades.length === 0) {
      setErro('Selecione pelo menos um tipo de aparelho atendido.')
      return
    }

    if (!form.aceiteLgpd) {
      setErro('Confirme a autorização de uso dos dados para enviar o cadastro.')
      return
    }

    if (!form.aceitePrestador) {
      setErro('Confirme o aceite de prestador de serviço terceirizado para enviar o cadastro.')
      return
    }

    if (!desafio || !desafioPronto) {
      setErro('Aguarde um instante e envie o cadastro novamente.')
      return
    }

    setEnviando(true)
    try {
      const response = await fetch('/api/tecnicos/autocadastro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, desafio, [CAMPO_ARMADILHA]: armadilha }),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? 'Não foi possível enviar seu cadastro.')

      const avisos = Array.isArray(data?.avisos) ? data.avisos.join(' ') : ''
      const quando = formatarDataCadastro(typeof data?.cadastradoEm === 'string' ? data.cadastradoEm : new Date().toISOString())
      setMensagem(
        [
          `Cadastro recebido em ${quando}. Nossa equipe vai analisar e entrar em contato pelo WhatsApp.`,
          avisos,
        ]
          .filter(Boolean)
          .join(' ')
      )
      setForm(formInicial)
      setArmadilha('')
      const novoDesafio = await fetch('/api/tecnicos/autocadastro', { cache: 'no-store' })
        .then(async (response) => {
          const data = (await response.json().catch(() => null)) as { desafio?: string } | null
          return response.ok ? data?.desafio ?? '' : ''
        })
        .catch(() => '')
      setDesafio(novoDesafio)
      setDesafioPronto(false)
      if (novoDesafio) window.setTimeout(() => setDesafioPronto(true), 4000)
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao enviar cadastro.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="home-page">
      <HomeHeader ativo="parceiro" />
      <div className="home-shell cadastro">
        <form onSubmit={enviarCadastro} action="/api/tecnicos/autocadastro" method="post" className="cadastro-card">
          <div className="cadastro-topo">
            <div>
              <span>Seja parceiro</span>
              <h1>Cadastro de técnico parceiro</h1>
              <p>Preencha seus dados para receber chamados na sua cidade.</p>
            </div>
            <p className="cadastro-nota">A equipe analisa e retorna pelo WhatsApp.</p>
          </div>
          {erro && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</div>}
          {mensagem && <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{mensagem}</div>}
          <input type="hidden" name="desafio" value={desafio} />
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Site da empresa
              <input
                type="text"
                name={CAMPO_ARMADILHA}
                value={armadilha}
                onChange={(event) => setArmadilha(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          <section className="space-y-3">
            <SectionTitle title="Identificação" />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <Input label="Nome do técnico *" name="nome" value={form.nome} onChange={handleChange} required />
              <Input label="Empresa" name="empresa" value={form.empresa} onChange={handleChange} placeholder="Opcional" />
              <Input label="CPF/CNPJ" name="cpfCnpj" value={form.cpfCnpj} onChange={handleChange} maxLength={18} inputMode="numeric" />
              <Input label="Chave PIX" name="chavePix" value={form.chavePix} onChange={handleChange} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" />
              <Input label="WhatsApp *" name="whatsapp" value={form.whatsapp} onChange={handleChange} maxLength={15} inputMode="numeric" required />
              <Input label="E-mail" name="email" value={form.email} onChange={handleChange} />
            </div>
          </section>

          <section className="mt-5 space-y-3">
            <SectionTitle title="Endereço base" />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Input label={buscandoCep ? 'CEP buscando...' : 'CEP'} name="cep" value={form.cep} onChange={handleChange} maxLength={9} inputMode="numeric" />
              <Input label="Logradouro" name="logradouro" value={form.logradouro} onChange={handleChange} wide />
              <Input label="Número" name="numero" value={form.numero} onChange={handleChange} />
              <Input label="Referência" name="referencia" value={form.referencia} onChange={handleChange} wide />
              <Input label="Bairro" name="bairro" value={form.bairro} onChange={handleChange} />
              <Input label="Cidade base" name="cidade" value={form.cidade} onChange={handleChange} />
              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase text-slate-600">Estado</span>
                <select
                  name="estado"
                  value={form.estado}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff6b00]"
                >
                  <option value="">Selecione</option>
                  {ESTADOS_BRASIL.map((item) => (
                    <option key={item.uf} value={item.uf}>{item.uf} · {item.nome}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="mt-5 space-y-3">
            <SectionTitle title="Experiência e atendimento" />
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {especialidadesDisponiveis.map((especialidade) => {
                const checked = form.especialidades.includes(especialidade)

                return (
                  <label
                    key={especialidade}
                    className={`tecnico-specialty flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-center text-sm font-bold transition ${
                      checked
                        ? 'border-[#ff6b00] bg-[#ff6b00] text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#ffb07a] hover:bg-[#fff4eb]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="especialidades"
                      value={especialidade}
                      checked={checked}
                      onChange={() => alternarEspecialidade(especialidade)}
                      className="sr-only"
                    />
                    <span>{especialidade}</span>
                  </label>
                )
              })}
            </div>
            <textarea
              name="experiencia"
              value={form.experiencia}
              onChange={handleChange}
              rows={3}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff6b00]"
              placeholder="Conte quais equipamentos atende, regiões, disponibilidade e observações importantes..."
            />
          </section>

          <label className="mt-5 flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600">
            <input
              type="checkbox"
              name="aceiteLgpd"
              value="SIM"
              checked={form.aceiteLgpd}
              onChange={handleChange}
              required
              className="mt-1 h-4 w-4 accent-[#ff6b00]"
            />
            <span>Autorizo o uso dos meus dados para análise do cadastro, contato pelo WhatsApp e gestão de parceria, conforme a LGPD.</span>
          </label>

          <label className="mt-3 flex items-start gap-3 rounded-lg border border-orange-100 bg-orange-50 px-4 py-3 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              name="aceitePrestador"
              value="SIM"
              checked={form.aceitePrestador}
              onChange={handleChange}
              required
              className="mt-1 h-4 w-4 accent-[#ff6b00]"
            />
            <span>
              Declaro ciência de que este cadastro é para atuação como prestador de serviço parceiro/terceirizado, sem gerar vínculo empregatício automático com a plataforma Chame o Técnico, ficando sujeito à análise e aprovação da equipe.
            </span>
          </label>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={enviando}
              className="cadastro-enviar"
            >
              {enviando ? 'Enviando...' : 'Enviar cadastro'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="text-base font-bold text-slate-900">{title}</h2>
}

function Input({
  label,
  name,
  value,
  onChange,
  maxLength,
  inputMode,
  required = false,
  placeholder,
  wide = false,
}: {
  label: string
  name: string
  value: string
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
  maxLength?: number
  inputMode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search'
  required?: boolean
  placeholder?: string
  wide?: boolean
}) {
  return (
    <div className={wide ? 'xl:col-span-2' : ''}>
      <label className="mb-1 block text-xs font-bold uppercase text-slate-600">{label}</label>
      <input
        type="text"
        name={name}
        value={value}
        onChange={onChange}
        maxLength={maxLength}
        inputMode={inputMode}
        required={required}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#ff6b00]"
      />
    </div>
  )
}

function formatarCEP(valor: string) {
  const apenasNumeros = valor.replace(/\D/g, '').slice(0, 8)
  if (apenasNumeros.length <= 5) return apenasNumeros
  return `${apenasNumeros.slice(0, 5)}-${apenasNumeros.slice(5)}`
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

function formatarCpfCnpj(valor: string) {
  const numeros = valor.replace(/\D/g, '').slice(0, 14)
  if (numeros.length <= 11) {
    return numeros
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }
  return numeros
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}
