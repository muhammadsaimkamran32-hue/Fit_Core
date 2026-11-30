export default function Button({ variant = 'primary', size, block, loading, icon: Icon, children, className = '', ...rest }) {
  const cls = ['btn', `btn-${variant}`, size === 'sm' && 'btn-sm', block && 'btn-block', className].filter(Boolean).join(' ');
  return (
    <button className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading ? <span className="spinner" /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  );
}