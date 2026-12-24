import { api } from './api'

export const entryService = {
  async scanToken(qrToken) {
    const { data } = await api.post('/entries/scan', {
      qr_token: qrToken,
    })
    return data
  },

  async getMyLogs(params = {}) {
    const { data } = await api.get('/entries/logs/me', { params })
    return data
  },

  async getLogs(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    )
    const { data } = await api.get('/entries/logs', { params: cleanParams })
    return data
  },
}
