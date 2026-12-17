import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { suppressAutoLockForPicker } from '../state/pickerSuppression';
import { firstResult, getDetector, type Detector } from '../barcode/scan/detector';
import { signalScanned } from '../barcode/scan/feedback';
import { readPhoto } from '../barcode/scan/photo';
import { CloseIcon, TorchIcon } from '../components/icons';
import { uk } from '../i18n/uk';
import { navigate } from '../router';
import { clearFormSnapshot, setScanDraft } from '../state/scanDraft';
import styles from './Scanner.module.css';

type Phase = 'starting' | 'running' | 'denied' | 'unavailable' | 'detectorFailed';

interface TorchCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

interface TorchConstraint extends MediaTrackConstraintSet {
  torch?: boolean;
}

interface CameraOutcome {
  phase: Phase;
  torch: boolean;
}

const SCAN_INTERVAL_MS = 200;
const MAX_DETECT_FAILURES = 5;

function supportsTorch(track: MediaStreamTrack): boolean {
  const capabilities: TorchCapabilities = track.getCapabilities();
  return capabilities.torch === true;
}

function isPermissionError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === 'NotAllowedError' || error.name === 'SecurityError')
  );
}

export function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<Detector | null>(null);
  const aliveRef = useRef(true);
  const detectorFailedRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (): Promise<CameraOutcome | null> => {
    if (streamRef.current) return null;
    let outcome: CameraOutcome | null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (streamRef.current || document.hidden || !aliveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        outcome = null;
      } else {
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        if (!aliveRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          if (streamRef.current === stream) streamRef.current = null;
          return null;
        }
        const track = stream.getVideoTracks()[0];
        outcome = { phase: 'running', torch: track !== undefined && supportsTorch(track) };
      }
    } catch (error) {
      outcome = { phase: isPermissionError(error) ? 'denied' : 'unavailable', torch: false };
    }
    return outcome;
  }, []);

  const launch = useCallback(() => {
    void startCamera().then((outcome) => {
      if (!outcome || !aliveRef.current) return;
      if (detectorFailedRef.current) {
        stopCamera();
        return;
      }
      setTorchAvailable(outcome.torch);
      setPhase(outcome.phase);
    });
  }, [startCamera, stopCamera]);

  useEffect(() => {
    aliveRef.current = true;
    let cancelled = false;
    getDetector().then(
      (detector) => {
        if (!cancelled) detectorRef.current = detector;
      },
      () => {
        if (cancelled) return;
        detectorFailedRef.current = true;
        stopCamera();
        setPhase('detectorFailed');
      },
    );
    launch();

    function onVisibility(): void {
      if (document.hidden) {
        stopCamera();
        setPhase('starting');
        setTorchOn(false);
      } else if (!detectorFailedRef.current) {
        launch();
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      aliveRef.current = false;
      if (!/^#\/(add|scan)/.test(window.location.hash)) clearFormSnapshot();
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
    };
  }, [launch, stopCamera]);

  useEffect(() => {
    if (phase !== 'running') return;
    let busy = false;
    let failures = 0;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (busy || !video || !detector || video.readyState < 2) return;
      busy = true;
      detector
        .detect(video)
        .then((detections) => {
          failures = 0;
          if (!aliveRef.current) return;
          const result = firstResult(detections);
          if (!result) return;
          window.clearInterval(timer);
          stopCamera();
          signalScanned();
          setScanDraft(result);
          navigate('/add', { replace: true });
        })
        .catch(() => {
          failures += 1;
          if (failures < MAX_DETECT_FAILURES || !aliveRef.current) return;
          window.clearInterval(timer);
          detectorFailedRef.current = true;
          stopCamera();
          setPhase('detectorFailed');
        })
        .finally(() => {
          busy = false;
        });
    }, SCAN_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [phase, stopCamera]);

  async function toggleTorch(): Promise<void> {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    const constraint: TorchConstraint = { torch: next };
    try {
      await track.applyConstraints({ advanced: [constraint] });
      setTorchOn(next);
    } catch {
      setTorchAvailable(false);
    }
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await readPhoto(file);
    if (!result) return;
    stopCamera();
    setScanDraft(result);
    navigate('/add', { replace: true });
  }

  const failed = phase === 'denied' || phase === 'unavailable' || phase === 'detectorFailed';

  return (
    <main className={styles.screen}>
      <video ref={videoRef} className={styles.video} playsInline muted autoPlay />
      {failed ? null : (
        <div className={styles.frameWrap} aria-hidden="true">
          <div className={styles.frame} />
        </div>
      )}

      <header className={styles.top}>
        <button
          type="button"
          className={styles.round}
          aria-label={uk.scanner.close}
          onClick={() => navigate('/add', { replace: true })}
        >
          <CloseIcon />
        </button>
        {torchAvailable && !failed ? (
          <button
            type="button"
            className={torchOn ? styles.roundOn : styles.round}
            aria-label={uk.scanner.torch}
            aria-pressed={torchOn}
            onClick={() => void toggleTorch()}
          >
            <TorchIcon />
          </button>
        ) : null}
      </header>

      {failed ? (
        <section className={styles.panel} role="alert">
          {phase === 'denied' ? (
            <>
              <h1 className={styles.panelTitle}>{uk.scanner.deniedTitle}</h1>
              <p>{uk.scanner.deniedText}</p>
              <h2 className={styles.platform}>{uk.scanner.androidTitle}</h2>
              <p>{uk.scanner.androidBrowser}</p>
              <p>{uk.scanner.androidApp}</p>
              <h2 className={styles.platform}>{uk.scanner.iosTitle}</h2>
              <p>{uk.scanner.iosBrowser}</p>
              <p>{uk.scanner.iosApp}</p>
            </>
          ) : (
            <>
              <h1 className={styles.panelTitle}>{uk.scanner.errorTitle}</h1>
              <p>{phase === 'detectorFailed' ? uk.scanner.detectorFailed : uk.scanner.errorText}</p>
            </>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                suppressAutoLockForPicker(photoInputRef.current);
                photoInputRef.current?.click();
              }}
            >
              {uk.scanner.pickPhoto}
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => navigate('/add', { replace: true })}
            >
              {uk.scanner.manual}
            </button>
          </div>
        </section>
      ) : (
        <footer className={styles.bottom}>
          <p className={styles.hint}>
            {phase === 'starting' ? uk.scanner.starting : uk.scanner.aim}
          </p>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => navigate('/add', { replace: true })}
          >
            {uk.scanner.manual}
          </button>
        </footer>
      )}

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => void handlePhoto(event)}
      />
    </main>
  );
}
