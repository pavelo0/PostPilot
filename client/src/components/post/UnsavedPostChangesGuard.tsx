import { useEffect, useState, type MutableRefObject } from 'react'
import { useBlocker } from 'react-router-dom'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Loader } from '@/components/ui/loader'

type UnsavedPostChangesGuardProps = {
  isDirty: boolean
  onSaveDraft: () => Promise<boolean>
  allowNavigationRef: MutableRefObject<boolean>
}

/**
 * Blocks in-app navigation and tab close when the post editor has unsaved changes.
 */
export function UnsavedPostChangesGuard({
  isDirty,
  onSaveDraft,
  allowNavigationRef,
}: UnsavedPostChangesGuardProps) {
  const [isSavingDraft, setIsSavingDraft] = useState(false)

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (allowNavigationRef.current) {
      return false
    }
    if (!isDirty) {
      return false
    }
    return currentLocation.pathname !== nextLocation.pathname
  })

  useEffect(() => {
    if (!isDirty) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowNavigationRef.current) {
        return
      }
      event.preventDefault()
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const closeBlocker = () => {
    if (blocker.state === 'blocked') {
      blocker.reset()
    }
  }

  const proceedNavigation = () => {
    allowNavigationRef.current = true
    if (blocker.state === 'blocked') {
      blocker.proceed()
    }
  }

  const handleDiscard = () => {
    proceedNavigation()
  }

  const handleSaveDraft = async () => {
    setIsSavingDraft(true)
    try {
      const saved = await onSaveDraft()
      if (!saved) {
        return
      }
      proceedNavigation()
    } finally {
      setIsSavingDraft(false)
    }
  }

  return (
    <AlertDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open) {
          closeBlocker()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Покинуть страницу?</AlertDialogTitle>
          <AlertDialogDescription>
            Есть несохранённые изменения. Сохраните черновик или отмените правки — иначе
            они будут потеряны.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel disabled={isSavingDraft} onClick={closeBlocker}>
            Остаться
          </AlertDialogCancel>
          <Button
            type="button"
            variant="outline"
            disabled={isSavingDraft}
            onClick={handleDiscard}
          >
            Не сохранять
          </Button>
          <AlertDialogAction asChild>
            <Button
              type="button"
              disabled={isSavingDraft}
              onClick={() => void handleSaveDraft()}
            >
              {isSavingDraft ? <Loader size="xs" /> : null}
              Сохранить черновик
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
