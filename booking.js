const dateField = document.querySelector('#date-field');
const dateTrigger = document.querySelector('#date-trigger');
const calendar = document.querySelector('#booking-calendar');
const calendarHost = document.querySelector('#calendar-host');
const checkIn = document.querySelector('#calendar-check-in');
const checkOut = document.querySelector('#calendar-check-out');
const timeField = document.querySelector('#time-field');
const timeTrigger = document.querySelector('#time-trigger');
const timePicker = document.querySelector('#time-picker');
const durationControls = document.querySelector('#duration-controls');
const rangeDayControls = document.querySelector('#range-day-controls');
const durationHost = document.querySelector('#duration-dial');
const checkoutHost = document.querySelector('#checkout-dial');
const checkoutDate = document.querySelector('#checkout-date');
const stayLength = document.querySelector('#stay-length');
const rangeLength = document.querySelector('#range-length');
const plurals = new Intl.PluralRules('ru');
const hoursMode = document.querySelector('#hours-mode');
const checkoutMode = document.querySelector('#checkout-mode');
const checkInHourLabel = document.querySelector('#check-in-hour-label');
const checkOutHourLabel = document.querySelector('#check-out-hour-label');
const priceOutput = document.querySelector('#stay-price');
const presetGroup = document.querySelector('#time-presets');
const presets = presetGroup.querySelectorAll('button');
const now = new Date();

// Represent calendar days at UTC midnight so daylight-saving changes do not affect date arithmetic.
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const shortFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const priceFormat = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const hoursPerDay = 24;
const dayLength = hoursPerDay * 60 * 60 * 1000;
const defaultCheckInHour = 12;
const defaultCheckoutHour = 17;
const firstHourPrice = 990;
const additionalHourPrice = 290;

const priceInfo = document.querySelector('.price-info');
const priceButton = priceInfo.querySelector('button');
document.querySelector('#price-tip').innerText =
  `Заезд и первый час — ${priceFormat.format(firstHourPrice)}.\nКаждый следующий час — ${priceFormat.format(additionalHourPrice)}.`;

priceInfo.addEventListener('pointerenter', () => priceInfo.classList.remove('dismissed'));
priceButton.addEventListener('focus', () => priceInfo.classList.remove('dismissed'));
priceButton.addEventListener('click', () => {
  priceInfo.classList.remove('dismissed');
  priceButton.focus();
});

let stayStart = today;
let checkInHour = defaultCheckInHour;
let durationHours = defaultCheckoutHour - defaultCheckInHour;
let allowExtendedDuration = false;
let byCheckout = false;
let closeTimer;
let unmountCalendar;

function formatDate(date) {
  return shortFormat.format(date).replace(/\.$/, '');
}

function checkoutDayOffset() {
  return Math.floor((checkInHour + durationHours) / hoursPerDay);
}

function checkoutHour() {
  return (checkInHour + durationHours) % hoursPerDay;
}

function selectedDates() {
  return [stayStart, stayStart + checkoutDayOffset() * dayLength];
}

function usesRangeControls() {
  return checkoutDayOffset() > 1;
}

function durationLimit() {
  return allowExtendedDuration ? 2 * hoursPerDay - 1 - checkInHour : hoursPerDay;
}

function selectDates(start, end) {
  const daysBetween = (end - start) / dayLength;
  stayStart = start;
  allowExtendedDuration = daysBetween > 0;
  checkInHour = defaultCheckInHour;
  durationHours = daysBetween * hoursPerDay + defaultCheckoutHour - checkInHour;
  renderBooking();
}

function formatRangeLength(hours) {
  const days = Math.floor(hours / hoursPerDay);
  const remainder = hours % hoursPerDay;
  const dayUnit = { one: 'сутки', few: 'суток', many: 'суток' }[plurals.select(days)];
  const hourUnit = { one: 'час', few: 'часа', many: 'часов' }[plurals.select(remainder)];
  return days + ' ' + dayUnit + (remainder ? ' ' + remainder + ' ' + hourUnit : '');
}

function stayPrice() {
  return firstHourPrice + (durationHours - 1) * additionalHourPrice;
}

