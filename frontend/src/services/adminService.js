import { api } from './api'

export const adminService = {
  async getStats() {
    const { data } = await api.get('/admin/stats')
    return data
  },

  async listUsers(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    )
    const { data } = await api.get('/admin/users', { params: cleanParams })
    return data
  },

  async createScanner(username, password) {
    const { data } = await api.post('/admin/scanners', {
      username,
      password,
    })
    return data
  },

  async setUserStatus(userId, isActive) {
    const { data } = await api.patch(`/admin/users/${userId}/status`, {
      is_active: isActive,
    })
    return data
  },

  async getEntries(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    )
    const { data } = await api.get('/admin/entries', { params: cleanParams })
    return data
  },
}
