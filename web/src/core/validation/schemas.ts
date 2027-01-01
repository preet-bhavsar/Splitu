import { z } from 'zod';
import { isValidUpiId } from '../upi/upi.ts';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(80),
  description: z.string().trim().max(240).optional(),
  category: z.enum(['Friends', 'Travel', 'Home', 'Office', 'Family', 'Other']),
  simplifyDebts: z.boolean(),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: z.string().trim().max(20).optional(),
  upiId: z
    .string()
    .trim()
    .refine((v) => v === '' || isValidUpiId(v), {
      message: 'Enter a valid UPI ID (e.g. preet@okicici)',
    }),
});
