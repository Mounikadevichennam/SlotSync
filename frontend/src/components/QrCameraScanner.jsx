import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode'
import { Camera, CameraOff, Loader2, Play, RefreshCw, Square } from 'lucide-react'
import { Alert } from './Alert'

function mapCameraError(err) {
  const raw = typeof err === 'string' ? err : err?.message || err?.name || ''
  const lower = raw.toLowerCase()

  if (lower.includes('notallowed') || lower.includes('permission')) {
    return 'Camera permission was denied. Please allow camera access in your browser settings and try again.'
  }
  if (lower.includes('notfound') || lower.includes('no camera') || lower.includes('device')) {
    return 'No camera was detected on this device. Please connect a camera and retry.'
  }
  if (lower.includes('notreadable') || lower.includes('trackstart') || lower.includes('in use')) {
    return 'Camera is currently in use by another application. Close other camera apps and try again.'
  }
  if (lower.includes('overconstrained')) {
    return 'The selected camera does not support the requested video settings.'
  }
  if (lower.includes('black') || lower.includes('no live video track') || lower.includes('no video stream')) {
    return raw
  }
  if (raw) {
    return `Unable to start camera scanner: ${raw}`
  }
  return 'Unable to access the camera. Please check permissions and device availability.'
}

/**
 * Wait for the injected <video> element to receive a live MediaStream,
 * ensure playsInline/muted/autoplay are set, explicitly invoke video.play(),
 * and verify non-zero frame dimensions.
 */
async function ensureVideoPlaying(containerEl, timeoutMs = 4000) {
  if (!containerEl) {
    throw new Error('Scanner viewport container is not mounted.')
  }

  const deadline = Date.now() + timeoutMs
  let video = containerEl.querySelector('video')

  while (!video && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 60))
    video = containerEl.querySelector('video')
  }

  if (!video) {
    throw new Error('No video stream element was created by the camera scanner.')
  }

  // Enforce required attributes for reliable autoplay across Chrome, Edge, and Safari.
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.autoplay = true
  video.setAttribute('muted', '')
  video.setAttribute('playsinline', '')
  video.setAttribute('webkit-playsinline', '')
  video.setAttribute('autoplay', '')

  // Explicitly ensure visible styling so parent/CSS resets cannot collapse or hide it.
  video.style.display = 'block'
  video.style.width = '100%'
  video.style.minHeight = '260px'
  video.style.objectFit = 'cover'
  video.style.visibility = 'visible'
  video.style.opacity = '1'

  // Wait for MediaStream attachment.
  while (!video.srcObject && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 60))
  }

  const stream = video.srcObject
  if (!stream || typeof stream.getVideoTracks !== 'function') {
    throw new Error('No video stream was attached to the camera preview.')
  }

  const videoTracks = stream.getVideoTracks()
  const hasLiveTrack = videoTracks.some((track) => track.readyState === 'live')
  if (!hasLiveTrack) {
    throw new Error('No live video track is available from the selected camera.')
  }

  // Explicitly start playback even if the browser ignored the autoplay attribute.
  try {
    const playPromise = video.play()
    if (playPromise && typeof playPromise.then === 'function') {
      await playPromise
    }
  } catch (playErr) {
    const msg = playErr?.message || String(playErr)
    throw new Error(`Camera stream could not play: ${msg}`)
  }

  // Wait briefly for video metadata/dimensions so we catch black/0x0 camera feeds.
  if (video.readyState < 2 || video.videoWidth === 0) {
    await new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        video.removeEventListener('loadedmetadata', finish)
        video.removeEventListener('canplay', finish)
        clearTimeout(timer)
        resolve()
      }
      video.addEventListener('loadedmetadata', finish)
      video.addEventListener('canplay', finish)
      const timer = setTimeout(finish, 2000)
    })
  }

  if (video.paused) {
    try {
      await video.play()
    } catch {
      // Handled below if playback never starts
    }
  }

  if (video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error('Selected camera produced a black/empty video stream (0x0 dimensions).')
  }

  return video
}

/**
 * Build an ordered list of camera candidates to try, starting with the user's explicit
 * choice (if any), then real rear/standard webcams, and finally facingMode fallbacks.
 */
function buildCameraCandidates(availableCameras, preferredCameraId) {
  const candidates = []
  const seen = new Set()

  const add = (label, source, idForSelect = '') => {
    const key = typeof source === 'string' ? `id:${source}` : `cfg:${JSON.stringify(source)}`
    if (seen.has(key)) return
    seen.add(key)
    candidates.push({ label, source, idForSelect })
  }

  if (preferredCameraId) {
    const match = availableCameras.find((cam) => cam.id === preferredCameraId)
    add(match?.label || 'Selected Camera', preferredCameraId, preferredCameraId)
  }

  const isVirtualOrIr = (label = '') => /obs|virtual|snap|infrared|\bir\b|depth/i.test(label)

  const sortedCameras = [...availableCameras].sort((a, b) => {
    const aVirt = isVirtualOrIr(a.label) ? 1 : 0
    const bVirt = isVirtualOrIr(b.label) ? 1 : 0
    if (aVirt !== bVirt) return aVirt - bVirt

    const aRear = /back|rear|environment/i.test(a.label || '') ? 0 : 1
    const bRear = /back|rear|environment/i.test(b.label || '') ? 0 : 1
    return aRear - bRear
  })

  for (const cam of sortedCameras) {
    add(cam.label || 'Camera', cam.id, cam.id)
  }

  add('Front Camera', { facingMode: 'user' }, '')
  add('Rear Camera', { facingMode: 'environment' }, '')

  return candidates
}

