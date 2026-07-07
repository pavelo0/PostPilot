import { Module } from '@nestjs/common';
import { BotConnectionsModule } from '../bot-connections/bot-connections.module';
import { TelegramModule } from '../telegram/telegram.module';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  imports: [TelegramModule, BotConnectionsModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
