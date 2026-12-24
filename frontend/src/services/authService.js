import { api } from './api'

export const authService = {
  async registerStudent(payload) {
    const { data } = await api.post('/auth/register', payload)
    return data
  },

  async loginStudent(rollNumber, password) {
    const { data } = await api.post('/auth/student/login', {
      roll_number: rollNumber,
      password,
    })
    return data
  },

  async loginStaff(username, password) {
    const { data } = await api.post('/auth/login', {
      username,
      password,
    })
    return data
  },

  async getMe() {
    const { data } = await api.get('/auth/me')
    return data
  },
}
