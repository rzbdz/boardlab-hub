/** Scan feature entry: exports only its section descriptor and page component. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconRadar } from '../../components/index.ts'

export { ScanPage } from './ScanPage.tsx'

export const scanFeature: FeatureDescriptor = {
  id: 'scan',
  label: '扫描',
  icon: IconRadar,
  order: 20,
  moduleContributed: true,
  badge: state => state.proposals.length || null,
}
