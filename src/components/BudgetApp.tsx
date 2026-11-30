'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import type { AccountTransfer, BankAccount, BudgetState, ExpenseEntry, ExternalDeposit, Scenario, IncomeEntry, LoanReceivable, MonthlyRecords } from '@/types/budget';
import { DEFAULT_STATE } from '@/lib/default-state';
import { calculate, formatCOP, formatNumber, parseAmount, SCENARIOS_KEY, STORAGE_KEY, THEME_KEY } from '@/lib/budget';
import { createAccountTransfer, createExpense, createExternalDeposit, deleteAccountTransfer, deleteExternalDeposit, createReceivable, deleteExpense, deleteReceivable, loadWorkspace, registerDebtPayment, repayReceivable, saveAccounts, saveBudget, saveExpenses, saveScenarios, saveFinancialRecords, updateReceivableSource } from '@/lib/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import type { Session } from '@supabase/supabase-js';
import ExpenseRegister from './ExpenseRegister';
import AccountTransfers from './AccountTransfers';
import ExternalDeposits from './ExternalDeposits';
import AccountBalances from './AccountBalances';
import AuthPanel from './AuthPanel';
import IncomeRegister from './IncomeRegister';
import LoansReceivable from './LoansReceivable';
import styles from './BudgetApp.module.scss';