function renderBooking() {
  const [start, end] = selectedDates();
  dateTrigger.textContent = start === end
    ? formatDate(start)
    : [start, end].map(formatDate).join(' – ');
  const startTime = formatClockHour(checkInHour);
  const endTime = formatClockHour(checkoutHour());
  timeTrigger.textContent = startTime + ' — ' + endTime;

  const showRange = usesRangeControls();
  durationControls.hidden = showRange;
  rangeDayControls.hidden = !showRange;
  presetGroup.hidden = showRange;
  stayLength.hidden = showRange || !byCheckout;
  rangeLength.hidden = !showRange;
  if (showRange) {
    rangeLength.value = formatRangeLength(durationHours);
    checkInHourLabel.textContent = 'Заезд ' + formatDate(start);
    checkOutHourLabel.textContent = 'Выезд ' + formatDate(end);
    rangeArrivalClock.update(checkInHour);
    rangeCheckoutClock.update(checkoutHour());
  } else {
    arrivalClock.update(checkInHour);
    durationHost.hidden = byCheckout;
    checkoutHost.hidden = checkoutDate.hidden = !byCheckout;
    hoursMode.setAttribute('aria-pressed', String(!byCheckout));
    checkoutMode.setAttribute('aria-pressed', String(byCheckout));
    if (byCheckout) {
      checkoutDate.textContent = formatDate(end);
      stayLength.textContent = durationHours + ' ч';
      checkoutClock.update(checkoutHour());
    } else {
      durationDial.update(durationProps());
    }
    for (const preset of presets) {
      preset.setAttribute('aria-pressed', String(Number(preset.dataset.hours) === durationHours));
    }
  }
  priceOutput.value = 'от ' + priceFormat.format(stayPrice());
}

function renderSelection(start, end) {
  checkIn.textContent = formatDate(start);
  checkOut.textContent = end === null ? '' : formatDate(end);
}

function closeCalendar(restoreFocus) {
  clearTimeout(closeTimer);
  closeTimer = undefined;
  calendar.hidden = true;
  dateTrigger.setAttribute('aria-expanded', 'false');
  unmountCalendar?.();
  unmountCalendar = undefined;
  if (restoreFocus) dateTrigger.focus();
}

function updateCalendarAnchor(day) {
  if (closeTimer !== undefined) return;
  if (day === null) renderSelection(...selectedDates());
  else renderSelection(day, null);
}

function completeCalendarSelection(start, end) {
  if (closeTimer !== undefined) return;
  selectDates(start, end);
  renderSelection(...selectedDates());
  // Briefly show the completed selection before hiding the calendar.
  closeTimer = setTimeout(() => closeCalendar(true), 240);
}

dateTrigger.addEventListener('click', () => {
  if (!calendar.hidden) {
    closeCalendar(true);
    return;
  }

  const [start, end] = selectedDates();
  calendar.hidden = false;
  dateTrigger.setAttribute('aria-expanded', 'true');
  renderSelection(start, end);
  unmountCalendar = BookingCalendar.mount(calendarHost, {
    start,
    end,
    onAnchor: updateCalendarAnchor,
    onSelect: completeCalendarSelection,
  });
});

function closeTimePicker(restoreFocus) {
  priceButton.blur();
  timePicker.hidden = true;
  timeTrigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) timeTrigger.focus();
}

timeTrigger.addEventListener('click', () => {
  if (!timePicker.hidden) {
    closeTimePicker(true);
    return;
  }
  timePicker.hidden = false;
  timeTrigger.setAttribute('aria-expanded', 'true');
  (usesRangeControls() ? rangeArrivalClock : arrivalClock).focus();
});

function updateArrival(hour) {
  const wasRange = usesRangeControls();
  const endDay = checkoutDayOffset();
  const endHour = checkoutHour();
  if (wasRange) {
    const duration = endDay * hoursPerDay + endHour - hour;
    if (duration < 1) return 'Заезд должен быть раньше выезда.';
    durationHours = duration;
  } else if (byCheckout) {
    durationHours = hoursUntilCheckout(hour % hoursPerDay, endHour);
  }
  if (hour === hoursPerDay) stayStart += dayLength;
  checkInHour = hour % hoursPerDay;
  if (!wasRange) durationHours = Math.min(durationHours, durationLimit());
  renderBooking();
  if (wasRange && !usesRangeControls()) arrivalClock.focus();
}

