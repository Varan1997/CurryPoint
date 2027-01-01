import { useState } from 'react';
import { notificationAPI } from '../../services/api';
import { Send, BellRing } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Notifications() {
  const [title, setTitle] = useState('Curry4U');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const onSend = async (e) => {
    e.preventDefault();
    const message = body.trim();
    if (!message) return toast.error('Message required');
    setSending(true);
    try {
      const r = await notificationAPI.broadcast({ title: title.trim() || 'Curry4U', body: message });
      setLastResult(r.data?.data || null);
      toast.success(r.data?.message || 'Notification sent');
      setBody('');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send notification');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
            <BellRing size={20} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Send Notification to All Customers</h2>
            <p className="text-sm text-slate-500">Admin message will be sent to every registered customer (in-app + push where available).</p>
          </div>
        </div>

        <form onSubmit={onSend} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400"
              placeholder="Curry4U"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Message</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={500}
              rows={5}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400 resize-y"
              placeholder="Type message for all customers..."
            />
            <div className="mt-1 text-xs text-slate-400 text-right">{body.length}/500</div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-60"
            >
              <Send size={16} />
              {sending ? 'Sending...' : 'Send to all customers'}
            </button>
            {lastResult ? (
              <span className="text-sm text-slate-500">Last send: {lastResult.sent}/{lastResult.total} customers</span>
            ) : null}
          </div>
        </form>
      </div>

      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 text-sm text-amber-800">
        Tip: Message should be clear and short (offers, delay updates, menu open/close info etc.). This goes to <b>all</b> customers.
      </div>
    </div>
  );
}
