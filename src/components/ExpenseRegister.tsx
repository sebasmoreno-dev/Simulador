'use client';

import { useEffect, useMemo, useState } from 'react';
import type { BankAccount, Category, ExpenseEntry } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './ExpenseRegister.module.scss';

type NewExpense = Omit<ExpenseEntry, 'id' | 'accountId'> & { accountId: string };
type Props = {
  categories: Category[];
  entries: ExpenseEntry[];
  accounts: BankAccount[];
  onAdd: (entry: NewExpense) => Promise<void>;
  onDelete: (id: string) => void;
};
const localDate = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };

export default function ExpenseRegister({ categories, entries, accounts, onAdd, onDelete }: Props) {
  const [month, setMonth] = useState('');
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [concept, setConcept] = useState('');
  const [itemKey, setItemKey] = useState('');
  const [accountId, setAccountId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setDate(localDate()); setMonth(localDate().slice(0, 7)); }, []);

  // Solo las cuentas de liquidez pueden pagar gastos.
  const payingAccounts = useMemo(() => accounts.filter(account => account.account_type === 'liquidez'), [accounts]);
  const itemOptions = useMemo(() => categories.flatMap(category => category.items.map(item => ({ category, item, key: `${category.id}:${item.id}` }))), [categories]);
  const monthEntries = useMemo(() => entries.filter(entry => entry.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date)), [entries, month]);
  const spentTotal = monthEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const budgetTotal = itemOptions.reduce((sum, row) => sum + row.item.amount, 0);
  const summaries = itemOptions.map(({ category, item, key }) => {
    const spent = monthEntries.filter(entry => entry.categoryId === category.id && entry.itemId === item.id).reduce((sum, entry) => sum + entry.amount, 0);
    return { category, item, key, spent, remaining: item.amount - spent };
  }).filter(row => row.spent > 0 || row.item.amount > 0);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const selected = itemOptions.find(row => row.key === itemKey);
    const account = payingAccounts.find(row => row.id === accountId);
    const parsed = parseAmount(amount);
    if (!date || !selected || !account || !concept.trim() || parsed <= 0) {
      setError('Completa la fecha, el valor, el concepto, el rubro y la cuenta de pago.');
      return;
    }
    if (parsed > account.balance) { setError(`Saldo insuficiente en ${account.name}: ${formatCOP(account.balance)}.`); return; }
    setSaving(true);
    try {
      await onAdd({ date, amount: parsed, concept: concept.trim(), categoryId: selected.category.id, itemId: selected.item.id, accountId: account.id });
      setMonth(date.slice(0, 7));
      setAmount(''); setConcept(''); setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo registrar el gasto.');
    } finally {
      setSaving(false);
    }
  };
  const accountName = (entry: ExpenseEntry) => entry.accountId ? accounts.find(account => account.id === entry.accountId)?.name || 'Cuenta eliminada' : 'Sin cuenta';

  const findLabel = (entry: ExpenseEntry) => {
    const category = categories.find(row => row.id === entry.categoryId);
    const item = category?.items.find(row => row.id === entry.itemId);
    return { category: category?.name || 'Categoría eliminada', item: item?.name || 'Rubro eliminado' };
  };

  return <section className={styles.page}>
    <div className={styles.heading}><div><span className={styles.eyebrow}>MOVIMIENTOS DEL PRESUPUESTO</span><h2>Registro de gastos</h2><p>Anota lo que pagas y compáralo con el monto planeado para cada rubro.</p></div><label className={styles.month}>Mes a consultar<input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>

    <div className={styles.summary}>
      <article><span>Presupuesto mensual asignado</span><strong>{formatCOP(budgetTotal)}</strong><small>Suma de los rubros definidos en tu presupuesto</small></article>
      <article><span>Gastos registrados en el mes</span><strong>{formatCOP(spentTotal)}</strong><small>{monthEntries.length} {monthEntries.length === 1 ? 'movimiento' : 'movimientos'}</small></article>
      <article><span>Disponible del presupuesto</span><strong className={budgetTotal - spentTotal >= 0 ? styles.good : styles.over}>{formatCOP(budgetTotal - spentTotal)}</strong><small>{budgetTotal ? `${(spentTotal / budgetTotal * 100).toFixed(1)}%` : '0.0%'} del presupuesto registrado</small></article>
    </div>

    <div className={styles.columns}>
      <form className={styles.form} onSubmit={submit}>
        <h3>Agregar gasto</h3><p>Asocia el movimiento con una categoría y rubro de tu presupuesto.</p>
        <label htmlFor="expense-date">Fecha</label><input id="expense-date" type="date" required value={date} onChange={event => setDate(event.target.value)} />
        <label htmlFor="expense-amount">Valor (COP)</label><div className={styles.amount}><span>$</span><input id="expense-amount" inputMode="numeric" placeholder="Ej. 45000" required value={amount} onChange={event => setAmount(formatNumber(parseAmount(event.target.value)) === '0' ? '' : formatNumber(parseAmount(event.target.value)))} /></div>
        <label htmlFor="expense-concept">Concepto</label><input id="expense-concept" type="text" maxLength={100} required placeholder="Ej. Pago de servicios de noviembre" value={concept} onChange={event => setConcept(event.target.value)} />
        <label htmlFor="expense-item">Categoría y rubro</label><select id="expense-item" required value={itemKey} onChange={event => setItemKey(event.target.value)}><option value="" disabled>Selecciona un rubro</option>{categories.map(category => <optgroup key={category.id} label={category.name}>{category.items.map(item => <option key={item.id} value={`${category.id}:${item.id}`}>{item.name} · Presupuesto {formatCOP(item.amount)}</option>)}</optgroup>)}</select>
        <label htmlFor="expense-account">Cuenta de pago</label>
        <select id="expense-account" required value={accountId} onChange={event => setAccountId(event.target.value)}>
          <option value="" disabled>{payingAccounts.length ? 'Selecciona una cuenta' : 'Crea una cuenta de liquidez en Cuentas y patrimonio'}</option>
          {payingAccounts.map(account => <option key={account.id} value={account.id}>{account.name} · Saldo {formatCOP(account.balance)}</option>)}
        </select>
        {error && <p className={styles.error}>{error}</p>}<button className={styles.submit} type="submit" disabled={saving}>{saving ? 'Registrando…' : '＋ Registrar gasto'}</button>
      </form>

      <div className={styles.breakdown}><div className={styles.subheading}><div><h3>Avance por rubro</h3><p>Presupuesto planeado y gastos del mes seleccionado</p></div></div><div className={styles.rows}>{summaries.map(row => <div className={styles.budgetRow} key={row.key}><div className={styles.rowHeading}><span><i style={{ background: row.category.color }} />{row.category.name} <b>›</b> {row.item.name}</span><strong className={row.remaining >= 0 ? '' : styles.over}>{formatCOP(row.spent)} <small>/ {formatCOP(row.item.amount)}</small></strong></div><div className={styles.track}><i className={row.remaining >= 0 ? '' : styles.trackOver} style={{ width: `${row.item.amount ? Math.min(100, row.spent / row.item.amount * 100) : row.spent ? 100 : 0}%` }} /></div><small className={styles.remaining}>{row.remaining >= 0 ? `Disponible: ${formatCOP(row.remaining)}` : `Excedido por: ${formatCOP(Math.abs(row.remaining))}`}</small></div>)}</div></div>
    </div>

    <div className={styles.history}><div className={styles.subheading}><div><h3>Movimientos del mes</h3><p>Cada gasto descuenta su valor de la cuenta de pago.</p></div><strong>{formatCOP(spentTotal)}</strong></div>{monthEntries.length ? <div className={styles.tableWrap}><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría / rubro</th><th>Cuenta</th><th>Valor</th><th /></tr></thead><tbody>{monthEntries.map(entry => { const label = findLabel(entry); return <tr key={entry.id}><td>{new Date(`${entry.date}T12:00:00`).toLocaleDateString('es-CO')}</td><td>{entry.concept}</td><td><span>{label.category}</span><small>{label.item}</small></td><td>{accountName(entry)}</td><td className={styles.entryAmount}>{formatCOP(entry.amount)}</td><td><button className={styles.delete} aria-label={`Eliminar ${entry.concept}`} onClick={() => onDelete(entry.id)}>Eliminar</button></td></tr>; })}</tbody></table></div> : <div className={styles.empty}>Todavía no hay gastos registrados para este mes.</div>}</div>
  </section>;
}