// Keep an explicitly selected overnight stay on its checkout date.
// Otherwise the same or an earlier clock time means the following day.
function hoursUntilCheckout(arrival, departure) {
  const nextDay = departure <= arrival || (allowExtendedDuration && checkoutDayOffset() === 1);
  return departure - arrival + (nextDay ? hoursPerDay : 0);
}

function updateCompactCheckout(hour) {
  updateDuration(hoursUntilCheckout(checkInHour, hour % hoursPerDay));
}

function updateCheckout(hour) {
  durationHours = checkoutDayOffset() * hoursPerDay + hour - checkInHour;
  renderBooking();
}

function updateDuration(hours) {
  durationHours = hours;
  renderBooking();
}

function durationProps() {
  return {
    label: 'Длительность проживания',
    value: durationHours,
    min: 1,
    max: durationLimit(),
    step: 1,
    unit: 'ч',
    onChange: updateDuration,
  };
}

const arrivalClock = mountBookingClock(document.querySelector('#arrival-time'), updateArrival);
const rangeArrivalClock = mountBookingClock(document.querySelector('#check-in-hour'), updateArrival, { cyclic: false });
const rangeCheckoutClock = mountBookingClock(document.querySelector('#check-out-hour'), updateCheckout, { cyclic: false });
const durationDial = DialKit.mountSlider(durationHost, durationProps());
checkoutHost.dataset.labelId = 'checkout-mode';
const checkoutClock = mountBookingClock(checkoutHost, updateCompactCheckout);

for (const mode of [hoursMode, checkoutMode]) {
  mode.addEventListener('click', () => {
    byCheckout = mode === checkoutMode;
    renderBooking();
  });
}

for (const preset of presets) {
  preset.addEventListener('click', () => {
    updateDuration(Number(preset.dataset.hours));
  });
}

const guestField = document.querySelector('#guest-field');
const guestTrigger = document.querySelector('#guest-trigger');
const guestPicker = document.querySelector('#guest-picker');
const adultCount = document.querySelector('#adult-count');
const adultMinus = document.querySelector('#adult-minus');
const childrenList = document.querySelector('#children-list');
const addChild = document.querySelector('#add-child');
let adults = 2;
const agePicker = document.querySelector('#age-picker');
const confirmChild = document.querySelector('#confirm-child');
let editingChild = null;
let pendingAge = 0;

function renderGuests() {
  adultCount.value = adults;
  adultMinus.disabled = adults <= 1;
  const children = childrenList.childElementCount;
  const adultText = plurals.select(adults) === 'one' ? 'взрослый' : 'взрослых';
  const childText = { one: 'ребёнок', few: 'ребёнка', many: 'детей' }[plurals.select(children)];
  guestTrigger.textContent = adults + ' ' + adultText + (children ? ', ' + children + ' ' + childText : '');
  Array.from(childrenList.children).forEach((row, i) => {
    const label = row.querySelector('.age-label');
    const age = ageWheelOptions.format(Number(row.dataset.age));
    label.textContent = age;
    label.setAttribute('aria-label', 'Изменить возраст ребёнка ' + (i + 1) + ', ' + age);
    row.querySelector('.guest-action').setAttribute('aria-label', 'Убрать ребёнка ' + (i + 1) + ', ' + age);
  });
}

adultMinus.addEventListener('click', () => {
  adults = Math.max(1, adults - 1);
  renderGuests();
});
document.querySelector('#adult-plus').addEventListener('click', () => {
  adults++;
  renderGuests();
});

const ageWheelOptions = {
  count: 18,
  cyclic: false,
  format(age, editing) {
    if (editing) return String(age);
    if (!age) return 'До 1 года';
    return age + ' ' + { one: 'год', few: 'года', many: 'лет' }[plurals.select(age)];
  },
  parse(text) {
    return /^\d{1,2}$/.test(text.trim()) && Number(text) < 18 ? Number(text) : null;
  },
  editLabel: 'Ввести возраст вручную',
  placeholder: '0–17',
  errorMessage: 'Введите возраст от 0 до 17 лет.',
};

