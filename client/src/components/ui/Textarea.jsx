export default function Textarea({ invalid, className = '', ...rest }) {
  return <textarea className={`textarea ${invalid ? 'invalid' : ''} ${className}`} {...rest} />;
}