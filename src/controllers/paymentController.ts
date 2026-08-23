import { NextFunction, Request, Response } from 'express';
import { CreatePaymentRequestDto } from '../models/dto/createPaymentRequest.dto';
import { CreatePaymentResponseDto } from '../models/dto/createPaymentResponse.dto';
import { Payment, PaymentStatus } from '../models/paymentModels';
import { PaymentService } from '../services/paymentService';

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  create = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      console.log('Payment creation started');

      const data = req.body as CreatePaymentRequestDto;
      const indempotencyKeyHeader = req.header('Idempotency-Key');
      const indempotencyKey = Array.isArray(indempotencyKeyHeader)
        ? indempotencyKeyHeader[0]
        : indempotencyKeyHeader;

      const { payment, alreadyExists } = await this.paymentService.create(
        data,
        indempotencyKey,
      );

      if (alreadyExists) {
        console.log('Idempotent request detected');

        if (payment.status === PaymentStatus.ERROR) {
          console.log('Payment cancelled');
        }
      } else {
        console.log('Payment created');
      }

      const response = this.toResponseDto(payment);
      const statusCode = alreadyExists ? 200 : 201;

      res.status(statusCode).json(response);
    } catch (error) {
      if (
        error instanceof Error &&
        /not found|não encontrado/i.test(error.message)
      ) {
        console.log('Payment not found');
      } else {
        console.error('Unexpected error', error);
      }

      next(error);
    }
  };

  private toResponseDto(payment: Payment): CreatePaymentResponseDto {
    return {
      amount: payment.amount,
      status: payment.status,
      costumer: payment.costumerID,
      createdAT: payment.createdAT,
    };
  }
}
