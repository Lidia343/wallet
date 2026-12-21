import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { Prisma } from '../generated/prisma/client.js';
import { TransactionStatus } from '../generated/prisma/enums.js';

registerEnumType(TransactionStatus, { name: 'TransactionStatus' });

@ObjectType()
export class User {
  @Field(() => Int)
  id!: number;

  @Field()
  name!: string;
}

@ObjectType()
export class Account {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;

  @Field(() => Prisma.Decimal)
  balance!: Prisma.Decimal;

  @Field(() => Prisma.Decimal)
  available!: Prisma.Decimal;
}

@ObjectType()
export class AccountTransaction {
  @Field(() => Int)
  id!: number;

  @Field(() => Prisma.Decimal)
  amount!: Prisma.Decimal;

  @Field(() => TransactionStatus)
  status!: TransactionStatus;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class MonthlyStat {
  @Field()
  month!: string;

  @Field()
  currency!: string;

  @Field(() => Prisma.Decimal)
  income!: Prisma.Decimal;

  @Field(() => Prisma.Decimal)
  expense!: Prisma.Decimal;

  @Field(() => Int)
  count!: number;
}

@ObjectType()
export class Transaction {
  @Field(() => Int)
  id!: number;

  @Field(() => Int, { nullable: true })
  accountFromId!: number | null;

  @Field(() => Int, { nullable: true })
  accountToId!: number | null;

  @Field(() => Prisma.Decimal)
  amount!: Prisma.Decimal;

  @Field(() => TransactionStatus)
  status!: TransactionStatus;

  @Field()
  createdAt!: Date;
}
