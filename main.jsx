import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './app.jsx'
import './index.css'
import { supabase } from './supabaseClient.js'

supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error('Supabase connection error:', error.message)
  } else {
    console.log('Supabase client connected successfully!')
  }
})

const rootElement = document.getElementById('root')

if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}