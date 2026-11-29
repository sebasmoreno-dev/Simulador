import { NextRequest } from 'next/server';
import { ApiError, getUserClient, jsonError, readJson } from '@/lib/supabase/server';

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.id !== 'string' || typeof body.person !== 'string' || !body.person.trim() || body.person.length > 80 || typeof body.concept !== 'string' || body.concept.length > 100 || !Number.isSafeInteger(body.amount) || body.amount <= 0 || !isDate(body.date) || !isDate(body.dueDate) || (body.sourceAccountId !== null && typeof body.sourceAccountId !== 'string')) throw new ApiError('Los datos del préstamo no son válidos.');
    const { data, error } = await db.rpc('create_receivable', { p_id: body.id, p_person: body.person.trim(), p_concept: body.concept, p_amount: body.amount, p_date: body.date, p_due_date: body.dueDate, p_source_account_id: body.sourceAccountId });
    if (error) throw new ApiError(error.message, 400);
    return Response.json({ balance: data });
  } catch (error) { return jsonError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.loanId !== 'string' || !Number.isSafeInteger(body.amount) || body.amount <= 0 || !isDate(body.date)) throw new ApiError('Los datos de la devolución no son válidos.');
    const { data, error } = await db.rpc('repay_receivable', { p_id: body.loanId, p_payment_amount: body.amount, p_payment_date: body.date });
    if (error) throw new ApiError(error.message, 400);
    return Response.json({ balance: data });
  } catch (error) { return jsonError(error); }
}

export async function DELETE(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.loanId !== 'string') throw new ApiError('El préstamo indicado no es válido.');
    const { error } = await db.rpc('delete_receivable', { p_id: body.loanId });
    if (error) throw new ApiError(error.message, 400);
    return Response.json({ deleted: true });
  } catch (error) { return jsonError(error); }
}
