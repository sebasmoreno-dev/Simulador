import { NextRequest } from 'next/server';
import { ApiError, getUserClient, isAccountTransferInput, jsonError, readJson } from '@/lib/supabase/server';

// Mensajes en español para los errores conocidos de las funciones de transferencias.
const TRANSFER_ERRORS: Record<string, string> = {
  'Source account not found or insufficient balance': 'La cuenta de origen no existe, no es de liquidez o no tiene saldo suficiente.',
  'Destination account not found': 'La cuenta de destino no existe o no es de liquidez.',
  'Transfer accounts must be different': 'Elige dos cuentas distintas.',
  'Destination account has insufficient balance': 'No se puede revertir: la cuenta de destino ya no tiene ese saldo.',
  'Transfer not found': 'La transferencia no existe.',
};
const transferError = (message: string) => new ApiError(TRANSFER_ERRORS[message] ?? message, 400);

// Mueve dinero entre dos cuentas de liquidez (por ejemplo, un retiro a efectivo).
export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!isAccountTransferInput(body)) throw new ApiError('Los datos de la transferencia no son válidos.');
    const { data, error } = await db.rpc('create_account_transfer', {
      p_id: body.id,
      p_date: body.date,
      p_amount: body.amount,
      p_concept: body.concept.trim(),
      p_from_account_id: body.fromAccountId,
      p_to_account_id: body.toAccountId,
    });
    if (error) throw transferError(error.message);
    return Response.json({ accounts: data as { id: string; balance: number }[] });
  } catch (error) { return jsonError(error); }
}

// Elimina una transferencia y revierte los saldos.
export async function DELETE(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.transferId !== 'string' || !body.transferId) throw new ApiError('La transferencia no es válida.');
    const { data, error } = await db.rpc('delete_account_transfer', { p_id: body.transferId });
    if (error) throw transferError(error.message);
    return Response.json({ accounts: data as { id: string; balance: number }[] });
  } catch (error) { return jsonError(error); }
}
