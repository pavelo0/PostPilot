import { configureStore } from '@reduxjs/toolkit'
import { aiApi } from '@/store/api/ai-api'
import { postsApi } from '@/store/api/posts-api'
import { authReducer } from '@/store/auth.slice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [postsApi.reducerPath]: postsApi.reducer,
    [aiApi.reducerPath]: aiApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(postsApi.middleware, aiApi.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
