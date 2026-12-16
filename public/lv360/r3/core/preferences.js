// El visor también funciona si el navegador bloquea el almacenamiento del iframe.
const local = new Map()
export const preferences = {
  getItem(key) {
    try { return sessionStorage.getItem(key) ?? local.get(key) ?? null }
    catch { return local.get(key) ?? null }
  },
  setItem(key, value) {
    local.set(key, String(value))
    try { sessionStorage.setItem(key, value) } catch {}
  },
  removeItem(key) {
    local.delete(key)
    try { sessionStorage.removeItem(key) } catch {}
  }
}
