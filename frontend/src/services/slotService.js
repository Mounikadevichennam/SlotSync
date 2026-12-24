import { api } from './api'

export const slotService = {
  async getStatus() {
    const { data } = await api.get('/slots')
    return data
  },
}
