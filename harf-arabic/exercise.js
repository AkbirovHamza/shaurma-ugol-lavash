(() => {
  'use strict';
  let instance = 0;
  const make = (tag, cls, content) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const button = (cls, text, click) => {
    const node = make('button', cls, text);
    node.type = 'button'; node.addEventListener('click', click);
    return node;
  };
  const shuffle = values => {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; --i) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  function mount(container) {
    const {letters, words} = window.ARABIC_DATA;
    const letterMap = new Map(letters.map(letter => [letter.letter, letter]));
    const targetsFor = word => Array.from(new Set(word.letters)).filter(ch => letterMap.has(ch));
    const uid = 'harf-find-' + (++instance);
    const root = make('article', 'harf-find');
    const label = make('p', 'harf-find__label', 'Практика чтения');
    const title = make('h2', 'harf-find__title', 'Найди букву в слове');
    const stage = make('div', 'harf-find__stage');
    root.append(label, title, stage);
    container.replaceChildren(root);
    let deck, i, correctCount;
    const begin = (focus = false) => {
      // Work only with the methodical's established vocabulary and alphabet.
      // Prefer a new target for each word when possible within this run.
      const seen = new Set();
      deck = shuffle(words).map(word => {
        const choices = targetsFor(word);
        const unused = choices.filter(ch => !seen.has(ch));
        const pool = unused.length ? unused : choices;
        const target = pool[Math.floor(Math.random() * pool.length)];
        seen.add(target);
        return {word, choices, target};
      });
      i = 0; correctCount = 0; render(focus);
    };
    function render(focus) {
      stage.replaceChildren();
      if (i === deck.length) {
        const summary = make('h3', 'harf-find__question', 'Все слова пройдены');
        summary.tabIndex = -1;
        const result = make('p', 'harf-find__score', 'С первого раза: ' + correctCount + ' из ' + deck.length + '.');
        stage.append(summary, result, button('harf-find__next', 'Пройти ещё раз', () => begin(true)));
        summary.focus({preventScroll:true});
        return;
      }
      const {word, choices, target} = deck[i];
      const wordLine = make('div', 'harf-find__specimen');
      const counter = make('p', 'harf-find__count', 'Слово ' + (i + 1) + ' из ' + deck.length);
      const specimen = make('bdi', 'harf-find__word ar', word.word);
      specimen.dir = 'rtl'; specimen.lang = 'ar';
      wordLine.append(counter, specimen, make('span', 'harf-find__meaning', word.translation));
      const prompt = make('h3', 'harf-find__question', 'Где буква «' + letterMap.get(target).name + '»?');
      prompt.id = uid + '-prompt'; prompt.tabIndex = -1;
      const help = make('p', 'harf-find__help', 'Выбери её отдельную форму. Буквы идут справа налево.');
      const group = make('div', 'harf-find__choices');
      group.dir = 'rtl'; group.setAttribute('role','group'); group.setAttribute('aria-labelledby',prompt.id);
      const status = make('p', 'harf-find__feedback'); status.setAttribute('role','status');
      const actions = make('div', 'harf-find__actions');
      const next = button('harf-find__next', i + 1 === deck.length ? 'Показать результат' : 'Другое слово', () => { ++i; render(true); });
      next.hidden = true;
      actions.append(status, next);
      let attempted = false, solved = false;
      for (const ch of choices) {
        const choice = button('harf-find__choice ar', ch, () => {
          if (solved || choice.getAttribute('aria-disabled') === 'true') return;
          const correct = ch === target;
          if (!attempted) {
            attempted = true;
            if (correct) ++correctCount;
            window.dispatchEvent(new CustomEvent('harf:answer', {detail:{letter:letterMap.get(target).id, correct, source:'exercise'}}));
          }
          choice.setAttribute('aria-disabled','true');
          if (!correct) {
            choice.dataset.state = 'wrong';
            status.textContent = 'Это «' + letterMap.get(ch).name + '». Попробуй ещё раз.';
            return;
          }
          solved = true; choice.dataset.state = 'correct';
          Array.from(group.children).forEach(b => b.setAttribute('aria-disabled','true'));
          const positions = word.letters.flatMap((c,j) => c === target ? [j+1] : []);
          status.textContent = 'Верно! «' + letterMap.get(target).name + '»: ' +
            (positions.length === 1 ? 'позиция ' : 'позиции ') + positions.join(' и ') + ', если считать справа.';
          next.hidden = false;
        });
        choice.lang = 'ar'; choice.dir = 'rtl'; group.append(choice);
      }
      stage.append(wordLine, prompt, help, group, actions);
      if (focus) prompt.focus({preventScroll:true});
    }
    begin();
  }
  window.HARF_EXERCISE = Object.freeze({mount});
})();
