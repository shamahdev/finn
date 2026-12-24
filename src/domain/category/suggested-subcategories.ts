// Plain data with no Effect import, so client code can use it (ADR 0004).
import type { CategoryLike } from './category-tree';

const suggestedNames: Record<CategoryLike['kind'], Record<string, ReadonlyArray<string>>> = {
  expense: {
    Housing: ['Rent', 'Mortgage', 'Maintenance'],
    'Food & Drinks': ['Restaurants', 'Coffee', 'Food Delivery'],
    Transport: ['Fuel', 'Parking & Tolls', 'Public Transport', 'Ride-hailing', 'Vehicle Service'],
    'Bills & Utilities': ['Electricity', 'Water', 'Internet', 'Phone & Data', 'Subscriptions'],
    Health: ['Doctor', 'Pharmacy', 'Fitness'],
    'Family & Pets': ['Childcare', 'Pets', 'Support for Parents'],
    'Gifts & Donations': ['Gifts', 'Donations', 'Zakat & Kurban', 'Weddings & Events'],
  },
  income: {
    Salary: ['THR'],
    'Freelance & Business': ['Rental Income'],
  },
};

// Leaves out names the User already has anywhere in that kind, so a Category
// they made themselves is never suggested again.
export const suggestedSubcategories = (
  parent: CategoryLike,
  categories: ReadonlyArray<CategoryLike>,
): ReadonlyArray<string> => {
  if (parent.parentId !== null) {
    return [];
  }
  const taken = new Set(
    categories.flatMap((c) => (c.kind === parent.kind ? [c.name.toLowerCase()] : [])),
  );
  const names = suggestedNames[parent.kind][parent.name] ?? [];
  return names.filter((name) => !taken.has(name.toLowerCase()));
};
