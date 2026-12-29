/** Toast notification stack. */

export interface ToastItem {
  id: number
  text: string
  error: boolean
}

export function Toasts({ items }: { items: ToastItem[] }) {
  if (!items.length) return null
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {items.map(item => (
        <div key={item.id} className={`toast ${item.error ? 'error' : ''}`.trim()}>
          {item.text}
        </div>
      ))}
    </div>
  )
}
