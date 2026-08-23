import { Prisma } from '@prisma/client';
import { CreatePaymentRequestDto } from '../models/dto/createPaymentRequest.dto';
import { Payment, PaymentStatus } from '../models/paymentModels';
import { PaymentRepository } from '../repositories/paymentRepository';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PaymentService {
  constructor(private readonly paymentRepository: PaymentRepository) {}

  async create(
    data: CreatePaymentRequestDto,
    indempotencyKey?: string,
  ): Promise<{ payment: Payment; alreadyExists: boolean }> {
    this.validateCreateInput(data, indempotencyKey);
    const key = indempotencyKey!.trim();

    const existing = await this.paymentRepository.findByIndempotencyKey(key);

    if (existing) {
      return { payment: existing, alreadyExists: true };
    }

    try {
      const payment = await this.paymentRepository.create({
        costumerID: data.costumerID,
        amount: data.amount,
        status: PaymentStatus.PENDING,
        indempotencyKey: key,
      });

      return { payment, alreadyExists: false };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const payment = await this.paymentRepository.findByIndempotencyKey(key);

        if (payment) {
          return { payment, alreadyExists: true };
        }
      }

      throw error;
    }
  }

  async markAsSuccess(id: number): Promise<Payment> {
    return this.paymentRepository.updateStatus(id, PaymentStatus.SUCCESS);
  }

  async markAsError(id: number): Promise<Payment> {
    return this.paymentRepository.updateStatus(id, PaymentStatus.ERROR);
  }

  private validateCreateInput(
    data: CreatePaymentRequestDto,
    indempotencyKey?: string,
  ): void {
    if (data.amount <= 0) {
      throw new Error('O valor do pagamento deve ser maior que zero');
    }

    if (!data.costumerID?.trim()) {
      throw new Error('O costumerID é obrigatório');
    }

    const key = indempotencyKey?.trim();

    if (!key) {
      throw new Error('O header Idempotency-Key é obrigatório');
    }

    if (!UUID_REGEX.test(key)) {
      throw new Error('O Idempotency-Key deve ser um UUID válido');
    }
  }
}
