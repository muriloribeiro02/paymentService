import { randomUUID } from 'crypto';

/**
 * Gera UUIDs de idempotência para pagamentos.
 * Pode ser usado no código ou rodado direto no terminal.
 */
export class IndempotencyKeyRobot {
  static generate(): string {
    return randomUUID();
  }
}

export function generateIndempotencyKey(): string {
  return IndempotencyKeyRobot.generate();
}

if (require.main === module) {
  console.log(IndempotencyKeyRobot.generate());
}
