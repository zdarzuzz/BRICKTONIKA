(() => {
  'use strict';

  /* =========================================================
     BRICKTONICA — состояние и взаимодействия
     Звук: один короткий LEGO-щелчок через Tone.js.
     Музыкальный движок и аудиоэкспорт на этом этапе не подключены.
     ========================================================= */

  const STORAGE_KEY = 'bricktonica-state-v3';

  const PITCHES = ['C5', 'B4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4'];
  const WAVE_NAMES = ['Синус', 'Треугольник', 'Пила', 'Прямоугольник'];
  const WAVE_ICON_PATHS = [
    'M2 16 C8 2 16 30 24 16 C32 2 40 30 48 16 C52 8 58 8 62 16',
    'M2 28 L18 4 L34 28 L50 4 L62 24',
    'M4 28 L16 5 L16 28 L28 5 L28 28 L40 5 L40 28 L52 5 L52 28 L62 8',
    'M4 26 L4 6 L20 6 L20 26 L36 26 L36 6 L52 6 L52 26 L62 26'
  ];
  const FILTER_ANGLES = [220, 160, 90, 20, -40]; // единая модель для точек и указателя
  const DRUM_PRESETS = [
    [[1,0,0,0,1,0,0,0],[0,0,1,0,0,0,1,0],[0,1,0,1,0,1,0,1]],
    [[1,0,1,0,1,0,1,0],[0,0,1,0,0,0,1,0],[1,1,1,1,1,1,1,1]],
    [[1,0,0,1,0,0,1,0],[0,0,1,0,0,1,0,0],[1,0,1,0,1,1,0,1]]
  ];

  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const numberOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

  function defaultState() {
    return {
      trackName: 'Сборка 1',
      bpm: 120,
      length: 16,
      swing: 0,
      editVoice: 0,
      pattern: 0,
      sketch: 0,
      voices: [
        {
          enabled: true,
          volume: 70,
          wave: 0,
          envelope: [20, 20, 20, 20],
          filter: 2,
          mod: false,
          rate: 50,
          depth: 50
        },
        {
          enabled: true,
          volume: 70,
          wave: 1,
          envelope: [20, 20, 20, 20],
          filter: 2,
          mod: false,
          rate: 50,
          depth: 50
        }
      ],
      patterns: Array.from({ length: 2 }, () =>
        Array.from({ length: 4 }, () =>
          Array.from({ length: 8 }, () => Array(16).fill(false))
        )
      ),
      drums: clone(DRUM_PRESETS[0]),
      effects: [50, 50, 50, 50]
    };
  }

  function sanitizeState(saved) {
    const state = defaultState();
    if (!saved || typeof saved !== 'object') return state;

    state.trackName = typeof saved.trackName === 'string' && saved.trackName.trim()
      ? saved.trackName.slice(0, 48)
      : 'Сборка 1';

    state.bpm = Math.round(clamp(numberOr(saved.bpm, 120), 40, 240));
    state.length = Math.round(clamp(numberOr(saved.length, 16), 1, 16));
    state.swing = Math.round(clamp(numberOr(saved.swing, 0), 0, 60));
    state.editVoice = Math.round(clamp(numberOr(saved.editVoice, 0), 0, 1));
    state.pattern = Math.round(clamp(numberOr(saved.pattern, 0), 0, 3));
    state.sketch = Math.round(clamp(numberOr(saved.sketch, 0), 0, 2));

    if (Array.isArray(saved.voices)) {
      for (let i = 0; i < 2; i++) {
        const savedVoice = saved.voices[i];
        if (!savedVoice || typeof savedVoice !== 'object') continue;
        const voice = state.voices[i];
        voice.enabled = Boolean(savedVoice.enabled);
        voice.volume = Math.round(clamp(numberOr(savedVoice.volume, 70), 0, 100));
        voice.wave = Math.round(clamp(numberOr(savedVoice.wave, i), 0, 3));
        voice.filter = Math.round(clamp(numberOr(savedVoice.filter, 2), 0, 4));
        voice.mod = Boolean(savedVoice.mod);
        voice.rate = Math.round(clamp(numberOr(savedVoice.rate, 50), 0, 100));
        voice.depth = Math.round(clamp(numberOr(savedVoice.depth, 50), 0, 100));

        if (Array.isArray(savedVoice.envelope)) {
          for (let j = 0; j < 4; j++) {
            voice.envelope[j] = Math.round(clamp(numberOr(savedVoice.envelope[j], 20), 0, 100));
          }
        }
      }
    }

    if (Array.isArray(saved.patterns)) {
      for (let voiceIndex = 0; voiceIndex < 2; voiceIndex++) {
        const voicePatterns = saved.patterns[voiceIndex];
        if (!Array.isArray(voicePatterns)) continue;

        for (let patternIndex = 0; patternIndex < 4; patternIndex++) {
          const rows = voicePatterns[patternIndex];
          if (!Array.isArray(rows)) continue;

          for (let row = 0; row < 8; row++) {
            const cells = rows[row];
            if (!Array.isArray(cells)) continue;
            for (let column = 0; column < 16; column++) {
              state.patterns[voiceIndex][patternIndex][row][column] = Boolean(cells[column]);
            }
          }
        }
      }
    }

    if (Array.isArray(saved.drums)) {
      for (let row = 0; row < 3; row++) {
        const cells = saved.drums[row];
        if (!Array.isArray(cells)) continue;
        for (let column = 0; column < 8; column++) {
          state.drums[row][column] = Boolean(cells[column]);
        }
      }
    }

    if (Array.isArray(saved.effects)) {
      for (let i = 0; i < 4; i++) {
        state.effects[i] = Math.round(clamp(numberOr(saved.effects[i], 50), 0, 100));
      }
    }

    return state;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return sanitizeState(raw ? JSON.parse(raw) : null);
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadState();
  let playing = false;
  let step = 0;
  let timerId = null;
  let saveTimer = null;
  let lastPaintedButton = null;
  let paintValue = null;
  let lastFrameTime = 0;

  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (_) {
        /* Прототип продолжает работать, если localStorage недоступен. */
      }
    }, 120);
  }

  function feedback(text) {
    $('#feedback').textContent = text;
  }

  function currentMatrix() {
    return state.patterns[state.editVoice][state.pattern];
  }

  /* =========================================================
     Универсальные ручки с клавиатурой, мышью и касанием
     ========================================================= */

  function knobHTML(label, value, options = {}) {
    const min = options.min ?? 0;
    const max = options.max ?? 100;
    const unit = options.unit ?? '%';
    const format = options.format ?? 'number';
    const angle = format === 'filter'
      ? FILTER_ANGLES[clamp(value, 0, 4)] - 90
      : ((value - min) / (max - min)) * 270 - 135;
    const text = format === 'filter' ? `${value + 1} / 5` : `${value}${unit}`;

    return `
      <div class="knob-wrap ${options.className ?? ''}">
        <div
          class="knob"
          role="slider"
          tabindex="0"
          aria-label="${label}"
          aria-valuemin="${min}"
          aria-valuemax="${max}"
          aria-valuenow="${value}"
          aria-valuetext="${text}"
          data-unit="${unit}"
          data-format="${format}"
          style="--angle:${angle}deg"
        >
          <span class="knob-pointer" aria-hidden="true"></span>
        </div>
        <span class="knob-value">${label}: ${text}</span>
      </div>
    `;
  }

  function setKnobElement(element, value, options = {}) {
    const min = options.min ?? Number(element.getAttribute('aria-valuemin'));
    const max = options.max ?? Number(element.getAttribute('aria-valuemax'));
    const unit = options.unit ?? element.dataset.unit ?? '%';
    const format = options.format ?? element.dataset.format ?? 'number';
    value = clamp(Math.round(value), min, max);

    const angle = format === 'filter'
      ? FILTER_ANGLES[value] - 90
      : ((value - min) / (max - min)) * 270 - 135;
    const text = format === 'filter' ? `${value + 1} / 5` : `${value}${unit}`;
    const label = element.getAttribute('aria-label');

    element.setAttribute('aria-valuenow', String(value));
    element.setAttribute('aria-valuetext', text);
    element.style.setProperty('--angle', `${angle}deg`);
    element.parentElement.querySelector('.knob-value').textContent = `${label}: ${text}`;
    return value;
  }

  function bindKnob(element, onChange, options = {}) {
    const min = options.min ?? Number(element.getAttribute('aria-valuemin'));
    const max = options.max ?? Number(element.getAttribute('aria-valuemax'));
    const stepSize = options.step ?? 1;

    function update(nextValue) {
      const value = setKnobElement(element, nextValue, options);
      onChange(value);
      save();
    }

    element.addEventListener('keydown', event => {
      const current = Number(element.getAttribute('aria-valuenow'));
      let next = null;

      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = current + stepSize;
      else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = current - stepSize;
      else if (event.key === 'Home') next = min;
      else if (event.key === 'End') next = max;
      else return;

      event.preventDefault();
      update(next);
    });

    element.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      element.focus();
      element.setPointerCapture(event.pointerId);
      element.classList.add('dragging');

      const startX = event.clientX;
      const startY = event.clientY;
      const startValue = Number(element.getAttribute('aria-valuenow'));

      const move = moveEvent => {
        const dx = moveEvent.clientX - startX;
        const dy = startY - moveEvent.clientY;
        const next = startValue + ((dx + dy) / 180) * (max - min);
        update(next);
      };

      const end = () => {
        element.classList.remove('dragging');
        element.removeEventListener('pointermove', move);
        element.removeEventListener('pointerup', end);
        element.removeEventListener('pointercancel', end);
      };

      element.addEventListener('pointermove', move);
      element.addEventListener('pointerup', end);
      element.addEventListener('pointercancel', end);
    });
  }

  /* =========================================================
     Голоса
     ========================================================= */

  function renderVoices() {
    $('#voices').innerHTML = state.voices.map((voice, voiceIndex) => {
      const title = `Голос 0${voiceIndex + 1}`;
      const dotButtons = FILTER_ANGLES.map((angle, filterIndex) => {
        const radians = angle * Math.PI / 180;
        const x = 50 + Math.cos(radians) * 43;
        const y = 57 - Math.sin(radians) * 39;
        return `
          <button
            type="button"
            data-filter="${filterIndex}"
            aria-label="Фильтр, положение ${filterIndex + 1} из 5"
            aria-pressed="${voice.filter === filterIndex}"
            style="--x:${x.toFixed(2)}%;--y:${y.toFixed(2)}%"
          ></button>
        `;
      }).join('');

      return `
        <section class="plate voice" data-channel="${voiceIndex}" aria-labelledby="voice-title-${voiceIndex}">
          <h2 class="tile voice-title" id="voice-title-${voiceIndex}">${title}</h2>

          <label class="volume-panel" title="Громкость ${title}">
            <span>Громкость</span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value="${voice.volume}"
              aria-label="Громкость ${title}"
              data-volume
            >
          </label>

          <button
            class="disc"
            type="button"
            data-disc
            aria-label="${title}: включить или выключить"
            aria-pressed="${voice.enabled}"
            title="Включить / выключить голос"
          >
            <span class="disc-groove" aria-hidden="true"></span>
            <span class="disc-number">0${voiceIndex + 1}</span>
          </button>

          <div class="wave-module">
            <div class="wave-buttons" role="group" aria-label="Форма волны ${title}">
              ${WAVE_NAMES.map((name, waveIndex) => `
                <button
                  type="button"
                  data-wave="${waveIndex}"
                  aria-label="${name}"
                  aria-pressed="${voice.wave === waveIndex}"
                  class="${voice.wave === waveIndex ? 'active' : ''}"
                  title="${name}"
                >
                  <svg viewBox="0 0 64 32" aria-hidden="true">
                    <path d="${WAVE_ICON_PATHS[waveIndex]}"></path>
                  </svg>
                </button>
              `).join('')}
            </div>

            <div class="wave-display">
              <svg viewBox="0 0 120 64" preserveAspectRatio="none" role="img" aria-label="Текущая форма волны: ${WAVE_NAMES[voice.wave]}">
                <path d="M0 32 H120"></path>
              </svg>
            </div>
          </div>

          <div class="envelope-module">
            <span class="tile envelope-title">Огибающая</span>
            ${['Атака', 'Спад', 'Сустейн', 'Затухание'].map((name, envelopeIndex) => `
              <div class="envelope-row">
                <label class="tile" for="env-${voiceIndex}-${envelopeIndex}">${name}</label>
                <input
                  id="env-${voiceIndex}-${envelopeIndex}"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value="${voice.envelope[envelopeIndex]}"
                  aria-label="${name}, ${title}"
                  data-envelope="${envelopeIndex}"
                >
              </div>
            `).join('')}
          </div>

          <div class="filter-module">
            <div class="filter-dots" role="group" aria-label="Пять положений фильтра ${title}">
              ${dotButtons}
            </div>
            ${knobHTML(`Фильтр ${title}`, voice.filter, {
              min: 0,
              max: 4,
              step: 1,
              unit: '',
              format: 'filter',
              className: 'filter-knob'
            })}
          </div>

          <div class="plate modulation-module">
            <div class="modulation-top">
              <span class="tile modulation-title">Модуляция</span>
              <button
                class="switch"
                type="button"
                data-mod
                aria-label="Модуляция ${title}"
                aria-pressed="${voice.mod}"
                title="Включить / выключить модуляцию"
              ></button>
            </div>

            <div class="modulation-knobs">
              ${knobHTML(`Скорость ${title}`, voice.rate, { className: 'rate-knob' })}
              ${knobHTML(`Сила ${title}`, voice.depth, { className: 'depth-knob' })}
            </div>
          </div>
        </section>
      `;
    }).join('');

    $$('.voice').forEach((root, voiceIndex) => {
      const voice = state.voices[voiceIndex];

      root.querySelector('[data-volume]').addEventListener('input', event => {
        voice.volume = Number(event.target.value);
        feedback(`Громкость 0${voiceIndex + 1}: ${voice.volume}%`);
        save();
      });

      root.querySelector('[data-disc]').addEventListener('click', event => {
        const disc = event.currentTarget;
        voice.enabled = !voice.enabled;
        disc.setAttribute('aria-pressed', String(voice.enabled));
        disc.classList.remove('snap');
        void disc.offsetWidth;
        disc.classList.add('snap');
        feedback(`Голос 0${voiceIndex + 1} ${voice.enabled ? 'включён' : 'выключен'}`);
        save();
      });

      root.querySelectorAll('[data-wave]').forEach(button => {
        button.addEventListener('click', () => {
          voice.wave = Number(button.dataset.wave);
          root.querySelectorAll('[data-wave]').forEach(waveButton => {
            const active = waveButton === button;
            waveButton.classList.toggle('active', active);
            waveButton.setAttribute('aria-pressed', String(active));
          });

          const displaySVG = root.querySelector('.wave-display svg');
          displaySVG.setAttribute('aria-label', `Текущая форма волны: ${WAVE_NAMES[voice.wave]}`);
          feedback(`Голос 0${voiceIndex + 1} · ${WAVE_NAMES[voice.wave]}`);
          save();
        });
      });

      root.querySelectorAll('[data-envelope]').forEach(input => {
        input.addEventListener('input', () => {
          const envelopeIndex = Number(input.dataset.envelope);
          voice.envelope[envelopeIndex] = Number(input.value);
          feedback(`${input.getAttribute('aria-label')}: ${input.value}%`);
          save();
        });
      });

      const filterKnob = root.querySelector('.filter-knob .knob');
      const updateFilterUI = value => {
        voice.filter = value;
        root.querySelectorAll('[data-filter]').forEach(dot => {
          dot.setAttribute('aria-pressed', String(Number(dot.dataset.filter) === value));
        });
        feedback(`Фильтр 0${voiceIndex + 1}: положение ${value + 1} из 5`);
      };

      bindKnob(filterKnob, value => {
        updateFilterUI(value);
      }, { min: 0, max: 4, step: 1, unit: '', format: 'filter' });

      root.querySelectorAll('[data-filter]').forEach(dot => {
        dot.addEventListener('click', () => {
          const value = Number(dot.dataset.filter);
          setKnobElement(filterKnob, value, { min: 0, max: 4, unit: '', format: 'filter' });
          updateFilterUI(value);
          save();
        });
      });

      const modKnobs = root.querySelectorAll('.modulation-knobs .knob');
      bindKnob(modKnobs[0], value => {
        voice.rate = value;
        feedback(`Скорость модуляции 0${voiceIndex + 1}: ${value}%`);
      });
      bindKnob(modKnobs[1], value => {
        voice.depth = value;
        feedback(`Сила модуляции 0${voiceIndex + 1}: ${value}%`);
      });

      root.querySelector('[data-mod]').addEventListener('click', event => {
        voice.mod = !voice.mod;
        event.currentTarget.setAttribute('aria-pressed', String(voice.mod));
        feedback(`Модуляция 0${voiceIndex + 1} ${voice.mod ? 'включена' : 'выключена'}`);
        save();
      });
    });
  }

  /* =========================================================
     Нотный секвенсор
     ========================================================= */

  function renderPiano() {
    const piano = $('#piano');
    const matrix = currentMatrix();

    piano.innerHTML = PITCHES.map((pitch, row) => `
      <span class="note-label">${pitch}</span>
      ${Array.from({ length: 16 }, (_, column) => {
        const outside = column >= state.length;
        const current = playing && column === step;
        return `
          <button
            type="button"
            class="note ${outside ? 'outside' : ''} ${current ? 'current' : ''}"
            data-row="${row}"
            data-column="${column}"
            aria-label="${pitch}, шаг ${column + 1}"
            aria-pressed="${matrix[row][column]}"
            tabindex="${row === 0 && column === 0 ? 0 : -1}"
          ></button>
        `;
      }).join('')}
    `).join('');

    function setCell(button, value, painted = false) {
      const row = Number(button.dataset.row);
      const column = Number(button.dataset.column);
      matrix[row][column] = value;
      button.setAttribute('aria-pressed', String(value));
      if (painted) button.dataset.justPainted = 'true';
      feedback(`${PITCHES[row]} · шаг ${column + 1} · ${value ? 'добавлена' : 'убрана'}`);
      save();
    }

    piano.querySelectorAll('.note').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.justPainted) {
          delete button.dataset.justPainted;
          return;
        }
        const row = Number(button.dataset.row);
        const column = Number(button.dataset.column);
        setCell(button, !matrix[row][column]);
      });

      button.addEventListener('keydown', event => {
        let row = Number(button.dataset.row);
        let column = Number(button.dataset.column);

        if (event.key === 'ArrowRight') column = Math.min(15, column + 1);
        else if (event.key === 'ArrowLeft') column = Math.max(0, column - 1);
        else if (event.key === 'ArrowDown') row = Math.min(7, row + 1);
        else if (event.key === 'ArrowUp') row = Math.max(0, row - 1);
        else return;

        event.preventDefault();
        button.tabIndex = -1;
        const next = piano.querySelector(`[data-row="${row}"][data-column="${column}"]`);
        next.tabIndex = 0;
        next.focus();
      });
    });

    piano.addEventListener('pointerdown', event => {
      const button = event.target.closest('.note');
      if (!button || event.button !== 0) return;
      event.preventDefault();
      button.focus();
      const row = Number(button.dataset.row);
      const column = Number(button.dataset.column);
      paintValue = !matrix[row][column];
      lastPaintedButton = button;
      setCell(button, paintValue, true);
    });

    piano.addEventListener('pointermove', event => {
      if (paintValue === null) return;
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const button = element && element.closest ? element.closest('.note') : null;
      if (!button || button === lastPaintedButton) return;
      lastPaintedButton = button;
      setCell(button, paintValue, true);
    });

    const stopPainting = () => {
      paintValue = null;
      lastPaintedButton = null;
    };

    piano.addEventListener('pointerup', stopPainting);
    piano.addEventListener('pointercancel', stopPainting);
    piano.addEventListener('pointerleave', event => {
      if (!event.buttons) stopPainting();
    });
    window.addEventListener('pointerup', stopPainting, { passive: true });
  }

  /* =========================================================
     Ритм и эффекты
     ========================================================= */

  function renderDrums() {
    const drums = $('#drums');

    drums.innerHTML = ['Бочка', 'Малый', 'Хэт'].map((name, row) => `
      <span class="tile drum-label">${name}</span>
      ${state.drums[row].map((value, column) => `
        <button
          type="button"
          class="tile drum-step ${playing && column === step % 8 ? 'current' : ''}"
          data-drum="${row}"
          data-step="${column}"
          aria-label="${name}, шаг ${column + 1}"
          aria-pressed="${value}"
        ></button>
      `).join('')}
    `).join('') + `
      <span class="tile drum-label">Скетч</span>
      ${[0, 1, 2].map(index => `
        <button
          type="button"
          class="tile drum-step sketch-select ${state.sketch === index ? 'active' : ''}"
          data-sketch="${index}"
          aria-label="Ритмический скетч ${index + 1}"
          aria-pressed="${state.sketch === index}"
        >${index + 1}</button>
      `).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(5)}
    `;

    drums.querySelectorAll('[data-drum]').forEach(button => {
      button.addEventListener('click', () => {
        const row = Number(button.dataset.drum);
        const column = Number(button.dataset.step);
        state.drums[row][column] = !state.drums[row][column];
        button.setAttribute('aria-pressed', String(state.drums[row][column]));
        feedback(`${button.getAttribute('aria-label')} · ${state.drums[row][column] ? 'включён' : 'выключен'}`);
        save();
      });
    });

    drums.querySelectorAll('[data-sketch]').forEach(button => {
      button.addEventListener('click', () => {
        state.sketch = Number(button.dataset.sketch);
        state.drums = clone(DRUM_PRESETS[state.sketch]);
        renderDrums();
        updateStepUI();
        feedback(`Скетч ${state.sketch + 1} · заготовка ритма`);
        save();
      });
    });
  }

  function renderControls() {
    $('#sequence-knobs').innerHTML = `
      ${knobHTML('Длина', state.length, {
        min: 1,
        max: 16,
        step: 1,
        unit: ' шагов',
        className: 'length-knob'
      })}
      ${knobHTML('Свинг', state.swing, {
        min: 0,
        max: 60,
        step: 1,
        unit: '%',
        className: 'swing-knob'
      })}
    `;

    const lengthKnob = $('#sequence-knobs .length-knob .knob');
    const swingKnob = $('#sequence-knobs .swing-knob .knob');

    bindKnob(lengthKnob, value => {
      state.length = value;
      if (step >= value) step = 0;
      renderPiano();
      updateStepUI();
      feedback(`Длина последовательности: ${value} шагов`);
    }, { min: 1, max: 16, step: 1, unit: ' шагов' });

    bindKnob(swingKnob, value => {
      state.swing = value;
      feedback(`Свинг: ${value}%`);
      if (playing) scheduleTick();
    }, { min: 0, max: 60, step: 1, unit: '%' });

    $('#effects').innerHTML = ['Эхо', 'Объём', 'Искажение', 'Плавность'].map((label, index) => `
      <div class="effect">
        ${knobHTML(label, state.effects[index])}
        <span class="tile knob-label">${label}</span>
      </div>
    `).join('');

    $('#effects').querySelectorAll('.knob').forEach((knob, index) => {
      bindKnob(knob, value => {
        state.effects[index] = value;
        feedback(`${knob.getAttribute('aria-label')}: ${value}%`);
      });
    });
  }

  /* =========================================================
     Визуальный транспорт
     ========================================================= */

  function updateStepUI() {
    $('#step-status').textContent = `Шаг ${String(step + 1).padStart(2, '0')} / ${state.length}`;

    $$('#piano .note').forEach(button => {
      button.classList.toggle('current', playing && Number(button.dataset.column) === step);
    });

    $$('.drum-step[data-step]').forEach(button => {
      button.classList.toggle('current', playing && Number(button.dataset.step) === step % 8);
    });
  }

  function scheduleTick() {
    clearTimeout(timerId);
    if (!playing) return;

    const baseDelay = 60000 / state.bpm / 4;
    const swingFactor = 1 + (step % 2 === 0 ? 1 : -1) * (state.swing / 100);
    const delay = baseDelay * clamp(swingFactor, .4, 1.6);

    timerId = setTimeout(() => {
      step = (step + 1) % state.length;
      updateStepUI();
      scheduleTick();
    }, delay);
  }

  function setPlaying(value) {
    if (playing === value) return;
    playing = value;
    clearTimeout(timerId);
    timerId = null;

    $('.board').classList.toggle('is-playing', playing);
    $('#play').classList.toggle('active', playing);
    $('#play').setAttribute('aria-pressed', String(playing));
    $('#play').setAttribute('aria-label', playing ? 'Пауза' : 'Запустить визуальное воспроизведение');
    $('#play').innerHTML = playing
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 4 14 8-14 8V4Z"/></svg>';

    updateStepUI();
    if (playing) scheduleTick();
    feedback(playing ? 'Идёт визуальное воспроизведение' : 'Пауза');
  }

  function stopAndRewind() {
    setPlaying(false);
    step = 0;
    updateStepUI();
    feedback('Стоп · в начало');
  }

  /* =========================================================
     Анимация волны — единый requestAnimationFrame
     ========================================================= */

  function envelopeLevel(voice, seconds) {
    const attack = .06 + (voice.envelope[0] / 100) * .42;
    const decay = .06 + (voice.envelope[1] / 100) * .32;
    const sustainTime = .24;
    const release = .06 + (voice.envelope[3] / 100) * .55;
    const sustain = voice.envelope[2] / 100;
    const total = attack + decay + sustainTime + release;
    const time = seconds % total;

    if (time < attack) return time / attack;
    if (time < attack + decay) {
      const position = (time - attack) / decay;
      return 1 - position * (1 - sustain);
    }
    if (time < attack + decay + sustainTime) return sustain;

    const position = (time - attack - decay - sustainTime) / release;
    return sustain * (1 - position);
  }

  function waveformValue(type, phase) {
    if (type === 0) return Math.sin(phase * Math.PI * 2);
    if (type === 1) return 1 - 4 * Math.abs(phase - .5);
    if (type === 2) return phase * 2 - 1;
    return phase < .5 ? 1 : -1;
  }

  function drawWaves(time) {
    lastFrameTime = time;
    $$('.voice').forEach(root => {
      const voiceIndex = Number(root.dataset.channel);
      const voice = state.voices[voiceIndex];
      const path = root.querySelector('.wave-display path');
      if (!path) return;

      const seconds = reducedMotion.matches ? 0 : time / 1000;
      const level = envelopeLevel(voice, seconds);
      const amplitude = 5 + (voice.volume / 100) * 22 * Math.max(.08, level);
      const cycles = 1.1 + voice.filter * .28 + voice.envelope[0] / 120;
      const phaseSpeed = .42 + voice.envelope[1] / 120 + (voice.mod ? voice.rate / 34 : 0);
      const modulation = voice.mod
        ? (voice.depth / 100) * Math.sin(seconds * (1.2 + voice.rate / 18))
        : 0;

      let d = '';
      for (let x = 0; x <= 120; x += 2) {
        let phase = (x / 120) * cycles - seconds * phaseSpeed;
        phase = ((phase % 1) + 1) % 1;

        let y = waveformValue(voice.wave, phase);
        y *= 1 + modulation * .22;
        y = clamp(y, -1, 1);

        const py = clamp(32 - y * amplitude, 6, 58);
        d += `${x === 0 ? 'M' : 'L'}${x} ${py.toFixed(2)} `;
      }

      path.setAttribute('d', d.trim());
      path.style.strokeWidth = String(2 + voice.filter * .35);
      path.style.opacity = voice.enabled ? String(.55 + voice.filter * .08) : '.35';
    });
  }

  function animationLoop(time) {
    drawWaves(time);
    requestAnimationFrame(animationLoop);
  }

  /* =========================================================
     Щелчок детали через Tone.js
     ========================================================= */

  const TONE_URL = 'https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.js';
  let toneScriptPromise = null;
  let clickSynth = null;
  let clickFilter = null;

  function loadToneScript() {
    if (window.Tone) return Promise.resolve();

    if (!toneScriptPromise) {
      toneScriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = TONE_URL;
        script.async = true;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    return toneScriptPromise;
  }

  async function prepareClickSynth() {
    await loadToneScript();

    if (!window.Tone) return false;
    await Tone.start();

    if (!clickSynth) {
      clickFilter = new Tone.Filter({
        type: 'bandpass',
        frequency: 1900,
        Q: 1.4
      }).toDestination();

      clickSynth = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: {
          attack: .001,
          decay: .034,
          sustain: 0,
          release: .004
        }
      }).connect(clickFilter);
    }

    return true;
  }

  async function playBrickClick() {
    try {
      if (await prepareClickSynth()) {
        clickSynth.triggerAttackRelease('32n', Tone.now(), .72);
      }
    } catch (_) {
      /* Звук не должен прерывать интерфейс. */
    }
  }

  // Предзагружаем Tone.js по первому нажатию, но не создаём аудиоконтекст до жеста.
  document.addEventListener('pointerdown', event => {
    if (event.target.closest('button')) void loadToneScript().catch(() => {});
  }, true);

  document.addEventListener('keydown', event => {
    if (event.target.closest('button')) void loadToneScript().catch(() => {});
  }, true);

  // Один обработчик на все кнопки: мышь, касание и клавиатура.
  document.addEventListener('click', event => {
    if (event.target.closest('button')) void playBrickClick();
  }, true);

  /* =========================================================
     Общий рендер и события
     ========================================================= */

  function updateSelectionButtons() {
    $$('[data-voice]').forEach(button => {
      const active = Number(button.dataset.voice) === state.editVoice;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    $$('[data-pattern]').forEach(button => {
      const active = Number(button.dataset.pattern) === state.pattern;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function renderAll() {
    $('#track-name').value = state.trackName;
    $('#bpm').value = state.bpm;
    renderVoices();
    renderPiano();
    renderDrums();
    renderControls();
    updateSelectionButtons();
    updateStepUI();
    drawWaves(performance.now());
  }

  $('#play').addEventListener('click', () => setPlaying(!playing));
  $('#stop').addEventListener('click', stopAndRewind);

  $('#rewind').addEventListener('click', () => {
    step = 0;
    updateStepUI();
    if (playing) scheduleTick();
    feedback('В начало');
  });

  $('#reset').addEventListener('click', () => {
    if (!window.confirm('Сбросить текущий скетч и все настройки к исходному состоянию?')) return;
    setPlaying(false);
    state = defaultState();
    step = 0;
    renderAll();
    save();
    feedback('Настройки сброшены');
  });

  $('#track-name').addEventListener('input', event => {
    state.trackName = event.target.value.slice(0, 48);
    save();
  });

  $('#bpm').addEventListener('input', event => {
    const value = Number(event.target.value);
    if (!Number.isFinite(value)) return;
    state.bpm = Math.round(clamp(value, 40, 240));
    feedback(`Темп: ${state.bpm} BPM`);
    if (playing) scheduleTick();
    save();
  });

  $('#bpm').addEventListener('change', event => {
    const value = Math.round(numberOr(event.target.value, 120));
    state.bpm = clamp(value, 40, 240);
    event.target.value = state.bpm;
    if (playing) scheduleTick();
    save();
  });

  $$('[data-voice]').forEach(button => {
    button.addEventListener('click', () => {
      state.editVoice = Number(button.dataset.voice);
      renderPiano();
      updateSelectionButtons();
      feedback(`Редактируются ноты голоса 0${state.editVoice + 1}`);
      save();
    });
  });

  $$('[data-pattern]').forEach(button => {
    button.addEventListener('click', () => {
      state.pattern = Number(button.dataset.pattern);
      renderPiano();
      updateSelectionButtons();
      feedback(`Паттерн ${button.textContent.trim()}`);
      save();
    });
  });

  const guide = $('#guide');
  $('#help').addEventListener('click', () => guide.showModal());
  $('#close-guide').addEventListener('click', () => guide.close());
  $('#guide-start').addEventListener('click', () => guide.close());

  guide.addEventListener('click', event => {
    if (event.target !== guide) return;
    const box = guide.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (outside) guide.close();
  });

  document.addEventListener('keydown', event => {
    if (guide.open) return;

    const interactive = event.target.closest(
      'input, textarea, select, button, [role="slider"], [contenteditable="true"]'
    );
    if (interactive) return;

    if (event.code === 'Space') {
      event.preventDefault();
      setPlaying(!playing);
    } else if (event.key === 'Escape') {
      stopAndRewind();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) setPlaying(false);
  });

  renderAll();

  if (reducedMotion.matches) {
    drawWaves(0);
  } else {
    requestAnimationFrame(animationLoop);
  }
})();
