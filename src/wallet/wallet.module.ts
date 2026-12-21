import { Module } from '@nestjs/common';
import { DecimalScalar } from '../graphql/decimal.scalar.js';
import { LedgerService } from './ledger.service.js';
import { WalletService } from './wallet.service.js';
import {
  AccountResolver,
  LedgerResolver,
  UserResolver,
} from './wallet.resolver.js';

@Module({
  providers: [
    DecimalScalar,
    WalletService,
    LedgerService,
    UserResolver,
    AccountResolver,
    LedgerResolver,
  ],
  exports: [WalletService],
})
export class WalletModule {}
