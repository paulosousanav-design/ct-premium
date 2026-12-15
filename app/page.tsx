'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { HomeHeader } from '@/components/home-header'

const categoriasVisuais = [
  { nome: 'Smart TV', solucao: 'Imagem, som e placa' },
  { nome: 'Ar Condicionado', solucao: 'Climatização e partida' },
  { nome: 'Refrigerador', solucao: 'Refrigeração e gelo' },
  { nome: 'Lavadora', solucao: 'Lavagem e drenagem' },
  { nome: 'Inversor Solar', solucao: 'Geração e alarme' },
  { nome: 'Informática', solucao: 'Partida e desempenho' },
  { nome: 'Outros serviços', solucao: 'Demais equipamentos' },
]

const rastroOs = [
  { status: 'Em triagem', detalhe: 'Origem registrada: fabricante.', estado: 'feito' },
  { status: 'Em atendimento', detalhe: 'Parceiro credenciado no local.', estado: 'feito' },
  { status: 'Aguardando aprovação', detalhe: 'Orçamento de peça e mão de obra na ordem.', estado: 'feito' },
  { status: 'Aguardando peça', detalhe: 'A peça segue no mesmo registro.', estado: 'agora' },
  { status: 'Finalizada', detalhe: 'Garantia e encerramento fecham a OS.', estado: 'depois' },
]

const marcasAtendidas = [
  { nome: 'LG', src: '/brand-lg-flat.svg' },
  { nome: 'Samsung', src: '/brand-samsung.svg' },
  { nome: 'Electrolux', src: '/brand-electrolux.svg' },
  { nome: 'Brastemp', src: '/brand-brastemp.svg', maior: true, chapa: true },
  { nome: 'Consul', src: '/brand-consul.svg' },
  { nome: 'Panasonic', src: '/brand-panasonic.svg' },
  { nome: 'Philco', src: '/brand-philco.png' },
  { nome: 'Midea', src: '/brand-midea.png', maior: true },
  { nome: 'Carrier', src: '/brand-carrier.svg', maior: true, chapa: true },
  { nome: 'AOC', src: '/brand-aoc.svg' },
  { nome: 'JVC', src: '/brand-jvc.svg' },
  { nome: 'AIWA', src: '/brand-aiwa.svg' },
  { nome: 'Philips', src: '/brand-philips.svg' },
]

const passos = [
  { numero: '1', titulo: 'Padrão único', texto: 'Qualquer cidade opera a mesma ordem de serviço.' },
  { numero: '2', titulo: 'Técnico credenciado', texto: 'O parceiro entra na rede antes de receber chamado.' },
  { numero: '3', titulo: 'Rastro da OS', texto: 'Andamento e orçamento ficam consultáveis na ordem.' },
  { numero: '4', titulo: 'Quem contrata', texto: 'Fabricante, seguradora e contrato acompanham o serviço.' },
]

