import { useState } from 'react';
import { api } from '../lib/api';
import { useAppTheme } from '../lib/ThemeProvider';
import { useAuth } from '../auth/useAuth';
import { StatusMessage } from './ui/StatusMessage';

export default function ContributeResource() {
  const { theme } = useAppTheme();
  const { isLoggedIn } = useAuth();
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
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to submit resource.' });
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
    return (
      <div className="reference-panel max-w-2xl mx-auto p-8 mt-10 text-center">
        <h1 className="text-3xl font-bold mb-2" style={{ color: theme.heading }}>Contribute a Resource</h1>
        <p style={{ color: theme.muted }}>Sign in to help the community by sharing high-quality tutorials, docs, or tools.</p>
      </div>
    );
  }

  return (
    <div className="contribute-page reference-panel max-w-2xl mx-auto p-8 mt-10">
      <h1 className="text-3xl font-bold mb-2" style={{ color: theme.heading }}>Contribute a Resource</h1>
      <p className="mb-8" style={{ color: theme.muted }}>Help the community by sharing high-quality tutorials, docs, or tools.</p>

      {message && <StatusMessage tone={message.type} message={message.text} />}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="contribute-title" className="block text-sm font-medium mb-2" style={{ color: theme.body }}>Resource Title</label>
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
        </div>

        <div>
          <label htmlFor="contribute-link" className="block text-sm font-medium mb-2" style={{ color: theme.body }}>URL / Link</label>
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
        </div>

        <div>
          <label htmlFor="contribute-type" className="block text-sm font-medium mb-2" style={{ color: theme.body }}>Resource Type</label>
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
        </div>

        <div>
          <label htmlFor="contribute-description" className="block text-sm font-medium mb-2" style={{ color: theme.body }}>Short Description</label>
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
        </div>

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
