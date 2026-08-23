import { Payment, PaymentStatus } from '../src/models/paymentModels';
import { PaymentRepository } from '../src/repositories/paymentRepository';
import { PaymentService } from '../src/services/paymentService';

const IDEMPOTENCY_KEY = '550e8400-e29b-41d4-a716-446655440000';

function buildPayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 1,
    costumerID: 'customer-1',
    amount: 100,
    status: PaymentStatus.PENDING,
    indempotencyKey: IDEMPOTENCY_KEY,
    createdAT: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('PaymentService', () => {
  let repository: jest.Mocked<PaymentRepository>;
  let service: PaymentService;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findByIndempotencyKey: jest.fn(),
      updateStatus: jest.fn(),
    } as unknown as jest.Mocked<PaymentRepository>;

    service = new PaymentService(repository);
  });

  describe('criar pagamento', () => {
    it('cria pagamento com dados válidos', async () => {
      const payment = buildPayment();
      repository.findByIndempotencyKey.mockResolvedValue(null);
      repository.create.mockResolvedValue(payment);

      const result = await service.create(
        { costumerID: 'customer-1', amount: 100 },
        IDEMPOTENCY_KEY,
      );

      expect(result.alreadyExists).toBe(false);
      expect(result.payment).toEqual(payment);
      expect(repository.create).toHaveBeenCalledWith({
        costumerID: 'customer-1',
        amount: 100,
        status: PaymentStatus.PENDING,
        indempotencyKey: IDEMPOTENCY_KEY,
      });
    });

    it('impede criação com valor inválido', async () => {
      await expect(
        service.create({ costumerID: 'customer-1', amount: 0 }, IDEMPOTENCY_KEY),
      ).rejects.toThrow('O valor do pagamento deve ser maior que zero');

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('impede criação sem customerId', async () => {
      await expect(
        service.create({ costumerID: '', amount: 100 }, IDEMPOTENCY_KEY),
      ).rejects.toThrow('O costumerID é obrigatório');

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('idempotência', () => {
    it('cria pagamento com Idempotency-Key', async () => {
      const payment = buildPayment();
      repository.findByIndempotencyKey.mockResolvedValue(null);
      repository.create.mockResolvedValue(payment);

      const result = await service.create(
        { costumerID: 'customer-1', amount: 50 },
        IDEMPOTENCY_KEY,
      );

      expect(result.alreadyExists).toBe(false);
      expect(result.payment.indempotencyKey).toBe(IDEMPOTENCY_KEY);
      expect(repository.findByIndempotencyKey).toHaveBeenCalledWith(
        IDEMPOTENCY_KEY,
      );
    });

    it('repete requisição com a mesma chave e não cria de novo', async () => {
      const existing = buildPayment({ status: PaymentStatus.SUCCESS });
      repository.findByIndempotencyKey.mockResolvedValue(existing);

      const result = await service.create(
        { costumerID: 'customer-1', amount: 100 },
        IDEMPOTENCY_KEY,
      );

      expect(result.alreadyExists).toBe(true);
      expect(result.payment).toEqual(existing);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('garante que apenas um pagamento seja criado', async () => {
      const payment = buildPayment();
      repository.findByIndempotencyKey
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(payment);
      repository.create.mockResolvedValue(payment);

      const first = await service.create(
        { costumerID: 'customer-1', amount: 100 },
        IDEMPOTENCY_KEY,
      );
      const second = await service.create(
        { costumerID: 'customer-1', amount: 100 },
        IDEMPOTENCY_KEY,
      );

      expect(first.alreadyExists).toBe(false);
      expect(second.alreadyExists).toBe(true);
      expect(repository.create).toHaveBeenCalledTimes(1);
      expect(first.payment.id).toBe(second.payment.id);
    });
  });
});
