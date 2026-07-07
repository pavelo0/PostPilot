import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useGetCalendarPostsQuery } from '@/store/api/posts-api'
import { useScheduledPostsRefetch } from '@/hooks/useScheduledPostsRefetch'
import { CalendarDayDetailPanel } from './CalendarDayDetailPanel'
import { CalendarMonthGrid } from './CalendarMonthGrid'
import type { CalendarPost } from './calendar.types'
import {
  getMonthRange,
  groupPostsByDate,
  isSameDay,
  parseDateKey,
  resolveDefaultSelectedDate,
  toDateKey,
} from './calendar.utils'

const today = new Date()
const EMPTY_CALENDAR_POSTS: CalendarPost[] = []

export function CalendarDashboardPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const preferredDateRef = useRef<string | null>(searchParams.get('date'))
  const userPickedRef = useRef(false)
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [selectedDate, setSelectedDate] = useState<Date>(today)

  const { from, to } = useMemo(() => getMonthRange(year, month), [year, month])

  const { data, isLoading, isFetching, refetch } = useGetCalendarPostsQuery({
    from,
    to,
  })
  const posts = data ?? EMPTY_CALENDAR_POSTS

  useScheduledPostsRefetch(posts, refetch)

  const postsByDate = useMemo(() => groupPostsByDate(posts), [posts])

  const postsVersionKey = useMemo(
    () =>
      posts
        .map(
          (post) =>
            `${post.id}:${post.status}:${post.scheduledAt ?? post.publishedAt ?? post.updatedAt}`,
        )
        .join('|'),
    [posts],
  )

  const selectedDateKey = toDateKey(selectedDate)
  const selectedDayPosts = postsByDate.get(selectedDateKey) ?? []

  useEffect(() => {
    const preferredDateKey = preferredDateRef.current
    if (!preferredDateKey) {
      return
    }

    preferredDateRef.current = null
    const preferred = parseDateKey(preferredDateKey)
    userPickedRef.current = true
    setYear(preferred.getFullYear())
    setMonth(preferred.getMonth())
    setSelectedDate(preferred)

    setSearchParams(
      (params) => {
        if (!params.has('date')) {
          return params
        }
        const nextParams = new URLSearchParams(params)
        nextParams.delete('date')
        return nextParams
      },
      { replace: true },
    )
  }, [setSearchParams])

  useEffect(() => {
    if (userPickedRef.current) {
      return
    }

    const nextDate = resolveDefaultSelectedDate(year, month, postsByDate, null)
    setSelectedDate((current) => (isSameDay(current, nextDate) ? current : nextDate))
  }, [year, month, postsVersionKey, postsByDate])

  const handleSelectDate = (date: Date): void => {
    userPickedRef.current = true
    setSelectedDate(date)
  }

  const handlePreviousMonth = (): void => {
    userPickedRef.current = false
    if (month === 0) {
      setMonth(11)
      setYear((value) => value - 1)
      return
    }
    setMonth((value) => value - 1)
  }

  const handleNextMonth = (): void => {
    userPickedRef.current = false
    if (month === 11) {
      setMonth(0)
      setYear((value) => value + 1)
      return
    }
    setMonth((value) => value + 1)
  }

  const handleSchedule = (): void => {
    navigate(`/dashboard/posts/new?date=${selectedDateKey}&mode=schedule`)
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-end">
        <Button
          type="button"
          variant="primary"
          size="sm"
          className="h-9 px-4 transition-opacity hover:opacity-85"
          style={{ background: 'oklch(0.130 0.010 255)' }}
          onClick={handleSchedule}
        >
          <Plus size={14} />
          Запланировать пост
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <CalendarMonthGrid
          year={year}
          month={month}
          selectedDate={selectedDate}
          postsByDate={postsByDate}
          onPreviousMonth={handlePreviousMonth}
          onNextMonth={handleNextMonth}
          onSelectDate={handleSelectDate}
        />

        <CalendarDayDetailPanel
          selectedDate={selectedDate}
          posts={selectedDayPosts}
          isLoading={isLoading || isFetching}
        />
      </div>
    </div>
  )
}
