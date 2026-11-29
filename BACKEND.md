# Backend y conexión con Supabase

## Configuración inicial

1. En Supabase abre el proyecto y entra a **SQL Editor → New query**.
2. Copia y ejecuta el contenido de [`supabase/schema.sql`](supabase/schema.sql). Esto crea las tablas `budgets`, `bank_accounts`, `debt_payments`, `expenses`, `account_transfers`, `scenarios`, `financial_records` y `receivables`, activa Row Level Security (RLS) y limita cada fila a la persona autenticada que la creó.
3. En Supabase abre **Project Settings → API Keys** (o **Data API** según la versión del panel). Copia el **Project URL** y la **publishable key** (`sb_publishable_...`). También se acepta la `anon` key heredada. No copies `service_role` ni una `secret` key al navegador.
4. En la raíz del proyecto, crea `.env.local` copiando `.env.example` y reemplaza los valores:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_TU_CLAVE
   ```

   Aunque el nombre conserva `ANON_KEY` por compatibilidad, puedes poner ahí la publishable key. `.env.local` está excluido de Git.

5. Reinicia Next.js (`Ctrl+C` y `corepack pnpm dev`) para que lea las variables. Entra a la app, crea una cuenta con correo y contraseña y confirma el correo si Supabase lo solicita.
6. Al iniciar sesión por primera vez, la app carga el presupuesto, cuentas, gastos y escenarios guardados en ese navegador y los migra a Supabase. Si ya hay un presupuesto asociado a la cuenta, toma los datos de la nube.

## Endpoints

Las rutas de API están en Next.js y se ejecutan en el servidor Node. Todas requieren `Authorization: Bearer <access_token>` de una sesión de Supabase Auth. RLS añade una segunda barrera de acceso por usuario.

| Método y ruta | Uso |
| --- | --- |
| `GET /api/workspace` | Carga presupuesto, cuentas, gastos y escenarios del usuario en una sola llamada. |
| `PUT /api/budget` | Guarda o reemplaza el presupuesto completo (ingreso y categorías). |
| `PUT /api/accounts` | Reemplaza de forma transaccional la lista de cuentas; se usa al agregar, editar o eliminar una. Cuerpo: `{ "accounts": [...] }`. |
| `PUT /api/expenses` | Reemplaza la lista de gastos sin mover saldos; solo se usa para migrar gastos guardados en el navegador. Cuerpo: `{ "expenses": [...] }`. |
| `POST /api/expenses` | Registra un gasto y descuenta el monto de la cuenta de pago, que debe ser de tipo `liquidez` y tener saldo suficiente. Cuerpo: `{ "id", "date", "amount", "concept", "categoryId", "itemId", "accountId" }`. |
| `DELETE /api/expenses` | Elimina un gasto y devuelve el monto a su cuenta de pago, si todavía existe. Cuerpo: `{ "expenseId" }`. |
| `PUT /api/scenarios` | Guarda los tres espacios de escenarios, incluidos los espacios vacíos. Cuerpo: `{ "scenarios": [...] }`. |
| `POST /api/transfers` | Mueve dinero entre dos cuentas de tipo `liquidez` distintas (por ejemplo, un retiro del banco al efectivo); falla si el origen no tiene saldo suficiente. Cuerpo: `{ "id", "date", "amount", "concept", "fromAccountId", "toAccountId" }`. |
| `DELETE /api/transfers` | Elimina una transferencia y revierte los saldos; falla si la cuenta de destino ya no tiene ese dinero. Cuerpo: `{ "transferId" }`. |
| `PUT /api/financial-records` | Guarda ingresos y cierres mensuales. Cuerpo: `{ "incomes": [...], "periods": {...} }`. |
| `POST /api/debt-payments` | Abona a una deuda (`pasivo`) y descuenta el monto de la cuenta de origen si se indica. Si `expenseId` no es null, registra también el gasto del abono (sin cuenta, porque el dinero ya salió con el abono). Cuerpo: `{ "accountId", "amount", "date", "sourceAccountId" \| null, "expenseId" \| null }`. |
| `POST /api/receivables` | Registra un préstamo por cobrar y descuenta el monto de la cuenta de origen si se indica. |
| `PATCH /api/receivables` | Registra una devolución y suma el monto a la cuenta de destino elegida. Cuerpo: `{ "loanId", "amount", "date", "destinationAccountId" \| null }`. |
| `PUT /api/receivables/source` | Cambia la cuenta de origen de un préstamo: el saldo pendiente vuelve a la cuenta anterior y sale de la nueva. Cuerpo: `{ "loanId", "sourceAccountId" \| null }`. |
| `DELETE /api/receivables` | Elimina un préstamo y devuelve el saldo pendiente a la cuenta de origen. Cuerpo: `{ "loanId" }`. |

Los movimientos de dinero entre cuentas (gastos, transferencias, abonos, préstamos, devoluciones y cambios de cuenta de origen) se hacen en una sola función de Postgres, así que el saldo nunca queda a medias. Las cuentas de tipo `pasivo` no pueden prestar, recibir devoluciones ni pagar abonos.

Los endpoints de colección usan reemplazo completo porque el estado actual de la interfaz administra las listas en conjunto. Las funciones cliente que llaman a estas rutas están en [`src/lib/api.ts`](src/lib/api.ts). La autenticación del navegador está en [`src/lib/supabase/browser.ts`](src/lib/supabase/browser.ts); la validación de sesión y la conexión protegida de servidor están en [`src/lib/supabase/server.ts`](src/lib/supabase/server.ts).

## Despliegue en Vercel

Conecta el repositorio en Vercel y agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en **Project → Settings → Environment Variables** para Preview y Production. Después haz un nuevo deploy. Las funciones API se despliegan junto con Next.js; la base de datos y Auth continúan en Supabase.

En **Supabase → Authentication → URL Configuration**, configura el `Site URL` con el dominio publicado y agrega también el origen local (`http://localhost:3000`) a las redirect URLs si vas a confirmar correo en desarrollo.

## Servicios cubiertos

- Registro, inicio y cierre de sesión con Supabase Auth.
- Presupuesto mensual por usuario.
- Cuentas y saldos por usuario.
- Registro e historial de gastos.
- Hasta tres escenarios guardados por usuario.
- Carga inicial y migración del guardado local anterior.

Guarda únicamente nombres de cuenta y saldos escritos manualmente. No agregues contraseñas bancarias, números completos de cuenta o tarjeta. No hay claves privilegiadas de Supabase en el frontend.

## Modulos de flujo de caja

La tabla `financial_records` guarda ingresos ordinarios y extraordinarios, prestamos por cobrar con devoluciones fechadas y saldos iniciales/cierres mensuales. Si el proyecto Supabase ya estaba configurado, vuelve a ejecutar `supabase/schema.sql` para crear la nueva tabla con RLS. El presupuesto base permanece separado de los ingresos; los prestamos entregados no se registran como gastos y sus devoluciones se suman al flujo de caja del mes correspondiente.
