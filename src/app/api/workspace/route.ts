import { NextRequest } from 'next/server';
import { getUserClient, jsonError } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const [budget, accounts, expenses, scenarios, records, receivables, transfers, deposits] = await Promise.all([
      db.from('budgets').select('state').maybeSingle(),
      db.from('bank_accounts').select('id,name,balance,account_type').order('created_at'),
      db.from('expenses').select('id,date,amount,concept,category_id,item_id,account_id').order('date', { ascending: false }),
      db.from('scenarios').select('slots').maybeSingle(),
      db.from('financial_records').select('incomes,loans,periods').maybeSingle(),
      db.from('receivables').select('id,person,concept,amount,repayments,date,due_date,source_account_id').order('date', { ascending: false }),
      db.from('account_transfers').select('id,date,amount,concept,from_account_id,to_account_id').order('date', { ascending: false }).order('created_at', { ascending: false }),
      db.from('external_deposits').select('id,date,amount,concept,payer,account_id').order('date', { ascending: false }).order('created_at', { ascending: false }),
    ]);
    const failure = [budget.error, accounts.error, expenses.error, scenarios.error, records.error, receivables.error, transfers.error, deposits.error].find(Boolean);
    if (failure) throw failure;
    return Response.json({
      budget: budget.data?.state ?? null,
      accounts: accounts.data ?? [],
      expenses: (expenses.data ?? []).map(row => ({ id: row.id, date: row.date, amount: row.amount, concept: row.concept, categoryId: row.category_id, itemId: row.item_id, accountId: row.account_id })),
      scenarios: scenarios.data?.slots ?? [null, null, null],
      incomes: records.data?.incomes ?? [], loans: (receivables.data ?? []).map(row => ({ id: row.id, person: row.person, concept: row.concept, amount: row.amount, repayments: row.repayments, date: row.date, dueDate: row.due_date, sourceAccountId: row.source_account_id })), periods: records.data?.periods ?? {},
      transfers: (transfers.data ?? []).map(row => ({ id: row.id, date: row.date, amount: row.amount, concept: row.concept, fromAccountId: row.from_account_id, toAccountId: row.to_account_id })),
      deposits: (deposits.data ?? []).map(row => ({ id: row.id, date: row.date, amount: row.amount, concept: row.concept, payer: row.payer, accountId: row.account_id })),
    });
  } catch (error) { return jsonError(error); }
}
