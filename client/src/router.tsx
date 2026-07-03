import { useEffect } from 'react'
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useLocation,
} from 'react-router-dom'
import { AuthLayout } from '@/layouts/AuthLayout'
import { LandingLayout } from '@/layouts/LandingLayout'
import { ServiceLayout } from '@/layouts/ServiceLayout'
import { Loader } from '@/components/ui/loader'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'
import { AnalyticsDashboardPage } from '@/pages/dashboard/AnalyticsDashboardPage'
import { AIAssistantDashboardPage } from '@/pages/dashboard/AIAssistantDashboardPage'
import { CalendarDashboardPage } from '@/pages/dashboard/CalendarDashboardPage'
import { ChannelsDashboardPage } from '@/pages/dashboard/ChannelsDashboardPage'
import { CreatePostDashboardPage } from '@/pages/dashboard/CreatePostDashboardPage'
import { DashboardOverviewPage } from '@/pages/dashboard/DashboardOverviewPage'
import { DraftsDashboardPage } from '@/pages/dashboard/DraftsDashboardPage'
import { EditPostDashboardPage } from '@/pages/dashboard/EditPostDashboardPage'
import { PostsDashboardPage } from '@/pages/dashboard/PostsDashboardPage'
import { SettingsDashboardPage } from '@/pages/dashboard/SettingsDashboardPage'
import { DesignPage } from '@/pages/DesignPage'
import { LandingPage } from '@/pages/LandingPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SubscribePage } from '@/pages/SubscribePage'
import { bootstrapAuth } from '@/store/auth.slice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'

function AuthBootstrapGate() {
  const dispatch = useAppDispatch()
  const authStatus = useAppSelector((state) => state.auth.status)
  const isBootstrapResolved = useAppSelector(
    (state) => state.auth.bootstrapResolved,
  )

  useEffect(() => {
    if (authStatus === 'idle') {
      void dispatch(bootstrapAuth())
    }
  }, [authStatus, dispatch])

  if (!isBootstrapResolved) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Loader size="lg" text="Проверяем сессию..." centered />
      </div>
    )
  }

  return <Outlet />
}

function GuestOnlyRoute() {
  const authStatus = useAppSelector((state) => state.auth.status)

  if (authStatus === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

function ProtectedRoute() {
  const authStatus = useAppSelector((state) => state.auth.status)
  const location = useLocation()

  if (authStatus !== 'authenticated') {
    const redirectTarget = `${location.pathname}${location.search}`
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
        replace
      />
    )
  }

  return <Outlet />
}

const router = createBrowserRouter([
  {
    element: <AuthBootstrapGate />,
    children: [
      {
        element: <LandingLayout />,
        children: [{ index: true, element: <LandingPage /> }],
      },
      {
        element: <GuestOnlyRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'verify-email', element: <VerifyEmailPage /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
        ],
      },
      { path: 'subscribe', element: <SubscribePage /> },
      { path: 'design', element: <DesignPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: 'dashboard',
            element: <ServiceLayout />,
            children: [
              { index: true, element: <DashboardOverviewPage /> },
              { path: 'posts', element: <PostsDashboardPage /> },
              { path: 'posts/new', element: <CreatePostDashboardPage /> },
              { path: 'posts/:id', element: <EditPostDashboardPage /> },
              { path: 'ai-assistant', element: <AIAssistantDashboardPage /> },
              { path: 'calendar', element: <CalendarDashboardPage /> },
              { path: 'channels', element: <ChannelsDashboardPage /> },
              { path: 'analytics', element: <AnalyticsDashboardPage /> },
              { path: 'drafts', element: <DraftsDashboardPage /> },
              { path: 'settings', element: <SettingsDashboardPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
