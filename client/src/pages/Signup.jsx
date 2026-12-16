import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AccountLayout from '../components/AccountLayout';
import { live, request } from '../services/session';
import { useAccount } from '../context/useAccount';

function Signup() {
  const { signIn } = useAccount();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();

    if (name.trim().length < 2) {
      setError('Please enter a name with at least 2 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('Please use a password of at most 72 bytes.');
      return;
    }

    const profile = { name: name.trim(), email: email.trim().toLowerCase(), phone: '+91' + phone };
    if (!live) {
      signIn(profile);
      return;
    }

    setError('');
    setBusy(true);
    try {
      await request('/auth/signup', { method: 'POST', data: { ...profile, password } });
      navigate('/login', { state: { email: profile.email }, replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout signup>
      <form className="form" onSubmit={handleSubmit}>

        <div>
          <label htmlFor="name">Full Name</label>
          <input
            id="name"
            type="text"
            placeholder="Enter your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
        </div>

        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="phone">Phone Number (+91)</label>
          <input
            id="phone"
            type="tel"
            placeholder="Enter your phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            required
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </div>

        <div>
          <label htmlFor="confirmPassword">Confirm Password</label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        <button className="btn primary" disabled={busy} type="submit">{busy ? 'Creating account…' : 'Sign Up'}</button>

      </form>

    </AccountLayout>
  );
}

export default Signup;
