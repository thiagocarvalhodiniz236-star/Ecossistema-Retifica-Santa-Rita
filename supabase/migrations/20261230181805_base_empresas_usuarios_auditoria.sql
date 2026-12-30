-- Etapa 1: empresas, usuários, permissões, numerações e auditoria.
--
-- Regras que valem para todo o banco:
--   * tabela de uso tem empresa_id e RLS: uma empresa nunca lê dados de outra;
--   * a permissão é conferida aqui, não só na tela;
--   * nada é apagado: registros são desativados, e a auditoria só aceita inclusão;
--   * a coluna versao detecta duas pessoas editando o mesmo registro.
--
-- O schema "interno" não é exposto pela API. Funções com SECURITY DEFINER ficam só nele.

create schema interno;
revoke all on schema interno from public;
grant usage on schema interno to authenticated, service_role;

create extension if not exists unaccent with schema extensions;

create type public.papel_usuario as enum ('administrador', 'gerente', 'funcionario');

-- Texto sem acento e em minúsculas, para a busca.
create function interno.normalizar(texto text) returns text
language sql immutable parallel safe set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(texto, ''))) $$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
comment on table public.empresas is 'Cada empresa que usa o sistema.';

create table public.configuracoes (
  empresa_id uuid primary key references public.empresas (id) on delete restrict,
  razao_social text not null default '' check (length(razao_social) <= 160),
  nome_fantasia text not null check (length(trim(nome_fantasia)) between 2 and 120),
  cnpj text not null default '' check (cnpj = '' or cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  telefone text not null default '' check (length(telefone) <= 20),
  whatsapp text not null default '' check (length(whatsapp) <= 20),
  email text not null default '' check (length(email) <= 160),
  endereco text not null default '' check (length(endereco) <= 200),
  cidade text not null default '' check (length(cidade) <= 100),
  estado text not null default '' check (estado = '' or estado ~ '^[A-Z]{2}$'),
  cep text not null default '' check (cep = '' or cep ~ '^[0-9]{8}$'),
  versao integer not null default 1,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
comment on table public.configuracoes is 'Dados da empresa usados nas telas e nos documentos.';

create table public.usuarios (
  id uuid primary key references auth.users (id) on delete restrict,
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nome text not null check (length(trim(nome)) between 2 and 120),
  email text not null,
  papel public.papel_usuario not null default 'funcionario',
  ativo boolean not null default true,
  trocar_senha boolean not null default true,
  versao integer not null default 1,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid,
  busca text generated always as (interno.normalizar(nome || ' ' || email)) stored,
  unique (id, empresa_id)
);
comment on column public.usuarios.trocar_senha is 'A senha atual foi criada pelo administrador e precisa ser trocada no próximo acesso.';
create index usuarios_empresa_nome_idx on public.usuarios (empresa_id, nome);

-- O que pode ser liberado, e com o que cada nível começa. Mudar o valor inicial é mudar esta tabela.
create table public.permissoes_catalogo (
  modulo text not null,
  acao text not null,
  rotulo text not null,
  ordem smallint not null,
  gerente_inicia boolean not null default false,
  funcionario_inicia boolean not null default false,
  funcionario_pode boolean not null default true,
  primary key (modulo, acao),
  check (funcionario_pode or not funcionario_inicia)
);

create table public.permissoes (
  usuario_id uuid not null,
  empresa_id uuid not null,
  modulo text not null,
  acao text not null,
  primary key (usuario_id, modulo, acao),
  foreign key (usuario_id, empresa_id) references public.usuarios (id, empresa_id) on delete restrict,
  foreign key (modulo, acao) references public.permissoes_catalogo (modulo, acao) on delete restrict
);
create index permissoes_empresa_idx on public.permissoes (empresa_id);
create index permissoes_catalogo_idx on public.permissoes (modulo, acao);

create table public.numeracoes (
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  tipo text not null check (tipo in ('ferramenta', 'recibo', 'ordem_servico')),
  proximo bigint not null default 1 check (proximo > 0),
  primary key (empresa_id, tipo)
);

create table public.auditoria (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  quando timestamptz not null default now(),
  usuario_id uuid,
  usuario_nome text not null,
  tabela text not null,
  registro_id text not null,
  registro_rotulo text not null default '',
  operacao text not null check (operacao in ('criou', 'alterou', 'excluiu')),
  antes jsonb,
  depois jsonb,
  busca text generated always as (interno.normalizar(usuario_nome || ' ' || registro_rotulo)) stored
);
comment on table public.auditoria is 'Quem fez, quando, o que mudou, valor anterior e valor novo. Só aceita inclusão.';
create index auditoria_empresa_idx on public.auditoria (empresa_id, id desc);
create index auditoria_registro_idx on public.auditoria (empresa_id, tabela, registro_id, id desc);
create index auditoria_usuario_idx on public.auditoria (empresa_id, usuario_id, id desc);

-- ---------------------------------------------------------------------------
-- Quem está pedindo e o que pode fazer
-- ---------------------------------------------------------------------------

-- Usuário do pedido atual. Vazio se foi desativado, se a empresa está suspensa ou se a sessão foi encerrada,
-- mesmo que o token ainda não tenha vencido.
create function interno.usuario_atual() returns public.usuarios
language sql stable security definer set search_path = ''
as $$
  select u from public.usuarios u
  join public.empresas e on e.id = u.empresa_id and e.ativa
  where u.id = auth.uid() and u.ativo
    and exists (
      select 1 from auth.sessions s
      where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = u.id
    )
$$;

create function interno.empresa_atual() returns uuid
language sql stable security definer set search_path = ''
as $$ select (interno.usuario_atual()).empresa_id $$;

create function interno.eh_administrador() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((interno.usuario_atual()).papel = 'administrador', false) $$;

create function interno.tem_permissao(p_modulo text, p_acao text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  eu public.usuarios := interno.usuario_atual();
begin
  if eu.id is null then return false; end if;
  if eu.papel = 'administrador' then return true; end if;
  return exists (
    select 1 from public.permissoes p
    join public.permissoes_catalogo c using (modulo, acao)
    where p.usuario_id = eu.id and p.modulo = p_modulo and p.acao = p_acao
      and (eu.papel = 'gerente' or c.funcionario_pode)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Gatilhos de controle
-- ---------------------------------------------------------------------------

create function interno.nova_versao() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.versao := old.versao + 1;
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;

create function interno.preparar_empresa() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.configuracoes (empresa_id, nome_fantasia) values (new.id, new.nome);
  insert into public.numeracoes (empresa_id, tipo)
  values (new.id, 'ferramenta'), (new.id, 'recibo'), (new.id, 'ordem_servico');
  return new;
end $$;

-- O e-mail vem sempre do login, para os dois nunca divergirem.
create function interno.copiar_email_do_login() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select email into new.email from auth.users where id = new.id;
  return new;
end $$;

-- Impede que a empresa fique sem administrador e que alguém tire o próprio acesso.
create function interno.proteger_administrador() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.papel is not distinct from old.papel and new.ativo is not distinct from old.ativo then
    return new;
  end if;
  if auth.uid() = old.id then
    raise exception 'proprio_acesso';
  end if;
  if old.papel = 'administrador' and old.ativo and (new.papel <> 'administrador' or not new.ativo) then
    -- A trava evita que dois administradores se removam ao mesmo tempo.
    perform 1 from public.empresas where id = old.empresa_id for update;
    if not exists (
      select 1 from public.usuarios
      where empresa_id = old.empresa_id and id <> old.id and papel = 'administrador' and ativo
    ) then
      raise exception 'ultimo_administrador';
    end if;
  end if;
  return new;
end $$;

-- Desativar alguém ou dar uma senha nova encerra os acessos abertos na hora.
create function interno.encerrar_sessoes() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (old.ativo and not new.ativo) or (new.trocar_senha and not old.trocar_senha) then
    delete from auth.sessions where user_id = new.id;
  end if;
  return null;
end $$;

create function interno.validar_permissao() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_papel public.papel_usuario;
begin
  select papel into v_papel from public.usuarios where id = new.usuario_id;
  if v_papel = 'administrador' then
    raise exception 'permissao_invalida';
  end if;
  if v_papel = 'funcionario' and not (
    select funcionario_pode from public.permissoes_catalogo where modulo = new.modulo and acao = new.acao
  ) then
    raise exception 'permissao_invalida';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------

create function interno.registrar(
  p_empresa uuid, p_tabela text, p_registro text, p_rotulo text, p_operacao text, p_antes jsonb, p_depois jsonb
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.auditoria (empresa_id, usuario_id, usuario_nome, tabela, registro_id, registro_rotulo, operacao, antes, depois)
  values (
    p_empresa, auth.uid(), coalesce((select nome from public.usuarios where id = auth.uid()), 'Sistema'),
    p_tabela, p_registro, coalesce(p_rotulo, ''), p_operacao, p_antes, p_depois
  )
$$;

-- Uso: execute function interno.auditar('<coluna do id>', '<coluna que identifica o registro para a pessoa>').
-- Guarda só os campos que mudaram.
create function interno.auditar() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  ignorar constant text[] := array['versao', 'busca', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por', 'empresa_id'];
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_depois jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_linha jsonb := coalesce(v_depois, v_antes);
  d_antes jsonb;
  d_depois jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(chave, v_antes -> chave), jsonb_object_agg(chave, v_depois -> chave)
      into d_antes, d_depois
      from jsonb_object_keys(v_depois) chave
      where chave <> all (ignorar) and v_antes -> chave is distinct from v_depois -> chave;
    if d_depois is null then return null; end if;
  else
    d_antes := v_antes - ignorar;
    d_depois := v_depois - ignorar;
  end if;
  perform interno.registrar(
    (v_linha ->> 'empresa_id')::uuid, tg_table_name, v_linha ->> tg_argv[0], v_linha ->> tg_argv[1],
    case tg_op when 'INSERT' then 'criou' when 'UPDATE' then 'alterou' else 'excluiu' end,
    d_antes, d_depois
  );
  return null;
end $$;

-- Uma linha por pessoa e por operação, em vez de uma por permissão.
create function interno.auditar_permissoes() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select m.usuario_id, m.empresa_id, u.nome, jsonb_agg(m.modulo || '.' || m.acao order by m.modulo, m.acao) as lista
    from mudou m join public.usuarios u on u.id = m.usuario_id
    group by m.usuario_id, m.empresa_id, u.nome
  loop
    perform interno.registrar(
      r.empresa_id, 'permissoes', r.usuario_id::text, r.nome, 'alterou',
      case when tg_op = 'DELETE' then jsonb_build_object('retiradas', r.lista) end,
      case when tg_op = 'INSERT' then jsonb_build_object('liberadas', r.lista) end
    );
  end loop;
  return null;
end $$;

create function interno.recusar_mudanca() returns trigger
language plpgsql set search_path = ''
as $$ begin raise exception 'auditoria_so_aceita_inclusao'; end $$;

-- ---------------------------------------------------------------------------
-- Ligação dos gatilhos
-- ---------------------------------------------------------------------------

create trigger preparar after insert on public.empresas
  for each row execute function interno.preparar_empresa();

create trigger versao before update on public.configuracoes
  for each row execute function interno.nova_versao();
create trigger auditar after update on public.configuracoes
  for each row execute function interno.auditar('empresa_id', 'nome_fantasia');

create trigger email before insert or update on public.usuarios
  for each row execute function interno.copiar_email_do_login();
create trigger proteger before update on public.usuarios
  for each row execute function interno.proteger_administrador();
create trigger versao before update on public.usuarios
  for each row execute function interno.nova_versao();
create trigger auditar after insert or update or delete on public.usuarios
  for each row execute function interno.auditar('id', 'nome');
create trigger encerrar_sessoes after update on public.usuarios
  for each row execute function interno.encerrar_sessoes();

create trigger validar before insert or update on public.permissoes
  for each row execute function interno.validar_permissao();
create trigger auditar_inclusao after insert on public.permissoes
  referencing new table as mudou for each statement execute function interno.auditar_permissoes();
create trigger auditar_retirada after delete on public.permissoes
  referencing old table as mudou for each statement execute function interno.auditar_permissoes();

create trigger so_inclusao before update or delete on public.auditoria
  for each row execute function interno.recusar_mudanca();
create trigger so_inclusao_truncate before truncate on public.auditoria
  for each statement execute function interno.recusar_mudanca();

-- ---------------------------------------------------------------------------
-- Operações
-- ---------------------------------------------------------------------------

-- Reserva o próximo número. A linha fica travada até o fim da operação: dois pedidos nunca recebem o mesmo,
-- e um pedido que falha devolve o número. Será chamada pelas operações de cada módulo, nunca pela tela.
create function interno.reservar_numero(p_empresa uuid, p_tipo text) returns bigint
language sql security definer set search_path = ''
as $$
  update public.numeracoes set proximo = proximo + 1
  where empresa_id = p_empresa and tipo = p_tipo
  returning proximo - 1
$$;

create function interno.gravar_permissoes(p_usuario uuid, p_permissoes text[]) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_empresa uuid;
  v_papel public.papel_usuario;
  v_lista text[];
begin
  select empresa_id, papel into v_empresa, v_papel from public.usuarios where id = p_usuario;
  v_lista := case when v_papel = 'administrador' then '{}' else coalesce(p_permissoes, '{}') end;
  delete from public.permissoes where usuario_id = p_usuario and modulo || '.' || acao <> all (v_lista);
  insert into public.permissoes (usuario_id, empresa_id, modulo, acao)
  select distinct p_usuario, v_empresa, split_part(p, '.', 1), split_part(p, '.', 2) from unnest(v_lista) p
  on conflict do nothing;
end $$;

-- Liga um login recém-criado à empresa de quem está cadastrando. As regras de RLS continuam valendo.
create function public.criar_usuario(p_id uuid, p_nome text, p_papel public.papel_usuario, p_permissoes text[])
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  insert into public.usuarios (id, empresa_id, nome, email, papel)
  values (p_id, interno.empresa_atual(), trim(p_nome), '', p_papel);
  perform interno.gravar_permissoes(p_id, p_permissoes);
end $$;

create function public.atualizar_usuario(
  p_id uuid, p_versao integer, p_nome text, p_papel public.papel_usuario, p_permissoes text[]
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  update public.usuarios set nome = trim(p_nome), papel = p_papel where id = p_id and versao = p_versao;
  if not found then
    raise exception 'conflito_de_edicao';
  end if;
  perform interno.gravar_permissoes(p_id, p_permissoes);
end $$;

-- A pessoa só altera este campo, e só no próprio registro.
create function interno.confirmar_troca_de_senha() returns void
language sql security definer set search_path = ''
as $$
  update public.usuarios set trocar_senha = false
  where id = (interno.usuario_atual()).id and trocar_senha
$$;
create function public.confirmar_troca_de_senha() returns void
language sql security invoker set search_path = ''
as $$ select interno.confirmar_troca_de_senha() $$;

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

alter table public.empresas enable row level security;
alter table public.configuracoes enable row level security;
alter table public.usuarios enable row level security;
alter table public.permissoes_catalogo enable row level security;
alter table public.permissoes enable row level security;
alter table public.numeracoes enable row level security;
alter table public.auditoria enable row level security;

revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema interno from public, anon, authenticated;

grant select on public.empresas, public.configuracoes, public.usuarios, public.permissoes_catalogo,
  public.permissoes, public.auditoria to authenticated;
grant update (razao_social, nome_fantasia, cnpj, telefone, whatsapp, email, endereco, cidade, estado, cep)
  on public.configuracoes to authenticated;
grant insert (id, empresa_id, nome, email, papel) on public.usuarios to authenticated;
grant update (nome, papel, ativo, trocar_senha) on public.usuarios to authenticated;
grant insert, delete on public.permissoes to authenticated;

-- Chave secreta do servidor: só cria a primeira conta de cada empresa (scripts/criar-empresa.mjs).
grant select, insert, update on public.empresas, public.usuarios to service_role;
grant select on public.configuracoes, public.permissoes_catalogo, public.permissoes, public.numeracoes, public.auditoria
  to service_role;

grant execute on function public.criar_usuario, public.atualizar_usuario, public.confirmar_troca_de_senha to authenticated;
grant execute on function interno.empresa_atual, interno.eh_administrador, interno.tem_permissao,
  interno.gravar_permissoes, interno.confirmar_troca_de_senha, interno.normalizar to authenticated;
grant execute on function interno.normalizar to service_role;

create policy "a propria empresa" on public.empresas for select to authenticated
  using (id = (select interno.empresa_atual()));

create policy "dados da propria empresa" on public.configuracoes for select to authenticated
  using (empresa_id = (select interno.empresa_atual()));
create policy "editar com permissao" on public.configuracoes for update to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('configuracoes', 'editar')))
  with check (empresa_id = (select interno.empresa_atual()));

create policy "o proprio registro, ou todos para o administrador" on public.usuarios for select to authenticated
  using (
    empresa_id = (select interno.empresa_atual())
    and (id = (select auth.uid()) or (select interno.eh_administrador()))
  );
create policy "administrador cadastra" on public.usuarios for insert to authenticated
  with check (empresa_id = (select interno.empresa_atual()) and (select interno.eh_administrador()));
create policy "administrador altera" on public.usuarios for update to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.eh_administrador()))
  with check (empresa_id = (select interno.empresa_atual()) and (select interno.eh_administrador()));

create policy "catalogo para quem entrou" on public.permissoes_catalogo for select to authenticated
  using ((select interno.empresa_atual()) is not null);

create policy "as proprias permissoes, ou todas para o administrador" on public.permissoes for select to authenticated
  using (
    empresa_id = (select interno.empresa_atual())
    and (usuario_id = (select auth.uid()) or (select interno.eh_administrador()))
  );
create policy "administrador libera" on public.permissoes for insert to authenticated
  with check (empresa_id = (select interno.empresa_atual()) and (select interno.eh_administrador()));
create policy "administrador retira" on public.permissoes for delete to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.eh_administrador()));

create policy "auditoria com permissao" on public.auditoria for select to authenticated
  using (empresa_id = (select interno.empresa_atual()) and (select interno.tem_permissao('usuarios', 'ver_auditoria')));

-- numeracoes não tem política: a tela não lê nem grava direto.

-- Tabelas que avisam as telas abertas. permissoes fica de fora porque toda mudança nela também altera usuarios.
alter publication supabase_realtime add table public.configuracoes, public.usuarios, public.auditoria;

-- ---------------------------------------------------------------------------
-- Valores iniciais das permissões
-- ---------------------------------------------------------------------------

insert into public.permissoes_catalogo
  (modulo, acao, rotulo, ordem, gerente_inicia, funcionario_inicia, funcionario_pode) values
  ('ferramentas', 'ver', 'Consultar ferramentas', 10, true, true, true),
  ('ferramentas', 'movimentar', 'Registrar retirada e devolução', 11, true, true, true),
  ('ferramentas', 'cadastrar', 'Cadastrar ferramenta', 12, true, false, true),
  ('ferramentas', 'editar', 'Editar ferramenta', 13, true, false, true),
  ('ferramentas', 'excluir', 'Arquivar ferramenta', 14, false, false, true),
  ('estoque', 'ver', 'Consultar estoque', 20, true, true, true),
  ('estoque', 'movimentar', 'Lançar entrada e baixa', 21, true, false, true),
  ('estoque', 'cadastrar', 'Cadastrar produto', 22, true, false, true),
  ('estoque', 'editar', 'Editar produto', 23, true, false, true),
  ('estoque', 'excluir', 'Arquivar produto', 24, false, false, true),
  ('estoque', 'autorizar_negativo', 'Autorizar saldo negativo', 25, false, false, false),
  ('recibos', 'ver', 'Consultar recibos', 30, true, false, true),
  ('recibos', 'emitir', 'Emitir recibo', 31, true, false, true),
  ('recibos', 'cancelar', 'Cancelar recibo', 32, false, false, false),
  ('ordens', 'ver', 'Consultar O.S.', 40, true, true, true),
  ('ordens', 'cadastrar', 'Abrir O.S.', 41, true, false, true),
  ('ordens', 'editar', 'Editar O.S. e mudar a situação', 42, true, false, true),
  ('ordens', 'excluir', 'Arquivar O.S.', 43, false, false, true),
  ('clientes', 'ver', 'Consultar clientes', 50, true, false, true),
  ('clientes', 'cadastrar', 'Cadastrar cliente', 51, true, false, true),
  ('clientes', 'editar', 'Editar cliente', 52, true, false, true),
  ('clientes', 'excluir', 'Arquivar cliente', 53, false, false, true),
  ('relatorios', 'ver', 'Abrir relatórios', 60, false, false, true),
  ('relatorios', 'ver_valores', 'Ver valores em dinheiro', 61, false, false, true),
  ('usuarios', 'ver_auditoria', 'Ver o histórico de atividades', 70, false, false, false),
  ('configuracoes', 'editar', 'Editar os dados da empresa', 80, false, false, true);
