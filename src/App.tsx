import { useState } from 'react'
import { AdminLayout } from './layouts/AdminLayout'
import { AdminDashboard } from './routes/AdminDashboard'
import { AdminLogin } from './routes/AdminLogin'
import './App.css'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  if (!isLoggedIn) {
    return (
      <AdminLogin
        onLoginSuccess={() => {
          setIsLoggedIn(true)
        }}
      />
    )
  }

  return (
    <AdminLayout
      onLogout={() => {
        setIsLoggedIn(false)
      }}
    >
      <AdminDashboard />
    </AdminLayout>
  )
}

export default App
