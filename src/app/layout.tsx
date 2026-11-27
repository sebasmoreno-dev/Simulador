import type { Metadata } from 'next';
import './globals.scss';

export const metadata: Metadata = { title: 'Simulador de Presupuesto Mensual', description: 'Organiza tu presupuesto mensual en pesos colombianos.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
