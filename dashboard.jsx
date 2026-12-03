
import { useState, useEffect } from 'react'
import { supabase } from './supabaseclient.js'

const API = 'http://127.0.0.1:8000'

function Dashboard() {
  const [video, setVideo] = useState(null)
  const [email, setEmail] = useState('')
  const [records, setRecords] = useState([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const [result, setResult] = useState(null)
  const [processedVideo, setProcessedVideo] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    loadDashboard()
  }, [])

  async function loadDashboard() {
    const { data: userData } = await supabase.auth.getUser()
    const user = userData.user

    setEmail(user?.email || '')

    if (!user) return

    const { data, error } = await supabase
      .from('traffic_records')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error.message)
    } else {
      setRecords(data || [])
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) alert(error.message)
  }

  async function processVideo() {
    if (!video) {
      alert('Please select a video first.')
      return
    }

    setUploading(true)
    setProgress(0)
    setStatus('Uploading video...')
    setError('')
    setResult(null)
    setProcessedVideo('')

    try {
      const formData = new FormData()
      formData.append('file', video)

      const uploadResponse = await fetch(`${API}/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!uploadResponse.ok) {
        throw new Error('Video upload failed.')
      }

      const uploadData = await uploadResponse.json()
      const jobId = uploadData.job_id

      setStatus('Processing video...')

      let finished = false

      while (!finished) {
        await new Promise(resolve => setTimeout(resolve, 1000))

        const response = await fetch(`${API}/status/${jobId}`)

        if (!response.ok) {
          throw new Error('Could not retrieve processing status.')
        }

        const data = await response.json()

        setProgress(data.progress || 0)

        if (data.status === 'completed') {
          finished = true

          const finalResult = data.result
          setResult(finalResult)
          setProgress(100)
          setStatus('Processing completed!')

          setProcessedVideo(`${API}/result/${jobId}`)

          const { data: userData } = await supabase.auth.getUser()

          const { error: saveError } = await supabase
            .from('traffic_records')
            .insert({
              user_id: userData.user.id,
              video_name: video.name,
              vehicle_counts: finalResult.vehicle_counts || {},
              density_summary: {},
            })

          if (saveError) {
            console.error(saveError.message)
          }

          await loadDashboard()
        }

        if (data.status === 'failed') {
          throw new Error(data.error || 'Video processing failed.')
        }
      }
    } catch (err) {
      setError(err.message)
      setStatus('Processing failed.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div style={{
      background: '#0b1120',
      color: '#f5f5f5',
      minHeight: '100vh',
      padding: '30px',
      fontFamily: 'Arial, sans-serif'
    }}>

      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '15px'
      }}>
        <div>
          <h1>Traffic Density Dashboard</h1>
          <p>Vandalur Traffic Analysis System</p>
        </div>

        <div>
          <p>{email}</p>

          <button onClick={handleSignOut} style={buttonStyle}>
            Sign Out
          </button>
        </div>
      </header>

      <hr style={{ margin: '25px 0' }} />

      <section>
        <h2>Upload Traffic Video</h2>
        <p>Select a video for traffic analysis</p>

        <input
          type="file"
          accept="video/*"
          onChange={(e) => {
            setVideo(e.target.files[0] || null)
            setResult(null)
            setError('')
          }}
          disabled={uploading}
        />

        {video && (
          <p>Selected: {video.name}</p>
        )}

        <button
          onClick={processVideo}
          disabled={!video || uploading}
          style={{
            ...buttonStyle,
            opacity: !video || uploading ? 0.5 : 1
          }}
        >
          {uploading ? 'Processing...' : 'Process Video'}
        </button>
      </section>

      {uploading && (
        <section style={{ marginTop: '30px' }}>
          <h2>Processing Progress</h2>
          <p>{status}</p>

          <div style={{
            width: '100%',
            background: '#334155',
            height: '22px',
            borderRadius: '12px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${progress}%`,
              height: '100%',
              background: '#a3e635',
              transition: 'width 0.3s'
            }} />
          </div>

          <p>{progress}% completed</p>
        </section>
      )}

      {error && (
        <p style={{ color: '#f87171', marginTop: '20px' }}>
          {error}
        </p>
      )}

      {result && (
        <section style={{ marginTop: '35px' }}>
          <h2>Analysis Results</h2>

          <div style={cardStyle}>
            <h3>Total Vehicles: {result.total_vehicles}</h3>

            {Object.entries(result.vehicle_counts || {}).map(
              ([name, count]) => (
                <p key={name}>
                  {name}: {count}
                </p>
              )
            )}
          </div>

          <h3>Processed Video</h3>

          <video
            controls
            width="100%"
            style={{
              maxWidth: '900px',
              borderRadius: '12px',
              marginTop: '10px'
            }}
            src={processedVideo}
          />
        </section>
      )}

      <section style={{ marginTop: '35px' }}>
        <h2>Analysis Options</h2>

        <div>
          <h3>Vehicle Counting</h3>
          <p>Count vehicles based on detected categories.</p>
        </div>

        <div>
          <h3>Traffic Density</h3>
          <p>Classify traffic into Low, Moderate and High.</p>
        </div>

        <div>
          <h3>ROI Configuration</h3>
          <p>Customize road regions for density analysis.</p>
        </div>
      </section>

      <section style={{ marginTop: '40px' }}>
        <h2>Saved Video Records</h2>

        {records.length === 0 ? (
          <p>No saved records yet.</p>
        ) : (
          records.map((record) => (
            <div
              key={record.id}
              style={cardStyle}
            >
              <h3>{record.video_name}</h3>

              <p>
                Saved: {new Date(record.created_at).toLocaleString()}
              </p>

              <p>Vehicle counts:</p>

              {Object.keys(record.vehicle_counts || {}).length === 0 ? (
                <p>Not analyzed yet</p>
              ) : (
                Object.entries(record.vehicle_counts).map(
                  ([name, count]) => (
                    <p key={name}>
                      {name}: {count}
                    </p>
                  )
                )
              )}
            </div>
          ))
        )}
      </section>

    </div>
  )
}

const cardStyle = {
  background: '#182538',
  padding: '18px',
  marginTop: '12px',
  borderRadius: '10px',
  border: '1px solid #334155'
}

const buttonStyle = {
  padding: '12px 20px',
  marginTop: '15px',
  background: '#a3e635',
  color: '#0b1120',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 'bold'
}

export default Dashboard
