import { configureStore } from '@reduxjs/toolkit'
import { aiApi } from '@/store/api/ai-api'
import { analyticsApi } from '@/store/api/analytics-api'
import { postsApi } from '@/store/api/posts-api'
import { authReducer } from '@/store/auth.slice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [postsApi.reducerPath]: postsApi.reducer,
    [aiApi.reducerPath]: aiApi.reducer,
    [analyticsApi.reducerPath]: analyticsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(
      postsApi.middleware,
      aiApi.middleware,
      analyticsApi.middleware,
    ),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
