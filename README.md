# Simulador de Presupuesto Mensual

Aplicación web para organizar ingresos, gastos y escenarios mensuales en pesos colombianos. Está construida con Next.js, React, TypeScript y Sass. Los datos se guardan en el navegador mediante `localStorage`.

## Requisitos

- Node.js 20.9 o superior.
- npm.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Producción

```bash
npm run build
npm start
```

## Publicar en Vercel

Sube este repositorio a GitHub y en Vercel importa el repositorio. Vercel detectará Next.js y configurará el comando de compilación automáticamente. No se necesitan variables de entorno para el funcionamiento actual.

Los datos de `localStorage` se guardan en el dispositivo y navegador de cada persona; no se sincronizan entre dispositivos.

## Estructura

```text
src/
  app/             Rutas, layout y estilos globales Sass
  components/       Interfaz del simulador y estilos del componente
  lib/              Estado inicial, persistencia y cálculos
  types/            Tipos de TypeScript
```
