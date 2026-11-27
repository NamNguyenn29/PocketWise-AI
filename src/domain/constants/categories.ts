import { Category } from '../entities/transaction';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat_food',
    name: 'Ăn uống',
    type: 'expense',
    icon: 'Utensils',
    colorToken: '#F59E0B',
    isDefault: true,
  },
  {
    id: 'cat_transport',
    name: 'Đi lại & Xăng xe',
    type: 'expense',
    icon: 'Car',
    colorToken: '#3B82F6',
    isDefault: true,
  },
  {
    id: 'cat_shopping',
    name: 'Mua sắm',
    type: 'expense',
    icon: 'ShoppingBag',
    colorToken: '#EC4899',
    isDefault: true,
  },
  {
    id: 'cat_bills',
    name: 'Hóa đơn & Nhà cửa',
    type: 'expense',
    icon: 'Home',
    colorToken: '#8B5CF6',
    isDefault: true,
  },
  {
    id: 'cat_health',
    name: 'Sức khỏe & Y tế',
    type: 'expense',
    icon: 'HeartPulse',
    colorToken: '#EF4444',
    isDefault: true,
  },
  {
    id: 'cat_entertainment',
    name: 'Giải trí & Du lịch',
    type: 'expense',
    icon: 'Film',
    colorToken: '#06B6D4',
    isDefault: true,
  },
  {
    id: 'cat_education',
    name: 'Giáo dục & Học tập',
    type: 'expense',
    icon: 'GraduationCap',
    colorToken: '#10B981',
    isDefault: true,
  },
  {
    id: 'cat_salary',
    name: 'Lương & Thưởng',
    type: 'income',
    icon: 'Briefcase',
    colorToken: '#059669',
    isDefault: true,
  },
  {
    id: 'cat_other_income',
    name: 'Thu nhập khác',
    type: 'income',
    icon: 'Coins',
    colorToken: '#14B8A6',
    isDefault: true,
  },
  {
    id: 'cat_other_expense',
    name: 'Chi tiêu khác',
    type: 'expense',
    icon: 'MoreHorizontal',
    colorToken: '#64748B',
    isDefault: true,
  },
];

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  cat_housing: 'cat_bills',
  cat_other: 'cat_other_expense',
};

export function normalizeCategoryId(categoryId: string): string {
  return LEGACY_CATEGORY_MAP[categoryId] || categoryId;
}

export function getCategoryDisplayName(
  categoryId: string,
  translatedCategories?: Record<string, string>
): string {
  const normalized = normalizeCategoryId(categoryId);
  if (translatedCategories && translatedCategories[normalized]) {
    return translatedCategories[normalized];
  }
  const found = DEFAULT_CATEGORIES.find((c) => c.id === normalized);
  return found ? found.name : categoryId;
}
