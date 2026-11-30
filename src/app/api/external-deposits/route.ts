import { NextRequest } from 'next/server';
import { ApiError, getUserClient, isExternalDepositInput, jsonError, readJson } from '@/lib/supabase/server';

// Spanish messages for the known errors raised by the deposit functions.
const DEPOSIT_ERRORS: Record<string, string> = {
  'Deposit account not found': 'La cuenta no existe o no es de liquidez ni de terceros.',
  'Deposit amount must be positive': 'El valor de la consignación debe ser mayor que cero.',
  'Deposit account has insufficient balance': 'No se puede revertir: la cuenta ya no tiene ese saldo.',
  'Deposit not found': 'La consignación no existe.',
};
const depositError = (message: string) => new ApiError(DEPOSIT_ERRORS[message] ?? message, 400);

// Records money sent by an outside person into a liquidez or terceros account.
export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!isExternalDepositInput(body)) throw new ApiError('Los datos de la consignación no son válidos.');
    const { data, error } = await db.rpc('create_external_deposit', {
      p_id: body.id,
      p_date: body.date,
      p_amount: body.amount,
      p_concept: body.concept.trim(),
      p_payer: body.payer.trim(),
      p_account_id: body.accountId,
    });
    if (error) throw depositError(error.message);
    return Response.json({ balance: data as number });
  } catch (error) { return jsonError(error); }
}

// Deletes a deposit and takes the amount back out of the account.
export async function DELETE(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.depositId !== 'string' || !body.depositId) throw new ApiError('La consignación no es válida.');
    const { data, error } = await db.rpc('delete_external_deposit', { p_id: body.depositId });
    if (error) throw depositError(error.message);
    return Response.json({ balance: data as number | null });
  } catch (error) { return jsonError(error); }
}
