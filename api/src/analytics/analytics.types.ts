export type AnalyticsPeriodKey = '7d' | '30d' | '90d' | '180d';

export type AnalyticsOverviewDto = {
  period: {
    key: AnalyticsPeriodKey;
    from: string;
    to: string;
  };
  channel: {
    id: string;
    title: string | null;
    telegramUsername: string | null;
  } | null;
  kpis: {
    subscribers: number | null;
    publishedCount: number;
    scheduledCount: number;
    failedCount: number;
    draftsCount: number;
  };
  publicationsByDay: {
    date: string;
    count: number;
  }[];
  recentPosts: {
    id: string;
    title: string | null;
    preview: string;
    publishedAt: string;
    channelLabel: string | null;
    telegramPostUrl: string | null;
  }[];
};
