function formatClockHour(hour) {
  return String(hour).padStart(2, '0') + ':00';
}

function parseClockHour(value) {
  const match = /^(\d{1,2}):?([0-5]\d)$/.exec(value.trim());
  if (!match || Number(match[1]) > 23) return null;
  return Number(match[1]) + (Number(match[2]) >= 30 ? 1 : 0);
}

function mountBookingClock(host, onChange, { cyclic = true } = {}) {
  return mountBookingWheel(host, onChange, {
    count: 24, cyclic, format: formatClockHour, parse: parseClockHour,
    editLabel: 'Ввести время вручную', placeholder: 'ЧЧ:ММ',
    errorMessage: 'Введите время в формате ЧЧ:ММ.',
  });
}

function mountBookingWheel(host, onChange, { count, cyclic = true, format, parse, editLabel, placeholder, errorMessage }) {
  const dial = document.querySelector('#clock-template').content.firstElementChild.cloneNode(true);
  const track = dial.querySelector('.clock-track');
  const values = dial.querySelector('.clock-values');
  const editor = dial.querySelector('.clock-editor');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  track.setAttribute('aria-valuemax', count - 1);
  editor.placeholder = placeholder;
  editor.maxLength = placeholder.length;
  const offset = cyclic ? count : 0;
  const normalize = value => cyclic
    ? ((value % count) + count) % count
    : Math.max(0, Math.min(count - 1, value));
  // The repeats let the strip return to the middle cycle without a visible jump.
  const buttons = Array.from({ length: cyclic ? count * 3 : count }, (_, index) => {
    const hour = normalize(index);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'clock-value';
    button.textContent = format(hour);
    button.addEventListener('click', () => {
      if (hour === selectedValue) edit();
      else step(hour);
    });
    return button;
  });
  track.setAttribute('aria-labelledby', host.dataset.labelId);
  editor.setAttribute('aria-labelledby', host.dataset.labelId);
  values.append(...buttons);
  host.append(dial);

  let selectedValue = 0;
  let wheelPosition = offset;
  let activeIndex = -1;
  let gesture;
  let suppressClick = false;
  let committing = false;
  let stretch = 0;
  let stretchSpeed = 0;
  let stretchTarget = 0;
  let stretchFrame = 0;
  let lastFrameTime;

  function positionWheel(position) {
    wheelPosition = position;
    values.style.setProperty('--clock-position', position);
    const center = Math.round(position);
    if (center === activeIndex) return;
    const focused = document.activeElement === buttons[activeIndex];
    activeIndex = center;
    buttons.forEach((button, index) => {
      const selected = index === center;
      button.classList.toggle('clock-current', selected);
      button.tabIndex = selected ? 0 : -1;
      button.setAttribute('aria-hidden', String(Math.abs(index - center) > 1));
      if (selected) button.setAttribute('aria-label', editLabel + ', ' + button.textContent);
      else button.removeAttribute('aria-label');
    });
    if (focused) track.focus({ preventScroll: true });
  }

  function rebaseWheel(hour) {
    dial.classList.add('clock-rebasing');
    positionWheel(offset + hour);
    // Apply the new offset before restoring the transition.
    values.getBoundingClientRect();
    dial.classList.remove('clock-rebasing');
  }

  function settleWheel(hour) {
    if (!cyclic) return positionWheel(hour);
    const nearest = hour + count * Math.round((wheelPosition - hour) / count);
    if (reducedMotion.matches || nearest < 2 || nearest >= buttons.length - 2) rebaseWheel(hour);
    else positionWheel(nearest);
  }

  function update(value) {
    selectedValue = value;
    track.setAttribute('aria-valuenow', value);
    track.setAttribute('aria-valuetext', format(value));
    if (!gesture?.dragging) settleWheel(value);
  }

  function step(value) {
    const nextValue = normalize(value);
    if (nextValue !== selectedValue) onChange(nextValue);
  }

  function animateStretch(time) {
    const delta = Math.min((time - (lastFrameTime ?? time - 16)) / 1000, .025);
    lastFrameTime = time;
    stretchSpeed += (290 * (stretchTarget - stretch) - 19 * stretchSpeed) * delta;
    stretch += stretchSpeed * delta;
    stretchTarget *= Math.exp(-12 * delta);
    if (Math.abs(stretch) + Math.abs(stretchSpeed) * .05 + stretchTarget < .001) {
      dial.style.removeProperty('--clock-stretch');
      stretch = stretchSpeed = stretchTarget = stretchFrame = 0;
      lastFrameTime = undefined;
      return;
    }
    dial.style.setProperty('--clock-stretch', stretch);
    stretchFrame = requestAnimationFrame(animateStretch);
  }

  function stretchFromPointer(event) {
    const elapsed = Math.max(8, event.timeStamp - gesture.lastTime);
    const speed = Math.abs(event.clientX - gesture.lastX) / elapsed;
    gesture.lastTime = event.timeStamp;
    gesture.lastX = event.clientX;
    if (reducedMotion.matches) return;
    stretchTarget = Math.min(.14, Math.max(0, speed - .2) * .1);
    if (stretchTarget > 0 && !stretchFrame) stretchFrame = requestAnimationFrame(animateStretch);
  }

  function edit() {
    editor.value = format(selectedValue, true);
    editor.setCustomValidity('');
    dial.classList.add('clock-editing');
    editor.hidden = false;
    editor.focus();
    editor.select();
  }

  function endEdit(restoreFocus) {
    editor.hidden = true;
    dial.classList.remove('clock-editing');
    if (restoreFocus) buttons[activeIndex].focus({ preventScroll: true });
  }

  function commitEdit(reportError) {
    if (committing) return;
    const value = parse(editor.value);
    committing = true;
    const error = value === null ? errorMessage : onChange(cyclic ? value : normalize(value));
    committing = false;
    if (error && reportError) {
      editor.setCustomValidity(error);
      editor.reportValidity();
      return;
    }
    endEdit(reportError);
  }

  track.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      edit();
      return;
    }

    const keys = {
      ArrowLeft: selectedValue - 1,
      ArrowDown: selectedValue - 1,
      ArrowRight: selectedValue + 1,
      ArrowUp: selectedValue + 1,
      Home: 0,
      End: count - 1,
    };
    if (!Object.hasOwn(keys, key)) return;
    event.preventDefault();
    step(keys[key]);
    rebaseWheel(selectedValue);
  });

  editor.addEventListener('input', () => editor.setCustomValidity(''));
  editor.addEventListener('blur', () => {
    if (!editor.hidden) commitEdit(false);
  });
  editor.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') endEdit(true);
    else if (event.key === 'Enter') commitEdit(true);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  dial.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || !editor.hidden) return;
    const bounds = dial.getBoundingClientRect();
    const renderedUnit = buttons[0].getBoundingClientRect().width;
    const unit = parseFloat(getComputedStyle(dial).getPropertyValue('--clock-step'));
    const wheelStart = (bounds.left + (bounds.width - renderedUnit) / 2 - values.getBoundingClientRect().left) / renderedUnit;
    suppressClick = false;
    gesture = {
      id: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      wheelStart,
      unit,
      initialValue: selectedValue,
    };
    event.target.setPointerCapture(event.pointerId);
  });
  dial.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const distance = gesture.startX - event.clientX;
    if (!gesture.dragging && Math.abs(distance) < 5) return;
    if (!gesture.dragging) {
      gesture.dragging = true;
      suppressClick = true;
      dial.classList.add('clock-dragging');
      dial.setPointerCapture(event.pointerId);
      track.focus({ preventScroll: true });
    }
    const position = offset + normalize(gesture.wheelStart + distance / gesture.unit);
    positionWheel(position);
    step(Math.round(position));
    stretchFromPointer(event);
  });

  function releaseWheel(event) {
    if (gesture?.id !== event.pointerId) return;
    const { initialValue, dragging } = gesture;
    gesture = undefined;
    if (!dragging) return;
    dial.classList.remove('clock-dragging');
    if (event.type === 'pointercancel') step(initialValue);
    settleWheel(selectedValue);
  }

  values.addEventListener('transitionend', (event) => {
    if (cyclic && event.propertyName === 'left' && !gesture?.dragging && wheelPosition !== count + selectedValue) {
      rebaseWheel(selectedValue);
    }
  });

  dial.addEventListener('pointerup', releaseWheel);
  dial.addEventListener('pointercancel', releaseWheel);
  dial.addEventListener('lostpointercapture', (event) => {
    if (event.target === dial) releaseWheel(event);
  });
  dial.addEventListener('click', (event) => {
    if (suppressClick && event.detail !== 0) event.stopPropagation();
  }, { capture: true });

  return { update, focus: () => track.focus({ preventScroll: true }) };
}
