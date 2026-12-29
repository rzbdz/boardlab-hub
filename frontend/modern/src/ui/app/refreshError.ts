/** Turns transport and API failures into a short message safe to show in the shell. */
export function refreshErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.trim() : String(error ?? '').trim()
  return message ? `无法加载工作台：${message}` : '无法加载工作台，请检查 boardd 是否正在运行。'
}
