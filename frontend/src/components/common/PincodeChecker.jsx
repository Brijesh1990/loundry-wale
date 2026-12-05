import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { MapPin, CheckCircle2, XCircle, Info, Loader2 } from 'lucide-react'
import { validatePincode } from '../../utils/validators'
import { checkServiceArea, isEndpointUnavailable } from '../../services/publicService'
import { getErrorMessage } from '../../services/api'
import Button from '../ui/Button'

/**
 * Validated Indian 6-digit pincode availability checker.
 * Calls the real GET /api/v1/public/service-areas/check endpoint;
 * never fakes a positive result if the backend database endpoint is not yet live.
 */
export default function PincodeChecker({ compact = false, className = '' }) {
  const [result, setResult] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { pincode: '' } })

  const onSubmit = async ({ pincode }) => {
    const clean = pincode.trim()
    setResult(null)
    try {
      const data = await checkServiceArea(clean)
      if (data?.serviceable) {
        setResult({
          tone: 'success',
          title: `Great news! We serve ${data.area_name || clean}${data.city ? `, ${data.city}` : ''}.`,
          detail: 'Doorstep pickup & delivery slots are active in your area.',
        })
      } else {
        setResult({
          tone: 'error',
          title: `We haven’t launched in ${clean} yet.`,
          detail: 'Leave your details on the Contact page and we’ll notify you when we expand there.',
        })
      }
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        setResult({
          tone: 'info',
          title: `Pincode ${clean} validated (format OK)`,
          detail:
            'Live MySQL pincode coverage checks activate in Phase 3 once the database is connected. Launch coverage includes major zones across Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune & Chennai.',
        })
      } else {
        setResult({
          tone: 'error',
          title: 'Could not verify pincode right now',
          detail: getErrorMessage(err),
        })
      }
    }
  }

  return (
    <div className={className}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className={`flex flex-col gap-2.5 sm:flex-row sm:items-start ${compact ? '' : 'max-w-xl'}`}
      >
        <div className="relative flex-1">
          <MapPin
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-secondary"
          />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            placeholder="6-digit pincode (e.g. 560102)"
            aria-label="Enter 6-digit Indian pincode"
            aria-invalid={Boolean(errors.pincode)}
            {...register('pincode', { validate: validatePincode })}
            className={`w-full rounded-xl border bg-white py-3 pl-11 pr-4 text-sm text-ink shadow-xs transition-colors placeholder:text-slate-400 focus:border-secondary focus:outline-none ${
              errors.pincode ? 'border-rose-400' : 'border-slate-200'
            }`}
          />
          {errors.pincode && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
              {errors.pincode.message}
            </p>
          )}
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={isSubmitting}
          className="shrink-0 py-3 sm:px-5"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Checking…
            </>
          ) : (
            'Check Availability'
          )}
        </Button>
      </form>

      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            result.tone === 'success'
              ? 'border-secondary/35 bg-secondary-50 text-primary'
              : result.tone === 'info'
                ? 'border-primary/20 bg-primary-50/75 text-primary'
                : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {result.tone === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" />}
          {result.tone === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
          {result.tone === 'error' && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
          <div>
            <p className="font-semibold">{result.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed opacity-85">{result.detail}</p>
          </div>
        </div>
      )}
    </div>
  )
}
