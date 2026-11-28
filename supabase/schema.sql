-- Run this file in Supabase > SQL Editor > New query.
-- Store manually entered budget data only; never store bank passwords or full card details.

create table if not exists public.budgets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.bank_accounts (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  balance bigint not null check (balance >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists bank_accounts_user_id_idx on public.bank_accounts(user_id);

create table if not exists public.expenses (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  amount bigint not null check (amount > 0),
  concept text not null check (char_length(concept) between 1 and 100),
  category_id text not null,
  item_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists expenses_user_date_idx on public.expenses(user_id, date desc);

create table if not exists public.scenarios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  slots jsonb not null default '[null,null,null]'::jsonb check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) = 3),
  updated_at timestamptz not null default now()
);

-- Registros separados del presupuesto: ingresos, cuentas por cobrar y corte por mes.
create table if not exists public.financial_records (
  user_id uuid primary key references auth.users(id) on delete cascade,
  incomes jsonb not null default '[]'::jsonb check (jsonb_typeof(incomes) = 'array'),
  loans jsonb not null default '[]'::jsonb check (jsonb_typeof(loans) = 'array'),
  periods jsonb not null default '{}'::jsonb check (jsonb_typeof(periods) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.budgets enable row level security;
alter table public.bank_accounts enable row level security;
alter table public.expenses enable row level security;
alter table public.scenarios enable row level security;
alter table public.financial_records enable row level security;

drop policy if exists "Users manage own budget" on public.budgets;
create policy "Users manage own budget" on public.budgets for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own accounts" on public.bank_accounts;
create policy "Users manage own accounts" on public.bank_accounts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own expenses" on public.expenses;
create policy "Users manage own expenses" on public.expenses for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own scenarios" on public.scenarios;
create policy "Users manage own scenarios" on public.scenarios for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own financial records" on public.financial_records;
create policy "Users manage own financial records" on public.financial_records for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
revoke all on public.budgets, public.bank_accounts, public.expenses, public.scenarios, public.financial_records from anon, authenticated;
grant select, insert, update, delete on public.budgets, public.bank_accounts, public.expenses, public.scenarios, public.financial_records to authenticated;

-- Transactional replacements: if an insert fails, the previous list is preserved.
create or replace function public.replace_bank_accounts(items jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if pg_catalog.jsonb_typeof(items) <> 'array' then raise exception 'Expected account array'; end if;
  delete from public.bank_accounts where user_id = auth.uid();
  insert into public.bank_accounts (id, user_id, name, balance)
    select x.id, auth.uid(), x.name, x.balance
    from pg_catalog.jsonb_to_recordset(items) as x(id text, name text, balance bigint);
end;
$$;

create or replace function public.replace_expenses(items jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if pg_catalog.jsonb_typeof(items) <> 'array' then raise exception 'Expected expense array'; end if;
  delete from public.expenses where user_id = auth.uid();
  insert into public.expenses (id, user_id, date, amount, concept, category_id, item_id)
    select x.id, auth.uid(), x.date, x.amount, x.concept, x.category_id, x.item_id
    from pg_catalog.jsonb_to_recordset(items) as x(id text, date date, amount bigint, concept text, category_id text, item_id text);
end;
$$;

revoke all on function public.replace_bank_accounts(jsonb) from public, anon;
revoke all on function public.replace_expenses(jsonb) from public, anon;
grant execute on function public.replace_bank_accounts(jsonb) to authenticated;
grant execute on function public.replace_expenses(jsonb) to authenticated;