ChartJS.register(ArcElement, Tooltip, Legend);
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export default function BudgetApp() {
  const [state, setState] = useState<BudgetState>(() => clone(DEFAULT_STATE));
  const [scenarios, setScenarios] = useState<Scenario[]>([null, null, null]);
  const [entries, setEntries] = useState<ExpenseEntry[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [deposits, setDeposits] = useState<ExternalDeposit[]>([]);
  const [view, setView] = useState<'budget' | 'expenses' | 'accounts' | 'incomes' | 'loans'>('budget');
  const [incomes, setIncomes] = useState<IncomeEntry[]>([]);
  const [loans, setLoans] = useState<LoanReceivable[]>([]);
  const [periods, setPeriods] = useState<MonthlyRecords>({});
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [ready, setReady] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [workspaceError, setWorkspaceError] = useState('');
  const loadedUserId = useRef<string | null>(null);
  const [toast, setToast] = useState('');
  const [addCategory, setAddCategory] = useState<string | null>(null);
  const [saveSlot, setSaveSlot] = useState<number | null>(null);
  const [scenarioName, setScenarioName] = useState('');
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('100000');
  const stats = useMemo(() => calculate(state), [state]);
  const displayName = (typeof session?.user.user_metadata?.full_name === 'string' && session.user.user_metadata.full_name.trim())
    || session?.user.email?.split('@')[0]?.replace(/[._-]+/g, ' ')
    || 'Usuario';

  useEffect(() => {
    const storedTheme = localStorage.getItem(THEME_KEY);
    setTheme(storedTheme === 'dark' || (!storedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setAuthResolved(true); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) { setSession(data.session); setAuthResolved(true); } });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => { setSession(nextSession); setAuthResolved(true); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session) { loadedUserId.current = null; setReady(false); return; }
    if (loadedUserId.current === session.user.id && ready) return;
    let active = true;
    setReady(false);
    setWorkspaceError('');
    loadWorkspace(session.access_token).then(remote => {
      if (!active) return;
      let localBudget: BudgetState | null = null; let localAccounts: BankAccount[] = []; let localEntries: ExpenseEntry[] = []; let localScenarios: Scenario[] = [null, null, null];
      try {
        const stored = localStorage.getItem(STORAGE_KEY); if (stored) { const parsed = JSON.parse(stored); if (typeof parsed.income === 'number' && Array.isArray(parsed.categories)) localBudget = parsed as BudgetState; }
        const saved = JSON.parse(localStorage.getItem(SCENARIOS_KEY) || 'null'); if (Array.isArray(saved)) localScenarios = [saved[0] || null, saved[1] || null, saved[2] || null];
        const savedEntries = JSON.parse(localStorage.getItem('simulador_presupuesto_movimientos_v1') || '[]'); if (Array.isArray(savedEntries)) localEntries = savedEntries.filter(entry => entry && typeof entry.id === 'string' && typeof entry.date === 'string' && typeof entry.amount === 'number');
        const savedAccounts = JSON.parse(localStorage.getItem('simulador_presupuesto_cuentas_v1') || '[]'); if (Array.isArray(savedAccounts)) localAccounts = savedAccounts.filter(account => account && typeof account.id === 'string' && typeof account.name === 'string' && typeof account.balance === 'number').map(account => ({ ...account, account_type: ['liquidez', 'activo_no_liquido', 'pasivo', 'terceros'].includes(account.account_type) ? account.account_type : 'liquidez' }));
      } catch { /* Fall back to the default values if local data cannot be read. */ }
      const firstSync = remote.budget === null;
      const migrateLocal = firstSync && localStorage.getItem('simulador_presupuesto_migracion_nube_v1') !== 'true';
      if (migrateLocal) localStorage.setItem('simulador_presupuesto_migracion_nube_v1', 'true');
      setState(remote.budget || (migrateLocal ? localBudget : null) || clone(DEFAULT_STATE));
      setAccounts(migrateLocal ? localAccounts : remote.accounts);
      setEntries(migrateLocal ? localEntries : remote.expenses);
      // Los gastos locales antiguos se suben una sola vez y sin cuenta; los nuevos se guardan uno a uno.
      if (migrateLocal && localEntries.length) saveExpenses(session.access_token, localEntries).catch(error => setToast(error.message));
      setScenarios(migrateLocal ? localScenarios : remote.scenarios);
      setTransfers(remote.transfers || []); setDeposits(remote.deposits || []); setIncomes(remote.incomes || []); setLoans(remote.loans || []); setPeriods(remote.periods || {});
      loadedUserId.current = session.user.id;
      setReady(true);
    }).catch(error => { if (active) setWorkspaceError(error instanceof Error ? error.message : 'No se pudieron cargar tus datos.'); });
    return () => { active = false; };
  }, [session]);

  useEffect(() => { if (!ready || !session) return; const timer = window.setTimeout(() => { saveBudget(session.access_token, state).catch(error => setToast(error.message)); }, 450); return () => window.clearTimeout(timer); }, [state, ready, session]);
  useEffect(() => { if (!ready || !session) return; const timer = window.setTimeout(() => { saveAccounts(session.access_token, accounts).catch(error => setToast(error.message)); }, 450); return () => window.clearTimeout(timer); }, [accounts, ready, session]);
  useEffect(() => { if (!ready || !session) return; const timer = window.setTimeout(() => { saveScenarios(session.access_token, scenarios).catch(error => setToast(error.message)); }, 450); return () => window.clearTimeout(timer); }, [scenarios, ready, session]);
  useEffect(() => { if (!ready || !session) return; const timer = window.setTimeout(() => { saveFinancialRecords(session.access_token, { incomes, periods }).catch(error => setToast(error.message)); }, 450); return () => window.clearTimeout(timer); }, [incomes, periods, ready, session]);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem(THEME_KEY, theme); }, [theme]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2800); return () => window.clearTimeout(timer); }, [toast]);

  const updateItem = (catId: string, itemId: string, amount: number) => setState(prev => ({ ...prev, categories: prev.categories.map(cat => cat.id !== catId ? cat : { ...cat, items: cat.items.map(item => item.id !== itemId ? item : { ...item, amount }) }) }));
  const changeIncome = (value: number) => setState(prev => ({ ...prev, income: Math.max(0, value) }));
  const newExpenseId = () => `expense_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const addExpense = async (entry: Omit<ExpenseEntry, 'id' | 'accountId'> & { accountId: string }) => {
    if (!session) throw new Error('Inicia sesión para registrar un gasto.');
    const expense = { ...entry, id: newExpenseId() };
    const { balance } = await createExpense(session.access_token, expense);
    setEntries(prev => [...prev, expense]);
    applyBalances([{ id: entry.accountId, balance }]);
    setToast('Gasto registrado');
  };
  const addTransfer = async (transfer: Omit<AccountTransfer, 'id' | 'fromAccountId' | 'toAccountId'> & { fromAccountId: string; toAccountId: string }) => {
    if (!session) throw new Error('Inicia sesión para registrar una transferencia.');
    const record = { ...transfer, id: `transfer_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` };
    const { accounts: changes } = await createAccountTransfer(session.access_token, record);
    setTransfers(prev => [record, ...prev]);
    applyBalances(changes);
    setToast('Transferencia registrada');
  };
  const removeTransfer = async (transferId: string) => {
    if (!session) throw new Error('Inicia sesión para eliminar la transferencia.');
    const { accounts: changes } = await deleteAccountTransfer(session.access_token, transferId);
    setTransfers(prev => prev.filter(item => item.id !== transferId));
    applyBalances(changes);
    setToast('Transferencia eliminada');
  };
  const addDeposit = async (deposit: Omit<ExternalDeposit, 'id' | 'accountId'> & { accountId: string }) => {
    if (!session) throw new Error('Inicia sesión para registrar una consignación.');
    const record = { ...deposit, id: `deposit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` };
    const { balance } = await createExternalDeposit(session.access_token, record);
    setDeposits(prev => [record, ...prev]);
    applyBalances([{ id: deposit.accountId, balance }]);
    setToast('Consignación registrada');
  };
  const removeDeposit = async (depositId: string) => {
    if (!session) throw new Error('Inicia sesión para eliminar la consignación.');
    const deposit = deposits.find(item => item.id === depositId);
    const { balance } = await deleteExternalDeposit(session.access_token, depositId);
    setDeposits(prev => prev.filter(item => item.id !== depositId));
    if (deposit?.accountId && balance !== null) applyBalances([{ id: deposit.accountId, balance }]);
    setToast('Consignación eliminada');
  };
  const removeExpense = async (expenseId: string) => {
    if (!session) { setToast('Inicia sesión para eliminar el gasto.'); return; }
    const expense = entries.find(item => item.id === expenseId);
    try {
      const { balance } = await deleteExpense(session.access_token, expenseId);
      setEntries(prev => prev.filter(item => item.id !== expenseId));
      if (expense?.accountId && balance !== null) applyBalances([{ id: expense.accountId, balance }]);
      setToast('Gasto eliminado');
    } catch (error) { setToast(error instanceof Error ? error.message : 'No se pudo eliminar el gasto.'); }
  };
  // Aplica los saldos que devuelve la base de datos después de mover dinero entre cuentas.
  const applyBalances = (changes: { id: string; balance: number }[]) => {
    if (!changes.length) return;
    setAccounts(prev => prev.map(account => { const change = changes.find(item => item.id === account.id); return change ? { ...account, balance: change.balance } : account; }));
  };
  const payDebt = async (accountId: string, amount: number, date: string, recordExpense: boolean, sourceAccountId: string | null) => {
    if (!session) throw new Error('Inicia sesión para registrar un abono.');
    const expenseId = recordExpense ? newExpenseId() : null;
    const { balance, sourceBalance, expenseConcept } = await registerDebtPayment(session.access_token, { accountId, amount, date, sourceAccountId, expenseId });
    applyBalances([{ id: accountId, balance }, ...(sourceAccountId && sourceBalance !== null ? [{ id: sourceAccountId, balance: sourceBalance }] : [])]);
    // El gasto del abono lo registra la base de datos sin cuenta: el dinero ya salió con el abono.
    if (expenseId && expenseConcept) setEntries(prev => [...prev, { id: expenseId, date, amount, concept: expenseConcept, categoryId: 'deuda', itemId: 'abono_deuda', accountId: null }]);
    setToast('Abono registrado');
  };
  const addReceivable = async (loan: Omit<LoanReceivable, 'repayments'>) => {
    if (!session) throw new Error('Inicia sesión para registrar un préstamo.');
    const { balance } = await createReceivable(session.access_token, loan);
    setLoans(prev => [...prev, { ...loan, repayments: [] }]);
    if (loan.sourceAccountId && balance !== null) setAccounts(prev => prev.map(account => account.id === loan.sourceAccountId ? { ...account, balance } : account));
  };
  const repayReceivableLoan = async (loan: LoanReceivable, amount: number, date: string, destinationAccountId: string | null) => {
    if (!session) throw new Error('Inicia sesión para registrar la devolución.');
    const { balance } = await repayReceivable(session.access_token, loan.id, amount, date, destinationAccountId);
    setLoans(prev => prev.map(item => item.id === loan.id ? { ...item, repayments: [...item.repayments, { date, amount, accountId: destinationAccountId }] } : item));
    if (destinationAccountId && balance !== null) applyBalances([{ id: destinationAccountId, balance }]);
    setToast('Devolución registrada');
  };
  const changeReceivableSource = async (loan: LoanReceivable, sourceAccountId: string | null) => {
    if (!session) throw new Error('Inicia sesión para cambiar la cuenta de origen.');
    const { accounts: changes } = await updateReceivableSource(session.access_token, loan.id, sourceAccountId);
    setLoans(prev => prev.map(item => item.id === loan.id ? { ...item, sourceAccountId } : item));
    applyBalances(changes);
    setToast('Cuenta de origen actualizada');
  };
  const removeReceivable = async (loanId: string) => {
    if (!session) throw new Error('Inicia sesión para eliminar el préstamo.');
    const loan = loans.find(item => item.id === loanId);
    await deleteReceivable(session.access_token, loanId);
    setLoans(prev => prev.filter(item => item.id !== loanId));
    if (loan?.sourceAccountId) {
      const refund = loan.amount - loan.repayments.reduce((sum, payment) => sum + payment.amount, 0);
      setAccounts(prev => prev.map(account => account.id === loan.sourceAccountId ? { ...account, balance: account.balance + refund } : account));
    }
  };
  const toggleCategory = (id: string) => setState(prev => ({ ...prev, categories: prev.categories.map(cat => cat.id === id ? { ...cat, open: !cat.open } : cat) }));
  const saveScenario = (event: React.FormEvent) => { event.preventDefault(); if (saveSlot === null) return; const name = scenarioName.trim() || `Escenario ${saveSlot + 1}`; setScenarios(prev => prev.map((item, index) => index === saveSlot ? { name, savedAt: new Date().toISOString(), state: clone(state) } : item)); setSaveSlot(null); setToast(`Escenario «${name}» guardado`); };
  const addItem = (event: React.FormEvent) => { event.preventDefault(); if (!addCategory || !newName.trim()) return; const amount = Number(newAmount) || 0; setState(prev => ({ ...prev, categories: prev.categories.map(cat => cat.id !== addCategory ? cat : { ...cat, open: true, items: [...cat.items, { id: `custom_${Date.now()}`, name: newName.trim(), amount, max: Math.max(1000000, amount * 2) }] }) })); setAddCategory(null); setNewName(''); setToast('Rubro agregado'); };
  const exportCSV = () => {
    const rows = [['Categoría', 'Rubro', 'Monto mensual (COP)', 'Porcentaje del ingreso']];
    state.categories.forEach(cat => cat.items.forEach(item => rows.push([cat.name, item.name, String(item.amount), `${state.income ? (item.amount / state.income * 100).toFixed(2) : '0'}%`])));
    rows.push(['RESUMEN', 'Ingreso neto mensual', String(state.income), '100%'], ['RESUMEN', 'Gastos totales', String(stats.totalExpenses), `${stats.expensesRatio.toFixed(2)}%`], ['RESUMEN', 'Ahorro / excedente', String(stats.savings), `${stats.savingsRate.toFixed(2)}%`]);
    const blob = new Blob(['\uFEFF' + rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `presupuesto_mensual_${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(url); setToast('Archivo CSV descargado');
  };
  const copySummary = async () => {
    const lines = [`RESUMEN PRESUPUESTO MENSUAL (COP)`, `Ingreso neto: ${formatCOP(state.income)}`, `Gastos totales: ${formatCOP(stats.totalExpenses)} (${stats.expensesRatio.toFixed(1)}%)`, `Ahorro / excedente: ${formatCOP(stats.savings)} (${stats.savingsRate.toFixed(1)}%)`, ...state.categories.flatMap(cat => [`${cat.name}: ${formatCOP(cat.items.reduce((a, b) => a + b.amount, 0))}`, ...cat.items.map(item => `  ${item.name}: ${formatCOP(item.amount)}`)])];
    try { await navigator.clipboard.writeText(lines.join('\n')); setToast('Resumen copiado'); } catch { setToast('No se pudo copiar el resumen'); }
  };
  const saveSlotOpen = (index: number) => { setSaveSlot(index); setScenarioName(scenarios[index]?.name || ['Mes normal', 'Mes con compras', 'Ahorro máximo'][index]); };

  if (!authResolved) return <div className={styles.loading}>Conectando con Supabase…</div>;
  if (!session) return <AuthPanel configured={Boolean(getSupabaseBrowserClient())} />;
  if (!ready) return <div className={styles.loading}>{workspaceError || 'Cargando tus datos…'}{workspaceError && <p>Confirma que ejecutaste supabase/schema.sql y que las credenciales de Supabase son correctas. Después recarga la página.</p>}</div>;

  return <div className={styles.app}>
    <header className={styles.topbar}><div className={styles.topbarInner}><div className={styles.brand}><div className={styles.brandIcon}>$</div><div><h1>Simulador de Presupuesto</h1><p>Hola, {displayName} · Datos sincronizados</p></div></div><div className={styles.actions}><button onClick={copySummary}>Copiar resumen</button><button onClick={exportCSV}>Descargar CSV</button><button className={styles.reset} onClick={() => { setState(clone(DEFAULT_STATE)); setToast('Valores base restaurados'); }}>Restaurar base</button><button onClick={() => getSupabaseBrowserClient()?.auth.signOut()}>Cerrar sesión</button><button className={styles.themeButton} aria-label="Cambiar tema" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀' : '☾'}</button></div></div></header>
    <main className={styles.main}>
      <nav className={styles.tabs} aria-label="Secciones del presupuesto"><button className={view === 'budget' ? styles.activeTab : ''} onClick={() => setView('budget')}>Presupuesto</button><button className={view === 'expenses' ? styles.activeTab : ''} onClick={() => setView('expenses')}>Registro de gastos <span>{entries.length}</span></button><button className={view === 'incomes' ? styles.activeTab : ''} onClick={() => setView('incomes')}>Ingresos</button><button className={view === 'loans' ? styles.activeTab : ''} onClick={() => setView('loans')}>Por cobrar</button><button className={view === 'accounts' ? styles.activeTab : ''} onClick={() => setView('accounts')}>Cuentas y patrimonio</button></nav>
      {view === 'expenses' ? <ExpenseRegister categories={state.categories} entries={entries} accounts={accounts} onAdd={addExpense} onDelete={removeExpense} /> : view === 'accounts' ? <><AccountBalances accounts={accounts} onChange={setAccounts} onPayDebt={payDebt} /><AccountTransfers accounts={accounts} transfers={transfers} onCreate={addTransfer} onDelete={removeTransfer} /><ExternalDeposits accounts={accounts} deposits={deposits} onCreate={addDeposit} onDelete={removeDeposit} /></> : view === 'incomes' ? <IncomeRegister incomes={incomes} loans={loans} accounts={accounts} expenses={entries} periods={periods} onIncomes={setIncomes} onPeriods={setPeriods} /> : view === 'loans' ? <LoansReceivable loans={loans} accounts={accounts} onCreate={addReceivable} onRepay={repayReceivableLoan} onChangeSource={changeReceivableSource} onDelete={removeReceivable} /> : <>
      <section className={styles.topGrid}>
        <article className={`${styles.card} ${styles.incomeCard}`}><div><div className={styles.cardHeading}><label htmlFor="income">INGRESO NETO MENSUAL</label><span className={styles.saved}>● Guardado auto</span></div><div className={styles.incomeInput}><span>$</span><input id="income" inputMode="numeric" value={formatNumber(state.income)} onChange={e => changeIncome(parseAmount(e.target.value))} /><small>COP</small></div></div><div className={styles.quick}><span>Ajuste rápido:</span><div>{[-100000, 100000, 500000].map(value => <button key={value} onClick={() => changeIncome(state.income + value)}>{value < 0 ? '-' : '+'}{Math.abs(value / 1000)}k</button>)}<button className={styles.baseButton} onClick={() => changeIncome(4900000)}>$4.9M</button></div></div></article>
        <article className={`${styles.card} ${styles.scenariosCard}`}><div className={styles.sectionHeading}><div><h2>▣　Escenarios personalizados</h2><p>Guarda hasta 3 configuraciones de mes para compararlas cuando quieras.</p></div></div><div className={styles.scenarios}>{scenarios.map((scenario, index) => <div key={index} className={styles.scenario}>{scenario ? <><div className={styles.scenarioName}>{scenario.name}<button aria-label="Eliminar escenario" onClick={() => setScenarios(prev => prev.map((item, i) => i === index ? null : item))}>×</button></div><p>Ahorro: <strong className={scenario.state.income - calculate(scenario.state).totalExpenses >= 0 ? styles.positive : styles.negative}>{formatCOP(scenario.state.income - calculate(scenario.state).totalExpenses)}</strong></p><div className={styles.scenarioActions}><button onClick={() => { setState(clone(scenario.state)); setToast(`Escenario «${scenario.name}» cargado`); }}>Cargar</button><button onClick={() => saveSlotOpen(index)} title="Sobrescribir">Guardar</button></div></> : <button className={styles.emptySlot} onClick={() => saveSlotOpen(index)}><b>＋ Guardar escenario {index + 1}</b><small>Espacio disponible</small></button>}</div>)}</div></article>
      </section>
      <section className={styles.kpis}>
        <article className={`${styles.card} ${styles.kpi}`}><div><label>EXCEDENTE / AHORRO LIBRE</label><strong className={stats.savings >= 0 ? styles.positive : styles.negative}>{formatCOP(stats.savings)}</strong></div><span className={styles.kpiIcon}>◉</span><p><span className={stats.savings >= 0 ? styles.badgeGood : styles.badgeBad}>{stats.savings >= 0 ? 'Presupuesto saludable' : 'Gastos sobre el ingreso'}</span><span className={styles.muted}>~{formatCOP(stats.savings * 12)} / año</span></p></article>
        <article className={`${styles.card} ${styles.kpi}`}><div><label>TASA DE AHORRO ACTUAL</label><strong>{stats.savingsRate.toFixed(1)}% <small>Meta: 20.0%</small></strong></div><span className={styles.kpiIconBlue}>↗</span><div className={styles.progress}><i style={{ width: `${Math.min(100, Math.max(0, stats.savingsRate))}%` }} /></div><p className={styles.muted}>{stats.savingsRate >= 20 ? `Superas la meta recomendada por +${(stats.savingsRate - 20).toFixed(1)}%` : 'Por debajo de la meta recomendada del 20%'}</p></article>
        <article className={`${styles.card} ${styles.kpi}`}><div><label>GASTOS TOTALES MENSUALES</label><strong>{formatCOP(stats.totalExpenses)}</strong></div><span className={styles.kpiIconPurple}>▤</span><div className={styles.progress}><i className={styles.expenseProgress} style={{ width: `${Math.min(100, Math.max(0, stats.expensesRatio))}%` }} /></div><p className={styles.muted}>Consumes el {stats.expensesRatio.toFixed(1)}% de tus ingresos netos</p></article>
      </section>
      <section className={styles.dashboard}><div className={styles.categories}>{state.categories.map(category => { const total = stats.categories.find(item => item.id === category.id)?.total || 0; return <article className={`${styles.card} ${styles.category}`} key={category.id}><button className={styles.categoryHeader} onClick={() => toggleCategory(category.id)}><span className={styles.categoryIcon} style={{ background: category.color }}>{category.icon}</span><span className={styles.categoryTitle}><b>{category.name}</b><small>{category.ruleType === 'essential' ? 'Esencial (50%)' : 'Estilo de vida (30%)'} · {state.income ? (total / state.income * 100).toFixed(1) : '0.0'}% del ingreso</small></span><strong>{formatCOP(total)}</strong><span className={styles.caret}>{category.open ? '⌃' : '⌄'}</span></button>{category.open && <div className={styles.itemList}>{category.items.map(item => <div className={styles.item} key={item.id}><div className={styles.itemTop}><label htmlFor={`item-${item.id}`}>{item.name}</label><div className={styles.itemInput}><span>$</span><input id={`item-${item.id}`} inputMode="numeric" value={formatNumber(item.amount)} onChange={e => updateItem(category.id, item.id, parseAmount(e.target.value))} /><button aria-label={`Eliminar ${item.name}`} onClick={() => { setState(prev => ({ ...prev, categories: prev.categories.map(cat => cat.id === category.id ? { ...cat, items: cat.items.filter(row => row.id !== item.id) } : cat) })); setToast('Rubro eliminado'); }}>×</button></div></div><input className={styles.slider} type="range" min="0" max={Math.max(item.max || 1500000, item.amount * 1.3, 100000)} step="10000" value={item.amount} onChange={e => updateItem(category.id, item.id, Number(e.target.value))} /></div>)}<button className={styles.addButton} onClick={() => { setAddCategory(category.id); setNewName(''); setNewAmount('100000'); }}>＋ Agregar rubro en {category.name}</button></div>}</article>; })}</div>
        <aside className={styles.side}><article className={`${styles.card} ${styles.chartCard}`}><h2>Distribución del ingreso</h2><p>Porcentaje asignado a cada bloque y ahorro</p><div className={styles.chart}><Doughnut data={{ labels: [...stats.categories.map(c => c.name), 'Ahorro libre'], datasets: [{ data: [...stats.categories.map(c => c.total), Math.max(0, stats.savings)], backgroundColor: [...stats.categories.map(c => c.color), '#10b981'], borderWidth: 0 }] }} options={{ maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false } } }} /><div className={styles.chartCenter}><small>INGRESO</small><b>{formatCOP(state.income)}</b></div></div><div className={styles.legend}>{stats.categories.map(c => <div key={c.id}><i style={{ background: c.color }} /><span>{c.name}</span><b>{state.income ? (c.total / state.income * 100).toFixed(1) : '0.0'}%</b></div>)}<div><i className={styles.greenDot} /><span>Ahorro libre</span><b>{stats.savingsRate.toFixed(1)}%</b></div></div></article>
        <article className={`${styles.card} ${styles.ruleCard}`}><div className={styles.ruleTitle}><h2>Análisis Regla 50 / 30 / 20</h2><span>Referencia</span></div><p>Compara tu distribución frente al estándar financiero recomendado.</p>{[{ label: 'Gastos Esenciales', value: stats.essential, goal: 50, color: '#2563eb' }, { label: 'Estilo de Vida', value: stats.lifestyle, goal: 30, color: '#f59e0b' }, { label: 'Ahorro e Inversión', value: stats.savings, goal: 20, color: '#10b981' }].map(row => { const percent = state.income ? row.value / state.income * 100 : 0; return <div className={styles.rule} key={row.label}><div><b>{row.label}</b><span>{percent.toFixed(1)}% / {row.goal}%</span></div><div className={styles.ruleTrack}><i style={{ width: `${Math.min(100, Math.max(0, percent))}%`, background: row.color }} /><em style={{ left: `${row.goal}%` }} /></div><small>Actual: {formatCOP(row.value)} <span>Meta: {row.goal}%</span></small></div>; })}</article></aside></section>
      </>}
    </main>
    {toast && <div className={styles.toast}>{toast}</div>}
    {saveSlot !== null && <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) setSaveSlot(null); }}><form className={`${styles.card} ${styles.modal}`} onSubmit={saveScenario}><button className={styles.close} type="button" onClick={() => setSaveSlot(null)}>×</button><h2>Guardar escenario</h2><label htmlFor="scenario-name">Nombre del escenario</label><input id="scenario-name" autoFocus maxLength={28} required value={scenarioName} onChange={e => setScenarioName(e.target.value)} /><div className={styles.modalActions}><button type="button" onClick={() => setSaveSlot(null)}>Cancelar</button><button type="submit">Guardar escenario</button></div></form></div>}
    {addCategory && <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) setAddCategory(null); }}><form className={`${styles.card} ${styles.modal}`} onSubmit={addItem}><button className={styles.close} type="button" onClick={() => setAddCategory(null)}>×</button><h2>Agregar nuevo gasto</h2><label htmlFor="new-name">Nombre del rubro</label><input id="new-name" autoFocus required placeholder="Ej. Parqueadero, mascota..." value={newName} onChange={e => setNewName(e.target.value)} /><label htmlFor="new-amount">Valor mensual (COP)</label><input id="new-amount" type="number" min="0" step="5000" required value={newAmount} onChange={e => setNewAmount(e.target.value)} /><div className={styles.modalActions}><button type="button" onClick={() => setAddCategory(null)}>Cancelar</button><button type="submit">Agregar rubro</button></div></form></div>}
  </div>;
}
