import { z } from 'zod';

export const analyticsOverviewQuerySchema = z.object({
  channelId: z.string().trim().min(1).optional(),
  period: z.enum(['7d', '30d', '90d', '180d']).default('7d'),
});

export type AnalyticsOverviewQuery = z.infer<typeof analyticsOverviewQuerySchema>;
