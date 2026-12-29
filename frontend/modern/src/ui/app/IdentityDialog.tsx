/** Identity dialog ("换个名字") stored in localStorage 'boards.user'. */
import { useState } from 'react'
import { identity, NAME_PATTERN } from '../api.ts'
import { Button, Dialog, Field } from '../components/index.ts'

export function IdentityDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: (name: string) => void
}) {
  const [text, setText] = useState(() => identity.get())
  const value = text.trim()
  const valid = value === '' || NAME_PATTERN.test(value)

  const submit = () => {
    if (!valid) return
    identity.set(value)
    onClose()
    onSaved(value)
  }

  return (
    <Dialog
      title="换个名字"
      description="几个人用同一个页面时，各自填自己的名字，排队和锁才分得清；留空则使用 boardd 所在机器的用户。"
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button variant="primary" disabled={!valid} onClick={submit}>保存</Button>
        </>
      )}
    >
      <form
        onSubmit={event => {
          event.preventDefault()
          submit()
        }}
      >
        <Field
          label="名字"
          htmlFor="identity-name-input"
          hint={!valid ? '仅支持字母、数字、. _ - @，最多 40 个字符' : undefined}
        >
          <input
            id="identity-name-input"
            className="input"
            autoFocus
            value={text}
            onChange={event => setText(event.target.value)}
            placeholder="字母、数字、. _ - @"
          />
        </Field>
      </form>
    </Dialog>
  )
}
