// This estimate stays on the device. No form submission, analytics or storage.
(() => {
  const calculator = document.querySelector('.op-calc')
  if (!calculator) return
  const inputs = [...calculator.querySelectorAll('input')]
  const result = calculator.querySelector('.op-answer')
  const error = calculator.querySelector('.op-error')
  const number = new Intl.NumberFormat('en')
  const surplus = calculator.querySelector('[data-surplus]')
  function estimate() {
    // Amounts in hundredths and rate in basis points avoid fractional rounding at break-even.
    const [cost, contribution, rate] = inputs.map(input => Math.round(input.valueAsNumber * 100))
    const valid = inputs.map(input => Number.isFinite(input.valueAsNumber) && input.validity.valid)
    inputs.forEach((input, i) => input.setAttribute('aria-invalid', String(!valid[i])))
    const sales = Math.ceil(cost / contribution)
    const enquiries = Math.ceil(sales * 10000 / rate)
    const ok = valid.every(Boolean) && Number.isSafeInteger(enquiries)
    result.hidden = surplus.hidden = !ok
    error.hidden = ok
    if (!ok) {
      error.textContent = !valid[0] || !valid[1]
        ? 'Use amounts from 0.01 to 1,000,000,000 with up to two decimal places.'
        : 'Enter a rate from 0.01% to 100% with up to two decimal places.'
      return
    }
    const remaining = ((sales + 1) * contribution - cost) / 100
    surplus.textContent = 'At ' + number.format(sales + 1) + ' extra sales, you’d have ' + number.format(remaining) + ' left after delivery and project costs, before overheads and tax.'
    calculator.querySelector('[data-sales]').textContent = number.format(sales)
    calculator.querySelector('[data-leads]').textContent = number.format(enquiries)
  }
  calculator.querySelector('[data-reset]').addEventListener('click', () => {
    inputs.forEach(input => { input.value = input.defaultValue })
    estimate()
  })
  calculator.addEventListener('input', estimate)
  estimate()
  calculator.classList.add('op-ready')
})()
