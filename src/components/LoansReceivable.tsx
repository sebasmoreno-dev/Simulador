'use client';
import { useMemo, useState } from 'react';
import type { BankAccount, LoanReceivable } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './FinancialRecords.module.scss';
// Reutiliza el modal de "Registrar abono" para que ambos flujos se vean igual.
import modalStyles from './AccountBalances.module.scss';

type NewLoan = Omit<LoanReceivable, 'repayments'>;
type Props = {
  loans: LoanReceivable[];
  accounts: BankAccount[];
  onCreate: (loan: NewLoan) => Promise<void>;
  onRepay: (loan: LoanReceivable, amount: number, date: string, destinationAccountId: string | null) => Promise<void>;
  onChangeSource: (loan: LoanReceivable, sourceAccountId: string | null) => Promise<void>;
  onDelete: (loanId: string) => Promise<void>;
};
type Repayment = { loan: LoanReceivable; amount: string; date: string; destinationId: string };

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const typeLabel = (account: BankAccount) => account.account_type === 'terceros' ? 'Terceros' : account.account_type === 'liquidez' ? 'Liquidez' : 'Activo no líquido';
const pendingOf = (loan: LoanReceivable) => loan.amount - loan.repayments.reduce((sum, item) => sum + item.amount, 0);
const errorMessage = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback;

