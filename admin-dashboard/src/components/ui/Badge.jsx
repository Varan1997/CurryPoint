export default function Badge({ children, color = 'gray' }) {
  const colors = {
    gray:   'bg-slate-100 text-slate-600',
    green:  'bg-green-100 text-green-700',
    red:    'bg-red-100 text-red-700',
    orange: 'bg-orange-100 text-orange-700',
    blue:   'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
    yellow: 'bg-yellow-100 text-yellow-700',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[color]}`}>
      {children}
    </span>
  );
}

export const statusColor = (status) => {
  const map = {
    pending_payment:   'yellow',
    confirmed:         'blue',
    grouped:           'purple',
    out_for_delivery:  'orange',
    delivered:         'green',
    returned:          'red',
    cancelled:         'red',
    available:         'green',
    claimed:           'orange',
    completed:         'blue',
    open:              'green',
    closed:            'gray',
    published:         'blue',
    draft:             'yellow',
    success:           'green',
    failed:            'red',
    pending:           'yellow',
    active:            'green',
    inactive:          'gray',
  };
  return map[status] || 'gray';
};
