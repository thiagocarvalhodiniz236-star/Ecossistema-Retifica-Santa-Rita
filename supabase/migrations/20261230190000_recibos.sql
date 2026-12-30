-- Etapa 4: recibos.
--
-- Regras trazidas do sistema de recibos que a empresa já usa:
--   * a numeração só cresce e é reservada na mesma operação que grava o recibo;
--   * recibo emitido não muda e não é apagado: a correção cancela o original e emite outro número;
--   * o cancelamento exige justificativa e é definitivo;
--   * cada recibo guarda os dados da empresa e a logomarca do dia da emissão;
--   * repetir a mesma chave (clique duplo, internet que caiu) devolve o recibo já emitido.

-- ---------------------------------------------------------------------------
-- Dados da empresa que saem no papel
-- ---------------------------------------------------------------------------

alter table public.configuracoes
  add column inscricao_estadual text not null default '' check (length(inscricao_estadual) <= 20),
  add column ramo text not null default '' check (length(ramo) <= 120);
grant update (inscricao_estadual, ramo) on public.configuracoes to authenticated;

-- A logomarca atual é a mais nova. As antigas ficam, porque os recibos emitidos apontam para elas.
create table public.logos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default interno.empresa_atual() references public.empresas (id) on delete restrict,
  dados bytea not null check (
    octet_length(dados) between 9 and 1000000 and substring(dados from 1 for 8) = '\x89504e470d0a1a0a'::bytea
  ),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (id, empresa_id)
);
comment on table public.logos is 'Logomarcas em PNG usadas nos documentos. Só aceita inclusão.';
create index logos_empresa_idx on public.logos (empresa_id, criado_em desc);

