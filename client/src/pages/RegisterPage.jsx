import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Ticket } from 'lucide-react';
import { useAuth } from '../AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [ktuId, setKtuId] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('participant');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!ktuId.trim() || !phone.trim() || !department.trim()) {
      setError('KTU ID, phone number, and department are required.');
      return;
    }
    setLoading(true);
    try {
      const user = await register(
        name.trim(),
        email.trim(),
        password,
        role,
        ktuId.trim().toUpperCase(),
        phone.trim(),
        department.trim()
      );
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate(user.role === 'organizer' ? '/organizer' : '/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ width: 'min(480px, 100%)' }}>
        <Link to="/" className="brand" style={{ color: 'var(--text)' }}>
          <span className="brand-mark" style={{ background: 'var(--primary)', color: '#fff' }}>
            <Ticket size={18} />
          </span>
          <span>EventHub</span>
        </Link>

        <div className="eyebrow" style={{ marginTop: 24 }}>
          Get started
        </div>
        <h1>Create your account</h1>
        <p>Join your campus community and find your next experience.</p>

        {error && (
          <div className="alert-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label>Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
              />
            </div>

            <div className="field full">
              <label>Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
              />
            </div>

            <div className="field">
              <label>KTU ID</label>
              <input
                type="text"
                required
                value={ktuId}
                onChange={(e) => setKtuId(e.target.value)}
                placeholder="e.g. KTE22CS001"
                style={{ textTransform: 'uppercase' }}
              />
            </div>

            <div className="field">
              <label>Phone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
              />
            </div>

            <div className="field full">
              <label>Department</label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CSE, ECE, EEE, ME, IT"
              />
            </div>

            <div className="field full">
              <label>Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>

            <div className="field full">
              <label>Account type</label>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="participant">Participant</option>
                <option value="organizer">Organizer</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 18 }}
          >
            {loading ? 'Creating account...' : 'Create account'} <ArrowRight size={14} />
          </button>
        </form>

        <div className="auth-footer">
          Already have an account?{' '}
          <Link to={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login'}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
