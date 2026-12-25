import { useEffect, useMemo, useState } from 'react';
import { settingsApi } from '../../app/api.js';
import { Icon } from '../stage/Icon.jsx';
import {
  buildExpoQrSvg,
  isExpoGoLink,
  normalizeExpoLink,
} from './expoQr.js';

const emptyForm = {
  enabled: false,
  host: 'smtp.gmail.com',
  port: 587,
  username: '',
  password: '',
  fromName: 'Aurelia Hotel',
  fromAddress: '',
  replyTo: '',
  security: 'STARTTLS',
};

export function Settings({ onNotice, canManage = false }) {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [loadError, setLoadError] = useState('');
  const [expoLink, setExpoLink] = useState('');
  const [expoLinkLoading, setExpoLinkLoading] = useState(true);
  const [expoLinkError, setExpoLinkError] = useState('');

  const normalizedExpoLink = normalizeExpoLink(expoLink);
  const expoLinkIsValid = isExpoGoLink(normalizedExpoLink);
  const expoQrSvg = useMemo(
    () => (expoLinkIsValid ? buildExpoQrSvg(normalizedExpoLink) : ''),
    [expoLinkIsValid, normalizedExpoLink],
  );
  const expoQrSrc = expoQrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(expoQrSvg)}`
    : '';

  async function loadMobileLink({ silent = false } = {}) {
    if (!silent) setExpoLinkLoading(true);
    try {
      const data = await settingsApi.getMobileLink();
      const url = normalizeExpoLink(data?.url);
      if (!isExpoGoLink(url)) {
        throw new Error('The mobile Expo container has not published an Expo Go link yet.');
      }
      setExpoLink(url);
      setExpoLinkError('');
    } catch (error) {
      if (!silent) {
        setExpoLink('');
        setExpoLinkError(error.message || 'Could not fetch the Expo Go link.');
      }
    } finally {
      if (!silent) setExpoLinkLoading(false);
    }
  }

  async function loadSettings() {
    setLoading(true);
    setLoadError('');
    try {
      const data = await settingsApi.getEmail();
      setSettings(data);
      setForm({
        enabled: Boolean(data.enabled),
        host: data.host || 'smtp.gmail.com',
        port: data.port || 587,
        username: data.username || '',
        password: '',
        fromName: data.fromName || 'Aurelia Hotel',
        fromAddress: data.fromAddress || '',
        replyTo: data.replyTo || '',
        security: data.security || 'STARTTLS',
      });
      setTestRecipient(data.fromAddress || data.username || '');
    } catch (error) {
      setLoadError(error.message || 'Could not load email settings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    loadMobileLink();
    const timer = window.setInterval(() => loadMobileLink({ silent: true }), 15000);
    return () => window.clearInterval(timer);
  }, []);

  function update(key) {
    return (event) => setForm((current) => ({
      ...current,
      [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }));
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (form.enabled && form.password === '' && !settings?.passwordConfigured) {
      onNotice?.('Enter the Gmail app password before enabling email sending.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await settingsApi.updateEmail({
        ...form,
        port: Number(form.port),
        password: form.password || '',
      });
      setSettings(saved);
      setForm((current) => ({ ...current, password: '' }));
      setTestRecipient((current) => current || saved.fromAddress || saved.username || '');
      onNotice?.('Email settings saved.');
    } catch (error) {
      onNotice?.(error.message || 'Could not save email settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function sendTestEmail() {
    if (!testRecipient) {
      onNotice?.('Enter a recipient email for the test.', 'error');
      return;
    }
    setTesting(true);
    try {
      await settingsApi.testEmail(testRecipient);
      onNotice?.(`Test email sent to ${testRecipient}.`);
    } catch (error) {
      onNotice?.(error.message || 'Could not send test email.', 'error');
    } finally {
      setTesting(false);
    }
  }

  return <>
    <div className="page-heading">
      <div>
        <p className="eyebrow">Workspace</p>
        <h1>Settings</h1>
        <p>Configure outgoing email and open the mobile app in Expo Go.</p>
      </div>
    </div>

    <section className="panel settings-qr-panel">
      <div className="settings-panel-heading">
        <div><p className="eyebrow">Mobile app</p><h2>Expo Go QR</h2></div>
        <span className={`pill ${expoQrSrc ? 'active' : 'inactive'}`}>
          {expoLinkLoading ? 'Fetching link…' : expoQrSrc ? 'Ready to scan' : 'Link unavailable'}
        </span>
      </div>
      <div className="settings-qr-body">
        <div className="settings-qr-form">
          <p className="settings-qr-hint">
            The Expo Go link is read automatically from the running mobile container and refreshed every 15 seconds.
          </p>
          {expoLinkError && <p className="settings-qr-error">{expoLinkError}</p>}
          <div className="settings-qr-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={() => loadMobileLink()}
              disabled={expoLinkLoading}
            >
              <Icon name="refresh" size={15} /> {expoLinkLoading ? 'Fetching…' : 'Refresh link'}
            </button>
          </div>
        </div>
        <div className="settings-qr-preview">
          {expoQrSrc ? (
            <>
              <img className="settings-qr-image" src={expoQrSrc} alt="Expo Go QR code" />
              <code className="settings-qr-link">{normalizedExpoLink}</code>
            </>
          ) : (
            <div className="settings-qr-empty">
              <Icon name="qr" size={42} />
              <span>{expoLinkLoading ? 'Fetching the Expo Go link…' : 'No Expo Go link available yet.'}</span>
            </div>
          )}
        </div>
      </div>
    </section>

    {loading ? (
      <p className="data-state">Loading settings…</p>
    ) : loadError ? (
      <section className="panel data-state settings-load-error">
        <p>{loadError}</p>
        <button className="secondary-button" type="button" onClick={loadSettings}>Try again</button>
      </section>
    ) : (
    <div className="settings-layout">
      <section className="panel settings-form-panel">
        <div className="settings-panel-heading">
          <div><p className="eyebrow">Email</p><h2>SMTP & sender</h2></div>
          <span className={`pill ${settings?.enabled ? 'active' : 'inactive'}`}>{settings?.enabled ? 'Enabled' : 'Disabled'}</span>
        </div>

        <form className="account-form settings-form" onSubmit={saveSettings}>
          <label className="settings-toggle">
            <input type="checkbox" checked={form.enabled} onChange={update('enabled')} disabled={!canManage} />
            <span><strong>Enable email sending</strong><small>Use these SMTP settings for outgoing messages.</small></span>
          </label>

          <div className="form-row">
            <label>From name<input value={form.fromName} onChange={update('fromName')} maxLength="120" placeholder="Aurelia Hotel" disabled={!canManage} /></label>
            <label>Sender email (Gmail)<input type="email" value={form.username} onChange={update('username')} maxLength="160" placeholder="you@gmail.com" required disabled={!canManage} /></label>
          </div>

          <label>App password
            <input
              type="password"
              value={form.password}
              onChange={update('password')}
              maxLength="200"
              autoComplete="new-password"
              placeholder={settings?.passwordConfigured ? '•••••••••••• (saved) — leave blank to keep' : '16-character Google app password'}
              disabled={!canManage}
            />
            <span className="field-hint">{settings?.passwordConfigured ? 'A password is already saved and encrypted. Leave blank to keep it.' : 'Use a Google App Password, not your normal Gmail password.'}</span>
          </label>

          <div className="form-row">
            <label>SMTP host<input value={form.host} onChange={update('host')} maxLength="120" placeholder="smtp.gmail.com" required disabled={!canManage} /></label>
            <label>SMTP port<input type="number" min="1" max="65535" value={form.port} onChange={update('port')} required disabled={!canManage} /></label>
          </div>

          <div className="form-row">
            <label>Security<select value={form.security} onChange={update('security')} disabled={!canManage}>
              <option value="STARTTLS">STARTTLS (587)</option>
              <option value="SSL">SSL (465)</option>
              <option value="NONE">None</option>
            </select></label>
            <label>Reply-to (optional)<input type="email" value={form.replyTo} onChange={update('replyTo')} maxLength="160" placeholder="reservations@yourhotel.com" disabled={!canManage} /></label>
          </div>

          {canManage && <div className="form-actions">
            <button className="secondary-button" type="button" onClick={loadSettings} disabled={saving}>Reset</button>
            <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
          </div>}
        </form>
      </section>

      <aside className="settings-side">
        <section className="panel settings-help-panel">
          <div className="settings-panel-heading"><div><p className="eyebrow">Gmail setup</p><h2>App password</h2></div></div>
          <ol className="settings-help-steps">
            <li>Turn on <strong>2-Step Verification</strong> for your Google Account.</li>
            <li>Open <strong>myaccount.google.com/apppasswords</strong>.</li>
            <li>Create an app password for <strong>Mail</strong>.</li>
            <li>Paste the 16-character password here. Spaces are okay.</li>
          </ol>
          <p className="settings-help-note">The sender email must be the same Gmail account that created the app password.</p>
          <div className="settings-help-meta">
            <span><strong>587</strong> STARTTLS</span>
            <span><strong>465</strong> SSL</span>
            <span><strong>smtp.gmail.com</strong> host</span>
          </div>
        </section>

        <section className="panel settings-test-panel">
          <div className="settings-panel-heading"><div><p className="eyebrow">Verify</p><h2>Send test email</h2></div></div>
          <p className="settings-help-note">The test uses the saved settings. Save your changes first.</p>
          <label>Recipient<input type="email" value={testRecipient} onChange={(event) => setTestRecipient(event.target.value)} placeholder="you@gmail.com" disabled={!canManage} /></label>
          <button className="secondary-button settings-test-button" type="button" onClick={sendTestEmail} disabled={!canManage || testing || !settings?.enabled || !settings?.passwordConfigured}>
            <Icon name="arrow" size={15} /> {testing ? 'Sending…' : 'Send test email'}
          </button>
          {!settings?.enabled && <p className="settings-help-note">Enable email sending and save settings before testing.</p>}
        </section>
      </aside>
    </div>
    )}
  </>;
}
