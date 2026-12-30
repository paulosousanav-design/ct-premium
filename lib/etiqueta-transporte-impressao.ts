export function urlEtiquetaTransporteAdmin(osId: number) {
  return `/imprimir/etiqueta-transporte?osId=${osId}`
}

export function abrirEtiquetaTransporteAdmin(osId: number) {
  const url = urlEtiquetaTransporteAdmin(osId)
  const janela = window.open(url, '_blank')
  if (!janela) {
    window.location.assign(url)
  }
}
