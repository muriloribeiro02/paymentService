export enum PaymentStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface Payment {
  id: number;
  costumerID: string;
  amount: number;
  status: string;
  indempotencyKey: string;
  createdAT: Date;
}
