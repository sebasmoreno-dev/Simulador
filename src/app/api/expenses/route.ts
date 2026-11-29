import { NextRequest } from 'next/server';
import { getUserClient, isExpenseInput, isExpenseList, jsonError, readJson, ApiError } from '@/lib/supabase/server';

// Mensajes en español para los errores conocidos de las funciones de gastos.
const EXPENSE_ERRORS: Record<string, string> = {
  'Account not found or insufficient balance': 'La cuenta no existe, no es de liquidez o no tiene saldo suficiente.',
  'Expense not found': 'El gasto no existe.',
};
const expenseError = (message: string) => new ApiError(EXPENSE_ERRORS[message] ?? message, 400);

// Solo se usa para migrar gastos guardados en el navegador; no mueve saldos de cuentas.
export async function PUT(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || !isExpenseList(body.expenses)) throw new ApiError('La lista de gastos no es válida.');
    const { error } = await db.rpc('replace_expenses', { items: body.expenses.map((entry: { id: string; date: string; amount: number; concept: string; categoryId: string; itemId: string }) => ({ id: entry.id, date: entry.date, amount: entry.amount, concept: entry.concept.trim(), category_id: entry.categoryId, item_id: entry.itemId })) });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}

// Registra un gasto y descuenta el monto de la cuenta de liquidez elegida.
export async function POST(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!isExpenseInput(body)) throw new ApiError('Los datos del gasto no son válidos.');
    const { data, error } = await db.rpc('create_expense', {
      p_id: body.id,
      p_date: body.date,
      p_amount: body.amount,
      p_concept: body.concept.trim(),
      p_category_id: body.categoryId,
      p_item_id: body.itemId,
      p_account_id: body.accountId,
    });
    if (error) throw expenseError(error.message);
    return Response.json({ balance: data as number });
  } catch (error) { return jsonError(error); }
}

// Elimina un gasto y devuelve el monto a su cuenta, si todavía existe.
export async function DELETE(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || typeof body.expenseId !== 'string' || !body.expenseId) throw new ApiError('El gasto no es válido.');
    const { data, error } = await db.rpc('delete_expense', { p_id: body.expenseId });
    if (error) throw expenseError(error.message);
    return Response.json({ balance: data as number | null });
  } catch (error) { return jsonError(error); }
}
