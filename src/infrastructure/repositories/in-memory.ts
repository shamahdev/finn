import { Effect, Layer, Option } from 'effect';

import { CategoryRepository } from '../../application/category/category-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { CategoryId } from '../../domain/category/category';
import type { Category, NewCategory } from '../../domain/category/category';
import type { UserSettings } from '../../domain/user-settings/user-settings';

export const makeInMemoryRepositories = () => {
  const categories: Array<Category> = [];
  // The Category of each Transaction, until Transactions have their own store.
  const transactionCategories: Array<CategoryId> = [];
  const settings = new Map<string, UserSettings>();
  let nextId = 1;

  const insertCategory = (added: NewCategory): Category => {
    const category = { ...added, id: CategoryId.make(`category-${nextId++}`), hidden: false };
    categories.push(category);
    return category;
  };

  const layer = Layer.mergeAll(
    Layer.succeed(CategoryRepository, {
      addAll: (added) => Effect.sync(() => void added.forEach(insertCategory)),
      add: (added) => Effect.sync(() => insertCategory(added)),
      listFor: (userId) => Effect.sync(() => categories.filter((c) => c.userId === userId)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(categories.find((c) => c.userId === userId && c.id === id)),
        ),
      update: (updated) =>
        Effect.sync(() => {
          const index = categories.findIndex((c) => c.id === updated.id);
          categories[index] = updated;
        }),
      remove: (removed) =>
        Effect.sync(() => {
          categories.splice(
            categories.findIndex((c) => c.id === removed.id),
            1,
          );
        }),
      countTransactions: (category) =>
        Effect.sync(() => transactionCategories.filter((id) => id === category.id).length),
      moveTransactions: (from, to) =>
        Effect.sync(() => {
          transactionCategories.forEach((id, index) => {
            if (id === from.id) {
              transactionCategories[index] = to.id;
            }
          });
        }),
    }),
    Layer.succeed(UserSettingsRepository, {
      save: (saved) => Effect.sync(() => void settings.set(saved.userId, saved)),
    }),
  );

  return { categories, transactionCategories, settings, layer };
};
