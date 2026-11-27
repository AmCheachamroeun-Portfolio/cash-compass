import { loadWorkspace } from '../services/reference'

export default defineApiHandler(async (context) => loadWorkspace(context))
