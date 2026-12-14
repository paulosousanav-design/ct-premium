import https from 'node:https'
import { gunzipSync, gzipSync } from 'node:zlib'

export function urlEmissaoNfse(ambiente: 1 | 2) {
  const base = ambiente === 1
    ? 'https://sefin.nfse.gov.br/SefinNacional'
    : 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional'
  return `${base}/nfse`
}

export function compactarXml(xml: string) {
  return gzipSync(Buffer.from(xml, 'utf8')).toString('base64')
}

export function abrirXmlCompactado(conteudo: string) {
  return gunzipSync(Buffer.from(conteudo, 'base64')).toString('utf8')
}

export function enviarDps(xmlAssinado: string, pfx: Buffer, senha: string, ambiente: 1 | 2) {
  const corpo = JSON.stringify({ dpsXmlGZipB64: compactarXml(xmlAssinado) })
  return new Promise<{ status: number, corpo: string }>((resolve, reject) => {
    const requisicao = https.request(urlEmissaoNfse(ambiente), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Accept: 'application/json',
        'Content-Length': Buffer.byteLength(corpo),
      },
      pfx,
      passphrase: senha,
      minVersion: 'TLSv1.2',
      timeout: 45000,
    }, (resposta) => {
      const pedacos: Buffer[] = []
      resposta.on('data', (pedaco) => pedacos.push(Buffer.isBuffer(pedaco) ? pedaco : Buffer.from(pedaco)))
      resposta.on('end', () => resolve({ status: resposta.statusCode ?? 500, corpo: Buffer.concat(pedacos).toString('utf8') }))
    })
    requisicao.on('timeout', () => requisicao.destroy(new Error('O emissor nacional não respondeu a tempo.')))
    requisicao.on('error', reject)
    requisicao.write(corpo)
    requisicao.end()
  })
}

export function lerRespostaNfse(status: number, corpo: string) {
  const json = corpo ? JSON.parse(corpo) as Record<string, unknown> : {}
  const chave = texto(json.chaveAcesso)
  const xmlNota = typeof json.nfseXmlGZipB64 === 'string' ? abrirXmlCompactado(json.nfseXmlGZipB64) : ''
  if (status >= 200 && status < 300 && chave) {
    return { autorizada: true, chave, xmlNota, mensagem: 'NFS-e autorizada.' }
  }
  return { autorizada: false, chave: '', xmlNota: '', mensagem: mensagensErro(json) || 'O emissor nacional recusou a nota.' }
}

function mensagensErro(json: Record<string, unknown>) {
  const lista = Array.isArray(json.erros) ? json.erros : Array.isArray(json.erro) ? json.erro : []
  const textos = lista.map((item) => {
    if (!item || typeof item !== 'object') return ''
    const erro = item as Record<string, unknown>
    const codigo = erro.Codigo ?? erro.codigo
    const descricao = erro.Descricao ?? erro.descricao ?? erro.mensagem
    const complemento = String(erro.Complemento ?? erro.complemento ?? '')
    if (String(codigo) === 'E0715' && /OfflineRevocation|RevocationStatusUnknown/i.test(complemento)) {
      return 'E0715 — O governo não conseguiu consultar a lista de revogação da Receita agora. O certificado da empresa não foi recusado por vencimento. Tente o teste de novo daqui a pouco.'
    }
    return [codigo, descricao, complemento].filter(Boolean).join(' — ')
  }).filter(Boolean)
  if (textos.length) return textos.join(' ')
  return texto(json.mensagem) || texto(json.message)
}

function texto(valor: unknown) {
  return typeof valor === 'string' ? valor : ''
}