const ageWheel = mountBookingWheel(document.querySelector('#age-wheel'), age => {
  pendingAge = age;
  ageWheel.update(age);
}, ageWheelOptions);

function finishAgeSelection(restoreFocus = true) {
  const label = editingChild?.querySelector('.age-label');
  label?.setAttribute('aria-expanded', 'false');
  editingChild = null;
  agePicker.hidden = true;
  addChild.hidden = false;
  if (restoreFocus) (label || addChild).focus({ preventScroll: true });
}

function openAgeSelection(row = null) {
  editingChild?.querySelector('.age-label').setAttribute('aria-expanded', 'false');
  editingChild = row;
  row?.querySelector('.age-label').setAttribute('aria-expanded', 'true');
  pendingAge = row ? Number(row.dataset.age) : 0;
  confirmChild.textContent = row ? 'Сохранить' : 'Добавить';
  addChild.hidden = true;
  agePicker.hidden = false;
  ageWheel.update(pendingAge);
  ageWheel.focus();
  agePicker.scrollIntoView({ block: 'nearest' });
}
addChild.addEventListener('click', () => openAgeSelection());
document.querySelector('#cancel-child').addEventListener('click', () => finishAgeSelection());
function createChildTab() {
  const row = document.querySelector('#child-template').content.firstElementChild.cloneNode(true);
  row.querySelector('.age-label').addEventListener('click', () => openAgeSelection(row));
  row.querySelector('.guest-action').addEventListener('click', () => {
    if (editingChild === row) finishAgeSelection(false);
    row.remove();
    renderGuests();
    if (agePicker.hidden) addChild.focus({ preventScroll: true });
    else ageWheel.focus();
  });
  childrenList.append(row);
  return row;
}

confirmChild.addEventListener('click', () => {
  const row = editingChild || createChildTab();
  row.dataset.age = pendingAge;
  renderGuests();
  finishAgeSelection();
});

function closeGuests() {
  finishAgeSelection(false);
  guestPicker.hidden = true;
  guestTrigger.setAttribute('aria-expanded', 'false');
}

guestTrigger.addEventListener('click', () => {
  if (!guestPicker.hidden) return closeGuests();
  guestPicker.hidden = false;
  guestTrigger.setAttribute('aria-expanded', 'true');
});

document.addEventListener('click', (event) => {
  const path = event.composedPath();
  if (!guestPicker.hidden && !path.includes(guestField)) closeGuests();
  if (!calendar.hidden && !path.includes(dateField)) closeCalendar(false);
  if (!timePicker.hidden && !path.includes(timeField)) closeTimePicker(false);
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.key !== 'Escape') return;
  if (!guestPicker.hidden) {
    event.preventDefault();
    if (!agePicker.hidden) return finishAgeSelection();
    closeGuests();
    guestTrigger.focus();
    return;
  }
  if (calendar.hidden && timePicker.hidden) return;
  if (!timePicker.hidden && priceInfo.matches(':hover, :focus-within') && !priceInfo.classList.contains('dismissed')) {
    priceInfo.classList.add('dismissed');
    return;
  }
  event.preventDefault();
  if (!calendar.hidden) closeCalendar(true);
  else closeTimePicker(true);
});

document.querySelector('#time-done').addEventListener('click', () => closeTimePicker(true));
document.querySelector('#guests-done').addEventListener('click', () => {
  closeGuests();
  guestTrigger.focus();
});

// Read the current selection without parsing localized labels or submitting a booking.
window.getBookingSelection = function getBookingSelection() {
  const [checkInDate, checkOutDate] = selectedDates().map(day => new Date(day).toISOString().slice(0, 10));
  return {
    checkInDate, checkOutDate,
    checkInTime: formatClockHour(checkInHour),
    checkOutTime: formatClockHour(checkoutHour()),
    durationHours, adults,
    childrenAges: Array.from(childrenList.children, row => Number(row.dataset.age)),
    priceRub: stayPrice(),
  };
};

renderBooking();
