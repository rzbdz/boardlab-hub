/** History feature entry: exports only its section descriptor and page component. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconHistory } from '../../components/index.ts'

export { HistoryPage } from './HistoryPage.tsx'

export const historyFeature: FeatureDescriptor = {
  id: 'history',
  label: '历史',
  icon: IconHistory,
  order: 40,
}
