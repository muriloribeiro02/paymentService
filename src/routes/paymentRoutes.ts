import { Router } from 'express';
import { PaymentController } from '../controllers/paymentController';
import { PaymentRepository } from '../repositories/paymentRepository';
import { PaymentService } from '../services/paymentService';

const paymentRepository = new PaymentRepository();
const paymentService = new PaymentService(paymentRepository);
const paymentController = new PaymentController(paymentService);

export const paymentRoutes = Router();

paymentRoutes.post('/', paymentController.create);
