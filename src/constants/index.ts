import { Category, CurrencyCode } from '../types';

export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string; locale: string }> = {
  INR: { symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  USD: { symbol: '$', name: 'US Dollar', locale: 'en-US' },
  EUR: { symbol: '€', name: 'Euro', locale: 'de-DE' },
  GBP: { symbol: '£', name: 'British Pound', locale: 'en-GB' },
  AED: { symbol: 'AED ', name: 'UAE Dirham', locale: 'en-AE' },
};

export const AVATAR_COLORS = [
  '#0f766e', // teal-700
  '#0284c7', // sky-600
  '#7c3aed', // violet-600
  '#db2777', // pink-600
  '#ea580c', // orange-600
  '#059669', // emerald-600
  '#4f46e5', // indigo-600
  '#ca8a04', // yellow-600
  '#be123c', // rose-700
  '#0d9488', // teal-600
];

const EPOCH = '2026-01-01T00:00:00.000Z';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', roomId: 'default', name: 'Food', icon: 'Utensils', color: '#ea580c', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'grocery', roomId: 'default', name: 'Grocery', icon: 'ShoppingCart', color: '#059669', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'vegetables', roomId: 'default', name: 'Vegetables', icon: 'Carrot', color: '#16a34a', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'electricity', roomId: 'default', name: 'Electricity', icon: 'Zap', color: '#eab308', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'rent', roomId: 'default', name: 'Rent', icon: 'Home', color: '#0f766e', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'water', roomId: 'default', name: 'Water', icon: 'Droplets', color: '#0284c7', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'internet', roomId: 'default', name: 'Internet', icon: 'Wifi', color: '#6366f1', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'gas', roomId: 'default', name: 'Gas', icon: 'Flame', color: '#dc2626', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'cleaning', roomId: 'default', name: 'Cleaning', icon: 'Sparkles', color: '#0891b2', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'transportation', roomId: 'default', name: 'Transportation', icon: 'Car', color: '#7c3aed', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
  { id: 'other', roomId: 'default', name: 'Other', icon: 'Tag', color: '#64748b', isCustom: false, createdAt: EPOCH, updatedAt: EPOCH, createdBy: 'system' },
];

export const CATEGORY_COLOR_OPTIONS = [
  '#0f766e', '#059669', '#0284c7', '#4f46e5', '#7c3aed',
  '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#0891b2', '#64748b',
];
