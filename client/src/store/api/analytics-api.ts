import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQuery } from '@/store/api/base-query'

export type AnalyticsPeriod = '7d' | '30d' | '90d' | '180d'

export type AnalyticsOverview = {
  period: {
    key: AnalyticsPeriod
    from: string
    to: string
  }
  channel: {
    id: string
    title: string | null
    telegramUsername: string | null
  } | null
  kpis: {
    subscribers: number | null
    publishedCount: number
    scheduledCount: number
    failedCount: number
    draftsCount: number
  }
  publicationsByDay: {
    date: string
    count: number
  }[]
  recentPosts: {
    id: string
    title: string | null
    preview: string
    publishedAt: string
    channelLabel: string | null
    telegramPostUrl: string | null
  }[]
}

export type GetAnalyticsOverviewParams = {
  period: AnalyticsPeriod
  channelId?: string
}

type AnalyticsOverviewResponse = {
  overview: AnalyticsOverview
}

export const analyticsApi = createApi({
  reducerPath: 'analyticsApi',
  baseQuery,
  tagTypes: ['Analytics'],
  endpoints: (builder) => ({
    getAnalyticsOverview: builder.query<AnalyticsOverview, GetAnalyticsOverviewParams>({
      query: ({ period, channelId }) => {
        const params = new URLSearchParams({ period })
        if (channelId) {
          params.set('channelId', channelId)
        }
        return `/api/analytics/overview?${params.toString()}`
      },
      transformResponse: (response: AnalyticsOverviewResponse) => response.overview,
      providesTags: ['Analytics'],
    }),
  }),
})

export const { useGetAnalyticsOverviewQuery } = analyticsApi
