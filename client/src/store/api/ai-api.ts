import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQuery } from '@/store/api/base-query'

export type AiLanguage = 'ru' | 'en'
export type AiLengthMode = 'with_media' | 'without_media'
export type AiGenerateMode = 'generate' | 'rewrite' | 'expand' | 'shorten'

export type GeneratePostRequest = {
  prompt: string
  mode?: AiGenerateMode
  includePostContext: boolean
  context?: string
  selection?: string
  language: AiLanguage
  lengthMode: AiLengthMode
}

type GeneratePostResponse = {
  text: string
}

export const aiApi = createApi({
  reducerPath: 'aiApi',
  baseQuery,
  endpoints: (builder) => ({
    generatePost: builder.mutation<GeneratePostResponse, GeneratePostRequest>({
      query: (body) => ({
        url: '/api/ai/generate',
        method: 'POST',
        body,
      }),
    }),
  }),
})

export const { useGeneratePostMutation } = aiApi
