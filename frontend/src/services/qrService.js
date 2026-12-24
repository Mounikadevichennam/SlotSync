import { api } from './api'

export const qrService = {
  async getMyPass() {
    const { data } = await api.get('/qr-passes/me')
    return data
  },

  async getMyPassImageBlob() {
    const { data } = await api.get('/qr-passes/me/image', {
      responseType: 'blob',
    })
    return data
  },

  async getStudentPass(studentId) {
    const { data } = await api.get(`/qr-passes/${studentId}`)
    return data
  },

  async generateStudentPass(studentId) {
    const { data } = await api.post(`/qr-passes/generate/${studentId}`)
    return data
  },

  async revokePass(passId) {
    const { data } = await api.post(`/qr-passes/${passId}/revoke`)
    return data
  },
}
