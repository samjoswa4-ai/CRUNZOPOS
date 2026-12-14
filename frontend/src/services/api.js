import axios from 'axios'

// API Base URL from environment or default to local Django development server
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 600000,
})

// Request interceptor: Attach JWT access token if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('crunzo_access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Token refresh queue state to handle simultaneous 401s safely
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

// Response interceptor: Global error handler & automated JWT refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Check if error is 401 Unauthorized
    const isUnauthorized = error.response?.status === 401

    // Exclude login and refresh endpoints from refresh logic to prevent loops
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login/') ||
      originalRequest?.url?.includes('/auth/refresh/')

    if (isUnauthorized && !originalRequest?._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        // Queue simultaneous requests while a refresh is in flight
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = localStorage.getItem('crunzo_refresh_token')

      if (!refreshToken) {
        isRefreshing = false
        localStorage.removeItem('crunzo_access_token')
        localStorage.removeItem('crunzo_refresh_token')
        window.dispatchEvent(new Event('crunzo_auth_logout'))
        return Promise.reject(normalizeError(error))
      }

      try {
        // Perform refresh request using standard axios to bypass interceptors
        const refreshResponse = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: refreshToken,
        })

        const newAccessToken = refreshResponse.data.access

        // Store new access token
        localStorage.setItem('crunzo_access_token', newAccessToken)

        // Update default and current request headers
        api.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`

        processQueue(null, newAccessToken)
        isRefreshing = false

        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        isRefreshing = false

        // Purge stored credentials and notify application
        localStorage.removeItem('crunzo_access_token')
        localStorage.removeItem('crunzo_refresh_token')
        window.dispatchEvent(new Event('crunzo_auth_logout'))

        return Promise.reject(normalizeError(refreshError))
      }
    }

    return Promise.reject(normalizeError(error))
  }
)

/**
 * Standardize error object shape for consistent component consumption
 */
function normalizeError(error) {
  return {
    status: error.response?.status,
    data: error.response?.data,
    message: error.response?.data?.detail || error.message || 'An unexpected error occurred',
  }
}

export default api
