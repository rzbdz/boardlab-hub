/** Confirmation dialog for destructive or hardware-impacting actions. */
import { Button, Dialog } from '../components/index.ts'
import type { ConfirmOptions } from './context.ts'

export function ConfirmDialog({
  options,
  onClose,
  onConfirm,
}: {
  options: ConfirmOptions
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      title={options.title}
      description={options.body}
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button
            variant={options.danger ? 'danger' : 'primary'}
            onClick={onConfirm}
          >
            {options.action}
          </Button>
        </>
      )}
    />
  )
}
