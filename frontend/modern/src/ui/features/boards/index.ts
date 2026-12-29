/** Boards feature entry: exports only its section descriptor and page component. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconCpu } from '../../components/index.ts'

export { BoardsPage } from './BoardsPage.tsx'

export const boardsFeature: FeatureDescriptor = {
  id: 'boards',
  label: '板子',
  icon: IconCpu,
  order: 10,
}
