jest.mock('../bot-connections/bot-connections.service', () => ({
  BotConnectionsService: class BotConnectionsService {},
}));

jest.mock('../telegram/telegram.service', () => ({
  TelegramService: class TelegramService {},
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { BotConnectionsService } from '../bot-connections/bot-connections.service';
import { TelegramService } from '../telegram/telegram.service';

describe('AnalyticsService', () => {
  const prisma = {
    channel: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    post: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const botConnectionsService = {
    getRequiredActiveTokenForUser: jest.fn(),
  };

  const telegramService = {
    getChatMemberCount: jest.fn(),
  };

  const analyticsService = new AnalyticsService(
    prisma as never,
    botConnectionsService as unknown as BotConnectionsService,
    telegramService as unknown as TelegramService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.post.count.mockResolvedValue(0);
    prisma.post.findMany.mockResolvedValue([]);
    prisma.channel.findMany.mockResolvedValue([]);
    botConnectionsService.getRequiredActiveTokenForUser.mockResolvedValue(
      'bot-token',
    );
    telegramService.getChatMemberCount.mockResolvedValue(100);
  });

  it('rejects invalid period', async () => {
    await expect(
      analyticsService.getOverview('user-1', { period: '1y' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns 404 for foreign channel', async () => {
    prisma.channel.findFirst.mockResolvedValue(null);

    await expect(
      analyticsService.getOverview('user-1', { channelId: 'foreign-channel' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('aggregates publications by day with zero-filled gaps', async () => {
    prisma.channel.findFirst.mockResolvedValue({
      id: 'channel-1',
      telegramChatId: '-1001',
      telegramUsername: '@demo',
      title: 'Demo',
    });
    prisma.post.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(3);
    prisma.post.findMany
      .mockResolvedValueOnce([
        { publishedAt: new Date('2026-07-06T12:00:00.000Z') },
        { publishedAt: new Date('2026-07-06T18:00:00.000Z') },
        { publishedAt: new Date('2026-07-07T09:00:00.000Z') },
      ])
      .mockResolvedValueOnce([
        {
          id: 'post-1',
          title: 'Latest post',
          body: 'Body',
          publishedAt: new Date('2026-07-07T09:00:00.000Z'),
          telegramMessageId: 42,
          channel: {
            title: 'Demo',
            telegramUsername: '@demo',
          },
        },
      ]);
    telegramService.getChatMemberCount.mockResolvedValue(250);

    const overview = await analyticsService.getOverview('user-1', {
      channelId: 'channel-1',
      period: '7d',
    });

    expect(overview.channel?.id).toBe('channel-1');
    expect(overview.kpis.publishedCount).toBe(2);
    expect(overview.kpis.scheduledCount).toBe(1);
    expect(overview.kpis.draftsCount).toBe(3);
    expect(overview.kpis.subscribers).toBe(250);
    expect(overview.publicationsByDay).toHaveLength(7);
    expect(
      overview.publicationsByDay.find((item) => item.date.endsWith('07-06'))
        ?.count,
    ).toBe(2);
    expect(overview.recentPosts[0]?.telegramPostUrl).toBe(
      'https://t.me/demo/42',
    );
  });

  it('counts all scheduled posts even when scheduledAt is outside selected period', async () => {
    prisma.post.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    const overview = await analyticsService.getOverview('user-1', {
      period: '7d',
    });

    expect(overview.kpis.scheduledCount).toBe(1);
    expect(prisma.post.count).toHaveBeenNthCalledWith(2, {
      where: {
        userId: 'user-1',
        status: 'scheduled',
      },
    });
  });

  it('sums subscribers across all channels when channel filter is absent', async () => {
    prisma.channel.findMany.mockResolvedValue([
      {
        id: 'channel-1',
        telegramChatId: '-1001',
        telegramUsername: '@one',
        title: 'One',
      },
      {
        id: 'channel-2',
        telegramChatId: '-1002',
        telegramUsername: '@two',
        title: 'Two',
      },
    ]);
    telegramService.getChatMemberCount
      .mockResolvedValueOnce(120)
      .mockResolvedValueOnce(80);

    const overview = await analyticsService.getOverview('user-1', {
      period: '30d',
    });

    expect(overview.channel).toBeNull();
    expect(overview.kpis.subscribers).toBe(200);
  });
});
