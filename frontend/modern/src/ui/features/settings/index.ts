/** Settings feature entry: exports section descriptor and page component. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconSettings } from '../../components/index.ts'

export { SettingsPage } from './SettingsPage.tsx'

export const settingsFeature: FeatureDescriptor = {
  id: 'settings',
  label: '设置',
  icon: IconSettings,
  order: 50,
  badge: state => (state.updates.hasBoardlabUpdate ? 1 : null),
}
