import { Mic2, Settings2, SlidersHorizontal, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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

type SettingsSection = {
  title: string
  description: string
  icon: typeof Sparkles
  status: 'soon' | 'planned'
}

const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    title: 'Стиль канала',
    description: 'Persona, правила «как писать» и «чего избегать» для вашего Telegram-канала.',
    icon: Mic2,
    status: 'soon',
  },
  {
    title: 'Примеры постов',
    description: 'Few-shot: лучшие тексты канала, чтобы AI копировал ваш голос, а не generic-стиль.',
    icon: Sparkles,
    status: 'soon',
  },
  {
    title: 'Пресеты тона',
    description: 'Экспертный, неформальный и другие модификаторы поверх стиля канала.',
    icon: SlidersHorizontal,
    status: 'planned',
  },
]

type AiAssistantSettingsDialogProps = {
  triggerClassName?: string
}

/**
 * Placeholder settings dialog for upcoming AI configuration (v3+).
 */
export function AiAssistantSettingsDialog({
  triggerClassName,
}: AiAssistantSettingsDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Настройки AI-помощника"
          className={cn(
            'h-7 w-7 text-muted-foreground hover:text-foreground',
            triggerClassName,
          )}
        >
          <Settings2 size={15} />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Настройки AI-помощника</DialogTitle>
          <DialogDescription>
            Здесь появится расширенная настройка генерации: стиль канала, примеры текстов и
            пресеты. Сейчас доступны базовые параметры в панели ниже.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          {SETTINGS_SECTIONS.map((section) => {
            const Icon = section.icon
            return (
              <div
                key={section.title}
                className="flex items-start gap-3 rounded-lg border border-border bg-secondary/20 p-4"
              >
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-background"
                  style={{ color: 'oklch(0.420 0.095 200)' }}
                >
                  <Icon size={16} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
                    <Badge variant="secondary" className="text-[10px] uppercase">
                      {section.status === 'soon' ? 'Скоро' : 'Позже'}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {section.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          Язык, длина и учёт текста поста пока настраиваются прямо в панели AI-помощника.
        </p>
      </DialogContent>
    </Dialog>
  )
}