export default function LoansReceivable({ loans, accounts, onCreate, onRepay, onChangeSource, onDelete }: Props) {
  const [person, setPerson] = useState('');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [dueDate, setDueDate] = useState('');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [repayment, setRepayment] = useState<Repayment | null>(null);
  const [repayError, setRepayError] = useState('');

  // Los pasivos no pueden prestar ni recibir dinero: solo se abonan desde Cuentas y patrimonio.
  const moneyAccounts = useMemo(() => accounts.filter(account => account.account_type !== 'pasivo'), [accounts]);
  const total = useMemo(() => loans.reduce((sum, loan) => sum + pendingOf(loan), 0), [loans]);
  const accountName = (id?: string | null) => accounts.find(account => account.id === id)?.name;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true); setError('');
    try { await action(); }
    catch (cause) { setError(errorMessage(cause, fallback)); }
    finally { setBusy(false); }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!person.trim() || !value || !dueDate) return;
    await run(async () => {
      await onCreate({ id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, person: person.trim(), concept: concept.trim(), amount: value, date, dueDate, sourceAccountId: sourceAccountId || null });
      setPerson(''); setConcept(''); setAmount(''); setDueDate(''); setSourceAccountId('');
    }, 'No se pudo registrar el préstamo.');
  };

  const changeSource = (loan: LoanReceivable, value: string) => run(() => onChangeSource(loan, value || null), 'No se pudo cambiar la cuenta de origen.');
  const remove = (id: string) => run(() => onDelete(id), 'No se pudo eliminar el préstamo.');

  const openRepayment = (loan: LoanReceivable) => {
    // Por defecto el dinero vuelve a la cuenta de origen; si ya no existe, a la primera de liquidez.
    const defaultDestination = moneyAccounts.find(account => account.id === loan.sourceAccountId) ?? moneyAccounts.find(account => account.account_type === 'liquidez');
    setRepayError('');
    setRepayment({ loan, amount: '', date: today(), destinationId: defaultDestination?.id ?? '' });
  };

  const submitRepayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!repayment) return;
    const value = parseAmount(repayment.amount);
    const pending = pendingOf(repayment.loan);
    if (!value) { setRepayError('Escribe un monto mayor a cero.'); return; }
    if (value > pending) { setRepayError(`El monto supera el saldo pendiente de ${formatCOP(pending)}.`); return; }
    setBusy(true); setRepayError('');
    try { await onRepay(repayment.loan, value, repayment.date, repayment.destinationId || null); setRepayment(null); }
    catch (cause) { setRepayError(errorMessage(cause, 'No se pudo registrar la devolución.')); }
    finally { setBusy(false); }
  };

  return <section className={styles.page}>
    <header className={styles.heading}><div><span className={styles.eyebrow}>DINERO PRESTADO A OTRAS PERSONAS</span><h2>Préstamos por cobrar</h2><p>Controla cuánto te deben y registra cada devolución junto a la cuenta donde se mueve el dinero.</p></div></header>
    <article className={styles.total}><div><span>Saldo pendiente por cobrar</span><small>El préstamo descuenta el dinero de la cuenta de origen y cada devolución lo suma a la cuenta que elijas.</small></div><strong>{formatCOP(total)}</strong></article>
    <div className={styles.columns}>
      <form className={styles.form} onSubmit={add}>
        <h3>Registrar préstamo</h3><p>Guarda el monto, a quién se lo prestaste y una fecha acordada.</p>
        <label htmlFor="loan-person">Persona</label><input id="loan-person" required maxLength={80} value={person} onChange={event => setPerson(event.target.value)} placeholder="Nombre" />
        <label htmlFor="loan-concept">Concepto (opcional)</label><input id="loan-concept" maxLength={100} value={concept} onChange={event => setConcept(event.target.value)} placeholder="Ej. Compra compartida" />
        <label htmlFor="loan-amount">Valor prestado (COP)</label><input id="loan-amount" required inputMode="numeric" value={amount} onChange={event => setAmount(formatNumber(parseAmount(event.target.value)))} />
        <label htmlFor="loan-date">Fecha del préstamo</label><input id="loan-date" type="date" required value={date} onChange={event => setDate(event.target.value)} />
        <label htmlFor="loan-due">Fecha esperada de pago</label><input id="loan-due" type="date" required value={dueDate} onChange={event => setDueDate(event.target.value)} />
        <label htmlFor="loan-source">Cuenta de origen del dinero</label>
        <select id="loan-source" value={sourceAccountId} onChange={event => setSourceAccountId(event.target.value)}>
          <option value="">Sin cuenta vinculada</option>
          {moneyAccounts.map(account => <option key={account.id} value={account.id}>{account.name} · {typeLabel(account)}</option>)}
        </select>
        <button className={styles.submit} disabled={busy}>＋ Registrar por cobrar</button>
        {error && <p role="alert" className={styles.formError}>{error}</p>}
      </form>
      <div className={styles.history}><h3>Personas y saldos</h3>{loans.length ? loans.map(loan => {
        const pending = pendingOf(loan);
        const paid = loan.amount - pending;
        // Si el préstamo apunta a una cuenta que ya no está en la lista de opciones, se muestra igual.
        const sourceMissing = !!loan.sourceAccountId && !moneyAccounts.some(account => account.id === loan.sourceAccountId);
        return <article className={styles.loan} key={loan.id}>
          <div className={styles.loanHeading}><div><b>{loan.person}</b><small>{loan.concept || 'Préstamo'} · vence {loan.dueDate}</small></div><strong>{formatCOP(pending)}</strong></div>
          <div className={styles.track}><i style={{ width: `${loan.amount ? Math.min(100, paid / loan.amount * 100) : 0}%` }} /></div>
          <small className={styles.loanMeta}>Prestado {formatCOP(loan.amount)} · Devuelto {formatCOP(paid)}</small>
          {loan.repayments.map((item, index) => <small className={styles.loanMeta} key={`${loan.id}_${index}`}>Abono {item.date}: {formatCOP(item.amount)}{accountName(item.accountId) ? ` → ${accountName(item.accountId)}` : ''}</small>)}
          <label className={styles.loanSource}>
            <span>Cuenta de origen</span>
            <select aria-label={`Cuenta de origen del préstamo a ${loan.person}`} disabled={busy} value={loan.sourceAccountId ?? ''} onChange={event => void changeSource(loan, event.target.value)}>
              <option value="">Sin cuenta vinculada</option>
              {sourceMissing && <option value={loan.sourceAccountId ?? ''}>{accountName(loan.sourceAccountId) ?? 'Cuenta eliminada'}</option>}
              {moneyAccounts.map(account => <option key={account.id} value={account.id}>{account.name} · {typeLabel(account)}</option>)}
            </select>
          </label>
          <div className={styles.loanActions}>
            {pending > 0 && <button disabled={busy} onClick={() => openRepayment(loan)}>Registrar devolución</button>}
            <button className={styles.danger} disabled={busy} onClick={() => void remove(loan.id)}>Eliminar</button>
          </div>
        </article>;
      }) : <p className={styles.empty}>Todavía no registras dinero por cobrar.</p>}</div>
    </div>
    {repayment && <div className={modalStyles.modalBackdrop}><form className={modalStyles.paymentForm} onSubmit={submitRepayment}>
      <h3>Registrar devolución</h3>
      <p>Préstamo: {repayment.loan.person}{repayment.loan.concept ? ` · ${repayment.loan.concept}` : ''} · Pendiente: {formatCOP(pendingOf(repayment.loan))}</p>
      <label htmlFor="repayment-amount">Monto devuelto (COP)</label>
      <div className={modalStyles.amount}><span>$</span><input id="repayment-amount" required autoFocus inputMode="numeric" value={repayment.amount} onChange={event => { const value = parseAmount(event.target.value); setRepayment({ ...repayment, amount: value ? formatNumber(value) : '' }); }} /></div>
      <label htmlFor="repayment-destination">Cuenta donde entra el dinero</label>
      <select id="repayment-destination" value={repayment.destinationId} onChange={event => setRepayment({ ...repayment, destinationId: event.target.value })}>
        <option value="">Sin cuenta (no sumar a ninguna)</option>
        {moneyAccounts.map(account => <option key={account.id} value={account.id}>{account.name} · {formatCOP(account.balance)}</option>)}
      </select>
      <label htmlFor="repayment-date">Fecha</label>
      <input id="repayment-date" type="date" required value={repayment.date} onChange={event => setRepayment({ ...repayment, date: event.target.value })} />
      {repayError && <p role="alert" className={modalStyles.error}>{repayError}</p>}
      <div className={modalStyles.paymentActions}><button type="button" className={modalStyles.cancel} onClick={() => setRepayment(null)}>Cancelar</button><button className={modalStyles.submit} type="submit" disabled={busy}>Guardar devolución</button></div>
    </form></div>}
  </section>;
}