export function QrCameraScanner({
  enabled = false,
  isVerifying = false,
  isPausedForResult = false,
  onDecode,
  onResumeRequest,
}) {
  const rawId = useId()
  const regionId = `slotsync-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  const regionRef = useRef(null)
  const scannerRef = useRef(null)
  const processingRef = useRef(false)
  const lastDecodedRef = useRef({ token: '', time: 0 })
  const onDecodeRef = useRef(onDecode)
  const startingRef = useRef(false)

  const [cameras, setCameras] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const [cameraError, setCameraError] = useState('')

  useEffect(() => {
    onDecodeRef.current = onDecode
  }, [onDecode])

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current
    scannerRef.current = null

    if (instance) {
      try {
        const state = instance.getState()
        if (
          state === Html5QrcodeScannerState.SCANNING ||
          state === Html5QrcodeScannerState.PAUSED
        ) {
          await instance.stop()
        }
      } catch {
        // Ignore stop errors during teardown
      }
      try {
        instance.clear()
      } catch {
        // Ignore clear errors during teardown
      }
    }

    // Defensive cleanup: stop any leftover MediaStream tracks inside the container.
    const container = regionRef.current
    if (container) {
      const video = container.querySelector('video')
      if (video?.srcObject && typeof video.srcObject.getTracks === 'function') {
        video.srcObject.getTracks().forEach((track) => {
          try {
            track.stop()
          } catch {
            // Ignore track stop errors
          }
        })
        video.srcObject = null
      }
    }

    processingRef.current = false
    setIsActive(false)
  }, [])

  // Pause/resume live feed cleanly around backend verification and result display.
  useEffect(() => {
    const instance = scannerRef.current
    if (!instance || !isActive) return

    try {
      const state = instance.getState()
      if (isVerifying || isPausedForResult) {
        if (state === Html5QrcodeScannerState.SCANNING) {
          instance.pause(true)
        }
      } else {
        processingRef.current = false
        if (state === Html5QrcodeScannerState.PAUSED) {
          instance.resume()
          const video = regionRef.current?.querySelector('video')
          if (video && video.paused) {
            video.play().catch(() => {})
          }
        }
      }
    } catch {
      // Ignore transient state errors
    }
  }, [isVerifying, isPausedForResult, isActive])

  // Clean up camera stream immediately on unmount or if scanner access is revoked.
  useEffect(() => {
    if (!enabled) {
      stopScanner()
    }
    return () => {
      stopScanner()
    }
  }, [enabled, stopScanner])

  const startScanner = async (cameraIdOverride) => {
    if (startingRef.current) return

    if (!enabled) {
      setCameraError('Camera scanning is restricted to authenticated Scanner accounts.')
      return
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setCameraError('Camera access requires HTTPS or localhost.')
      return
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraError('This browser does not support camera access.')
      return
    }

    startingRef.current = true
    setCameraError('')
    setIsStarting(true)
    await stopScanner()

    // Let layout settle so the scanner container has real non-zero dimensions before starting.
    await new Promise((resolve) => requestAnimationFrame(resolve))

    try {
      let availableCameras = []
      try {
        availableCameras = await Html5Qrcode.getCameras()
        if (availableCameras.length > 0) {
          setCameras(availableCameras)
        }
      } catch (listErr) {
        // Permission may fail immediately here if blocked.
        const msg = (listErr?.message || String(listErr)).toLowerCase()
        if (msg.includes('notallowed') || msg.includes('permission')) {
          throw listErr
        }
      }

      const preferredId = cameraIdOverride || selectedCameraId
      const candidates = buildCameraCandidates(availableCameras, preferredId)

      let lastErr = null
      let startedSuccessfully = false

      for (const candidate of candidates) {
        const instance = new Html5Qrcode(regionId, { verbose: false })
        scannerRef.current = instance

        const handleDecodedText = async (decodedText) => {
          const token = String(decodedText || '').trim()
          if (!token) return
          if (processingRef.current) return

          // Avoid re-submitting the exact same QR frame rapidly.
          const now = Date.now()
          if (
            lastDecodedRef.current.token === token &&
            now - lastDecodedRef.current.time < 2500
          ) {
            return
          }

          processingRef.current = true
          lastDecodedRef.current = { token, time: now }

          try {
            if (instance.getState() === Html5QrcodeScannerState.SCANNING) {
              instance.pause(true)
            }
          } catch {
            // Safe to ignore
          }

          await onDecodeRef.current?.(token)
        }

        try {
          await instance.start(
            candidate.source,
            {
              fps: 10,
              qrbox: (viewfinderWidth, viewfinderHeight) => {
                const minEdge = Math.min(viewfinderWidth, viewfinderHeight)
                const size = Math.max(150, Math.min(240, Math.floor(minEdge * 0.65)))
                return { width: size, height: size }
              },
              disableFlip: false,
            },
            handleDecodedText,
            () => {
              // Normal per-frame "QR not found" callback — intentionally silent.
            }
          )

          const video = await ensureVideoPlaying(regionRef.current)

          // Re-fetch camera labels after permission is granted so dropdown shows real names.
          if (availableCameras.length === 0 || availableCameras.every((c) => !c.label)) {
            try {
              const labeled = await Html5Qrcode.getCameras()
              if (labeled.length > 0) setCameras(labeled)
            } catch {
              // Non-fatal
            }
          }

          if (candidate.idForSelect) {
            setSelectedCameraId(candidate.idForSelect)
          }

          // If video track ends unexpectedly (e.g. camera unplugged), report clearly.
          const activeTrack = video.srcObject?.getVideoTracks?.()[0]
          if (activeTrack) {
            activeTrack.onended = () => {
              stopScanner()
              setCameraError('Camera stream ended unexpectedly. Please restart the camera.')
            }
          }

          startedSuccessfully = true
          setIsActive(true)
          break
        } catch (attemptErr) {
          lastErr = attemptErr
          await stopScanner()

          // Do not keep retrying other cameras if the user explicitly denied permission.
          const lower = (attemptErr?.message || String(attemptErr)).toLowerCase()
          if (lower.includes('notallowed') || lower.includes('permission')) {
            break
          }
        }
      }

      if (!startedSuccessfully) {
        throw lastErr || new Error('No working camera stream could be started.')
      }
    } catch (err) {
      await stopScanner()
      setCameraError(mapCameraError(err))
    } finally {
      startingRef.current = false
      setIsStarting(false)
    }
  }

  const handleCameraSwitch = async (e) => {
    const nextId = e.target.value
    setSelectedCameraId(nextId)
    if (isActive) {
      await startScanner(nextId)
    }
  }

  if (!enabled) {
    return (
      <Alert
        type="warning"
        message="Camera scanning is available only for authenticated Scanner accounts."
      />
    )
  }

  return (
    <div className="space-y-4">
      {cameraError && (
        <Alert
          type="error"
          message={cameraError}
          onClose={() => setCameraError('')}
        />
      )}

      {/* Video viewport: ALWAYS rendered with real dimensions (never display:none)
          so html5-qrcode attaches and sizes the <video> stream properly. */}
      <div className="relative min-h-[260px] w-full overflow-hidden rounded-xl border border-slate-200 bg-black">
        <div
          id={regionId}
          ref={regionRef}
          className="slotsync-qr-reader w-full"
        />

        {!isActive && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-navy-950 px-6 py-10 text-center text-slate-200">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-accent-500">
              {cameraError ? (
                <CameraOff className="h-7 w-7 text-red-400" />
              ) : (
                <Camera className="h-7 w-7" />
              )}
            </div>
            <p className="mt-4 text-sm font-semibold text-white">
              {isStarting ? 'Starting camera...' : 'Camera scanner is paused'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-400">
              Click <span className="font-semibold text-white">Start Camera</span> and point at a
              student&apos;s SlotSync QR pass to verify entry.
            </p>
          </div>
        )}

        {isActive && isVerifying && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-navy-950/75 text-white backdrop-blur-[1px]">
            <Loader2 className="h-8 w-8 animate-spin text-accent-500" />
            <p className="text-sm font-semibold">Verifying QR pass with server...</p>
          </div>
        )}

        {isActive && !isVerifying && isPausedForResult && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-navy-950/85 px-4 py-2.5 text-xs text-white">
            <span>Scan result displayed — resuming shortly</span>
            {onResumeRequest && (
              <button
                type="button"
                onClick={onResumeRequest}
                className="inline-flex items-center gap-1 rounded bg-accent-600 px-2.5 py-1 font-semibold text-white hover:bg-accent-700"
              >
                <RefreshCw className="h-3 w-3" />
                Scan Next
              </button>
            )}
          </div>
        )}
      </div>

      {/* Camera controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {!isActive ? (
            <button
              type="button"
              onClick={() => startScanner()}
              disabled={isStarting}
              className="btn-accent"
            >
              {isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Camera
                </>
              )}
            </button>
          ) : (
            <button type="button" onClick={stopScanner} className="btn-secondary">
              <Square className="h-4 w-4" />
              Stop Camera
            </button>
          )}
        </div>

        {cameras.length > 1 && (
          <select
            value={selectedCameraId}
            onChange={handleCameraSwitch}
            className="input-field py-2 text-xs sm:w-56"
            aria-label="Select camera"
          >
            {cameras.map((cam, idx) => (
              <option key={cam.id} value={cam.id}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}
