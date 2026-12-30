export function mensagemPinPortalTecnico(nome: string, pin: string, login: string) {
  return [
    `Ola, ${nome || 'tecnico'}!`,
    'Seu acesso ao Portal do Tecnico da Chame o Tecnico foi liberado.',
    '',
    `Link: ${login}`,
    `PIN: ${pin}`,
    '',
    'Como entrar:',
    '1. Abra o link, informe seu WhatsApp cadastrado e use este PIN.',
    '2. Ou toque em Código no WhatsApp, informe seu WhatsApp e toque em Receber código no WhatsApp. O código de acesso chega no seu WhatsApp.',
    '',
    'Use uma dessas formas para visualizar suas ordens de servico.',
  ].join('\n')
}
