import { useState } from 'react';
import { ApiError, api } from '../lib/api';
import { useAppTheme } from '../lib/ThemeProvider';
import { useAuth } from '../auth/useAuth';
import { StatusMessage } from './ui/StatusMessage';

import { AuthGate } from './ui/AuthGate';
import { ApiErrorMessage } from './ui/ApiErrorMessage';
import { FormField } from './ui/FormField';

export default function ContributeResource() {
  const { theme } = useAppTheme();
  const { isLoggedIn } = useAuth();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    link: '',
    type: 'course',
    description: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    setMessage(null);

    try {
      await api.post('/api/resources/contribute', {
        title: formData.title,
        link: formData.link,
        type: formData.type,
        description: formData.description,
      });

      setMessage({ type: 'success', text: 'Resource submitted successfully! It will appear once approved.' });
      setFormData({ title: '', link: '', type: 'course', description: '' });

    } catch (error) {
      setError(error);
    } finally {
      setLoading(false);
    }
  };

  const fieldStyle: React.CSSProperties = {
    background: theme.inputBg,
    border: `1px solid ${theme.inputBorder}`,
    color: theme.heading,
  };

  if (!isLoggedIn) {
    return <AuthGate title="Contribute a Resource" description="Sign in to share tutorials, documentation, or tools." />;
  }

  return (
    <div className="contribute-page reference-panel max-w-2xl mx-auto p-8 mt-10">
      <h1 className="text-3xl font-bold mb-2" style={{ color: theme.heading }}>Contribute a Resource</h1>
      <p className="mb-8" style={{ color: theme.muted }}>Help the community by sharing high-quality tutorials, docs, or tools.</p>

      {error != null && <ApiErrorMessage error={error} />}
      {message && <StatusMessage tone={message.type} message={message.text} />}

      <form onSubmit={handleSubmit} className="space-y-6">
        <FormField id="contribute-title" label="Resource Title" error={error instanceof ApiError ? error.details?.title : undefined}>
          <input
            id="contribute-title"
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({...formData, title: e.target.value})}
            className="reference-input"
            style={fieldStyle}
            placeholder="e.g., The Complete Guide to Next.js"
          />
        </FormField>

        <FormField id="contribute-link" label="URL / Link" error={error instanceof ApiError ? error.details?.link : undefined}>
          <input
            id="contribute-link"
            type="url"
            required
            value={formData.link}
            onChange={(e) => setFormData({...formData, link: e.target.value})}
            className="reference-input"
            style={fieldStyle}
            placeholder="https://..."
          />
        </FormField>

        <FormField id="contribute-type" label="Resource Type" error={error instanceof ApiError ? error.details?.type : undefined}>
          <select
            id="contribute-type"
            value={formData.type}
            onChange={(e) => setFormData({...formData, type: e.target.value})}
            className="reference-input"
            style={fieldStyle}
          >
            <option value="course">Course</option>
            <option value="video">Video</option>
            <option value="doc">Documentation</option>
            <option value="practice">Practice / Interactive</option>
            <option value="project">Project Tutorial</option>
          </select>
        </FormField>

        <FormField id="contribute-description" label="Short Description" error={error instanceof ApiError ? error.details?.description : undefined}>
          <textarea
            id="contribute-description"
            required
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            className="reference-input resize-none"
            style={fieldStyle}
            placeholder="Why is this resource helpful?"
          />
        </FormField>

        <button
          type="submit"
          disabled={loading}
          className="reference-primary w-full disabled:opacity-50"
        >
          {loading ? 'Submitting...' : 'Submit Resource'}
        </button>
      </form>
    </div>
  );
}
