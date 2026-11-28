import { NextRequest } from 'next/server';
import { getUserClient, jsonError, readJson, ApiError } from '@/lib/supabase/server';

const validDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
function validRecords(body: any) {
  return body && Array.isArray(body.incomes) && body.incomes.length <= 5000 && body.incomes.every((x: any) => x && typeof x.id === 'string' && validDate(x.date) && Number.isSafeInteger(x.amount) && x.amount > 0 && typeof x.concept === 'string' && x.concept.trim() && x.concept.length <= 100 && ['ordinary', 'extraordinary'].includes(x.kind) && typeof x.destination === 'string' && x.destination.length <= 100)
    && Array.isArray(body.loans) && body.loans.length <= 5000 && body.loans.every((x: any) => x && typeof x.id === 'string' && typeof x.person === 'string' && x.person.trim() && x.person.length <= 80 && typeof x.concept === 'string' && x.concept.length <= 100 && Number.isSafeInteger(x.amount) && x.amount > 0 && Array.isArray(x.repayments) && x.repayments.every((r: any) => r && validDate(r.date) && Number.isSafeInteger(r.amount) && r.amount > 0) && x.repayments.reduce((sum: number, r: any) => sum + r.amount, 0) <= x.amount && validDate(x.date) && validDate(x.dueDate))
    && body.periods && typeof body.periods === 'object' && !Array.isArray(body.periods) && Object.entries(body.periods).every(([key, x]: [string, any]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(key) && x && Number.isSafeInteger(x.openingBalance) && x.openingBalance >= 0 && typeof x.closed === 'boolean');
}

export async function PUT(request: NextRequest) {
  try {
    const { db, user } = await getUserClient(request);
    const body = await readJson(request);
    if (!validRecords(body)) throw new ApiError('Los ingresos, préstamos o períodos tienen datos no válidos.');
    const { error } = await db.from('financial_records').upsert({ user_id: user.id, incomes: body.incomes, loans: body.loans, periods: body.periods, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
