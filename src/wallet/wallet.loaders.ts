import DataLoader from 'dataloader';
import { WalletService } from './wallet.service.js';
import { AccountTransaction } from './wallet.models.js';

export function createLoaders(wallet: WalletService) {
  const byLimit = new Map<number, DataLoader<number, AccountTransaction[]>>();

  return {
    transactions(limit: number) {
      let loader = byLimit.get(limit);
      if (!loader) {
        loader = new DataLoader((ids: readonly number[]) =>
          wallet.transactions(ids, limit),
        );
        byLimit.set(limit, loader);
      }
      return loader;
    },
  };
}

export type GraphQLContext = { loaders: ReturnType<typeof createLoaders> };
