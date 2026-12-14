import { SignedXml } from 'xml-crypto'

export function assinarDps(xml: string, chavePem: string, certificadoPem: string) {
  const assinador = new SignedXml({
    privateKey: chavePem,
    publicCert: certificadoPem,
    signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
    canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
  })
  const id = xml.match(/infDPS Id="([^"]+)"/)?.[1] ?? ''
  assinador.addReference({
    xpath: "//*[local-name(.)='infDPS']",
    uri: `#${id}`,
    transforms: [
      'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
      'http://www.w3.org/2001/10/xml-exc-c14n#',
    ],
    digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
  })
  assinador.computeSignature(xml, {
    prefix: '',
    location: { reference: "//*[local-name(.)='DPS']", action: 'append' },
  })
  return assinador.getSignedXml()
}
