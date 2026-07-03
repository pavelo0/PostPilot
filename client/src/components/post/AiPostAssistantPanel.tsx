import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Copy, RefreshCw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { AiAssistantGuideDialog } from '@/components/post/AiAssistantGuideDialog'
import { AiAssistantSettingsDialog } from '@/components/post/AiAssistantSettingsDialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  useGeneratePostMutation,
  type AiGenerateMode,
  type AiLanguage,
  type AiLengthMode,
} from '@/store/api/ai-api'

type ResultAction =
  | 'idle'
  | 'preview'
  | 'pendingReplace'
  | 'pendingInsert'
  | 'pendingReplaceSelection'

type CapturedSelection = {
  text: string
  start: number
  end: number
}

type QuickAction = {
  label: string
  mode: AiGenerateMode
  defaultPrompt: string
}

type AiPostAssistantPanelProps = {
  body: string
  hasMedia: boolean
  postTextareaRef: RefObject<HTMLTextAreaElement | null>
  onReplace: (text: string) => void
  onInsert: (text: string) => void
  onReplaceSelection: (text: string, start: number, end: number) => void
  onUndo: (snapshot: string) => void
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: 'Сократить',
    mode: 'shorten',
    defaultPrompt: 'Сократите текст, сохранив смысл',
  },
  {
    label: 'Живее',
    mode: 'rewrite',
    defaultPrompt: 'Перепишите в более живом стиле',
  },
  {
    label: 'Дополнить',
    mode: 'expand',
    defaultPrompt: 'Разверните мысль подробнее',
  },
]

const selectClassName =
  'h-9 w-full cursor-pointer appearance-none rounded-md border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring'

const AI_PROMPT_MIN_HEIGHT_PX = 80
const AI_PROMPT_MAX_HEIGHT_PX = 200

function resolveLengthMode(hasMedia: boolean): AiLengthMode {
  return hasMedia ? 'with_media' : 'without_media'
}

function readSelection(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
): CapturedSelection | null {
  const el = textareaRef.current
  if (!el) {
    return null
  }

  const start = el.selectionStart
  const end = el.selectionEnd
  if (start === end) {
    return null
  }

  const text = el.value.slice(start, end).trim()
  if (!text) {
    return null
  }

  return { text, start, end }
}

/**
 * AI assistant panel for post create/edit screens.
 */
