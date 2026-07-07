import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  FileText,
  Loader2,
  Radio,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  useGetAnalyticsOverviewQuery,
  type AnalyticsPeriod,
} from '@/store/api/analytics-api'
import { getBotSetup, type BotChannelStatus } from '@/utils/bot/bot.api'

const periodOptions: { label: string; value: AnalyticsPeriod }[] = [
  { label: '7 дней', value: '7d' },
  { label: '30 дней', value: '30d' },
  { label: '3 месяца', value: '90d' },
  { label: '6 месяцев', value: '180d' },
]

const ALL_CHANNELS_VALUE = 'all'

function formatChannelLabel(channel: BotChannelStatus): string {
  return channel.title ?? channel.telegramUsername ?? channel.telegramChatId
}

function formatNumber(value: number | null): string {
  if (value === null) {
    return '—'
  }
  return value.toLocaleString('ru')
}

function formatPostDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('ru', {
    day: 'numeric',
    month: 'short',
  })
}

function formatChartLabel(dateKey: string): string {
  return new Date(`${dateKey}T12:00:00.000Z`).toLocaleDateString('ru', {
    day: 'numeric',
    month: 'short',
  })
}

export function AnalyticsDashboardPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>('7d')
  const [channelId, setChannelId] = useState(ALL_CHANNELS_VALUE)
  const [channels, setChannels] = useState<BotChannelStatus[]>([])
  const [isChannelsLoading, setIsChannelsLoading] = useState(true)
  const [channelsError, setChannelsError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const loadChannels = async (): Promise<void> => {
      setIsChannelsLoading(true)
      setChannelsError(null)
      try {
        const setup = await getBotSetup()
        if (cancelled) {
          return
        }
        setChannels(setup.channels)
      } catch {
        if (!cancelled) {
          setChannels([])
          setChannelsError('Не удалось загрузить список каналов')
        }
      } finally {
        if (!cancelled) {
          setIsChannelsLoading(false)
        }
      }
    }

    void loadChannels()

    return () => {
      cancelled = true
    }
  }, [])

  const selectedChannelId =
    channelId === ALL_CHANNELS_VALUE ? undefined : channelId

  const {
    data: overview,
    isLoading,
    isFetching,
    isError,
    error,
  } = useGetAnalyticsOverviewQuery({
    period,
    channelId: selectedChannelId,
  })

  const maxBar = useMemo(() => {
    const values = overview?.publicationsByDay.map((item) => item.count) ?? [0]
    return Math.max(...values, 1)
  }, [overview?.publicationsByDay])

  const chartItems = useMemo(() => {
    const items = overview?.publicationsByDay ?? []
    if (items.length <= 14) {
      return items
    }
    return items.slice(-14)
  }, [overview?.publicationsByDay])

  const errorMessage =
    error && 'status' in error ? 'Не удалось загрузить аналитику' : null

  if (!isChannelsLoading && channels.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-4 p-10 text-center">
        <Radio size={28} className="text-muted-foreground" />
        <div className="space-y-1">
          <p className="text-sm font-semibold">Нет подключённых каналов</p>
          <p className="text-sm text-muted-foreground">
            Подключите канал, чтобы видеть подписчиков и статистику публикаций.
          </p>
        </div>
        <Button asChild>
          <Link to="/dashboard/channels">Подключить канал</Link>
        </Button>
      </Card>
    )
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-fit rounded-lg bg-secondary p-1">
          {periodOptions.map((periodItem) => (
            <Button
              key={periodItem.value}
              type="button"
              onClick={() => setPeriod(periodItem.value)}
              variant="ghost"
              size="sm"
              className={`h-auto px-3 py-1.5 text-xs font-medium ${
                period === periodItem.value
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {periodItem.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2 sm:min-w-[240px] sm:justify-end">
          <label htmlFor="analytics-channel" className="sr-only">
            Канал
          </label>
          <select
            id="analytics-channel"
            value={channelId}
            onChange={(event) => setChannelId(event.target.value)}
            disabled={isChannelsLoading}
            className="h-9 w-full min-w-[200px] cursor-pointer appearance-none rounded-md border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring sm:max-w-xs"
          >
            <option value={ALL_CHANNELS_VALUE}>Все каналы</option>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                {formatChannelLabel(channel)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {channelsError ? (
        <Card className="flex items-center gap-2 border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle size={16} />
          {channelsError}
        </Card>
      ) : null}

      {isError ? (
        <Card className="flex items-center gap-2 border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle size={16} />
          {errorMessage ?? 'Не удалось загрузить аналитику'}
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Подписчики',
            value: formatNumber(overview?.kpis.subscribers ?? null),
            sub: 'сейчас',
            icon: Users,
          },
          {
            label: 'Опубликовано',
            value: formatNumber(overview?.kpis.publishedCount ?? 0),
            sub: 'за период',
            icon: FileText,
          },
          {
            label: 'Запланировано',
            value: formatNumber(overview?.kpis.scheduledCount ?? 0),
            sub: 'всего',
            icon: CalendarClock,
          },
          {
            label: 'Черновики',
            value: formatNumber(overview?.kpis.draftsCount ?? 0),
            sub: 'всего',
            icon: FileText,
          },
        ].map((kpi) => {
          const Icon = kpi.icon
          return (
            <Card key={kpi.label} className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                <Icon size={14} className="text-muted-foreground" />
              </div>
              <p className="mb-1 text-2xl font-bold tabular-nums">
                {isLoading ? '…' : kpi.value}
              </p>
              <p className="text-xs text-muted-foreground">{kpi.sub}</p>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Публикации по дням</h2>
              {isFetching ? <Loader2 size={14} className="animate-spin text-muted-foreground" /> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              Количество опубликованных постов за выбранный период
            </p>
          </div>
          <div className="px-5 py-5">
            {isLoading ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                Загрузка…
              </div>
            ) : chartItems.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                Нет публикаций за выбранный период
              </div>
            ) : (
              <div className="flex h-40 items-end gap-2">
                {chartItems.map((item) => (
                  <div key={item.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {item.count}
                    </span>
                    <div
                      className="w-full rounded-md"
                      style={{
                        height: `${(item.count / maxBar) * 100}%`,
                        background: 'oklch(0.420 0.095 200)',
                        opacity: item.count > 0 ? 0.8 : 0.2,
                        minHeight: '4px',
                      }}
                    />
                    <span className="max-w-full truncate text-[11px] text-muted-foreground">
                      {formatChartLabel(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold">Сводка за период</h2>
          </div>
          <div className="space-y-4 p-5">
            {[
              {
                label: 'Опубликовано',
                value: overview?.kpis.publishedCount ?? 0,
              },
              {
                label: 'Запланировано',
                value: overview?.kpis.scheduledCount ?? 0,
              },
              {
                label: 'Ошибки публикации',
                value: overview?.kpis.failedCount ?? 0,
                negative: (overview?.kpis.failedCount ?? 0) > 0,
              },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{item.label}</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    item.negative ? 'text-destructive' : ''
                  }`}
                  style={!item.negative ? { color: 'oklch(0.420 0.095 200)' } : undefined}
                >
                  {isLoading ? '…' : item.value.toLocaleString('ru')}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold">Последние публикации</h2>
          <span className="text-xs text-muted-foreground">за выбранный период</span>
        </div>
        {isLoading ? (
          <div className="px-5 py-8 text-sm text-muted-foreground">Загрузка…</div>
        ) : (overview?.recentPosts.length ?? 0) === 0 ? (
          <div className="px-5 py-8 text-sm text-muted-foreground">
            Нет опубликованных постов за выбранный период
          </div>
        ) : (
          <div className="divide-y divide-border">
            {overview?.recentPosts.map((post, index) => (
              <div
                key={post.id}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/20"
              >
                <span className="w-5 shrink-0 text-sm font-bold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {post.title ?? post.preview}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatPostDate(post.publishedAt)}
                    {post.channelLabel ? ` · ${post.channelLabel}` : ''}
                  </p>
                </div>
                {post.telegramPostUrl ? (
                  <a
                    href={post.telegramPostUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Открыть пост в Telegram"
                  >
                    <ArrowUpRight size={14} />
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
