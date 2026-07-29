'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { setup2fa, enable2fa } from '../lib/api';

interface TwoFactorSetupProps {
  /** Called once 2FA is successfully enabled. Receives the recovery codes. */
  onEnabled: (recoveryCodes: string[]) => void;
  /** Called if the user cancels or goes back. */
  onCancel: () => void;
}

type Step = 'generate' | 'verify' | 'recovery';

/**
 * TwoFactorSetup
 *
 * Three-step wizard:
 *  1. Generate — calls POST /auth/2fa/setup, shows QR code + manual key
 *  2. Verify   — user enters first TOTP code to confirm the secret works
 *  3. Recovery — shows one-time recovery codes to note down
 */
export function TwoFactorSetup({ onEnabled, onCancel }: TwoFactorSetupProps) {
  const t = useTranslations('Settings');
  const tCommon = useTranslations('Common');
  const [step, setStep] = useState<Step>('generate');
  const [qrCode, setQrCode] = useState<string>('');
  const [manualKey, setManualKey] = useState<string>('');
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);

  // ─── Step 1: generate secret & QR code ───────────────────────────────────

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await setup2fa();
      setQrCode(data.qrCodeDataUrl);
      setManualKey(data.manualEntryKey);
      setStep('verify');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 2: confirm first TOTP code ─────────────────────────────────────

  const handleEnable = async () => {
    if (code.length !== 6) {
      setError(t('twoFactorSetup.enterCodeError'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await enable2fa(code);
      setRecoveryCodes(data.recoveryCodes ?? []);
      setStep('recovery');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 3: acknowledge recovery codes ───────────────────────────────────

  const handleFinish = () => {
    onEnabled(recoveryCodes);
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="tfa-setup">
      {/* Progress indicator */}
      <div className="tfa-steps">
        {(['generate', 'verify', 'recovery'] as Step[]).map((s, i) => (
          <div key={s} className={`tfa-step ${step === s ? 'active' : ''} ${['verify', 'recovery'].includes(step) && i === 0 ? 'done' : ''} ${step === 'recovery' && i === 1 ? 'done' : ''}`}>
            <span className="tfa-step-num">{i + 1}</span>
            <span className="tfa-step-label">{s === 'generate' ? t('twoFactorSetup.stepScan') : s === 'verify' ? t('twoFactorSetup.stepVerify') : t('twoFactorSetup.stepSaveCodes')}</span>
          </div>
        ))}
      </div>

      {/* ── Step: generate ───────────────────────────────────────────────── */}
      {step === 'generate' && (
        <div className="tfa-card">
          <div className="tfa-icon">🔐</div>
          <h3>{t('twoFactorSetup.title')}</h3>
          <p className="tfa-desc">
            {t.rich('twoFactorSetup.intro', { strong: (chunks) => <strong>{chunks}</strong> })}
          </p>
          {error && <p className="tfa-error">{error}</p>}
          <div className="tfa-actions">
            <button className="btn-secondary" onClick={onCancel} disabled={loading}>
              {tCommon('cancel')}
            </button>
            <button className="btn-primary" onClick={handleGenerate} disabled={loading}>
              {loading ? tCommon('loading') : t('twoFactorSetup.getStarted')}
            </button>
          </div>
        </div>
      )}

      {/* ── Step: verify ─────────────────────────────────────────────────── */}
      {step === 'verify' && (
        <div className="tfa-card">
          <h3>{t('twoFactorSetup.scanTitle')}</h3>
          <p className="tfa-desc">
            {t('twoFactorSetup.scanDescription')}
          </p>
          {qrCode && (
            <div className="tfa-qr-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrCode} alt={t('twoFactorSetup.qrAlt')} className="tfa-qr" />
            </div>
          )}
          <button className="tfa-manual-toggle" onClick={() => setShowManual(!showManual)}>
            {showManual ? t('twoFactorSetup.hide') : t('twoFactorSetup.cantScan')} {t('twoFactorSetup.enterKeyManually')}
          </button>
          {showManual && manualKey && (
            <div className="tfa-manual-key">
              <code>{manualKey}</code>
            </div>
          )}
          <p className="tfa-verify-label">{t('twoFactorSetup.verifyLabel')}</p>
          <input
            className="tfa-code-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              setError('');
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleEnable()}
          />
          {error && <p className="tfa-error">{error}</p>}
          <div className="tfa-actions">
            <button className="btn-secondary" onClick={onCancel} disabled={loading}>
              {tCommon('cancel')}
            </button>
            <button
              className="btn-primary"
              onClick={handleEnable}
              disabled={loading || code.length !== 6}
            >
              {loading ? t('twoFactorSetup.verifying') : t('twoFactorSetup.enable')}
            </button>
          </div>
        </div>
      )}

      {/* ── Step: recovery ───────────────────────────────────────────────── */}
      {step === 'recovery' && (
        <div className="tfa-card">
          <div className="tfa-icon">✅</div>
          <h3>{t('twoFactorSetup.enabledTitle')}</h3>
          <p className="tfa-desc">
            {t.rich('twoFactorSetup.recoveryDescription', { strong: (chunks) => <strong>{chunks}</strong> })}
          </p>
          <div className="tfa-recovery-grid">
            {recoveryCodes.map((rc) => (
              <code key={rc} className="tfa-recovery-code">{rc}</code>
            ))}
          </div>
          <p className="tfa-warn">⚠️ {t('twoFactorSetup.codesWarning')}</p>
          <div className="tfa-actions">
            <button className="btn-primary" onClick={handleFinish}>
              {t('twoFactorSetup.savedCodes')}
            </button>
          </div>
        </div>
      )}

      <style>{`
        .tfa-setup {
          max-width: 480px;
          margin: 0 auto;
          font-family: inherit;
        }

        .tfa-steps {
          display: flex;
          gap: 8px;
          margin-bottom: 24px;
          justify-content: center;
        }

        .tfa-step {
          display: flex;
          align-items: center;
          gap: 6px;
          opacity: 0.4;
          font-size: 13px;
          font-weight: 500;
          transition: opacity 0.2s;
        }

        .tfa-step.active { opacity: 1; color: #7C3AED; }
        .tfa-step.done   { opacity: 0.7; }

        .tfa-step-num {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #7C3AED;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 700;
        }

        .tfa-step.done .tfa-step-num { background: #22c55e; }

        .tfa-card {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 16px;
          padding: 28px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .tfa-card h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 600;
          color: #EEF1FA;
        }

        .tfa-icon {
          font-size: 36px;
          text-align: center;
        }

        .tfa-desc {
          margin: 0;
          font-size: 14px;
          color: #8A90B5;
          line-height: 1.6;
        }

        .tfa-qr-wrap {
          display: flex;
          justify-content: center;
          padding: 12px;
          background: white;
          border-radius: 12px;
          width: fit-content;
          margin: 0 auto;
        }

        .tfa-qr {
          width: 200px;
          height: 200px;
          display: block;
        }

        .tfa-manual-toggle {
          background: none;
          border: none;
          color: #7C3AED;
          cursor: pointer;
          font-size: 13px;
          padding: 0;
          text-decoration: underline;
          text-align: left;
        }

        .tfa-manual-key {
          background: rgba(108,99,255,0.1);
          border: 1px solid rgba(108,99,255,0.2);
          border-radius: 8px;
          padding: 10px 14px;
          font-size: 12px;
          letter-spacing: 0.05em;
          word-break: break-all;
          color: #C9B8F5;
        }

        .tfa-verify-label {
          margin: 0;
          font-size: 13px;
          color: #8A90B5;
          font-weight: 500;
        }

        .tfa-code-input {
          width: 100%;
          padding: 14px;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.12);
          background: rgba(255,255,255,0.06);
          color: #EEF1FA;
          font-size: 24px;
          font-weight: 700;
          letter-spacing: 0.4em;
          text-align: center;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s;
        }

        .tfa-code-input:focus {
          border-color: #7C3AED;
        }

        .tfa-error {
          margin: 0;
          font-size: 13px;
          color: #F87171;
          background: rgba(248,113,113,0.1);
          border: 1px solid rgba(248,113,113,0.2);
          border-radius: 8px;
          padding: 8px 12px;
        }

        .tfa-recovery-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }

        .tfa-recovery-code {
          background: rgba(108,99,255,0.12);
          border: 1px solid rgba(108,99,255,0.2);
          border-radius: 6px;
          padding: 8px 12px;
          font-size: 13px;
          font-family: monospace;
          color: #C9B8F5;
          text-align: center;
          letter-spacing: 0.1em;
        }

        .tfa-warn {
          margin: 0;
          font-size: 13px;
          color: #fbbf24;
          text-align: center;
        }

        .tfa-actions {
          display: flex;
          gap: 10px;
          justify-content: flex-end;
        }

        .btn-primary {
          padding: 10px 20px;
          border-radius: 8px;
          border: none;
          background: linear-gradient(135deg, #7C3AED, #EC4899);
          color: white;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: opacity 0.2s, transform 0.1s;
        }

        .btn-primary:hover:not(:disabled) { opacity: 0.9; }
        .btn-primary:active:not(:disabled) { transform: scale(0.98); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

        .btn-secondary {
          padding: 10px 20px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.12);
          background: rgba(255,255,255,0.05);
          color: #8A90B5;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.2s;
        }

        .btn-secondary:hover { background: rgba(255,255,255,0.08); }
        .btn-secondary:disabled { opacity: 0.5; cursor: not-allowed; }
      `}</style>
    </div>
  );
}
