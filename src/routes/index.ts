import { Router } from 'express';
import { paymentRoutes } from './paymentRoutes';

export const routes = Router();

routes.use('/payments', paymentRoutes);
