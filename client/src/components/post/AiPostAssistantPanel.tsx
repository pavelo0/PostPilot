import { useEffect, useRef, useState } from 'react'
import { Copy, RefreshCw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  useGeneratePostMutation,
  type AiLanguage,
  type AiLengthMode,
} from '@/store/api/ai-api'

type ResultAction = 'idle' | 'preview' | 'pendingReplace' | 'pendingInsert'

type AiPostAssistantPanelProps = {
  body: string
  hasMedia: boolean
  onReplace: (text: string) => void
  onInsert: (text: string) => void
  onUndo: (snapshot: string) => void
}

const selectClassName =
  'h-9 w-full cursor-pointer appearance-none rounded-md border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring'

function resolveLengthMode(hasMedia: boolean): AiLengthMode {
  return hasMedia ? 'with_media' : 'without_media'
}

/**
 * AI assistant panel for post create/edit screens.
 */
export function AiPostAssistantPanel({
  body,
  hasMedia,
  onReplace,
  onInsert,
  onUndo,
}: AiPostAssistantPanelProps) {
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [resultAction, setResultAction] = useState<ResultAction>('idle')
  const [language, setLanguage] = useState<AiLanguage>('ru')
  const [lengthMode, setLengthMode] = useState<AiLengthMode>(() =>
    resolveLengthMode(hasMedia),
  )
  const [lengthTouched, setLengthTouched] = useState(false)
  const [includePostContext, setIncludePostContext] = useState(
    () => body.trim().length > 0,
  )
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null)
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [generatePost, { isLoading: aiLoading }] = useGeneratePostMutation()

  const hasBody = body.trim().length > 0
  const contextDisabled = !hasBody

  useEffect(() => {
    if (!lengthTouched) {
      setLengthMode(resolveLengthMode(hasMedia))
    }
  }, [hasMedia, lengthTouched])

  useEffect(() => {
    if (!hasBody) {
      setIncludePostContext(false)
      return
    }
    setIncludePostContext(true)
  }, [hasBody])

  useEffect(() => {
    return () => {
      if (undoTimeoutRef.current) {
        clearTimeout(undoTimeoutRef.current)
      }
    }
  }, [])

  const clearUndo = () => {
    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current)
      undoTimeoutRef.current = null
    }
    setUndoSnapshot(null)
  }

  const scheduleUndoClear = () => {
    if (undoTimeoutRef.current) {
      clearTimeout(undoTimeoutRef.current)
    }
    undoTimeoutRef.current = setTimeout(() => {
      setUndoSnapshot(null)
      undoTimeoutRef.current = null
    }, 30_000)
  }

  const handleGenerate = async (): Promise<void> => {
    if (!aiPrompt.trim()) {
      return
    }

    clearUndo()
    setResultAction('idle')
    setAiResult('')

    try {
      const response = await generatePost({
        prompt: aiPrompt.trim(),
        includePostContext,
        context: body,
        language,
        lengthMode,
      }).unwrap()

      setAiResult(response.text)
      setResultAction('preview')
    } catch (error: unknown) {
      const message =
        error instanceof Object && 'data' in error
          ? ((error as { data?: { message?: string } }).data?.message ??
            'Не удалось сгенерировать текст')
          : 'Не удалось сгенерировать текст'
      toast.error(message)
    }
  }

  const handleConfirmReplace = () => {
    setUndoSnapshot(body)
    onReplace(aiResult)
    setResultAction('idle')
    setAiResult('')
    scheduleUndoClear()
    toast.success('Текст поста заменён')
  }

  const handleConfirmInsert = () => {
    setUndoSnapshot(body)
    onInsert(aiResult)
    setResultAction('idle')
    setAiResult('')
    scheduleUndoClear()
    toast.success('Текст добавлен в пост')
  }

  const handleUndo = () => {
    if (undoSnapshot === null) {
      return
    }
    onUndo(undoSnapshot)
    clearUndo()
    toast.success('Изменение отменено')
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Sparkles size={13} style={{ color: 'oklch(0.420 0.095 200)' }} />
        <span className="text-sm font-semibold">AI-помощник</span>
      </div>

      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ai-language" className="text-xs text-muted-foreground">
              Язык
            </Label>
            <select
              id="ai-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as AiLanguage)}
              className={selectClassName}
            >
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-length" className="text-xs text-muted-foreground">
              Длина
            </Label>
            <select
              id="ai-length"
              value={lengthMode}
              onChange={(event) => {
                setLengthTouched(true)
                setLengthMode(event.target.value as AiLengthMode)
              }}
              className={selectClassName}
            >
              <option value="with_media">С медиа (до 1024)</option>
              <option value="without_media">Без медиа (до 4096)</option>
            </select>
          </div>
        </div>

        <label
          className={cn(
            'flex cursor-pointer items-center gap-2 text-sm',
            contextDisabled && 'cursor-not-allowed opacity-50',
          )}
        >
          <input
            type="checkbox"
            checked={includePostContext && !contextDisabled}
            disabled={contextDisabled}
            onChange={(event) => setIncludePostContext(event.target.checked)}
            className="h-4 w-4 rounded border-border accent-[oklch(0.420_0.095_200)]"
          />
          <span>Учитывать текст поста</span>
        </label>

        <Textarea
          placeholder="О чём будет ваш пост? Например: разбор кейса, совет аудитории, история из практики..."
          value={aiPrompt}
          onChange={(event) => setAiPrompt(event.target.value)}
          className="min-h-[80px] resize-none border-border bg-background text-sm focus-visible:ring-1"
        />

        <div className="flex flex-wrap items-center justify-end gap-2">
          {undoSnapshot !== null ? (
            <Button type="button" variant="outline" size="sm" onClick={handleUndo}>
              Вернуть текст
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={aiLoading || !aiPrompt.trim()}
            onClick={() => void handleGenerate()}
            className="gap-2 text-sm font-medium text-background hover:opacity-85"
            style={{ background: 'oklch(0.420 0.095 200)' }}
          >
            {aiLoading ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : (
              <Sparkles size={13} />
            )}
            {aiLoading ? 'Генерируем...' : 'Сгенерировать'}
          </Button>
        </div>
      </div>

      {aiResult && resultAction !== 'idle' ? (
        <div className="border-t border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-secondary/20 px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Результат
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                title="Сбросить"
                onClick={() => {
                  setAiResult('')
                  setResultAction('idle')
                }}
              >
                <RefreshCw size={12} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                title="Скопировать"
                onClick={() => void navigator.clipboard.writeText(aiResult)}
              >
                <Copy size={12} />
              </Button>
            </div>
          </div>

          <p
            className={cn(
              'whitespace-pre-line px-4 py-3 text-sm leading-relaxed text-foreground',
              'bg-emerald-50 dark:bg-emerald-950/30',
            )}
          >
            {aiResult}
          </p>

          <div className="space-y-2 border-t border-border bg-secondary/10 px-4 py-3">
            {resultAction === 'pendingReplace' ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Это заменит весь текст поста. Подтвердите действие.
              </p>
            ) : null}
            {resultAction === 'pendingInsert' ? (
              <p className="text-xs text-muted-foreground">
                Текст будет добавлен в конец поста.
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {resultAction === 'preview' ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setResultAction('pendingReplace')}
                  >
                    Заменить пост
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setResultAction('pendingInsert')}
                  >
                    Вставить
                  </Button>
                </>
              ) : null}

              {resultAction === 'pendingReplace' ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleConfirmReplace}
                  >
                    Подтвердить замену
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setResultAction('preview')}
                  >
                    Отмена
                  </Button>
                </>
              ) : null}

              {resultAction === 'pendingInsert' ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleConfirmInsert}
                  >
                    Подтвердить вставку
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setResultAction('preview')}
                  >
                    Отмена
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
