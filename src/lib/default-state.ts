import type { BudgetState } from '@/types/budget';

export const DEFAULT_STATE: BudgetState = {
  income: 4900000,
  categories: [
    { id: 'vivienda_servicios', name: 'Vivienda y Servicios', ruleType: 'essential', color: '#2563eb', icon: '⌂', open: true, items: [
      { id: 'arriendo', name: 'Arriendo y administración', amount: 1050000, max: 2500000 }, { id: 'servicios', name: 'Servicios públicos (luz, agua, gas)', amount: 378000, max: 800000 }, { id: 'internet_movil', name: 'Internet hogar y plan celular', amount: 120000, max: 400000 }] },
    { id: 'alimentacion_transporte', name: 'Alimentación y Transporte', ruleType: 'essential', color: '#0d9488', icon: '▤', open: true, items: [
      { id: 'mercado', name: 'Mercado y alimentación en casa', amount: 650000, max: 1600000 }, { id: 'transporte', name: 'Transporte / Gasolina / Mantenimiento', amount: 150000, max: 800000 }] },
    { id: 'estilo_vida', name: 'Suplementos, Ropa y Estilo de Vida', ruleType: 'lifestyle', color: '#f59e0b', icon: '◈', open: true, items: [
      { id: 'suplementos', name: 'Suplementos deportivos y gimnasio', amount: 280000, max: 900000 }, { id: 'ropa', name: 'Ropa y calzado', amount: 300000, max: 1200000 }, { id: 'ocio', name: 'Salidas, restaurantes y ocio', amount: 550000, max: 1500000 }, { id: 'varios', name: 'Suscripciones y gastos varios', amount: 340000, max: 1000000 }] }
  ]
};
