import { NextRequest } from 'next/server';
import { ApiError, getUserClient, jsonError, readJson } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.accountId !== 'string' || !Number.isSafeInteger(body.amount) || body.amount <= 0 || typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      throw new ApiError('El abono no es válido.');
    }
    const { data, error } = await db.rpc('register_debt_payment', { account_id: body.accountId, payment_amount: body.amount, payment_date: body.date });
    if (error) throw new ApiError(error.message, 400);
    return Response.json({ balance: data });
  } catch (error) { return jsonError(error); }
}
