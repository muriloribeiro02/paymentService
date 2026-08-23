import { prisma } from '../prisma';
import { Payment } from '../models/paymentModels';

type CreatePaymentData = Omit<Payment, 'id' | 'createdAT'>;

export class PaymentRepository {
  async create(data: CreatePaymentData): Promise<Payment> {
    return prisma.payment.create({
      data: {
        costumerID: data.costumerID,
        amount: data.amount,
        status: data.status,
        indempotencyKey: data.indempotencyKey,
      },
    });
  }

  async findByIndempotencyKey(indempotencyKey: string): Promise<Payment | null> {
    return prisma.payment.findUnique({
      where: { indempotencyKey },
    });
  }

  async updateStatus(id: number, status: string): Promise<Payment> {
    return prisma.payment.update({
      where: { id },
      data: { status },
    });
  }
}
