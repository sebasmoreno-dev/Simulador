'use client';

import { useMemo, useState } from 'react';
import type { BankAccount } from '@/types/budget';
import { formatCOP, formatNumber, parseAmount } from '@/lib/budget';
import styles from './AccountBalances.module.scss';

type Props = { accounts: BankAccount[]; onChange: (accounts: BankAccount[]) => void };

export default function AccountBalances({ accounts, onChange }: Props) {
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const total = useMemo(() => accounts.reduce((sum, account) => sum + account.balance, 0), [accounts]);

  const addAccount = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    onChange([...accounts, { id: `account_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: cleanName, balance: parseAmount(balance) }]);
    setName('');
    setBalance('');
  };

  const updateBalance = (id: string, value: string) => onChange(accounts.map(account => account.id === id ? { ...account, balance: parseAmount(value) } : account));

  return <section className={styles.page}>
    <header className={styles.heading}><div><span className={styles.eyebrow}>TU DINERO DISPONIBLE</span><h2>Cuentas y patrimonio</h2><p>Agrega tus cuentas y mantén sus saldos al día. El total es la suma de los saldos que registres.</p></div></header>
    <article className={styles.total}><div><span>Patrimonio en cuentas</span><small>{accounts.length} {accounts.length === 1 ? 'cuenta registrada' : 'cuentas registradas'}</small></div><strong>{formatCOP(total)}</strong></article>
    <div className={styles.columns}>
      <form className={styles.form} onSubmit={addAccount}>
        <h3>Agregar cuenta</h3><p>Por ejemplo: Nu, Bancolombia o efectivo.</p>
        <label htmlFor="account-name">Nombre de la cuenta</label><input id="account-name" type="text" maxLength={40} required placeholder="Ej. Bancolombia" value={name} onChange={event => setName(event.target.value)} />
        <label htmlFor="account-balance">Saldo actual (COP)</label><div className={styles.amount}><span>$</span><input id="account-balance" inputMode="numeric" placeholder="Ej. 850000" value={balance} onChange={event => setBalance(formatNumber(parseAmount(event.target.value)) === '0' ? '' : formatNumber(parseAmount(event.target.value)))} /></div>
        <button className={styles.submit} type="submit">＋ Agregar cuenta</button>
      </form>
      <div className={styles.list}><div className={styles.listHeading}><div><h3>Mis cuentas</h3><p>Edita cada saldo cuando cambie.</p></div></div>
        {accounts.length ? <div className={styles.rows}>{accounts.map(account => <div className={styles.row} key={account.id}><div className={styles.accountName}><span aria-hidden="true">$</span><b>{account.name}</b></div><label className={styles.amount}><span>$</span><input aria-label={`Saldo de ${account.name}`} inputMode="numeric" value={formatNumber(account.balance)} onChange={event => updateBalance(account.id, event.target.value)} /></label><button className={styles.delete} aria-label={`Eliminar cuenta ${account.name}`} onClick={() => onChange(accounts.filter(row => row.id !== account.id))}>Eliminar</button></div>)}</div> : <div className={styles.empty}>Todavía no hay cuentas. Agrega una para empezar a calcular tu patrimonio.</div>}
      </div>
    </div>
    <p className={styles.note}>El patrimonio mostrado aquí corresponde solo a las cuentas que agregues.</p>
  </section>;
}
