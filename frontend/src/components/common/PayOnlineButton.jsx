import { useState } from 'react'
import toast from 'react-hot-toast'
import { CreditCard, Loader2 } from 'lucide-react'
import {
  createRazorpayOrder,
  loadRazorpayCheckoutScript,
  recordRazorpayFailure,
  verifyRazorpayPayment,
} from '../../services/paymentService'
import { getErrorMessage } from '../../services/api'
import { formatINR } from '../../utils/format'
import Button from '../ui/Button'

/**
 * Initiates Razorpay Checkout in test/configured mode and strictly waits for
 * backend HMAC-SHA256 verification before signaling success.
 */
export default function PayOnlineButton({ orderId, amount, onVerified, size = 'md' }) {
  const [busy, setBusy] = useState(false)

  const handlePay = async () => {
    setBusy(true)
    try {
      const orderData = await createRazorpayOrder(orderId)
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
    <Button variant="accent" size={size} disabled={busy} onClick={handlePay}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
      Pay Online {amount ? `(${formatINR(amount)})` : ''}
    </Button>
  )
}
