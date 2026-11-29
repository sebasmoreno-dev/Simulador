'use client';

import { useMemo, useState } from 'react';
import type { AccountTransfer, BankAccount } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './AccountTransfers.module.scss';

type NewTransfer = Omit<AccountTransfer, 'id' | 'fromAccountId' | 'toAccountId'> & { fromAccountId: string; toAccountId: string };
type Props = {
  accounts: BankAccount[];
  transfers: AccountTransfer[];
  onCreate: (transfer: NewTransfer) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};
const today = () => new Date().toLocaleDateString('en-CA');
const amountInput = (value: string) => formatNumber(parseAmount(value)) === '0' ? '' : formatNumber(parseAmount(value));

export default function AccountTransfers({ accounts, transfers, onCreate, onDelete }: Props) {
  // Solo las cuentas de liquidez participan en transferencias y retiros.
  const liquidAccounts = useMemo(() => accounts.filter(account => account.account_type === 'liquidez'), [accounts]);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [concept, setConcept] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const accountName = (id: string | null) => (id && accounts.find(account => account.id === id)?.name) || 'Cuenta eliminada';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const from = liquidAccounts.find(account => account.id === fromId);
    const to = liquidAccounts.find(account => account.id === toId);
    const value = parseAmount(amount);
    if (!from || !to || !date || value <= 0) { setError('Elige las dos cuentas, la fecha y el valor.'); return; }
    if (from.id === to.id) { setError('Elige dos cuentas distintas.'); return; }
    if (value > from.balance) { setError(`La cuenta ${from.name} solo tiene ${formatCOP(from.balance)}.`); return; }
    setSaving(true);
    try {
      await onCreate({ date, amount: value, concept: concept.trim(), fromAccountId: from.id, toAccountId: to.id });
      setAmount('');
      setConcept('');
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo registrar la transferencia.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (transfer: AccountTransfer) => {
    setError('');
    try {
      await onDelete(transfer.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo eliminar la transferencia.');
    }
  };

  const accountOption = (account: BankAccount) => <option key={account.id} value={account.id}>{account.name} · Saldo {formatCOP(account.balance)}</option>;

  return <div className={styles.columns}>
    <form className={styles.form} onSubmit={submit}>
      <h3>Transferir o retirar</h3>
      <p>Mueve dinero entre tus cuentas de liquidez, por ejemplo un retiro del banco a tu efectivo. No cuenta como gasto.</p>
      <label htmlFor="transfer-from">Desde</label>
      <select id="transfer-from" required value={fromId} onChange={event => setFromId(event.target.value)}>
        <option value="" disabled>Cuenta de origen</option>
        {liquidAccounts.map(accountOption)}
      </select>
      <label htmlFor="transfer-to">Hacia</label>
      <select id="transfer-to" required value={toId} onChange={event => setToId(event.target.value)}>
        <option value="" disabled>Cuenta de destino</option>
        {liquidAccounts.filter(account => account.id !== fromId).map(accountOption)}
      </select>
      <label htmlFor="transfer-amount">Valor (COP)</label>
      <div className={styles.amount}>
        <span>$</span>
        <input id="transfer-amount" inputMode="numeric" required placeholder="Ej. 200000" value={amount} onChange={event => setAmount(amountInput(event.target.value))} />
      </div>
      <label htmlFor="transfer-date">Fecha</label>
      <input id="transfer-date" type="date" required value={date} onChange={event => setDate(event.target.value)} />
      <label htmlFor="transfer-concept">Concepto (opcional)</label>
      <input id="transfer-concept" type="text" maxLength={100} placeholder="Ej. Retiro en cajero" value={concept} onChange={event => setConcept(event.target.value)} />
      {liquidAccounts.length < 2 && <p className={styles.hint}>Necesitas al menos dos cuentas de liquidez. Para el efectivo, agrega una cuenta «Efectivo» de tipo Liquidez disponible.</p>}
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} type="submit" disabled={saving || liquidAccounts.length < 2}>{saving ? 'Registrando…' : '⇄ Registrar transferencia'}</button>
    </form>

    <div className={styles.list}>
      <h3>Transferencias</h3>
      <p>Eliminar una transferencia devuelve el dinero a la cuenta de origen.</p>
      {transfers.length ? <div className={styles.rows}>
        {transfers.map(transfer => <div className={styles.row} key={transfer.id}>
          <div className={styles.detail}>
            <b>{accountName(transfer.fromAccountId)} → {accountName(transfer.toAccountId)}</b>
            <small>{new Date(`${transfer.date}T12:00:00`).toLocaleDateString('es-CO')}{transfer.concept ? ` · ${transfer.concept}` : ''}</small>
          </div>
          <strong>{formatCOP(transfer.amount)}</strong>
          <button className={styles.delete} aria-label={`Eliminar transferencia de ${formatCOP(transfer.amount)}`} onClick={() => remove(transfer)}>Eliminar</button>
        </div>)}
      </div> : <div className={styles.empty}>Todavía no hay transferencias.</div>}
    </div>
  </div>;
}
