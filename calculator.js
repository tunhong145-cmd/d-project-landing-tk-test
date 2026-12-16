(() => {
  'use strict';

  const amount = document.querySelector('#amount');
  if (amount) {
    const rates = {24: .035, 36: .03, 60: .025, 84: .02, 120: .015, 144: .015, 180: .015, 240: .015, 300: .015, 360: .015};
    const format = new Intl.NumberFormat('zh-TW');
    const money = number => 'NT$ ' + format.format(Math.round(number));
    const terms = [...document.querySelectorAll('[data-term]')];
    const purposes = [...document.querySelectorAll('.purposes button')];
    let term = 60;

    function render() {
      const principal = Number(amount.value);
      const annualRate = rates[term];
      const monthlyRate = annualRate / 12;
      const monthly = principal * monthlyRate / (1 - (1 + monthlyRate) ** -term);
      document.querySelector('#amount-value').textContent = money(principal);
      amount.setAttribute('aria-valuetext', '新台幣 ' + format.format(principal) + ' 元');
      document.querySelector('#rate').textContent = (annualRate * 100).toFixed(1) + '%';
      document.querySelector('#payment').textContent = money(monthly);
      document.querySelector('#interest').textContent = money(monthly * term - principal);
      document.querySelector('#total').textContent = money(monthly * term);
      amount.style.setProperty('--fill', ((principal - Number(amount.min)) / (Number(amount.max) - Number(amount.min)) * 100) + '%');
    }

    function choose(buttons, target) {
      for (const button of buttons) {
        button.classList.toggle('selected', button === target);
        button.setAttribute('aria-pressed', String(button === target));
      }
    }

    amount.addEventListener('input', render);
    for (const button of terms) button.addEventListener('click', () => {
      term = Number(button.dataset.term);
      choose(terms, button);
      render();
    });
    for (const button of purposes) button.addEventListener('click', () => {
      choose(purposes, button);
    });
    render();
  }
})();
