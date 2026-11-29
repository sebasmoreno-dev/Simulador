import { NextRequest } from 'next/server';
import { getUserClient, isFinancialRecords, jsonError, readJson, ApiError } from '@/lib/supabase/server';

export async function PUT(request: NextRequest) {
  try {
    const { db, user } = await getUserClient(request);
    const body = await readJson(request);
    if (!isFinancialRecords(body)) throw new ApiError('Los ingresos, préstamos o períodos tienen datos no válidos.');
    const { error } = await db.from('financial_records').upsert({ user_id: user.id, incomes: body.incomes, periods: body.periods, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
