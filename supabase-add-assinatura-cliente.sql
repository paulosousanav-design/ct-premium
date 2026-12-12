alter table public.ordens_servico
  add column if not exists assinatura_cliente_url text,
  add column if not exists assinatura_cliente_em timestamptz;

comment on column public.ordens_servico.assinatura_cliente_url is
  'Desenho da assinatura do cliente feito no celular do tecnico. Nao entra na impressao em papel.';
comment on column public.ordens_servico.assinatura_cliente_em is
  'Momento em que o cliente confirmou a assinatura no celular.';
