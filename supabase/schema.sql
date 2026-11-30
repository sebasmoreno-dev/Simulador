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
  account_type text not null default 'liquidez' check (account_type in ('liquidez', 'activo_no_liquido', 'pasivo', 'terceros')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.bank_accounts add column if not exists account_type text not null default 'liquidez';
alter table public.bank_accounts drop constraint if exists bank_accounts_account_type_check;
alter table public.bank_accounts add constraint bank_accounts_account_type_check check (account_type in ('liquidez', 'activo_no_liquido', 'pasivo', 'terceros'));
create index if not exists bank_accounts_user_id_idx on public.bank_accounts(user_id);

create table if not exists public.debt_payments (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id text not null,
  payment_date date not null,
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (user_id, account_id) references public.bank_accounts(user_id, id) on delete cascade
);
create index if not exists debt_payments_user_account_date_idx on public.debt_payments(user_id, account_id, payment_date desc);
-- Cuenta de donde salió el dinero del abono (opcional; se conserva el abono si la cuenta se elimina).
alter table public.debt_payments add column if not exists source_account_id text;
alter table public.debt_payments drop constraint if exists debt_payments_source_account_fk;
alter table public.debt_payments add constraint debt_payments_source_account_fk foreign key (user_id, source_account_id)
  references public.bank_accounts(user_id, id) on delete set null (source_account_id);
create index if not exists debt_payments_source_account_idx on public.debt_payments(user_id, source_account_id) where source_account_id is not null;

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
-- Cuenta de liquidez de donde salió el dinero del gasto (null en gastos antiguos y en los creados por abonos a deudas).
alter table public.expenses add column if not exists account_id text;
alter table public.expenses drop constraint if exists expenses_account_fk;
alter table public.expenses add constraint expenses_account_fk foreign key (user_id, account_id)
  references public.bank_accounts(user_id, id) on delete set null (account_id);
create index if not exists expenses_account_idx on public.expenses(user_id, account_id) where account_id is not null;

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

create table if not exists public.receivables (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  person text not null check (char_length(person) between 1 and 80),
  concept text not null default '',
  amount bigint not null check (amount > 0),
  repayments jsonb not null default '[]'::jsonb check (jsonb_typeof(repayments) = 'array'),
  date date not null,
  due_date date not null,
  source_account_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint receivables_source_account_fk foreign key (user_id, source_account_id)
    references public.bank_accounts(user_id, id) on delete set null (source_account_id)
);
create index if not exists receivables_user_due_date_idx on public.receivables(user_id, due_date);
create index if not exists receivables_source_account_idx on public.receivables(user_id, source_account_id) where source_account_id is not null;

-- Transferencias entre cuentas de liquidez (retiros a efectivo, consignaciones, banco a banco).
-- Si se elimina una cuenta, la transferencia se conserva con esa cuenta en null.
create table if not exists public.account_transfers (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  amount bigint not null check (amount > 0),
  concept text not null default '' check (char_length(concept) <= 100),
  from_account_id text,
  to_account_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint account_transfers_distinct_accounts check (from_account_id <> to_account_id),
  constraint account_transfers_from_account_fk foreign key (user_id, from_account_id)
    references public.bank_accounts(user_id, id) on delete set null (from_account_id),
  constraint account_transfers_to_account_fk foreign key (user_id, to_account_id)
    references public.bank_accounts(user_id, id) on delete set null (to_account_id)
);
create index if not exists account_transfers_user_date_idx on public.account_transfers(user_id, date desc);
create index if not exists account_transfers_from_account_idx on public.account_transfers(user_id, from_account_id) where from_account_id is not null;
create index if not exists account_transfers_to_account_idx on public.account_transfers(user_id, to_account_id) where to_account_id is not null;

-- Money sent by an outside person into one of my liquidez or terceros accounts.
-- If the account is deleted, the deposit is kept with account_id set to null.
create table if not exists public.external_deposits (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  amount bigint not null check (amount > 0),
  concept text not null default '' check (char_length(concept) <= 100),
  payer text not null default '' check (char_length(payer) <= 80),
  account_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint external_deposits_account_fk foreign key (user_id, account_id)
    references public.bank_accounts(user_id, id) on delete set null (account_id)
);
create index if not exists external_deposits_user_date_idx on public.external_deposits(user_id, date desc);
create index if not exists external_deposits_account_idx on public.external_deposits(user_id, account_id) where account_id is not null;

-- Migrate existing JSON loans once; old records have no linked source account.
insert into public.receivables (id, user_id, person, concept, amount, repayments, date, due_date)
select loan->>'id', fr.user_id, loan->>'person', coalesce(loan->>'concept', ''), (loan->>'amount')::bigint,
       coalesce(loan->'repayments', '[]'::jsonb), (loan->>'date')::date, (loan->>'dueDate')::date
from public.financial_records fr
cross join lateral pg_catalog.jsonb_array_elements(fr.loans) as rows(loan)
where pg_catalog.jsonb_typeof(fr.loans) = 'array'
on conflict (user_id, id) do nothing;
update public.financial_records set loans = '[]'::jsonb where loans <> '[]'::jsonb;

alter table public.budgets enable row level security;
alter table public.bank_accounts enable row level security;
alter table public.debt_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.scenarios enable row level security;
alter table public.financial_records enable row level security;
alter table public.receivables enable row level security;
alter table public.account_transfers enable row level security;
alter table public.external_deposits enable row level security;

drop policy if exists "Users manage own budget" on public.budgets;
create policy "Users manage own budget" on public.budgets for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own accounts" on public.bank_accounts;
create policy "Users manage own accounts" on public.bank_accounts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own debt payments" on public.debt_payments;
create policy "Users manage own debt payments" on public.debt_payments for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own expenses" on public.expenses;
create policy "Users manage own expenses" on public.expenses for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own scenarios" on public.scenarios;
create policy "Users manage own scenarios" on public.scenarios for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own financial records" on public.financial_records;
create policy "Users manage own financial records" on public.financial_records for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own receivables" on public.receivables;
create policy "Users manage own receivables" on public.receivables for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own account transfers" on public.account_transfers;
create policy "Users manage own account transfers" on public.account_transfers for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own external deposits" on public.external_deposits;
create policy "Users manage own external deposits" on public.external_deposits for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
revoke all on public.budgets, public.bank_accounts, public.debt_payments, public.expenses, public.scenarios, public.financial_records, public.receivables from anon, authenticated;
grant select, insert, update, delete on public.budgets, public.bank_accounts, public.debt_payments, public.expenses, public.scenarios, public.financial_records, public.receivables to authenticated;
grant usage, select on sequence public.debt_payments_id_seq to authenticated;
revoke all on public.account_transfers from anon, authenticated;
grant select, insert, delete on public.account_transfers to authenticated;
revoke all on public.external_deposits from anon, authenticated;
grant select, insert, delete on public.external_deposits to authenticated;

-- Transactional replacements: if an insert fails, the previous list is preserved.
create or replace function public.replace_bank_accounts(items jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if pg_catalog.jsonb_typeof(items) <> 'array' then raise exception 'Expected account array'; end if;
  insert into public.bank_accounts (id, user_id, name, balance, account_type)
    select x.id, auth.uid(), x.name, x.balance, coalesce(x.account_type, 'liquidez')
    from pg_catalog.jsonb_to_recordset(items) as x(id text, name text, balance bigint, account_type text)
    on conflict (user_id, id) do update set name = excluded.name, balance = excluded.balance, account_type = excluded.account_type;
  delete from public.bank_accounts a where a.user_id = auth.uid()
    and not exists (select 1 from pg_catalog.jsonb_to_recordset(items) as x(id text) where x.id = a.id);
end;
$$;

-- Firmas anteriores: se eliminan para que no queden sobrecargas sin movimiento de cuentas.
drop function if exists public.register_debt_payment(text, bigint, date);
drop function if exists public.register_debt_payment(text, bigint, date, text);
drop function if exists public.repay_receivable(text, bigint, date);

-- Abono a una deuda: baja el pasivo y, si se indica, descuenta el dinero de la cuenta de origen.
-- Si llega p_expense_id, registra también el gasto del abono en la misma transacción. Ese gasto
-- queda sin cuenta para que eliminarlo no devuelva dinero de un abono que sigue vigente.
create or replace function public.register_debt_payment(p_account_id text, p_amount bigint, p_date date, p_source_account_id text, p_expense_id text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  remaining bigint;
  debt_name text;
  source_balance bigint := null;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Payment amount must be positive'; end if;
  select balance, name into remaining, debt_name from public.bank_accounts
    where user_id = auth.uid() and id = p_account_id and account_type = 'pasivo' for update;
  if not found then raise exception 'Debt account not found'; end if;
  if p_amount > remaining then raise exception 'Payment exceeds outstanding debt'; end if;
  if p_source_account_id is not null then
    update public.bank_accounts set balance = balance - p_amount
      where user_id = auth.uid() and id = p_source_account_id and id <> p_account_id
        and account_type <> 'pasivo' and balance >= p_amount
      returning balance into source_balance;
    if not found then raise exception 'Source account not found or insufficient balance'; end if;
  end if;
  update public.bank_accounts set balance = balance - p_amount where user_id = auth.uid() and id = p_account_id;
  insert into public.debt_payments (user_id, account_id, payment_date, amount, source_account_id)
    values (auth.uid(), p_account_id, p_date, p_amount, p_source_account_id);
  if p_expense_id is not null then
    insert into public.expenses (id, user_id, date, amount, concept, category_id, item_id, account_id)
      values (p_expense_id, auth.uid(), p_date, p_amount, pg_catalog.left('Abono de deuda: ' || debt_name, 100), 'deuda', 'abono_deuda', null);
  end if;
  return pg_catalog.jsonb_build_object('debtBalance', remaining - p_amount, 'sourceBalance', source_balance, 'expenseConcept',
    case when p_expense_id is null then null else pg_catalog.left('Abono de deuda: ' || debt_name, 100) end);
end;
$$;

-- Gasto pagado desde una cuenta de liquidez: lo registra y descuenta el saldo en la misma transacción.
create or replace function public.create_expense(p_id text, p_date date, p_amount bigint, p_concept text, p_category_id text, p_item_id text, p_account_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  new_balance bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Expense amount must be positive'; end if;
  update public.bank_accounts set balance = balance - p_amount
    where user_id = auth.uid() and id = p_account_id and account_type = 'liquidez' and balance >= p_amount
    returning balance into new_balance;
  if not found then raise exception 'Account not found or insufficient balance'; end if;
  insert into public.expenses (id, user_id, date, amount, concept, category_id, item_id, account_id)
    values (p_id, auth.uid(), p_date, p_amount, p_concept, p_category_id, p_item_id, p_account_id);
  return new_balance;
end;
$$;

-- Transferencia entre dos cuentas de liquidez. Devuelve [{id, balance}] de las dos cuentas.
create or replace function public.create_account_transfer(p_id text, p_date date, p_amount bigint, p_concept text, p_from_account_id text, p_to_account_id text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  from_balance bigint;
  to_balance bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Transfer amount must be positive'; end if;
  if p_from_account_id is null or p_to_account_id is null or p_from_account_id = p_to_account_id then
    raise exception 'Transfer accounts must be different';
  end if;
  update public.bank_accounts set balance = balance - p_amount
    where user_id = auth.uid() and id = p_from_account_id and account_type = 'liquidez' and balance >= p_amount
    returning balance into from_balance;
  if not found then raise exception 'Source account not found or insufficient balance'; end if;
  update public.bank_accounts set balance = balance + p_amount
    where user_id = auth.uid() and id = p_to_account_id and account_type = 'liquidez'
    returning balance into to_balance;
  if not found then raise exception 'Destination account not found'; end if;
  insert into public.account_transfers (id, user_id, date, amount, concept, from_account_id, to_account_id)
    values (p_id, auth.uid(), p_date, p_amount, coalesce(p_concept, ''), p_from_account_id, p_to_account_id);
  return pg_catalog.jsonb_build_array(
    pg_catalog.jsonb_build_object('id', p_from_account_id, 'balance', from_balance),
    pg_catalog.jsonb_build_object('id', p_to_account_id, 'balance', to_balance));
end;
$$;

-- Revierte una transferencia: el dinero vuelve al origen. Falla si el destino ya no tiene ese saldo.
-- Si alguna de las cuentas fue eliminada, solo se ajusta la que existe. Devuelve [{id, balance}].
create or replace function public.delete_account_transfer(p_id text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  transfer public.account_transfers%rowtype;
  changed jsonb := '[]'::jsonb;
  new_balance bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.account_transfers where user_id = auth.uid() and id = p_id returning * into transfer;
  if not found then raise exception 'Transfer not found'; end if;
  if transfer.to_account_id is not null then
    update public.bank_accounts set balance = balance - transfer.amount
      where user_id = auth.uid() and id = transfer.to_account_id and balance >= transfer.amount
      returning balance into new_balance;
    if not found and exists (select 1 from public.bank_accounts where user_id = auth.uid() and id = transfer.to_account_id) then
      raise exception 'Destination account has insufficient balance';
    end if;
    if found then
      changed := changed || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', transfer.to_account_id, 'balance', new_balance));
    end if;
  end if;
  if transfer.from_account_id is not null then
    update public.bank_accounts set balance = balance + transfer.amount
      where user_id = auth.uid() and id = transfer.from_account_id
      returning balance into new_balance;
    if found then
      changed := changed || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', transfer.from_account_id, 'balance', new_balance));
    end if;
  end if;
  return changed;
end;
$$;

-- Elimina un gasto y devuelve el monto a su cuenta si todavía existe. Devuelve el nuevo saldo o null.
create or replace function public.delete_expense(p_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  expense public.expenses%rowtype;
  new_balance bigint := null;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.expenses where user_id = auth.uid() and id = p_id returning * into expense;
  if not found then raise exception 'Expense not found'; end if;
  if expense.account_id is not null then
    update public.bank_accounts set balance = balance + expense.amount
      where user_id = auth.uid() and id = expense.account_id returning balance into new_balance;
  end if;
  return new_balance;
end;
$$;

create or replace function public.create_receivable(p_id text, p_person text, p_concept text, p_amount bigint, p_date date, p_due_date date, p_source_account_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  new_balance bigint := null;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Loan amount must be positive'; end if;
  if p_source_account_id is not null then
    update public.bank_accounts set balance = balance - p_amount
      where user_id = auth.uid() and id = p_source_account_id and account_type <> 'pasivo' and balance >= p_amount
      returning balance into new_balance;
    if not found then raise exception 'Source account not found or insufficient balance'; end if;
  end if;
  insert into public.receivables (id, user_id, person, concept, amount, date, due_date, source_account_id)
    values (p_id, auth.uid(), p_person, coalesce(p_concept, ''), p_amount, p_date, p_due_date, p_source_account_id);
  return new_balance;
end;
$$;

-- Devolución de un préstamo: el dinero entra a la cuenta elegida (o a ninguna si es null).
create or replace function public.repay_receivable(p_id text, p_payment_amount bigint, p_payment_date date, p_destination_account_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  loan public.receivables%rowtype;
  paid bigint;
  new_balance bigint := null;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_payment_amount is null or p_payment_amount <= 0 then raise exception 'Payment amount must be positive'; end if;
  select * into loan from public.receivables where user_id = auth.uid() and id = p_id for update;
  if not found then raise exception 'Receivable not found'; end if;
  select coalesce(sum((r.value->>'amount')::bigint), 0) into paid from pg_catalog.jsonb_array_elements(loan.repayments) as r(value);
  if paid + p_payment_amount > loan.amount then raise exception 'Payment exceeds outstanding receivable'; end if;
  if p_destination_account_id is not null then
    update public.bank_accounts set balance = balance + p_payment_amount
      where user_id = auth.uid() and id = p_destination_account_id and account_type <> 'pasivo'
      returning balance into new_balance;
    if not found then raise exception 'Destination account not found'; end if;
  end if;
  update public.receivables set repayments = repayments || pg_catalog.jsonb_build_array(
    pg_catalog.jsonb_build_object('date', p_payment_date, 'amount', p_payment_amount, 'accountId', p_destination_account_id)
  ) where user_id = auth.uid() and id = p_id;
  return new_balance;
end;
$$;

-- Cambia la cuenta de origen: el saldo pendiente vuelve a la cuenta anterior y sale de la nueva.
-- Las devoluciones ya registradas no se modifican. Devuelve [{id, balance}] de las cuentas afectadas.
create or replace function public.update_receivable_source(p_id text, p_source_account_id text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  loan public.receivables%rowtype;
  pending bigint;
  changed jsonb := '[]'::jsonb;
  new_balance bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into loan from public.receivables where user_id = auth.uid() and id = p_id for update;
  if not found then raise exception 'Receivable not found'; end if;
  if loan.source_account_id is not distinct from p_source_account_id then return changed; end if;
  select loan.amount - coalesce(sum((r.value->>'amount')::bigint), 0) into pending
    from pg_catalog.jsonb_array_elements(loan.repayments) as r(value);
  if loan.source_account_id is not null and pending > 0 then
    update public.bank_accounts set balance = balance + pending
      where user_id = auth.uid() and id = loan.source_account_id returning balance into new_balance;
    if found then
      changed := changed || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', loan.source_account_id, 'balance', new_balance));
    end if;
  end if;
  if p_source_account_id is not null then
    update public.bank_accounts set balance = balance - pending
      where user_id = auth.uid() and id = p_source_account_id and account_type <> 'pasivo' and balance >= pending
      returning balance into new_balance;
    if not found then raise exception 'Source account not found or insufficient balance'; end if;
    changed := changed || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', p_source_account_id, 'balance', new_balance));
  end if;
  update public.receivables set source_account_id = p_source_account_id where user_id = auth.uid() and id = p_id;
  return changed;
end;
$$;

create or replace function public.delete_receivable(p_id text)
returns void language plpgsql set search_path = '' as $$
declare
  loan public.receivables%rowtype;
  paid bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into loan from public.receivables where user_id = auth.uid() and id = p_id for update;
  if not found then return; end if;
  select coalesce(sum((r.value->>'amount')::bigint), 0) into paid from pg_catalog.jsonb_array_elements(loan.repayments) as r(value);
  if loan.source_account_id is not null then
    update public.bank_accounts set balance = balance + loan.amount - paid where user_id = auth.uid() and id = loan.source_account_id;
  end if;
  delete from public.receivables where user_id = auth.uid() and id = p_id;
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

-- Deposit from an outside person: adds the amount to a liquidez or terceros account and records it
-- in the same transaction. Returns the account's new balance.
create or replace function public.create_external_deposit(p_id text, p_date date, p_amount bigint, p_concept text, p_payer text, p_account_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  new_balance bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Deposit amount must be positive'; end if;
  update public.bank_accounts set balance = balance + p_amount
    where user_id = auth.uid() and id = p_account_id and account_type in ('liquidez', 'terceros')
    returning balance into new_balance;
  if not found then raise exception 'Deposit account not found'; end if;
  insert into public.external_deposits (id, user_id, date, amount, concept, payer, account_id)
    values (p_id, auth.uid(), p_date, p_amount, coalesce(p_concept, ''), coalesce(p_payer, ''), p_account_id);
  return new_balance;
end;
$$;

-- Reverts a deposit: takes the amount back out of the account. Fails if the account no longer has
-- that money. If the account was deleted, only the record is removed and null is returned.
create or replace function public.delete_external_deposit(p_id text)
returns bigint language plpgsql set search_path = '' as $$
declare
  deposit public.external_deposits%rowtype;
  new_balance bigint := null;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.external_deposits where user_id = auth.uid() and id = p_id returning * into deposit;
  if not found then raise exception 'Deposit not found'; end if;
  if deposit.account_id is not null then
    update public.bank_accounts set balance = balance - deposit.amount
      where user_id = auth.uid() and id = deposit.account_id and balance >= deposit.amount
      returning balance into new_balance;
    if not found and exists (select 1 from public.bank_accounts where user_id = auth.uid() and id = deposit.account_id) then
      raise exception 'Deposit account has insufficient balance';
    end if;
  end if;
  return new_balance;
end;
$$;

revoke all on function public.replace_bank_accounts(jsonb) from public, anon;
revoke all on function public.replace_expenses(jsonb) from public, anon;
revoke all on function public.register_debt_payment(text, bigint, date, text, text) from public, anon;
revoke all on function public.create_expense(text, date, bigint, text, text, text, text) from public, anon;
revoke all on function public.delete_expense(text) from public, anon;
revoke all on function public.create_account_transfer(text, date, bigint, text, text, text) from public, anon;
revoke all on function public.delete_account_transfer(text) from public, anon;
revoke all on function public.create_receivable(text, text, text, bigint, date, date, text) from public, anon;
revoke all on function public.repay_receivable(text, bigint, date, text) from public, anon;
revoke all on function public.update_receivable_source(text, text) from public, anon;
revoke all on function public.delete_receivable(text) from public, anon;
revoke all on function public.create_external_deposit(text, date, bigint, text, text, text) from public, anon;
revoke all on function public.delete_external_deposit(text) from public, anon;
grant execute on function public.replace_bank_accounts(jsonb) to authenticated;
grant execute on function public.replace_expenses(jsonb) to authenticated;
grant execute on function public.register_debt_payment(text, bigint, date, text, text) to authenticated;
grant execute on function public.create_expense(text, date, bigint, text, text, text, text) to authenticated;
grant execute on function public.delete_expense(text) to authenticated;
grant execute on function public.create_account_transfer(text, date, bigint, text, text, text) to authenticated;
grant execute on function public.delete_account_transfer(text) to authenticated;
grant execute on function public.create_receivable(text, text, text, bigint, date, date, text) to authenticated;
grant execute on function public.repay_receivable(text, bigint, date, text) to authenticated;
grant execute on function public.update_receivable_source(text, text) to authenticated;
grant execute on function public.delete_receivable(text) to authenticated;
grant execute on function public.create_external_deposit(text, date, bigint, text, text, text) to authenticated;
grant execute on function public.delete_external_deposit(text) to authenticated;
