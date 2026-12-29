/** Preview-only Debug feature entry: shown only when running `pnpm run preview`. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconSliders } from '../../components/index.ts'

export { DebugPage } from './DebugPage.tsx'

export const debugFeature: FeatureDescriptor = {
  id: 'debug',
  label: 'Debug',
  icon: IconSliders,
  order: 99,
  previewOnly: true,
}
