// routes/index.js — mount semua route di bawah /api/v1
import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import publicRoutes from './publicRoutes.js';
import orderRoutes from './orderRoutes.js';
import transactionRoutes from './transactionRoutes.js';
import masterDataRoutes from './masterDataRoutes.js';
import waTemplateRoutes from './waTemplateRoutes.js';
import reportRoutes from './reportRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/public', publicRoutes);
router.use('/orders', orderRoutes);
router.use('/transactions', transactionRoutes);
router.use('/', masterDataRoutes); // payment-methods, bank-accounts, transaction-categories
router.use('/', waTemplateRoutes); // wa-templates
router.use('/', reportRoutes);     // dashboard/*, reports/*

export default router;
