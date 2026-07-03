import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  MousePointerClick,
  Sparkles,
  TextSelect,
  Wand2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type GuidePage = {
  title: string
  description: string
  icon: typeof Sparkles
  bullets: string[]
}

const GUIDE_PAGES: GuidePage[] = [
  {
    title: 'Что умеет AI-помощник',
    description: 'Краткий обзор возможностей прямо в редакторе поста.',
    icon: Sparkles,
    bullets: [
      'Генерация нового текста по вашему описанию',
      'Доработка уже написанного: сократить, оживить, дополнить',
      'Результат сначала в preview — в пост попадает только после подтверждения',
    ],
  },
  {
    title: 'Сгенерировать с нуля',
    description: 'Кнопка «Сгенерировать» создаёт новый текст.',
    icon: Wand2,
    bullets: [
      'Опишите тему поста в поле промпта',
      'Включите «Учитывать текст поста», если нужен контекст черновика',
      'Выберите язык и лимит длины под Telegram',
    ],
  },
  {
    title: 'Быстрые действия',
    description: 'Кнопки «Сократить», «Живее», «Дополнить» правят существующий текст.',
    icon: MousePointerClick,
    bullets: [
      'Нужен текст в редакторе или выделенный фрагмент',
      'Без выделения обрабатывается весь пост',
      'Можно добавить свою инструкцию в поле промпта',
    ],
  },
  {
    title: 'Выделение и замена',
    description: 'Точечная правка без перезаписи всего поста.',
    icon: TextSelect,
    bullets: [
      'Выделите фрагмент в редакторе поста',
      'Нажмите быструю кнопку или сгенерируйте с инструкцией',
      'В результате появится «Заменить выделение» — с подтверждением',
    ],
  },
  {
    title: 'Результат и безопасность',
    description: 'Как не потерять уже написанное.',
    icon: CircleHelp,
    bullets: [
      '«Заменить пост» и «Вставить» требуют подтверждения',
      '«Вернуть текст» отменяет последнее применение (~30 сек)',
      'Настройки стиля канала появятся в шестерёнке — в следующих версиях',
    ],
  },
]

type AiAssistantGuideDialogProps = {
  triggerClassName?: string
}

/**
 * Multi-step guide dialog with horizontal slide transitions.
 */
export function AiAssistantGuideDialog({
  triggerClassName,
}: AiAssistantGuideDialogProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!open) {
      setStep(0)
    }
  }, [open])

  const isFirst = step === 0
  const isLast = step === GUIDE_PAGES.length - 1

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Справка по AI-помощнику"
          className={cn('h-7 w-7 text-muted-foreground hover:text-foreground', triggerClassName)}
        >
          <CircleHelp size={15} />
        </Button>
      </DialogTrigger>

      <DialogContent className="overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Справка: AI-помощник</DialogTitle>
          <DialogDescription>
            Шаг {step + 1} из {GUIDE_PAGES.length}
          </DialogDescription>
        </DialogHeader>

        <div className="relative overflow-hidden">
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${step * 100}%)` }}
          >
            {GUIDE_PAGES.map((guidePage) => {
              const Icon = guidePage.icon
              return (
                <div key={guidePage.title} className="w-full shrink-0 pr-1">
                  <div className="mb-4 flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary"
                      style={{ color: 'oklch(0.420 0.095 200)' }}
                    >
                      <Icon size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {guidePage.title}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {guidePage.description}
                      </p>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm leading-relaxed text-foreground">
                    {guidePage.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: 'oklch(0.420 0.095 200)' }}
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5">
          {GUIDE_PAGES.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Шаг ${index + 1}`}
              onClick={() => setStep(index)}
              className={cn(
                'h-1.5 rounded-full transition-all',
                index === step
                  ? 'w-5 bg-foreground'
                  : 'w-1.5 bg-muted-foreground/40 hover:bg-muted-foreground/70',
              )}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isFirst}
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            className="gap-1"
          >
            <ChevronLeft size={14} />
            Назад
          </Button>

          {isLast ? (
            <Button type="button" size="sm" onClick={() => setOpen(false)}>
              Понятно
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setStep((current) => Math.min(GUIDE_PAGES.length - 1, current + 1))
              }
              className="gap-1"
            >
              Далее
              <ChevronRight size={14} />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
