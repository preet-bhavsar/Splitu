import { z } from 'zod';
import { isValidUpiId } from '../upi/upi';

export const emailSchema = z.string().trim().email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, 'Enter your name').max(80),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const upiIdSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidUpiId(val), {
    message: 'Enter a valid UPI ID (e.g. priya@okicici)',
  });

export const profileSetupSchema = z.object({
  displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  defaultCurrency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY']),
  upiId: upiIdSchema,
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(80),
  description: z.string().trim().max(300).optional(),
  type: z.enum(['trip', 'home', 'couple', 'event', 'other']),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY']),
  simplifyDebts: z.boolean(),
});

export const inviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,20}$/, 'Enter a valid invite code');

export const settlementSchema = z.object({
  amountMinor: z.number().int().positive('Amount must be greater than zero'),
  method: z.enum(['upi', 'cash', 'bank', 'other']),
  note: z.string().trim().max(300).optional(),
  upiUtr: z.string().trim().max(35).optional(),
});
