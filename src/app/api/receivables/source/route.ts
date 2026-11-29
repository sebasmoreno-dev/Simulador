import { NextRequest } from 'next/server';
import { ApiError, getUserClient, isReceivableSourceChange, jsonError, readJson } from '@/lib/supabase/server';

// Cambia la cuenta de origen de un préstamo y mueve el saldo pendiente entre cuentas.
export async function PUT(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!isReceivableSourceChange(body)) throw new ApiError('La cuenta de origen no es válida.');
    const { data, error } = await db.rpc('update_receivable_source', { p_id: body.loanId, p_source_account_id: body.sourceAccountId });
    if (error) throw new ApiError(error.message, 400);
    return Response.json({ accounts: data as { id: string; balance: number }[] });
  } catch (error) { return jsonError(error); }
}
