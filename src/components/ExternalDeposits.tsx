'use client';

import { useMemo, useState } from 'react';
import type { BankAccount, ExternalDeposit } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './AccountTransfers.module.scss';

type NewDeposit = Omit<ExternalDeposit, 'id' | 'accountId'> & { accountId: string };
type Props = {
  accounts: BankAccount[];
  deposits: ExternalDeposit[];
  onCreate: (deposit: NewDeposit) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};
const today = () => new Date().toLocaleDateString('en-CA');
const amountInput = (value: string) => formatNumber(parseAmount(value)) === '0' ? '' : formatNumber(parseAmount(value));
const typeLabel = (account: BankAccount) => account.account_type === 'terceros' ? 'Terceros' : 'Liquidez';

export default function ExternalDeposits({ accounts, deposits, onCreate, onDelete }: Props) {
  // Outside money can only land in liquidez or terceros accounts (the database enforces it too).
  const targetAccounts = useMemo(
    () => accounts.filter(account => account.account_type === 'liquidez' || account.account_type === 'terceros'),
    [accounts],
  );
  const [accountId, setAccountId] = useState('');
  const [payer, setPayer] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [concept, setConcept] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const accountName = (id: string | null) => (id && accounts.find(account => account.id === id)?.name) || 'Cuenta eliminada';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const account = targetAccounts.find(item => item.id === accountId);
    const value = parseAmount(amount);
    if (!account || !date || value <= 0) { setError('Elige la cuenta, la fecha y el valor.'); return; }
    setSaving(true);
    try {
      await onCreate({ date, amount: value, concept: concept.trim(), payer: payer.trim(), accountId: account.id });
      setAmount('');
      setConcept('');
      setPayer('');
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo registrar la consignación.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (deposit: ExternalDeposit) => {
    setError('');
    try {
      await onDelete(deposit.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo eliminar la consignación.');
    }
  };

  return <div className={styles.columns}>
    <form className={styles.form} onSubmit={submit}>
      <h3>Consignación de un tercero</h3>
      <p>Registra dinero que otra persona te envía a una cuenta de liquidez o de terceros. Suma al saldo de la cuenta, pero no cuenta como ingreso del mes.</p>
      <label htmlFor="deposit-account">Cuenta que recibe</label>
      <select id="deposit-account" required value={accountId} onChange={event => setAccountId(event.target.value)}>
        <option value="" disabled>Elige la cuenta</option>
        {targetAccounts.map(account => <option key={account.id} value={account.id}>{account.name} · {typeLabel(account)} · Saldo {formatCOP(account.balance)}</option>)}
      </select>
      <label htmlFor="deposit-payer">De (opcional)</label>
      <input id="deposit-payer" type="text" maxLength={80} placeholder="Ej. Juan Pérez" value={payer} onChange={event => setPayer(event.target.value)} />
      <label htmlFor="deposit-amount">Valor (COP)</label>
      <div className={styles.amount}>
        <span>$</span>
        <input id="deposit-amount" inputMode="numeric" required placeholder="Ej. 350000" value={amount} onChange={event => setAmount(amountInput(event.target.value))} />
      </div>
      <label htmlFor="deposit-date">Fecha</label>
      <input id="deposit-date" type="date" required value={date} onChange={event => setDate(event.target.value)} />
      <label htmlFor="deposit-concept">Concepto (opcional)</label>
      <input id="deposit-concept" type="text" maxLength={100} placeholder="Ej. Dinero para pagar el arriendo" value={concept} onChange={event => setConcept(event.target.value)} />
      {!targetAccounts.length && <p className={styles.hint}>Necesitas al menos una cuenta de tipo Liquidez disponible o Dinero de terceros.</p>}
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} type="submit" disabled={saving || !targetAccounts.length}>{saving ? 'Registrando…' : '＋ Registrar consignación'}</button>
    </form>

    <div className={styles.list}>
      <h3>Consignaciones de terceros</h3>
      <p>Eliminar una consignación descuenta el dinero de la cuenta que lo recibió.</p>
      {deposits.length ? <div className={styles.rows}>
        {deposits.map(deposit => <div className={styles.row} key={deposit.id}>
          <div className={styles.detail}>
            <b>{deposit.payer || 'Tercero'} → {accountName(deposit.accountId)}</b>
            <small>{new Date(`${deposit.date}T12:00:00`).toLocaleDateString('es-CO')}{deposit.concept ? ` · ${deposit.concept}` : ''}</small>
          </div>
          <strong>{formatCOP(deposit.amount)}</strong>
          <button className={styles.delete} aria-label={`Eliminar consignación de ${formatCOP(deposit.amount)}`} onClick={() => remove(deposit)}>Eliminar</button>
        </div>)}
      </div> : <div className={styles.empty}>Todavía no hay consignaciones de terceros.</div>}
    </div>
  </div>;
}
