import express, { NextFunction, Request, Response } from 'express';
import { routes } from './routes';

export const app = express();

app.use(express.json());
app.use('/api', routes);

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ message: error.message });
});
