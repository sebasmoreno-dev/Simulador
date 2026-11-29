import { NextRequest } from 'next/server';
import { getUserClient, isAccountList, jsonError, readJson, ApiError } from '@/lib/supabase/server';

export async function PUT(request: NextRequest) {
  try {
    const { db } = await getUserClient(request);
    const body = await readJson(request);
    if (!body || !isAccountList(body.accounts)) throw new ApiError('La lista de cuentas no es válida.');
    const { error } = await db.rpc('replace_bank_accounts', { items: body.accounts.map((account: { id: string; name: string; balance: number; account_type: string }) => ({ id: account.id, name: account.name.trim(), balance: account.balance, account_type: account.account_type })) });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) { return jsonError(error); }
}
