import { api } from './api'

export const studentService = {
  async getMyProfile() {
    const { data } = await api.get('/students/me')
    return data
  },

  async updateMyProfile(payload) {
    const { data } = await api.patch('/students/me', payload)
    return data
  },

  async uploadMyPhoto(file) {
    const formData = new FormData()
    formData.append('photo', file)
    const { data } = await api.post('/students/me/photo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return data
  },

  async listStudents(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    )
    const { data } = await api.get('/students', { params: cleanParams })
    return data
  },

  async getStudent(studentId) {
    const { data } = await api.get(`/students/${studentId}`)
    return data
  },

  async updateStudent(studentId, payload) {
    const { data } = await api.patch(`/students/${studentId}`, payload)
    return data
  },

  async setStudentStatus(studentId, isActive) {
    const { data } = await api.patch(`/students/${studentId}/status`, {
      is_active: isActive,
    })
    return data
  },
}
