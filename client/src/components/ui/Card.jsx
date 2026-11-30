export default function Card({ title, action, hover, className = '', children, ...rest }) {
  return (
    <section className={`card ${hover ? 'card-hover' : ''} ${className}`} {...rest}>
      {(title || action) && (
        <div className="card-title">
          {title && <h3>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}