export function AiPostAssistantPanel({
  body,
  hasMedia,
  postTextareaRef,
  onReplace,
  onInsert,
  onReplaceSelection,
  onUndo,
}: AiPostAssistantPanelProps) {
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [resultAction, setResultAction] = useState<ResultAction>('idle')
  const [resultHighlighted, setResultHighlighted] = useState(false)
  const [language, setLanguage] = useState<AiLanguage>('ru')
  const [lengthMode, setLengthMode] = useState<AiLengthMode>(() =>
    resolveLengthMode(hasMedia),
  )
  const [lengthTouched, setLengthTouched] = useState(false)
  const [includePostContext, setIncludePostContext] = useState(
    () => body.trim().length > 0,
  )
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null)
  const [capturedSelection, setCapturedSelection] =
    useState<CapturedSelection | null>(null)

  const resultRef = useRef<HTMLDivElement>(null)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [generatePost, { isLoading: aiLoading }] = useGeneratePostMutation()

  const hasBody = body.trim().length > 0
  const contextDisabled = !hasBody
  const hasCapturedSelection = capturedSelection !== null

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
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current)
      }
    }
  }, [])

  const adjustPromptHeight = () => {
    const el = promptRef.current
    if (!el) {
      return
    }

    el.style.height = 'auto'
    const nextHeight = Math.min(
      Math.max(el.scrollHeight, AI_PROMPT_MIN_HEIGHT_PX),
      AI_PROMPT_MAX_HEIGHT_PX,
    )
    el.style.height = `${nextHeight}px`
    el.style.overflowY =
      el.scrollHeight > AI_PROMPT_MAX_HEIGHT_PX ? 'auto' : 'hidden'
  }

  useLayoutEffect(() => {
    adjustPromptHeight()
  }, [aiPrompt])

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

  const flashResultHighlight = () => {
    setResultHighlighted(true)
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current)
    }
    highlightTimeoutRef.current = setTimeout(() => {
      setResultHighlighted(false)
      highlightTimeoutRef.current = null
    }, 2000)
  }

  const revealResult = () => {
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
    toast.success('Текст готов — проверьте результат ниже')
    flashResultHighlight()
  }

  const runGenerate = async (
    mode: AiGenerateMode,
    promptOverride?: string,
  ): Promise<void> => {
    const selection = readSelection(postTextareaRef)
    const prompt = (promptOverride ?? aiPrompt).trim()

    if (mode === 'generate') {
      if (!prompt) {
        return
      }
    } else {
      if (!hasBody && !selection) {
        toast.error('Напишите текст или выделите фрагмент')
        return
      }
      if (!prompt) {
        toast.error('Укажите инструкцию или используйте быструю кнопку')
        return
      }
    }

    setCapturedSelection(selection)
    clearUndo()
    setResultAction('idle')
    setAiResult('')

    try {
      const response = await generatePost({
        prompt,
        mode,
        includePostContext: mode === 'generate' ? includePostContext : true,
        context: body,
        selection: selection?.text,
        language,
        lengthMode,
      }).unwrap()

      setAiResult(response.text)
      setResultAction('preview')
      revealResult()
    } catch (error: unknown) {
      const message =
        error instanceof Object && 'data' in error
          ? ((error as { data?: { message?: string } }).data?.message ??
            'Не удалось сгенерировать текст')
          : 'Не удалось сгенерировать текст'
      toast.error(message)
    }
  }

  const handleGenerate = (): void => {
    void runGenerate('generate')
  }

  const handleQuickAction = (action: QuickAction): void => {
    const prompt = aiPrompt.trim() || action.defaultPrompt
    void runGenerate(action.mode, prompt)
  }

  const handleConfirmReplace = () => {
    setUndoSnapshot(body)
    onReplace(aiResult)
    setResultAction('idle')
    setAiResult('')
    setCapturedSelection(null)
    scheduleUndoClear()
    toast.success('Текст поста заменён')
  }

  const handleConfirmInsert = () => {
    setUndoSnapshot(body)
    onInsert(aiResult)
    setResultAction('idle')
    setAiResult('')
    setCapturedSelection(null)
    scheduleUndoClear()
    toast.success('Текст добавлен в пост')
  }

  const handleConfirmReplaceSelection = () => {
    const selection = capturedSelection
    if (!selection) {
      return
    }

    setUndoSnapshot(body)
    onReplaceSelection(aiResult, selection.start, selection.end)
    setResultAction('idle')
    setAiResult('')
    setCapturedSelection(null)
    scheduleUndoClear()
    toast.success('Выделение заменено')
  }

  const handleUndo = () => {
    if (undoSnapshot === null) {
      return
    }
    onUndo(undoSnapshot)
    clearUndo()
    toast.success('Изменение отменено')
  }

  const showResult = aiResult && resultAction !== 'idle'

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles size={13} style={{ color: 'oklch(0.420 0.095 200)' }} />
          <span className="text-sm font-semibold">AI-помощник</span>
        </div>
        <div className="flex items-center gap-0.5">
          <AiAssistantGuideDialog />
          <AiAssistantSettingsDialog />
        </div>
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

        <div className="flex flex-wrap gap-1.5">
          {QUICK_ACTIONS.map((action) => (
            <Button
              key={action.label}
              type="button"
              variant="outline"
              size="sm"
              disabled={aiLoading}
              onClick={() => handleQuickAction(action)}
              className="h-auto px-2.5 py-1 text-[11px] font-medium"
            >
              {action.label}
            </Button>
          ))}
        </div>

        <Textarea
          ref={promptRef}
          placeholder="О чём будет ваш пост? Например: разбор кейса, совет аудитории, история из практики..."
          value={aiPrompt}
          onChange={(event) => setAiPrompt(event.target.value)}
          rows={3}
          className="min-h-[80px] max-h-[200px] resize-none overflow-hidden border-border bg-background text-sm focus-visible:ring-1"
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
            onClick={handleGenerate}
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

      {aiLoading ? (
        <div className="border-t border-border px-4 py-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <RefreshCw size={12} className="animate-spin" />
            Генерируем...
          </div>
          <div className="space-y-2 rounded-lg border border-dashed border-border bg-secondary/20 p-4">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
          </div>
        </div>
      ) : null}

      {showResult ? (
        <div
          ref={resultRef}
          className={cn(
            'border-t border-border transition-shadow duration-300',
            resultHighlighted && 'ring-2 ring-emerald-500/50 ring-inset',
          )}
        >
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
                  setCapturedSelection(null)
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
            {resultAction === 'pendingReplaceSelection' ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Это заменит только выделенный фрагмент. Подтвердите действие.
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
                  {hasCapturedSelection ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setResultAction('pendingReplaceSelection')}
                    >
                      Заменить выделение
                    </Button>
                  ) : null}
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

              {resultAction === 'pendingReplaceSelection' ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleConfirmReplaceSelection}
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
