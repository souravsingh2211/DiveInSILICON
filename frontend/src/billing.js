import { api } from './api'
import { COURSES } from './courses.data'

export const PRO_COURSES = COURSES.filter(c => c.pro)
export const isLocked = (course, user) => !!course.pro && !user?.pro
export const rupees = n => `₹${Number(n).toLocaleString('en-IN')}`

let script
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve()
  script ??= new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = 'https://checkout.razorpay.com/v1/checkout.js'
    el.onload = resolve
    el.onerror = () => { script = null; el.remove(); reject(new Error('Could not load the payment window. Check your connection or ad blocker and try again.')) }
    document.head.appendChild(el)
  })
  return script
}

/** Opens Razorpay Checkout. Resolves true once the server has confirmed the payment, false if the buyer closed it. */
export async function buyPro(user) {
  await loadCheckout()
  const order = await api('/billing/order', { method: 'POST' })
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: order.key, order_id: order.order_id, amount: order.amount, currency: order.currency,
      name: 'DiveInSILICON', description: 'Pro, one-time payment',
      prefill: { name: user.name, email: user.email },
      theme: { color: '#2f5bff' },
      handler: r => api('/billing/verify', { method: 'POST', body: {
        razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature,
      } }).then(() => resolve(true), e => reject(new Error(`${e.message} Payment ID: ${r.razorpay_payment_id}. Do not pay again; if Pro does not open, contact us with this ID.`))),
      modal: { ondismiss: () => resolve(false) },
    }).open()
  })
}
