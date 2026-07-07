import { Controller, Get, Query, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { AnalyticsService } from './analytics.service';
import type { AnalyticsOverviewDto } from './analytics.types';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  async getOverview(
    @Req() request: AuthenticatedRequest,
    @Query() rawQuery: unknown,
  ): Promise<{ overview: AnalyticsOverviewDto }> {
    const overview = await this.analyticsService.getOverview(
      request.authUser!.id,
      rawQuery,
    );
    return { overview };
  }
}
