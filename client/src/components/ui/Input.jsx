import { forwardRef } from 'react';

const Input = forwardRef(function Input({ icon: Icon, suffix, invalid, className = '', ...rest }, ref) {
  return (
    <div className="input-wrap">
      {Icon && <span className="input-icon"><Icon size={17} /></span>}
      <input
        ref={ref}
        className={`input ${Icon ? 'has-icon' : ''} ${suffix ? 'has-suffix' : ''} ${invalid ? 'invalid' : ''} ${className}`}
        aria-invalid={!!invalid}
        {...rest}
      />
      {suffix && <span className="input-suffix">{suffix}</span>}
    </div>
  );
});
export default Input;