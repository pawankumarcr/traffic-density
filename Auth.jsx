import { useState } from 'react'
import { supabase } from './supabaseclient.js'

function Auth() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        })
        if (error) throw error

        setMessage('Account created. Check your email.')
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ textAlign: 'center' }}>Traffic Density</h1>

        <h2 style={{ textAlign: 'center' }}>
          {isLogin ? 'Sign In' : 'Create Account'}
        </h2>

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={inputStyle}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
          style={inputStyle}
        />

        <button type="submit" disabled={loading} style={buttonStyle}>
          {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Sign Up'}
        </button>

        {message && <p>{message}</p>}

        <p style={{ textAlign: 'center' }}>
          {isLogin ? "Don't have an account?" : 'Already have an account?'}
        </p>

        <button
          type="button"
          onClick={() => {
            setIsLogin(!isLogin)
            setMessage('')
          }}
          style={switchStyle}
        >
          {isLogin ? 'Create Account' : 'Sign In'}
        </button>
      </form>
    </div>
  )
}

const pageStyle = {
  minHeight: '100vh',
  background: '#0b1120',
  color: '#f5f5f5',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  fontFamily: 'Arial, sans-serif',
}

const cardStyle = {
  width: '350px',
  padding: '30px',
  background: '#182538',
  borderRadius: '14px',
}

const inputStyle = {
  width: '100%',
  padding: '12px',
  margin: '10px 0',
  boxSizing: 'border-box',
  borderRadius: '8px',
  border: '1px solid #334155',
  background: '#0b1120',
  color: 'white',
}

const buttonStyle = {
  width: '100%',
  padding: '12px',
  marginTop: '12px',
  border: 'none',
  borderRadius: '8px',
  background: '#a3e635',
  color: '#0b1120',
  fontWeight: 'bold',
  cursor: 'pointer',
}

const switchStyle = {
  ...buttonStyle,
  background: 'transparent',
  color: '#a3e635',
  border: '1px solid #a3e635',
}

export default Auth