    import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import Input from './Input';
import { passwordScore } from '../../utils/validators';

export default function PasswordInput({ showStrength, value, ...rest }) {
  const [show, setShow] = useState(false);
  const score = passwordScore(value);
  return (
    <>
      <Input
        icon={Lock}
        type={show ? 'text' : 'password'}
        value={value}
        suffix={
          <button type="button" onClick={() => setShow((s) => !s)} style={{ background: 'none', border: 0, color: 'inherit', display: 'flex' }} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        }
        {...rest}
      />
      {showStrength && value ? (
        <div className="strength" aria-hidden>
          {[1, 2, 3, 4].map((i) => <i key={i} className={i <= score ? 'on' : ''} />)}
        </div>
      ) : null}
    </>
  );
}