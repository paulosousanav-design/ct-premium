create table if not exists public.nfse_configuracoes (
  id bigserial primary key,
  unidade_id bigint not null references public.unidades(id) on delete cascade,
  inscricao_municipal text not null,
  aliquota_nota numeric(5,2) not null default 11.20,
  serie integer not null default 1,
  proximo_numero bigint not null default 1,
  ambiente smallint not null default 2 check (ambiente in (1, 2)),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint nfse_configuracoes_unidade_uidx unique (unidade_id)
);

create table if not exists public.nfse_emissoes (
  id bigserial primary key,
  unidade_id bigint not null references public.unidades(id) on delete cascade,
  cliente_id bigint references public.clientes(id),
  codigo_servico text not null,
  descricao text not null,
  valor numeric(14,2) not null,
  aliquota_nota numeric(5,2) not null,
  ambiente smallint not null,
  numero_dps bigint,
  status text not null check (status in ('AUTORIZADA', 'REJEITADA')),
  chave_acesso text,
  mensagem text,
  xml_dps text,
  xml_nfse text,
  emitido_por text,
  criado_em timestamptz not null default now()
);

create index if not exists nfse_emissoes_unidade_idx
  on public.nfse_emissoes (unidade_id, criado_em desc);

alter table public.nfse_configuracoes enable row level security;
alter table public.nfse_emissoes enable row level security;
revoke all on public.nfse_configuracoes from anon, authenticated;
revoke all on public.nfse_emissoes from anon, authenticated;
grant all on public.nfse_configuracoes to service_role;
grant all on public.nfse_emissoes to service_role;
grant usage, select on sequence public.nfse_configuracoes_id_seq to service_role;
grant usage, select on sequence public.nfse_emissoes_id_seq to service_role;

comment on table public.nfse_configuracoes is 'NFS-e nacional por empresa. A primeira empresa prevista e a Smart.';
comment on table public.nfse_emissoes is 'Notas de mao de obra digitadas na hora. O cliente vem do cadastro.';
