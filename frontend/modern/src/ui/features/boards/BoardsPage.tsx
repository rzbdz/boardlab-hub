/** Boards page: segmented tabs (local / remote labs / empty slots), grouped list, board sheet and dialogs. */
import { useMemo, useState } from 'react'
import type { Board } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import {
  Button,
  EmptyState,
  GroupedList,
  IconMore,
  Menu,
  Panel,
  Row,
  Segmented,
  SlotGlyph,
  StatusDot,
  displayHolder,
  type SegmentedOption,
} from '../../components/index.ts'
import { boardConsoleTabs, type BoardSheetTab } from './boardConsole.ts'
import { buildBoardMenu } from './boardMenu.ts'
import { BoardPromptDialog, type BoardPrompt } from './BoardPromptDialog.tsx'
import { BoardSheet } from './BoardSheet.tsx'
import { getBoardRowMeta } from './boardState.ts'

export function BoardsPage() {
  const { state, modules, you, busy, subRoute, run, confirm, navigate } = useShell()
  const consoleLabel = boardConsoleTabs(modules, true)[0]?.label
  const [sheet, setSheet] = useState<{ boardName: string, tab: BoardSheetTab } | null>(null)
  const [prompt, setPrompt] = useState<BoardPrompt | null>(null)

  const localBoards = useMemo(
    () => state.boards.filter(b => !b.lab && !b.remote).sort((a, b) => (a.slot ?? Infinity) - (b.slot ?? Infinity)),
    [state.boards],
  )
  const remoteBoards = useMemo(
    () => state.boards
      .filter(b => !!b.remote)
      .sort((a, b) =>
        a.remote!.peerLabel.localeCompare(b.remote!.peerLabel)
        || ((a.remote!.remoteSlot ?? Infinity) - (b.remote!.remoteSlot ?? Infinity))
        || a.name.localeCompare(b.name),
      ),
    [state.boards],
  )
  const labs = useMemo(
    () => state.labs.filter(lab => lab.enabled || state.boards.some(b => b.lab?.id === lab.id)),
    [state.labs, state.boards],
  )
  const emptySlots = useMemo(
    () => state.slots.filter(slot => !localBoards.some(b => b.slot === slot.slot)).sort((a, b) => a.slot - b.slot),
    [state.slots, localBoards],
  )

  const tabOptions: Array<SegmentedOption<string>> = [
    { key: 'local', label: '本地槽位', count: localBoards.length },
    ...(remoteBoards.length > 0 ? [{ key: 'remote', label: '远端插槽', count: remoteBoards.length }] : []),
    ...labs.map(lab => ({
      key: `lab:${lab.id}`,
      label: `实验室 ${lab.id}`,
      count: state.boards.filter(b => b.lab?.id === lab.id).length,
    })),
    ...(emptySlots.length > 0 ? [{ key: 'empty', label: '空槽位', count: emptySlots.length }] : []),
  ]

  const defaultView = localBoards.length === 0 && remoteBoards.length > 0 ? 'remote' : 'local'
  const requestedView = subRoute || defaultView
  const activeView = tabOptions.some(item => item.key === requestedView) ? requestedView : defaultView

  const setView = (next: string) => {
    navigate('boards', next === 'local' ? '' : next)
  }

  const shownBoards = activeView === 'remote'
    ? remoteBoards
    : activeView.startsWith('lab:')
      ? state.boards.filter(b => b.lab?.id === activeView.slice(4))
      : localBoards

  const boardGroups = useMemo(() => {
    const groups = new Map<string, Board[]>()
    for (const board of shownBoards) {
      const label = board.remote
        ? board.remote.peerLabel
        : board.lab
          ? `实验室 ${board.lab.id}`
          : '本机工作台'
      const list = groups.get(label) ?? []
      list.push(board)
      groups.set(label, list)
    }
    return [...groups.entries()]
  }, [shownBoards])

  const freeCount = state.boards.filter(b => !b.lease).length
  const mineCount = state.boards.filter(b => b.lease?.holder === you).length
  const summary = `${freeCount} 块空闲${mineCount ? `，你正在用 ${mineCount} 块` : ''}`

  const activeBoard = sheet ? state.boards.find(b => b.name === sheet.boardName) ?? null : null

  const buildMenu = (board: Board) => buildBoardMenu({
    board,
    slots: state.slots,
    you,
    busy,
    run,
    confirm,
    onPrompt: setPrompt,
    onOpenSheet: tab => setSheet({ boardName: board.name, tab }),
  })

  if (!state.slots.length && !state.boards.length) {
    return (
      <div>
        <div className="page-header">
          <div className="page-title-group">
            <h1 className="page-title">板子</h1>
          </div>
        </div>
        <Panel>
          <EmptyState
            title="还没有槽位和板子"
            description="请先到「模块」启用并配置带板子插槽功能的模块。"
            action={<Button variant="primary" onClick={() => navigate('modules')}>去模块</Button>}
          />
        </Panel>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">板子</h1>
          <span className="page-sub">{summary}</span>
        </div>
        {state.proposals.length > 0 && (
          <Button variant="plain" onClick={() => navigate('scan')}>
            {state.proposals.length} 条扫描建议待确认
          </Button>
        )}
      </div>

      {tabOptions.length > 1 && (
        <div className="boards-toolbar">
          <Segmented label="槽位视图" options={tabOptions} value={activeView} onChange={setView} />
        </div>
      )}

      {activeView !== 'empty' ? (
        shownBoards.length > 0 ? (
          <div className="board-groups">
            {boardGroups.map(([group, boards]) => <section key={group} className="board-group">
              <div className="board-group-heading">
                <span>{group}</span>
                <span className="board-group-count">{boards.length}</span>
              </div>
              <div className="board-card-grid">
              {boards.map(board => {
                const meta = getBoardRowMeta(board, state.slots, you)
                const nextWaiter = board.waiters[0]
                const nextLabel = nextWaiter ? displayHolder(nextWaiter.holder, you).label : null
                return (
                  <Row
                    key={board.name}
                    className="board-row board-card"
                    data-board={board.name}
                    onActivate={() => setSheet({ boardName: board.name, tab: meta.mine && meta.canConsole ? 'console' : 'overview' })}
                  >
                    <SlotGlyph label={meta.glyphText} tone={meta.tone} />
                    <div className="board-main">
                      <div className="board-name">{board.name}</div>
                      <div className="board-meta">{meta.secondaryLine}</div>
                    </div>
                    <StatusDot
                      tone={meta.tone === 'empty' ? 'other' : meta.tone}
                      label={meta.stateLabel}
                      title={meta.stateTooltip}
                      className="board-state"
                    />
                    <div className="board-actions" onClick={event => event.stopPropagation()}>
                      {meta.mine ? (
                        meta.canConsole ? (
                          <Button
                            onClick={() => setSheet({ boardName: board.name, tab: 'console' })}
                          >
                            {consoleLabel}
                          </Button>
                        ) : (
                          <Button
                            disabled={busy || !meta.canControl}
                            onClick={() => void run(nextLabel ? `已放锁，已交给 ${nextLabel}` : '已放锁', () => api.unlock(board.name))}
                          >
                            {nextLabel ? `放锁给 ${nextLabel}` : '放锁'}
                          </Button>
                        )
                      ) : board.lease ? (
                        meta.queuePosition >= 0 ? (
                          <Button disabled={busy || !meta.canControl} onClick={() => void run('已退出排队', () => api.unqueue(board.name))}>
                            退出排队
                          </Button>
                        ) : (
                          <Button disabled={busy || !meta.canControl} onClick={() => setPrompt({ kind: 'queue', board })}>
                            排队
                          </Button>
                        )
                      ) : (
                        <Button variant="primary" disabled={busy || !meta.canControl} onClick={() => setPrompt({ kind: 'lock', board })}>
                          拿锁
                        </Button>
                      )}
                      <Menu
                        items={buildMenu(board)}
                        trigger={({ toggle, ref }) => (
                          <button
                            ref={ref}
                            type="button"
                            className="icon-btn"
                            aria-label={`${board.name} 更多操作`}
                            onClick={toggle}
                          >
                            <IconMore size={16} />
                          </button>
                        )}
                      />
                    </div>
                  </Row>
                )
              })}
              </div>
            </section>)}
          </div>
        ) : (
          <Panel>
            <EmptyState
              description={activeView === 'local' ? '还没有发现本地板子。' : '这个实验室里还没有板子。'}
              action={
                <Button variant="primary" onClick={() => navigate(activeView === 'local' ? 'scan' : 'modules')}>
                  {activeView === 'local' ? '去扫描' : '去模块'}
                </Button>
              }
            />
          </Panel>
        )
      ) : (
        <Panel>
          <GroupedList>
            {emptySlots.map(slot => (
              <Row key={slot.slot} className="board-row is-empty">
                <SlotGlyph label={slot.slot} tone="empty" />
                <div className="board-main">
                  <div className="board-name">槽位 {slot.slot} 空着</div>
                  <div className="board-meta">
                    {slot.kind === 'script'
                      ? `${slot.label ?? '自定义'}${slot.canFastboot ? '' : '，只能复位'}；接上板子后扫描即可登记`
                      : '接上板子后扫描即可登记'}
                  </div>
                </div>
                <div className="board-actions">
                  <Button variant="plain" onClick={() => navigate('scan')}>去扫描</Button>
                </div>
              </Row>
            ))}
          </GroupedList>
        </Panel>
      )}

      {activeBoard && sheet && (
        <BoardSheet
          board={activeBoard}
          tab={sheet.tab}
          onTabChange={nextTab => setSheet({ boardName: activeBoard.name, tab: nextTab })}
          onClose={() => setSheet(null)}
          onPrompt={setPrompt}
        />
      )}

      {prompt && (
        <BoardPromptDialog
          prompt={prompt}
          onClose={() => setPrompt(null)}
        />
      )}
    </div>
  )
}
