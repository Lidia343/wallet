import {
  Args,
  Context,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Prisma } from '../generated/prisma/client.js';
import { LedgerService } from './ledger.service.js';
import { GraphQLError } from 'graphql';
import { WalletService } from './wallet.service.js';
import type { GraphQLContext } from './wallet.loaders.js';
import {
  Account,
  AccountTransaction,
  MonthlyStat,
  Transaction,
  User,
} from './wallet.models.js';

const MAX_TRANSACTIONS = 500;

@Resolver(() => User)
export class UserResolver {
  constructor(private readonly wallet: WalletService) {}

  @Query(() => User, { nullable: true })
  user(@Args('name') name: string) {
    return this.wallet.findUser(name);
  }

  @ResolveField(() => [Account])
  accounts(@Parent() user: User) {
    return this.wallet.accounts(user.id);
  }

  @ResolveField(() => [MonthlyStat])
  monthlyStats(@Parent() user: User) {
    return this.wallet.monthlyStats(user.id);
  }
}

@Resolver(() => Account)
export class AccountResolver {
  @ResolveField(() => [AccountTransaction])
  transactions(
    @Parent() account: Account,
    @Args('limit', { type: () => Int, defaultValue: 100 }) limit: number,
    @Context() context: GraphQLContext,
  ) {
    if (limit < 1 || limit > MAX_TRANSACTIONS) {
      throw new GraphQLError(
        `limit must be between 1 and ${MAX_TRANSACTIONS}`,
        {
          extensions: { code: 'BAD_USER_INPUT' },
        },
      );
    }
    return context.loaders.transactions(limit).load(account.id);
  }
}

@Resolver()
export class LedgerResolver {
  constructor(private readonly ledger: LedgerService) {}

  @Mutation(() => Transaction)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Prisma.Decimal }) amount: Prisma.Decimal,
  ) {
    return this.ledger.deposit(accountId, amount);
  }

  @Mutation(() => Transaction)
  withdraw(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Prisma.Decimal }) amount: Prisma.Decimal,
  ) {
    return this.ledger.withdraw(accountId, amount);
  }

  @Mutation(() => Transaction)
  transfer(
    @Args('fromAccountId', { type: () => Int }) fromAccountId: number,
    @Args('toAccountId', { type: () => Int }) toAccountId: number,
    @Args('amount', { type: () => Prisma.Decimal }) amount: Prisma.Decimal,
  ) {
    return this.ledger.transfer(fromAccountId, toAccountId, amount);
  }
}
