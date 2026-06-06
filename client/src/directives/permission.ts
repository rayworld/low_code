import type { Directive } from 'vue'
import { useAuthStore } from '../stores/auth'

export const permissionDirective: Directive = {
  mounted(el, binding) {
    const auth = useAuthStore()
    const code = binding.value as string

    if (code && !auth.hasPermission(code)) {
      el.parentNode?.removeChild(el)
    }
  },
}
