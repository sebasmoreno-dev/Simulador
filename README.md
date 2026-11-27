# Simulador de Presupuesto Mensual

Aplicación web para organizar ingresos, gastos, cuentas y escenarios mensuales en pesos colombianos. Está construida con Next.js App Router, React, TypeScript y Sass. Supabase proporciona autenticación y almacenamiento persistente.

## Requisitos

- Node.js 20.9 o superior.
- Corepack, incluido con Node.js, para ejecutar la versión de pnpm fijada en `package.json`.

En Windows PowerShell, usa `corepack pnpm` si el comando `pnpm` no está disponible directamente.

## Desarrollo local

```bash
corepack pnpm install
corepack pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). Configura Supabase con los pasos de [`BACKEND.md`](BACKEND.md) antes de iniciar sesión.

## Producción

```bash
corepack pnpm build
corepack pnpm start
```

## Publicar en Vercel

Sube el repositorio a GitHub e impórtalo desde Vercel. Agrega las variables de Supabase en la configuración del proyecto de Vercel y configura las URL de autenticación siguiendo [`BACKEND.md`](BACKEND.md).

## Estructura

```text
src/
  app/             Páginas, estilos globales y rutas API de Next.js
  components/      Interfaz del simulador
  lib/             Clientes de Supabase, servicios API y cálculos
  types/           Tipos de TypeScript
supabase/
  schema.sql       Tablas, funciones y políticas RLS
```
