import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { SmsPackInfo, SmsPacks, SmsPurchaseResult, SmsPurchaseStarted } from '../api/types';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatMoney } from '../format';
import { useAsync } from '../hooks/useAsync';

/**
 * Buy prepaid text credit online (Paystack). Shows nothing until online payment is switched on.
 * Also handles the person coming back from the payment page: Paystack sends them to this page with ?reference=...,
 * and we ask the API to check the payment and add the credit.
 */
export function BuyCreditCard({ onChanged }: { onChanged: () => void }) {
  const { toast } = useFeedback();
  const [params, setParams] = useSearchParams();
  const packs = useAsync(() => api.get<SmsPacks>('/sms/packs'), []);
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [pendingReference, setPendingReference] = useState<string | null>(null);

  const returnedReference = params.get('reference') ?? params.get('trxref');
  const handled = useRef<string | null>(null);

  async function check(reference: string) {
    setChecking(true);
    try {
      const result = await api.post<SmsPurchaseResult>(`/sms/purchases/${encodeURIComponent(reference)}/verify`);
      if (result.status === 'Paid') {
        setPendingReference(null);
        toast.success(`Payment received. ${result.credits.toLocaleString()} texts added to your credit.`);
        onChanged();
      } else if (result.status === 'Pending') {
        setPendingReference(reference);
      } else {
        setPendingReference(null);
        toast.error(
          new Error(`The payment could not be confirmed, so no credit was added. If money left your account, contact Overseer and quote ${reference}.`),
        );
      }
    } catch (e) {
      // The reference has left the address bar, so keep it here for "Check again"
      setPendingReference(reference);
      toast.error(e as Error);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (!returnedReference || handled.current === returnedReference) return;
    handled.current = returnedReference;
    // Take the reference out of the address so a refresh does not check it again
    setParams(new URLSearchParams(), { replace: true });
    void check(returnedReference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnedReference]);

  async function buy(pack: SmsPackInfo) {
    setBusyPack(pack.id);
    try {
      const started = await api.post<SmsPurchaseStarted>('/sms/purchases', { packId: pack.id });
      window.location.assign(started.paymentUrl);
    } catch (e) {
      toast.error(e as Error);
      setBusyPack(null);
    }
  }

  const info = packs.data;
  if (!info?.enabled && !pendingReference) return null;

  return (
    <section className="card buy-credit">
      <h2>Buy text credit</h2>
      {pendingReference && (
        <div className="banner banner-info">
          <div>
            Your payment is still being confirmed. The credit is added as soon as the payment service confirms it.{' '}
            <button type="button" className="btn-link" disabled={checking} onClick={() => void check(pendingReference)}>
              {checking ? 'Checking…' : 'Check again'}
            </button>
          </div>
        </div>
      )}
      {info?.enabled && (
        <>
          <p className="muted small">
            Credit is used after your plan&apos;s monthly texts, and never expires. You pay securely on Paystack with mobile money or card.
          </p>
          <div className="buy-credit-packs">
            {info.packs.map((p) => (
              <button
                key={p.id}
                type="button"
                className="buy-credit-pack"
                disabled={busyPack !== null}
                onClick={() => void buy(p)}
              >
                <strong>{p.credits.toLocaleString()} texts</strong>
                <span>{formatMoney(p.price, 'GHS')}</span>
                <span className="muted small">{Math.round(p.pricePerText * 1000) / 10} pesewas each</span>
                {busyPack === p.id && <span className="small">Opening payment…</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
