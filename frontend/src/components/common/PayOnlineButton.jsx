import { useState } from 'react'
import toast from 'react-hot-toast'
import { CheckCircle2, CreditCard, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import {
  createRazorpayOrder,
  loadRazorpayCheckoutScript,
  recordRazorpayFailure,
  simulateRazorpayCard,
  verifyRazorpayPayment,
} from '../../services/paymentService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Button from '../ui/Button'
import Modal from '../ui/Modal'

const TEST_CARD_PRESETS = {
  success: {
    label: 'Visa Test Success',
    brand: 'Visa Test',
    number: '4111 1111 1111 1111',
    expiry: '12/28',
    cvv: '123',
    holder: 'Loundry Wale Test Customer',
  },
  failure: {
    label: 'Visa Test Decline',
    brand: 'Visa Test',
    number: '4000 0000 0000 0002',
    expiry: '12/28',
    cvv: '999',
    holder: 'Declined Test Card',
  },
}

function formatCardSpacing(value) {
  const digits = value.replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/**
 * Initiates Razorpay Checkout (live/test merchant keys) OR an explicit
 * opted-in Razorpay Test-Card Sandbox modal when `mode === 'test_simulator'`.
 * Strictly waits for backend HMAC-SHA256 verification before signaling success.
 */
export default function PayOnlineButton({ orderId, amount, onVerified, size = 'md' }) {
  const [busy, setBusy] = useState(false)
  const [simOrder, setSimOrder] = useState(null)
  const [scenario, setScenario] = useState('success')
  const [cardNumber, setCardNumber] = useState(TEST_CARD_PRESETS.success.number)
  const [cardExpiry, setCardExpiry] = useState(TEST_CARD_PRESETS.success.expiry)
  const [cardCvv, setCardCvv] = useState(TEST_CARD_PRESETS.success.cvv)
  const [cardHolder, setCardHolder] = useState(TEST_CARD_PRESETS.success.holder)
  const [simError, setSimError] = useState('')
  const [simSubmitting, setSimSubmitting] = useState(false)

  const selectPreset = (nextScenario) => {
    const preset = TEST_CARD_PRESETS[nextScenario]
    setScenario(nextScenario)
    setCardNumber(preset.number)
    setCardExpiry(preset.expiry)
    setCardCvv(preset.cvv)
    setCardHolder(preset.holder)
    setSimError('')
  }

  const closeSimModal = () => {
    if (simSubmitting) return
    setSimOrder(null)
    setBusy(false)
    setSimError('')
  }

  const handleSimulatedSubmit = async (outcomeOverride) => {
    if (!simOrder) return
    const chosenOutcome = outcomeOverride || scenario
    const digits = cardNumber.replace(/\D/g, '')
    if (digits.length !== 16) {
      setSimError('Enter a valid 16-digit test card number (e.g. 4111 1111 1111 1111).')
      return
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
      setSimError('Enter a valid MM/YY expiry date (e.g. 12/28).')
      return
    }
    if (!/^\d{3,4}$/.test(cardCvv.trim())) {
      setSimError('Enter a 3 or 4 digit test CVV (e.g. 123).')
      return
    }

    setSimError('')
    setSimSubmitting(true)
    try {
      const last4 = digits.slice(-4)
      const simRes = await simulateRazorpayCard({
        razorpay_order_id: simOrder.razorpay_order_id,
        outcome: chosenOutcome,
        card_brand: 'Visa Test',
        card_last4: last4,
      })

      if (simRes.outcome === 'failure') {
        toast.error(simRes.failure_reason || 'Simulated test card declined')
        setSimOrder(null)
        setBusy(false)
        onVerified?.({ status: 'failed' })
        return
      }

      const verified = await verifyRazorpayPayment({
        razorpay_order_id: simRes.razorpay_order_id,
        razorpay_payment_id: simRes.razorpay_payment_id,
        razorpay_signature: simRes.razorpay_signature,
      })
      toast.success('Test card payment verified and confirmed!')
      setSimOrder(null)
      setBusy(false)
      onVerified?.(verified)
    } catch (err) {
      const msg = getErrorMessage(err, 'Simulated payment processing failed')
      setSimError(msg)
      toast.error(msg)
    } finally {
      setSimSubmitting(false)
    }
  }

  const handlePay = async () => {
    setBusy(true)
    try {
      const orderData = await createRazorpayOrder(orderId)

      if (orderData.mode === 'test_simulator') {
        selectPreset('success')
        setSimOrder(orderData)
        return
      }

      const loaded = await loadRazorpayCheckoutScript()
      if (!loaded || typeof window.Razorpay !== 'function') {
        toast.error('Unable to load Razorpay Checkout script. Check your network.')
        setBusy(false)
        return
      }

      const rzp = new window.Razorpay({
        key: orderData.key_id,
        amount: orderData.amount_paise,
        currency: orderData.currency,
        name: 'Loundry Wale',
        description: `Laundry Order ${orderData.order_number}`,
        order_id: orderData.razorpay_order_id,
        prefill: {
          name: orderData.customer_name,
          email: orderData.customer_email,
          contact: orderData.customer_phone,
        },
        theme: { color: '#123B56' },
        handler: async (response) => {
          try {
            const verified = await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            toast.success('Payment verified and confirmed!')
            onVerified?.(verified)
          } catch (err) {
            toast.error(getErrorMessage(err, 'Payment verification failed'))
          } finally {
            setBusy(false)
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false)
          },
        },
      })

      rzp.on('payment.failed', async (evt) => {
        const reason = evt?.error?.description || 'Payment failed in checkout'
        try {
          await recordRazorpayFailure({
            razorpay_order_id: orderData.razorpay_order_id,
            reason,
          })
        } catch {
          // Informational failure recording
        }
        toast.error(reason)
        setBusy(false)
      })

      rzp.open()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not start online payment'))
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="accent" size={size} disabled={busy} onClick={handlePay}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        Pay Online {amount ? `(${formatINR(amount)})` : ''}
      </Button>

      <Modal
        open={Boolean(simOrder)}
        onClose={closeSimModal}
        title="Razorpay Test-Card Sandbox"
        subtitle={
          simOrder
            ? `Order ${simOrder.order_number} · Payable ${formatINR(simOrder.amount)}`
            : ''
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              <strong>Sandbox Test Mode:</strong> No real money is charged. Card inputs remain in your
              browser for scenario selection and are verified with a backend HMAC-SHA256 signature.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => selectPreset('success')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                scenario === 'success'
                  ? 'border-secondary bg-secondary-50 text-secondary-700'
                  : 'border-slate-200 bg-white text-muted hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Test Card Success
            </button>
            <button
              type="button"
              onClick={() => selectPreset('failure')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                scenario === 'failure'
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-muted hover:bg-slate-50'
              }`}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Test Card Decline
            </button>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-surface p-4">
            <div>
              <label htmlFor="sim-card-number" className="block text-xs font-semibold text-primary">
                Test Card Number
              </label>
              <input
                id="sim-card-number"
                type="text"
                inputMode="numeric"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardSpacing(e.target.value))}
                placeholder="4111 1111 1111 1111"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-ink focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sim-card-expiry" className="block text-xs font-semibold text-primary">
                  Expiry (MM/YY)
                </label>
                <input
                  id="sim-card-expiry"
                  type="text"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  placeholder="12/28"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-ink focus:border-secondary focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="sim-card-cvv" className="block text-xs font-semibold text-primary">
                  CVV
                </label>
                <input
                  id="sim-card-cvv"
                  type="password"
                  maxLength={4}
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                  placeholder="123"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-ink focus:border-secondary focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sim-card-holder" className="block text-xs font-semibold text-primary">
                Cardholder Name
              </label>
              <input
                id="sim-card-holder"
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-ink focus:border-secondary focus:outline-none"
              />
            </div>
          </div>

          {simError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {simError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <Button type="button" variant="outline" onClick={closeSimModal} disabled={simSubmitting}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={simSubmitting}
              onClick={() => handleSimulatedSubmit()}
            >
              {simSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              {scenario === 'failure'
                ? 'Simulate Card Decline'
                : `Pay ${simOrder ? formatINR(simOrder.amount) : ''} (Test Success)`}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
