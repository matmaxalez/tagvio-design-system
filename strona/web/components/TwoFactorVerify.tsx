'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { verify2fa } from '../lib/api';

interface TwoFactorVerifyProps {
  /** Pre-auth token returned by the first login step (POST /auth/login). */
  preAuthToken: string;
  /** Called on successful authentication. */
  onSuccess: (data: { accessToken: string; refreshToken?: string; user: { id: string; email: string; name: string } }) => void;
  /** Called if the user wants to go back to the login page. */
  onBack: () => void;
}

/**
 * TwoFactorVerify
 *
 * Shown when login returns `{ requiresTwoFactor: true, preAuthToken }`.
 * The user enters their 6-digit TOTP code; on success the component fires
 * `onSuccess` with the full session tokens.
 */
export function TwoFactorVerify({ preAuthToken, onSuccess, onBack }: TwoFactorVerifyProps) {
  const t = useTranslations('Auth');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const expectedLength = useRecoveryCode ? 8 : 6;

  const handleVerify = async () => {
    if (code.length !== expectedLength) {
      setError(
        useRecoveryCode
          ? t('tfa.recoveryError')
          : t('tfa.appError'),
      );
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await verify2fa(preAuthToken, code) as any;
      onSuccess(data);
    } catch (err) {
      setError((err as Error).message);
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tfa-verify">
      <div className="tfa-verify-icon">🔑</div>
      <h2>{t('tfa.title')}</h2>
      <p className="tfa-verify-desc">
        {useRecoveryCode
          ? t('tfa.recoveryDesc')
          : t.rich('tfa.appDesc', { b: (chunks) => <strong>{chunks}</strong> })}
      </p>

      <input
        className="tfa-verify-input"
        type="text"
        inputMode={useRecoveryCode ? 'text' : 'numeric'}
        maxLength={expectedLength}
        placeholder={useRecoveryCode ? 'XXXXXXXX' : '000000'}
        value={code}
        autoFocus
        onChange={(e) => {
          const raw = useRecoveryCode
            ? e.target.value.replace(/[^A-Fa-f0-9]/g, '').toUpperCase()
            : e.target.value.replace(/\D/g, '');
          setCode(raw.slice(0, expectedLength));
          setError('');
        }}
        onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
      />

      {error && <p className="tfa-verify-error">{error}</p>}

      <button
        className="tfa-verify-btn"
        onClick={handleVerify}
        disabled={loading || code.length !== expectedLength}
      >
        {loading ? t('tfa.verifying') : t('tfa.continue')}
      </button>

      <button
        className="tfa-verify-back"
        onClick={() => {
          setUseRecoveryCode((prev) => !prev);
          setCode('');
          setError('');
        }}
      >
        {useRecoveryCode ? t('tfa.useApp') : t('tfa.useRecovery')}
      </button>

      <button className="tfa-verify-back" onClick={onBack}>
        {t('tfa.backToLogin')}
      </button>

      <style>{`
        .tfa-verify {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          max-width: 360px;
          margin: 0 auto;
          text-align: center;
          font-family: inherit;
        }

        .tfa-verify-icon {
          font-size: 48px;
          line-height: 1;
        }

        .tfa-verify h2 {
          margin: 0;
          font-size: 22px;
          font-weight: 700;
          color: #EEF1FA;
        }

        .tfa-verify-desc {
          margin: 0;
          font-size: 14px;
          color: #8A90B5;
          line-height: 1.6;
        }

        .tfa-verify-input {
          width: 100%;
          padding: 16px;
          border-radius: 12px;
          border: 1px solid rgba(255,255,255,0.12);
          background: rgba(255,255,255,0.06);
          color: #EEF1FA;
          font-size: 28px;
          font-weight: 700;
          letter-spacing: 0.5em;
          text-align: center;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .tfa-verify-input:focus {
          border-color: #7C3AED;
          box-shadow: 0 0 0 3px rgba(108,99,255,0.15);
        }

        .tfa-verify-error {
          margin: 0;
          width: 100%;
          font-size: 13px;
          color: #F87171;
          background: rgba(248,113,113,0.1);
          border: 1px solid rgba(248,113,113,0.2);
          border-radius: 8px;
          padding: 8px 12px;
          box-sizing: border-box;
        }

        .tfa-verify-btn {
          width: 100%;
          padding: 14px;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #7C3AED, #EC4899);
          color: white;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: opacity 0.2s, transform 0.1s;
        }

        .tfa-verify-btn:hover:not(:disabled) { opacity: 0.9; }
        .tfa-verify-btn:active:not(:disabled) { transform: scale(0.98); }
        .tfa-verify-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        .tfa-verify-back {
          background: none;
          border: none;
          color: #7C3AED;
          cursor: pointer;
          font-size: 13px;
          padding: 0;
          text-decoration: underline;
        }

        .tfa-verify-back:hover { color: #EC4899; }
      `}</style>
    </div>
  );
}
