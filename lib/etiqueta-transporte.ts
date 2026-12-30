export type TecnicoEtiquetaTransporte = {
  nome: string
  whatsapp: string
  cep: string
  logradouro: string
  numero: string
  bairro: string
  cidade: string
  estado: string
}

export type DadosEtiquetaTransporte = {
  numeroOs: string
  cliente: string
  equipamento: string
  numeroSerie: string
  tecnico: TecnicoEtiquetaTransporte
}

const CAMPOS_OBRIGATORIOS: Array<{ chave: keyof TecnicoEtiquetaTransporte; rotulo: string }> = [
  { chave: 'nome', rotulo: 'nome' },
  { chave: 'logradouro', rotulo: 'endereço' },
  { chave: 'cidade', rotulo: 'cidade' },
  { chave: 'estado', rotulo: 'UF' },
  { chave: 'cep', rotulo: 'CEP' },
]

export function nomeTecnicoEtiqueta(tecnico: {
  responsavel?: string | null
  nome_fantasia?: string | null
  razao_social?: string | null
}) {
  return String(tecnico.responsavel || tecnico.nome_fantasia || tecnico.razao_social || '').trim()
}

export function montarTecnicoEtiqueta(tecnico: {
  responsavel?: string | null
  nome_fantasia?: string | null
  razao_social?: string | null
  whatsapp?: string | null
  cep?: string | null
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  cidade?: string | null
  estado?: string | null
}): TecnicoEtiquetaTransporte {
  return {
    nome: nomeTecnicoEtiqueta(tecnico),
    whatsapp: String(tecnico.whatsapp ?? '').trim(),
    cep: String(tecnico.cep ?? '').trim(),
    logradouro: String(tecnico.logradouro ?? '').trim(),
    numero: String(tecnico.numero ?? '').trim(),
    bairro: String(tecnico.bairro ?? '').trim(),
    cidade: String(tecnico.cidade ?? '').trim(),
    estado: String(tecnico.estado ?? '').trim().toUpperCase(),
  }
}

export function camposFaltandoEtiquetaTransporte(tecnico: TecnicoEtiquetaTransporte) {
  return CAMPOS_OBRIGATORIOS
    .filter((campo) => !String(tecnico[campo.chave] ?? '').trim())
    .map((campo) => campo.rotulo)
}

export function enderecoTecnicoEtiqueta(tecnico: TecnicoEtiquetaTransporte) {
  const linha1 = [tecnico.logradouro, tecnico.numero].filter(Boolean).join(', ')
  const linha2 = [tecnico.bairro, tecnico.cidade, tecnico.estado].filter(Boolean).join(' / ')
  return [linha1, linha2, tecnico.cep ? `CEP ${tecnico.cep}` : ''].filter(Boolean).join(' - ')
}

export function htmlEtiquetaTransporte(
  dados: DadosEtiquetaTransporte,
  opcoes: { logoUrl: string; qrCodeUrl?: string }
) {
  const numeroOs = escapeHtml(dados.numeroOs)
  const cliente = escapeHtml(dados.cliente || '-')
  const equipamento = escapeHtml(dados.equipamento || '-')
  const numeroSerie = escapeHtml(dados.numeroSerie || 'Não informado')
  const nome = escapeHtml(dados.tecnico.nome || '-')
  const whatsapp = escapeHtml(dados.tecnico.whatsapp || '-')
  const endereco = escapeHtml(enderecoTecnicoEtiqueta(dados.tecnico) || '-')
  const logoUrl = escapeHtml(opcoes.logoUrl)
  const qrCodeUrl = opcoes.qrCodeUrl ? escapeHtml(opcoes.qrCodeUrl) : ''

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Etiqueta de transporte ${numeroOs}</title>
    <style>
      @page { size: 100mm 150mm; margin: 4mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; background: #fff; }
      body { font-family: Arial, sans-serif; color: #0f172a; }
      .etiqueta { width: 92mm; min-height: 142mm; border: 0.5mm solid #0f172a; padding: 4mm; }
      .topo { display: flex; align-items: center; justify-content: space-between; gap: 3mm; border-bottom: 0.4mm solid #0f172a; padding-bottom: 2.5mm; }
      .logo { height: 10mm; width: auto; }
      .tipo { text-align: right; }
      .tipo strong { display: block; font-size: 11pt; }
      .tipo span { display: block; margin-top: 1mm; font-size: 8pt; font-weight: 700; color: #334155; }
      .os { margin-top: 3mm; font-size: 16pt; font-weight: 900; letter-spacing: 0.04em; }
      .bloco { margin-top: 3mm; border: 0.3mm solid #cbd5e1; padding: 2.5mm; }
      .bloco h2 { margin: 0 0 1.5mm; font-size: 7.5pt; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; }
      .bloco p { margin: 0; font-size: 10pt; font-weight: 700; line-height: 1.35; }
      .bloco .nome { font-size: 13pt; }
      .rodape { display: grid; grid-template-columns: 1fr 22mm; gap: 3mm; margin-top: 3mm; align-items: end; }
      .qr { text-align: center; }
      .qr img { width: 20mm; height: 20mm; }
      .qr span { display: block; margin-top: 1mm; font-size: 7pt; font-weight: 700; }
      .aviso { margin-top: 3mm; font-size: 8pt; font-weight: 700; text-align: center; }
    </style>
  </head>
  <body>
    <div class="etiqueta">
      <div class="topo">
        <img class="logo" src="${logoUrl}" alt="Chame o Técnico" />
        <div class="tipo">
          <strong>Etiqueta de transporte</strong>
          <span>Colar na encomenda de despacho</span>
        </div>
      </div>
      <div class="os">OS ${numeroOs}</div>
      <div class="bloco">
        <h2>Destinatário · técnico parceiro</h2>
        <p class="nome">${nome}</p>
        <p>${endereco}</p>
        <p>WhatsApp ${whatsapp}</p>
      </div>
      <div class="bloco">
        <h2>Remetente</h2>
        <p>Chame o Técnico</p>
        <p>www.chameotecnico.com.br</p>
      </div>
      <div class="rodape">
        <div class="bloco" style="margin-top:0">
          <h2>Conteúdo</h2>
          <p>${equipamento}</p>
          <p>Série ${numeroSerie}</p>
          <p>Cliente ${cliente}</p>
        </div>
        ${qrCodeUrl ? `<div class="qr"><img src="${qrCodeUrl}" alt="QR Code da OS" /><span>Consultar OS</span></div>` : ''}
      </div>
      <p class="aviso">Uso interno da operação Chame o Técnico</p>
    </div>
    <script>window.onload = () => window.print()</script>
  </body>
</html>`
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character] ?? character)
}
