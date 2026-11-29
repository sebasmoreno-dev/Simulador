'use client';

import { useMemo, useState } from 'react';
import type { AccountType, BankAccount } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './AccountBalances.module.scss';

type Props = { accounts: BankAccount[]; onChange: (accounts: BankAccount[]) => void; onPayDebt: (id: string, amount: number, date: string, recordExpense: boolean, sourceAccountId: string | null) => Promise<void> };
const types: { value: AccountType; label: string; badge: string }[] = [
  { value: 'liquidez', label: 'Liquidez disponible', badge: styles.liquidity },
  { value: 'activo_no_liquido', label: 'Activo no líquido / Bien', badge: styles.asset },
  { value: 'pasivo', label: 'Pasivo / Deuda por pagar', badge: styles.liability },
  { value: 'terceros', label: 'Dinero de terceros / Custodia', badge: styles.thirdParty },
];
const today = () => new Date().toLocaleDateString('en-CA');

export default function AccountBalances({ accounts, onChange, onPayDebt }: Props) {
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('liquidez');
  const [payment, setPayment] = useState<{ id: string; amount: string; date: string; expense: boolean; sourceId: string } | null>(null);
  const [error, setError] = useState('');
  const totals = useMemo(() => accounts.reduce((sum, account) => {
    if (account.account_type === 'liquidez') sum.liquidity += account.balance;
    if (account.account_type === 'activo_no_liquido') sum.assets += account.balance;
    if (account.account_type === 'pasivo') sum.liabilities += account.balance;
    return sum;
  }, { liquidity: 0, assets: 0, liabilities: 0 }), [accounts]);
  const netWorth = totals.liquidity + totals.assets - totals.liabilities;

  const addAccount = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    onChange([...accounts, { id: `account_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: cleanName, balance: parseAmount(balance), account_type: accountType }]);
    setName(''); setBalance(''); setAccountType('liquidez');
  };
  const updateBalance = (id: string, value: string) => onChange(accounts.map(account => account.id === id ? { ...account, balance: parseAmount(value) } : account));
  const updateType = (id: string, value: AccountType) => onChange(accounts.map(account => account.id === id ? { ...account, account_type: value } : account));
  const submitPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!payment) return;
    setError('');
    const value = parseAmount(payment.amount);
    const source = accounts.find(account => account.id === payment.sourceId);
    if (source && value > source.balance) { setError(`La cuenta ${source.name} solo tiene ${formatCOP(source.balance)}.`); return; }
    try { await onPayDebt(payment.id, value, payment.date, payment.expense, payment.sourceId || null); setPayment(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo registrar el abono.'); }
  };

  return <section className={styles.page}>
    <header className={styles.heading}><div><span className={styles.eyebrow}>CONTROL DE TU PATRIMONIO</span><h2>Cuentas y patrimonio</h2><p>Separa tu dinero disponible, tus bienes, las deudas y el dinero que guardas para otras personas.</p></div></header>
    <article className={styles.total}>
      <div className={styles.metrics}>
        <div><span>Liquidez disponible</span><strong>{formatCOP(totals.liquidity)}</strong></div>
        <div><span>Activos no líquidos</span><strong>{formatCOP(totals.assets)}</strong></div>
        <div><span>Pasivos / Deudas</span><strong className={styles.negative}>−{formatCOP(totals.liabilities)}</strong></div>
        <div className={styles.net}><span>Patrimonio Neto Real</span><strong>{formatCOP(netWorth)}</strong></div>
      </div>
      <small>{accounts.length} {accounts.length === 1 ? 'cuenta registrada' : 'cuentas registradas'} · excluye dinero de terceros</small>
    </article>
    <div className={styles.columns}>
      <form className={styles.form} onSubmit={addAccount}>
        <h3>Agregar cuenta</h3><p>Registra saldos en pesos colombianos.</p>
        <label htmlFor="account-name">Nombre de la cuenta</label><input id="account-name" type="text" maxLength={40} required placeholder="Ej. Bancolombia" value={name} onChange={event => setName(event.target.value)} />
        <label htmlFor="account-type">Tipo de cuenta</label><select id="account-type" value={accountType} onChange={event => setAccountType(event.target.value as AccountType)}>{types.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}</select>
        <label htmlFor="account-balance">Saldo actual (COP)</label><div className={styles.amount}><span>$</span><input id="account-balance" inputMode="numeric" placeholder="Ej. 850000" value={balance} onChange={event => setBalance(formatNumber(parseAmount(event.target.value)) === '0' ? '' : formatNumber(parseAmount(event.target.value)))} /></div>
        <button className={styles.submit} type="submit">＋ Agregar cuenta</button>
      </form>
      <div className={styles.list}><div className={styles.listHeading}><div><h3>Mis cuentas</h3><p>Edita cada saldo cuando cambie.</p></div></div>
        {accounts.length ? <div className={styles.rows}>{accounts.map(account => {
          const type = types.find(item => item.value === account.account_type) || types[0];
          return <div className={styles.row} key={account.id}>
            <div className={styles.accountName}><span aria-hidden="true">$</span><b>{account.name}</b><select aria-label={`Tipo de cuenta de ${account.name}`} className={`${styles.typeSelect} ${type.badge}`} value={account.account_type} onChange={event => updateType(account.id, event.target.value as AccountType)}>{types.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
            <label className={styles.amount}><span>$</span><input aria-label={`Saldo de ${account.name}`} inputMode="numeric" value={formatNumber(account.balance)} onChange={event => updateBalance(account.id, event.target.value)} /></label>
            {account.account_type === 'pasivo' && account.balance > 0 && <button className={styles.pay} onClick={() => { setError(''); setPayment({ id: account.id, amount: '', date: today(), expense: true, sourceId: accounts.find(item => item.account_type === 'liquidez')?.id ?? '' }); }}>Registrar abono</button>}
            <button className={styles.delete} aria-label={`Eliminar cuenta ${account.name}`} onClick={() => onChange(accounts.filter(row => row.id !== account.id))}>Eliminar</button>
          </div>;
        })}</div> : <div className={styles.empty}>Todavía no hay cuentas. Agrega una para empezar a calcular tu patrimonio.</div>}
      </div>
    </div>
    <p className={styles.note}>Las cuentas de terceros se muestran para control visual y no se incluyen en la liquidez ni en tu patrimonio neto.</p>
    {payment && <div className={styles.modalBackdrop}><form className={styles.paymentForm} onSubmit={submitPayment}>
      <h3>Registrar abono</h3><p>Deuda: {accounts.find(account => account.id === payment.id)?.name}</p>
      <label htmlFor="payment-amount">Monto del abono (COP)</label><div className={styles.amount}><span>$</span><input id="payment-amount" required inputMode="numeric" value={payment.amount} onChange={event => setPayment({ ...payment, amount: formatNumber(parseAmount(event.target.value)) === '0' ? '' : formatNumber(parseAmount(event.target.value)) })} /></div>
      <label htmlFor="payment-source">Cuenta de donde sale el dinero</label>
      <select id="payment-source" value={payment.sourceId} onChange={event => setPayment({ ...payment, sourceId: event.target.value })}>
        <option value="">Sin cuenta (no descontar de ninguna)</option>
        {accounts.filter(account => account.account_type !== 'pasivo').map(account => <option key={account.id} value={account.id}>{account.name} · {formatCOP(account.balance)}</option>)}
      </select>
      <label htmlFor="payment-date">Fecha</label><input id="payment-date" type="date" required value={payment.date} onChange={event => setPayment({ ...payment, date: event.target.value })} />
      <label className={styles.checkbox}><input type="checkbox" checked={payment.expense} onChange={event => setPayment({ ...payment, expense: event.target.checked })} /> Registrar también como gasto en el flujo de caja</label>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.paymentActions}><button type="button" className={styles.cancel} onClick={() => setPayment(null)}>Cancelar</button><button className={styles.submit} type="submit">Guardar abono</button></div>
    </form></div>}
  </section>;
}
