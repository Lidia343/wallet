import { CustomScalar, Scalar } from '@nestjs/graphql';
import { GraphQLError, Kind, ValueNode } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';

const AMOUNT = /^\d{1,16}(\.\d{1,2})?$/;

function badInput(message: string) {
  return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

function parse(raw: string) {
  if (!AMOUNT.test(raw)) {
    throw badInput('Amount can have at most 2 decimal places');
  }
  return new Prisma.Decimal(raw);
}

@Scalar('Decimal', () => Prisma.Decimal)
export class DecimalScalar implements CustomScalar<string, Prisma.Decimal> {
  description = 'Money amount with 2 decimal places, sent as a string';

  serialize(value: unknown) {
    return new Prisma.Decimal(
      value as string | number | Prisma.Decimal,
    ).toFixed(2);
  }

  parseValue(value: unknown) {
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw badInput('Amount must be a string or a number');
    }
    return parse(String(value));
  }

  parseLiteral(ast: ValueNode) {
    if (
      ast.kind === Kind.STRING ||
      ast.kind === Kind.INT ||
      ast.kind === Kind.FLOAT
    ) {
      return parse(ast.value);
    }
    throw badInput('Amount must be a string or a number');
  }
}
