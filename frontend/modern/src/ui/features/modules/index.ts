/** Modules feature entry: exports only its section descriptor and page component. */
import type { FeatureDescriptor } from '../../app/context.ts'
import { IconModules } from '../../components/index.ts'

export { ModulesPage } from './ModulesPage.tsx'

export const modulesFeature: FeatureDescriptor = {
  id: 'modules',
  label: '模块',
  icon: IconModules,
  order: 30,
  badge: state => (state.updates.pendingModuleCount > 0 ? state.updates.pendingModuleCount : null),
}
