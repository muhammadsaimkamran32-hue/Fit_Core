export default function Select({ invalid, className = '', children, ...rest }) {
  return <select className={`select ${invalid ? 'invalid' : ''} ${className}`} {...rest}>{children}</select>;
}