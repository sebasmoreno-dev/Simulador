import { NextRequest } from 'next/server';
import { ApiError, getUserClient, isDebtPayment, jsonError, readJson } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!isDebtPayment(body)) throw new ApiError('El abono no es válido.');
    const { data, error } = await db.rpc('register_debt_payment', {
      p_account_id: body.accountId,
      p_amount: body.amount,
      p_date: body.date,
      p_source_account_id: body.sourceAccountId,
    });
    if (error) throw new ApiError(error.message, 400);
    const result = data as { debtBalance: number; sourceBalance: number | null };
    return Response.json({ balance: result.debtBalance, sourceBalance: result.sourceBalance });
  } catch (error) { return jsonError(error); }
}
