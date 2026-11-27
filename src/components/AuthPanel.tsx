'use client';

import { useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import styles from './AuthPanel.module.scss';

type Props = { configured: boolean };

export default function AuthPanel({ configured }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true); setMessage('');
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() } } });
    setBusy(false);
    if (result.error) { setMessage(result.error.message); return; }
    if (mode === 'signup' && !result.data.session) setMessage('Cuenta creada. Revisa tu correo para confirmar la dirección y luego inicia sesión.');
  };

  return <main className={styles.page}><form className={styles.card} onSubmit={submit}>
    <div className={styles.brand}>$</div><span className={styles.eyebrow}>SIMULADOR PERSONAL</span><h1>{configured ? (mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta') : 'Conecta Supabase'}</h1>
    <p>{configured ? 'Tus datos se guardan en tu cuenta y puedes consultarlos en otros dispositivos.' : 'Agrega las credenciales de Supabase al archivo .env.local para activar el inicio de sesión y el guardado en la base de datos.'}</p>
    {configured ? <>
      {mode === 'signup' && <><label htmlFor="auth-name">Nombre</label><input id="auth-name" type="text" autoComplete="name" maxLength={50} required value={name} onChange={event => setName(event.target.value)} /></>}
      <label htmlFor="auth-email">Correo electrónico</label><input id="auth-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
      <label htmlFor="auth-password">Contraseña</label><input id="auth-password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={event => setPassword(event.target.value)} />
      {message && <div className={styles.message} role="status">{message}</div>}
      <button className={styles.submit} disabled={busy}>{busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</button>
      <button className={styles.switch} type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }}>{mode === 'login' ? '¿Primera vez? Crear una cuenta' : 'Ya tengo cuenta. Iniciar sesión'}</button>
    </> : <div className={styles.setup}>Variables necesarias: <code>NEXT_PUBLIC_SUPABASE_URL</code> y <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. Reinicia el servidor después de agregarlas.</div>}
  </form></main>;
}