create table public.configuracoes_recibos (
  empresa_id uuid primary key references public.empresas (id) on delete restrict,
  margem_mm smallint not null default 15 check (margem_mm between 8 and 25),
  mostrar_logo boolean not null default true,
  texto_rodape text not null default '' check (length(texto_rodape) <= 120),
  impressao_automatica boolean not null default true,
  versao integer not null default 1,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into public.configuracoes_recibos (empresa_id) select id from public.empresas;

create or replace function interno.preparar_empresa() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.configuracoes (empresa_id, nome_fantasia) values (new.id, new.nome);
  insert into public.configuracoes_recibos (empresa_id) values (new.id);
  insert into public.numeracoes (empresa_id, tipo)
  values (new.id, 'ferramenta'), (new.id, 'recibo'), (new.id, 'ordem_servico');
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Recibos e modelos
-- ---------------------------------------------------------------------------

create type public.tipo_pagamento as enum
  ('dinheiro', 'pix', 'cartao_debito', 'cartao_credito', 'transferencia', 'cheque', 'outros');

create table public.recibos_modelos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default interno.empresa_atual() references public.empresas (id) on delete restrict,
  nome text not null check (length(trim(nome)) between 2 and 60),
  tipo_pagamento public.tipo_pagamento,
  descricao text not null default '' check (length(descricao) <= 300),
  observacoes text not null default '' check (length(observacoes) <= 300),
  ativo boolean not null default true,
  versao integer not null default 1,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
comment on table public.recibos_modelos is 'Textos prontos que preenchem um recibo novo.';
create unique index recibos_modelos_nome_idx on public.recibos_modelos (empresa_id, interno.normalizar(nome)) where ativo;

create table public.recibos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  numero bigint not null check (numero > 0),
  chave uuid not null,
  nome text not null check (length(trim(nome)) between 2 and 150),
  documento text not null default '' check (documento = '' or documento ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  valor_centavos bigint not null check (valor_centavos between 1 and 99999999999),
  data_recebimento date not null check (data_recebimento >= '2000-01-01'),
  os text not null default '' check (length(os) <= 30),
  tipo_pagamento public.tipo_pagamento not null,
  descricao text not null default '' check (length(descricao) <= 300),
  observacoes text not null default '' check (length(observacoes) <= 300),
  empresa jsonb not null,
  logo_id uuid,
  emitido_em timestamptz not null default clock_timestamp(),
  emitido_por uuid,
  emitido_por_nome text not null,
  situacao text not null default 'emitido' check (situacao in ('emitido', 'cancelado')),
  cancelado_em timestamptz,
  cancelado_por uuid,
  cancelado_por_nome text,
  justificativa text check (length(justificativa) <= 500),
  substitui bigint,
  substituido_por bigint,
  impressoes integer not null default 0 check (impressoes >= 0),
  pdfs integer not null default 0 check (pdfs >= 0),
  busca text generated always as (
    interno.normalizar(nome || ' ' || documento || ' ' || os || ' ' || lpad(numero::text, greatest(6, length(numero::text)), '0'))
  ) stored,
  unique (empresa_id, numero),
  unique (empresa_id, chave),
  foreign key (logo_id, empresa_id) references public.logos (id, empresa_id) on delete restrict,
  foreign key (empresa_id, substitui) references public.recibos (empresa_id, numero) on delete restrict,
  foreign key (empresa_id, substituido_por) references public.recibos (empresa_id, numero) on delete restrict,
  check (situacao = 'emitido' or (cancelado_em is not null and length(trim(coalesce(justificativa, ''))) >= 5))
);
comment on table public.recibos is 'Recibos de pagamento. Só a operação de emissão grava aqui.';
comment on column public.recibos.empresa is 'Dados da empresa no dia da emissão.';
create index recibos_emissao_idx on public.recibos (empresa_id, emitido_em desc);
create index recibos_recebimento_idx on public.recibos (empresa_id, data_recebimento);

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------

create function interno.proteger_recibo() returns trigger
language plpgsql set search_path = ''
as $$
declare
  cancelamento constant text[] := array['situacao', 'cancelado_em', 'cancelado_por', 'cancelado_por_nome', 'justificativa', 'substituido_por'];
  contadores constant text[] := array['impressoes', 'pdfs', 'busca'];
begin
  if tg_op <> 'UPDATE' then raise exception 'recibo_nao_pode_ser_apagado'; end if;
  if to_jsonb(new) - cancelamento - contadores is distinct from to_jsonb(old) - cancelamento - contadores then
    raise exception 'recibo_nao_pode_ser_alterado';
  end if;
  if old.situacao = 'cancelado' and to_jsonb(new) - contadores is distinct from to_jsonb(old) - contadores then
    raise exception 'cancelamento_definitivo';
  end if;
  return new;
end $$;

create function interno.auditar_logo() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform interno.registrar(new.empresa_id, 'logos', new.id::text, '', 'criou', null, null);
  return null;
end $$;

create trigger proteger before update or delete on public.recibos
  for each row execute function interno.proteger_recibo();
create trigger proteger_truncate before truncate on public.recibos
  for each statement execute function interno.proteger_recibo();
create trigger auditar after insert or update on public.recibos
  for each row execute function interno.auditar('id', 'numero');

create trigger versao before update on public.recibos_modelos
  for each row execute function interno.nova_versao();
create trigger auditar after insert or update or delete on public.recibos_modelos
  for each row execute function interno.auditar('id', 'nome');

create trigger versao before update on public.configuracoes_recibos
  for each row execute function interno.nova_versao();
create trigger auditar after update on public.configuracoes_recibos
  for each row execute function interno.auditar('empresa_id', 'empresa_id');

create trigger auditar after insert on public.logos
  for each row execute function interno.auditar_logo();

-- ---------------------------------------------------------------------------
-- Operações
-- ---------------------------------------------------------------------------

create function interno.hoje() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create function interno.exigir_justificativa(p_texto text) returns text
language plpgsql immutable set search_path = ''
as $$
begin
  if length(trim(coalesce(p_texto, ''))) < 5 then raise exception 'justificativa_curta'; end if;
  return trim(p_texto);
end $$;

-- Emite um recibo e devolve o número. Com p_corrigir, cancela o original e liga os dois.
create function interno.emitir_recibo(p_chave uuid, p_dados jsonb, p_confirmar boolean, p_corrigir bigint, p_justificativa text)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  eu public.usuarios := interno.usuario_atual();
  d public.recibos := jsonb_populate_record(null::public.recibos, p_dados);
  v_motivo text;
  v_situacao text;
  v_numero bigint;
begin
  if not interno.tem_permissao('recibos', 'emitir')
    or (p_corrigir is not null and not interno.tem_permissao('recibos', 'cancelar')) then
    raise insufficient_privilege using message = 'sem_permissao';
  end if;
  if d.data_recebimento > interno.hoje() then raise exception 'data_no_futuro'; end if;
  d.nome := trim(regexp_replace(d.nome, '\s+', ' ', 'g'));
  d.os := trim(coalesce(d.os, ''));

  -- A trava na numeração põe as emissões da empresa em fila: a conferência abaixo enxerga a emissão anterior.
  perform 1 from public.numeracoes where empresa_id = eu.empresa_id and tipo = 'recibo' for update;
  select numero into v_numero from public.recibos where empresa_id = eu.empresa_id and chave = p_chave;
  if found then return v_numero; end if;

  if p_corrigir is not null then
    v_motivo := interno.exigir_justificativa(p_justificativa);
    select situacao into v_situacao from public.recibos where empresa_id = eu.empresa_id and numero = p_corrigir for update;
    if not found then raise exception 'recibo_nao_encontrado'; end if;
    if v_situacao = 'cancelado' then raise exception 'recibo_ja_cancelado'; end if;
  elsif not coalesce(p_confirmar, false) then
    select numero into v_numero from public.recibos
    where empresa_id = eu.empresa_id and situacao = 'emitido' and emitido_em >= clock_timestamp() - interval '10 minutes'
      and interno.normalizar(nome) = interno.normalizar(d.nome) and valor_centavos = d.valor_centavos
      and data_recebimento = d.data_recebimento and os = d.os and tipo_pagamento = d.tipo_pagamento
    order by numero desc limit 1;
    if found then raise exception 'recibo_duplicado' using detail = v_numero::text; end if;
  end if;

  v_numero := interno.reservar_numero(eu.empresa_id, 'recibo');
  insert into public.recibos (
    empresa_id, numero, chave, nome, documento, valor_centavos, data_recebimento, os, tipo_pagamento, descricao, observacoes,
    empresa, logo_id, emitido_por, emitido_por_nome, substitui
  )
  select eu.empresa_id, v_numero, p_chave, d.nome, coalesce(d.documento, ''), d.valor_centavos, d.data_recebimento, d.os,
    d.tipo_pagamento, trim(coalesce(d.descricao, '')), trim(coalesce(d.observacoes, '')),
    to_jsonb(c) - array['empresa_id', 'versao', 'atualizado_em', 'atualizado_por'],
    (select l.id from public.logos l where l.empresa_id = eu.empresa_id order by l.criado_em desc limit 1),
    eu.id, eu.nome, p_corrigir
  from public.configuracoes c where c.empresa_id = eu.empresa_id;

  if p_corrigir is not null then
    update public.recibos set situacao = 'cancelado', cancelado_em = clock_timestamp(), cancelado_por = eu.id,
      cancelado_por_nome = eu.nome, justificativa = v_motivo, substituido_por = v_numero
    where empresa_id = eu.empresa_id and numero = p_corrigir;
  end if;
  return v_numero;
end $$;

create function interno.cancelar_recibo(p_numero bigint, p_justificativa text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  eu public.usuarios := interno.usuario_atual();
  v_motivo text;
  v_situacao text;
begin
  if not interno.tem_permissao('recibos', 'cancelar') then
    raise insufficient_privilege using message = 'sem_permissao';
  end if;
  v_motivo := interno.exigir_justificativa(p_justificativa);
  select situacao into v_situacao from public.recibos where empresa_id = eu.empresa_id and numero = p_numero for update;
  if not found then raise exception 'recibo_nao_encontrado'; end if;
  if v_situacao = 'cancelado' then raise exception 'recibo_ja_cancelado'; end if;
  update public.recibos set situacao = 'cancelado', cancelado_em = clock_timestamp(), cancelado_por = eu.id,
    cancelado_por_nome = eu.nome, justificativa = v_motivo
  where empresa_id = eu.empresa_id and numero = p_numero;
end $$;

-- Conta a impressão ou o PDF. A partir da primeira impressão, o papel sai marcado como 2ª via.
create function interno.registrar_saida_do_recibo(p_numero bigint, p_pdf boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not interno.tem_permissao('recibos', 'ver') then
    raise insufficient_privilege using message = 'sem_permissao';
  end if;
  update public.recibos set impressoes = impressoes + (not p_pdf)::int, pdfs = pdfs + p_pdf::int
  where empresa_id = interno.empresa_atual() and numero = p_numero;
end $$;

create function interno.proximo_recibo() returns bigint
language sql stable security definer set search_path = ''
as $$
  select proximo from public.numeracoes
  where empresa_id = interno.empresa_atual() and tipo = 'recibo' and interno.tem_permissao('configuracoes', 'editar')
$$;

-- Usada na troca de sistema, para continuar a sequência em papel. O número só pode aumentar.
create function interno.avancar_numeracao_dos_recibos(p_proximo bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_empresa uuid := interno.empresa_atual();
  v_atual bigint;
begin
  if not interno.eh_administrador() then
    raise insufficient_privilege using message = 'sem_permissao';
  end if;
  select proximo into v_atual from public.numeracoes where empresa_id = v_empresa and tipo = 'recibo' for update;
  if p_proximo is null or p_proximo <= v_atual or p_proximo > 999999999 then raise exception 'numeracao_so_aumenta'; end if;
  update public.numeracoes set proximo = p_proximo where empresa_id = v_empresa and tipo = 'recibo';
  perform interno.registrar(v_empresa, 'numeracoes', 'recibo', 'recibos', 'alterou',
    jsonb_build_object('proximo', v_atual), jsonb_build_object('proximo', p_proximo));
end $$;

-- Traz recibos de outro sistema com o número original e deixa a sequência depois do último.
-- Rodar de novo não duplica: a chave é calculada a partir do número. Só a chave secreta do servidor chama.
create function interno.importar_recibos(p_empresa uuid, p_recibos jsonb, p_proximo bigint) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_logo uuid := (select id from public.logos where empresa_id = p_empresa order by criado_em desc limit 1);
  v_total integer;
begin
  perform 1 from public.numeracoes where empresa_id = p_empresa and tipo = 'recibo' for update;
  if not found then raise exception 'empresa_nao_encontrada'; end if;
  insert into public.recibos (
    empresa_id, numero, chave, nome, valor_centavos, data_recebimento, os, tipo_pagamento, empresa, logo_id, emitido_em,
    emitido_por_nome, situacao, cancelado_em, cancelado_por_nome, justificativa, substitui, substituido_por, impressoes
  )
  select p_empresa, r.numero, md5('importado-' || r.numero)::uuid, r.nome, r.valor_centavos, r.data_recebimento, r.os,
    r.tipo_pagamento, r.empresa, v_logo, r.emitido_em, r.emitido_por_nome, r.situacao, r.cancelado_em, r.cancelado_por_nome,
    r.justificativa, r.substitui, r.substituido_por, r.impressoes
  from jsonb_populate_recordset(null::public.recibos, p_recibos) r
  on conflict (empresa_id, chave) do nothing;
  get diagnostics v_total = row_count;
  update public.numeracoes set proximo = greatest(
    proximo, p_proximo, (select coalesce(max(numero), 0) + 1 from public.recibos where empresa_id = p_empresa)
  ) where empresa_id = p_empresa and tipo = 'recibo';
  return v_total;
end $$;

-- Totais do topo da lista. O valor em dinheiro só vai para quem pode ver valores.
create function public.resumo_dos_recibos()
returns table (total bigint, cancelados bigint, no_mes bigint, cancelados_no_mes bigint, recebido_no_mes bigint, ultimo bigint)
language sql stable security invoker set search_path = ''
as $$
  with mes as (select date_trunc('month', interno.hoje()::timestamp) as inicio)
  select count(numero), count(*) filter (where situacao = 'cancelado'),
    count(*) filter (where emitido_em >= inicio at time zone 'America/Sao_Paulo'),
    count(*) filter (where emitido_em >= inicio at time zone 'America/Sao_Paulo' and situacao = 'cancelado'),
    case when interno.tem_permissao('relatorios', 'ver_valores') then
      coalesce(sum(valor_centavos) filter (where situacao = 'emitido'
        and data_recebimento >= inicio::date and data_recebimento < (inicio + interval '1 month')::date), 0)::bigint end,
    max(numero)
  from mes left join public.recibos on true
  group by inicio
$$;

create function public.emitir_recibo(
  p_chave uuid, p_dados jsonb, p_confirmar boolean default false, p_corrigir bigint default null, p_justificativa text default null
) returns bigint
language sql security invoker set search_path = ''
as $$ select interno.emitir_recibo(p_chave, p_dados, p_confirmar, p_corrigir, p_justificativa) $$;
create function public.cancelar_recibo(p_numero bigint, p_justificativa text) returns void
language sql security invoker set search_path = ''
as $$ select interno.cancelar_recibo(p_numero, p_justificativa) $$;
create function public.registrar_saida_do_recibo(p_numero bigint, p_pdf boolean) returns void
language sql security invoker set search_path = ''
as $$ select interno.registrar_saida_do_recibo(p_numero, p_pdf) $$;
create function public.proximo_recibo() returns bigint
language sql stable security invoker set search_path = ''
as $$ select interno.proximo_recibo() $$;
create function public.avancar_numeracao_dos_recibos(p_proximo bigint) returns void
language sql security invoker set search_path = ''
as $$ select interno.avancar_numeracao_dos_recibos(p_proximo) $$;

create function public.importar_recibos(p_empresa uuid, p_recibos jsonb, p_proximo bigint) returns integer
language sql security invoker set search_path = ''
as $$ select interno.importar_recibos(p_empresa, p_recibos, p_proximo) $$;

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

alter table public.logos enable row level security;
alter table public.configuracoes_recibos enable row level security;
alter table public.recibos_modelos enable row level security;
alter table public.recibos enable row level security;

revoke all on public.logos, public.configuracoes_recibos, public.recibos_modelos, public.recibos
  from anon, authenticated, service_role;
revoke all on function public.resumo_dos_recibos, public.emitir_recibo, public.cancelar_recibo,
  public.registrar_saida_do_recibo, public.proximo_recibo, public.avancar_numeracao_dos_recibos, public.importar_recibos
  from public, anon, authenticated;
revoke all on function interno.proteger_recibo, interno.auditar_logo, interno.hoje, interno.exigir_justificativa,
  interno.emitir_recibo, interno.cancelar_recibo, interno.registrar_saida_do_recibo, interno.proximo_recibo,
  interno.avancar_numeracao_dos_recibos, interno.importar_recibos from public, anon, authenticated;

grant select on public.logos, public.configuracoes_recibos, public.recibos_modelos, public.recibos to authenticated;
grant insert (dados) on public.logos to authenticated;
grant update (margem_mm, mostrar_logo, texto_rodape, impressao_automatica) on public.configuracoes_recibos to authenticated;
grant insert (nome, tipo_pagamento, descricao, observacoes) on public.recibos_modelos to authenticated;
grant update (nome, tipo_pagamento, descricao, observacoes, ativo) on public.recibos_modelos to authenticated;
grant select on public.configuracoes_recibos, public.recibos_modelos, public.recibos to service_role;

grant execute on function public.resumo_dos_recibos, public.emitir_recibo, public.cancelar_recibo,
  public.registrar_saida_do_recibo, public.proximo_recibo, public.avancar_numeracao_dos_recibos to authenticated;
grant execute on function interno.hoje, interno.emitir_recibo, interno.cancelar_recibo, interno.registrar_saida_do_recibo,
  interno.proximo_recibo, interno.avancar_numeracao_dos_recibos to authenticated;
grant execute on function public.importar_recibos, interno.importar_recibos to service_role;

create policy "logomarcas da propria empresa" on public.logos for select to authenticated
  using (empresa_id = (select interno.empresa_atual()));
create policy "trocar com permissao" on public.logos for insert to authenticated
  with check (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('configuracoes', 'editar')));

create policy "ajustes da propria empresa" on public.configuracoes_recibos for select to authenticated
  using (empresa_id = (select interno.empresa_atual()));
create policy "ajustar com permissao" on public.configuracoes_recibos for update to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('configuracoes', 'editar')))
  with check (empresa_id = (select interno.empresa_atual()));

create policy "modelos para quem emite ou configura" on public.recibos_modelos for select to authenticated
  using (
    empresa_id = (select interno.empresa_atual())
    and ((select interno.tem_permissao('recibos', 'emitir')) or (select interno.tem_permissao('configuracoes', 'editar')))
  );
create policy "criar modelo com permissao" on public.recibos_modelos for insert to authenticated
  with check (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('configuracoes', 'editar')));
create policy "alterar modelo com permissao" on public.recibos_modelos for update to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('configuracoes', 'editar')))
  with check (empresa_id = (select interno.empresa_atual()));

create policy "recibos com permissao" on public.recibos for select to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('recibos', 'ver')));

alter publication supabase_realtime add table public.recibos, public.recibos_modelos, public.configuracoes_recibos;