export default function Home() {
  const [cookiesAceitos, setCookiesAceitos] = useState<boolean | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCookiesAceitos(window.localStorage.getItem('ct_cookies_aceitos') === 'SIM')
  }, [])

  function aceitarCookies() {
    window.localStorage.setItem('ct_cookies_aceitos', 'SIM')
    setCookiesAceitos(true)
  }

  return (
    <main className="home-page">
      <HomeHeader ativo="inicio" />

      <section className="home-shell hero-grid">
        <div className="hero-card">
          <div className="hero-orbit" />
          <div className="hero-image" />

          <div className="hero-copy">
            <p className="hero-kicker"><i />Expansão pelo Brasil</p>
            <h1 className="hero-title">
              Sua cidade pode <span>entrar</span> na rede
            </h1>
            <p>Técnicos parceiros se cadastram agora. O chamado do cliente abre conforme a rede chega na região.</p>

            <div className="check-list">
              <Check text="Chamados na sua cidade" />
              <Check text="Fabricantes, seguradoras e contratos" />
              <Check text="Cadastro rápido e sem custo" />
              <Check text="Acompanhamento da OS" />
            </div>

            <div className="hero-actions">
              <Link href="/cadastro-tecnico" className="primary-action">Quero me cadastrar</Link>
              <Link href="/consulta" className="secondary-action">Acompanhar OS</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="brand-band" aria-labelledby="marcas-atendidas">
        <div className="home-shell brand-band-copy">
          <span>ASSISTÊNCIA MULTIMARCAS</span>
          <h2 id="marcas-atendidas">Marcas que fazem parte do seu dia a dia</h2>
        </div>
        <div className="brand-marquee">
          <ul className="brand-marquee-track" aria-label="Marcas atendidas pelo Chame o Técnico">
            {[...marcasAtendidas, ...marcasAtendidas].map((marca, index) => {
              const copia = index >= marcasAtendidas.length
              return (
                <li key={`${marca.nome}-${index}`} className={'maior' in marca && marca.maior ? 'logo-maior' : undefined} aria-hidden={copia || undefined}>
                  <img
                    src={marca.src}
                    alt={copia ? '' : marca.nome}
                    className={[
                      marca.src.endsWith('.png') ? 'logo-fundo' : '',
                      'chapa' in marca && marca.chapa ? 'logo-chapa' : '',
                    ].filter(Boolean).join(' ') || undefined}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="home-shell expansao" aria-labelledby="expansao-rede">
        <div className="expansao-card">
          <div className="expansao-copy">
            <span className="expansao-kicker">Expansão pelo Brasil</span>
            <h2 id="expansao-rede">Sua região pode <span>entrar na rede</span></h2>
            <p>Cadastre-se como técnico parceiro e receba chamados na sua cidade.</p>
            <p className="expansao-origem">Chamados de fabricantes, seguradoras e contratos.</p>
            <ul className="expansao-ganhos">
              <li>
                <span className="expansao-ganho-icone"><IconeMao /></span>
                Seja um parceiro
              </li>
              <li>
                <span className="expansao-ganho-icone"><IconeFone /></span>
                Receba chamados
              </li>
              <li>
                <span className="expansao-ganho-icone"><IconeGrafico /></span>
                Aumente seus clientes
              </li>
            </ul>
          </div>
          <div className="expansao-mapa-wrap">
            <span className="expansao-orbita" aria-hidden="true" />
            <img src="/mapa-rede.svg" alt="" className="expansao-mapa" />
            <span className="expansao-pino">
              <span className="expansao-pino-miolo">
                <img src="/marca-ct-clara.png" alt="Chame o Técnico" />
              </span>
            </span>
          </div>
          <aside className="expansao-painel">
            <div className="expansao-painel-topo">
              <span className="expansao-painel-icone"><IconeTecnico /></span>
              <strong>Cadastre-se <span>agora</span></strong>
            </div>
            <p>Faça parte da nossa rede de técnicos parceiros.</p>
            <Link href="/cadastro-tecnico">Quero me cadastrar</Link>
            <small><IconeEscudo /> É rápido, fácil e sem custo</small>
          </aside>
        </div>
      </section>

      {cookiesAceitos === false && (
        <div className="cookie-banner">
          <p>Usamos cookies essenciais para melhorar sua navegacao e manter o funcionamento do portal.</p>
          <button type="button" onClick={aceitarCookies}>Aceitar</button>
        </div>
      )}

      {cookiesAceitos === true && (
        <button type="button" onClick={() => setCookiesAceitos(false)} className="cookie-reopen">
          Cookies
        </button>
      )}

      <section className="home-shell">
        <div className="solutions">
          <div className="solutions-head">
            <div>
              <span>Gestão da rede</span>
              <h2>Uma OS conduz cada atendimento</h2>
            </div>
            <p>O mesmo padrão em qualquer cidade. A ordem abaixo é um exemplo do rastro.</p>
          </div>
          <div className="os-exemplo">
            <div className="os-ficha">
              <p>Exemplo de ordem</p>
              <strong>CT · exemplo</strong>
              <span>Aguardando peça</span>
              <dl>
                <div>
                  <dt>Equipamento</dt>
                  <dd>Smart TV</dd>
                </div>
                <div>
                  <dt>Origem</dt>
                  <dd>Fabricante</dd>
                </div>
                <div>
                  <dt>Técnico</dt>
                  <dd>Parceiro credenciado</dd>
                </div>
                <div>
                  <dt>Orçamento</dt>
                  <dd>Peça e mão de obra</dd>
                </div>
              </dl>
            </div>
            <ol className="os-rastro">
              {rastroOs.map((item) => (
                <li key={item.status} data-estado={item.estado}>
                  <h3>{item.status}</h3>
                  <p>{item.detalhe}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <h2 className="section-title">O que a OS atende</h2>
        <p className="section-lead">Cada tipo segue a mesma ordem, em qualquer cidade.</p>
        <div className="categories">
          {categoriasVisuais.map((item) => (
            <div key={item.nome} className="category-card">
              <p>{item.nome}</p>
              <small>{item.solucao}</small>
            </div>
          ))}
        </div>

        <div className="steps-wrap">
          <div className="steps-title">
            <span>Plataforma</span>
            <h2>Como a rede opera</h2>
          </div>
          <div className="steps">
            {passos.map((passo) => (
              <div key={passo.numero} className="step-card">
                <span className="step-num">{passo.numero}</span>
                <h3>{passo.titulo}</h3>
                <p>{passo.texto}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="home-close">
          <div>
            <span className="close-kicker">Chamado do cliente</span>
            <h2>A abertura acompanha a rede</h2>
            <p>Enquanto novas cidades entram, o cadastro do técnico já está aberto.</p>
          </div>
          <Link href="/cadastro-tecnico">Quero me cadastrar</Link>
        </div>

        <footer className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-8 text-sm text-slate-600">
          <span>© 2026 Chame o Técnico</span>
          <nav aria-label="Informações do site" className="flex flex-wrap items-center gap-5 font-bold">
            <a href="https://www.instagram.com/chameotecnico/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-blue-700">
              <IconeInstagram />
              @chameotecnico
            </a>
            <Link href="/privacidade" className="hover:text-blue-700">Política de Privacidade</Link>
            <Link href="/termos" className="hover:text-blue-700">Termos de Serviço</Link>
          </nav>
        </footer>
      </section>
    </main>
  )
}

function IconeInstagram() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
    </svg>
  )
}

function IconeMao() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 13.5 6.2 11a1.4 1.4 0 0 0-2.2 1.7l3.2 4.6A4 4 0 0 0 10.6 19H16a3 3 0 0 0 3-3v-5.2a1.3 1.3 0 0 0-2.4-.7" />
      <path d="M8 13V7.2a1.2 1.2 0 0 1 2.4 0V12" />
      <path d="M10.4 12V6.2a1.2 1.2 0 0 1 2.4 0V12" />
      <path d="M12.8 12V7.4a1.2 1.2 0 1 1 2.4 0V12" />
    </svg>
  )
}

function IconeFone() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 4.5h2.2l1 3.2-1.8 1.1a12 12 0 0 0 5.8 5.8l1.1-1.8 3.2 1V16a2 2 0 0 1-2.2 2A14.5 14.5 0 0 1 6 6.7 2 2 0 0 1 8 4.5Z" />
    </svg>
  )
}

function IconeGrafico() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 19h16" />
      <path d="M7 16v-4" />
      <path d="M12 16V8" />
      <path d="M17 16V5" />
    </svg>
  )
}

function IconeTecnico() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="3.1" />
      <path d="M6.5 19.2a5.5 5.5 0 0 1 11 0" />
      <path d="M8 7.2 9.2 5h5.6L16 7.2" />
    </svg>
  )
}

function IconeEscudo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 19 6.2v5.4c0 4-2.8 6.8-7 8.4-4.2-1.6-7-4.4-7-8.4V6.2L12 3.5Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function Check({ text }: { text: string }) {
  return (
    <div className="check-item">
      <i>✓</i>
      <span>{text}</span>
    </div>
  )
}

