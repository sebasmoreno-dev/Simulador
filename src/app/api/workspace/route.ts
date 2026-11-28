import { NextRequest } from 'next/server';
import { getUserClient, jsonError } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const [budget, accounts, expenses, scenarios, records] = await Promise.all([
      db.from('budgets').select('state').maybeSingle(),
      db.from('bank_accounts').select('id,name,balance').order('created_at'),
      db.from('expenses').select('id,date,amount,concept,category_id,item_id').order('date', { ascending: false }),
      db.from('scenarios').select('slots').maybeSingle(),
      db.from('financial_records').select('incomes,loans,periods').maybeSingle(),
    ]);
    const failure = [budget.error, accounts.error, expenses.error, scenarios.error, records.error].find(Boolean);
    if (failure) throw failure;
    return Response.json({
      budget: budget.data?.state ?? null,
      accounts: accounts.data ?? [],
      expenses: (expenses.data ?? []).map(row => ({ id: row.id, date: row.date, amount: row.amount, concept: row.concept, categoryId: row.category_id, itemId: row.item_id })),
      scenarios: scenarios.data?.slots ?? [null, null, null],
      incomes: records.data?.incomes ?? [], loans: records.data?.loans ?? [], periods: records.data?.periods ?? {},
    });
  } catch (error) { return jsonError(error); }
}
