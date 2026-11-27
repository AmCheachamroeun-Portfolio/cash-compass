import { createApiRepository } from '~/repositories/api'
import { createDemoRepository } from '~/repositories/demo'

let demo: ReturnType<typeof createDemoRepository> | undefined
let api: ReturnType<typeof createApiRepository> | undefined

export function useDemoRepository() {
  return (demo ??= createDemoRepository(window.localStorage))
}

/** Client only: the signed-in app is not server rendered. */
export function useRepository() {
  return useAppMode().isDemo.value ? useDemoRepository() : (api ??= createApiRepository())
}
