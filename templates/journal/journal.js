;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s),
    all = (s) => Array.from(document.querySelectorAll(s))
  const input = $('#query'),
    cards = all('.entry'),
    order = $('#order'),
    dialog = $('#reader'),
    post = $('[data-article]')
  const key = 'siam-field-notes-v1',
    memory = new Map()
  let transient = false,
    timer
  function read(k) {
    try {
      const value = JSON.parse(localStorage.getItem(k) || '[]')
      if (!transient && Array.isArray(value)) return value
    } catch {
      transient = true
    }
    return memory.get(k) || []
  }
  function write(k, data) {
    memory.set(k, data)
    try {
      localStorage.setItem(k, JSON.stringify(data))
    } catch {
      transient = true
    }
  }
  let saved = new Set(read(key))
  function toast(msg) {
    const t = $('#notice') || $('#toast')
    clearTimeout(timer)
    t.textContent = msg
    timer = setTimeout(() => (t.textContent = ''), 2300)
  }
  function updateSaves() {
    all('[data-save]').forEach((b) => {
      const on = saved.has(b.dataset.save)
      b.setAttribute('aria-pressed', String(on))
      b.title = on ? 'Remove bookmark' : 'Save article'
      b.setAttribute(
        'aria-label',
        b.title + ' – ' + (b.closest('.entry')?.querySelector('h3')?.textContent || $('h1').textContent),
      )
      if (b.querySelector('span')) b.querySelector('span').textContent = on ? 'Saved' : 'Save article'
    })
    if (input) {
      $('.saved-count').textContent = cards.filter((c) => saved.has(c.dataset.id)).length
      $('.storage').hidden = !transient
    }
  }
  function toggle(id) {
    if (saved.has(id)) saved.delete(id)
    else saved.add(id)
    write(key, [...saved])
    updateSaves()
    if (input) refresh()
    toast(saved.has(id) ? (transient ? 'Saved for this tab' : 'Saved in this browser') : 'Bookmark removed')
  }
  document.addEventListener('click', (e) => {
    const save = e.target.closest('[data-save]')
    if (save) {
      toggle(save.dataset.save)
      if (save.closest('.entry[hidden]')) $('.filters [aria-pressed=true]').focus({ preventScroll: true })
    }
  })
  function sync() {
    saved = new Set(read(key))
    updateSaves()
    if (input) refresh()
  }
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === key) sync()
  })
  window.addEventListener('pageshow', sync)
  const normalize = (s) =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
      .trim()
  const corpus = cards.map((c) =>
    normalize(
      c.textContent +
        ' ' +
        c.dataset.topic +
        ' ' +
        c.dataset.keywords +
        (c.dataset.topic.includes('ai-search') ? ' AEO GEO' : ''),
    ),
  )
  let topic = 'all'
  function refresh() {
    const q = input.value.trim(),
      tokens = normalize(q).split(' ').filter(Boolean)
    let n = 0
    cards.forEach((card, i) => {
      const match =
        topic === 'all' ||
        (topic === 'saved'
          ? saved.has(card.dataset.id)
          : card.dataset.topic.split(' ').includes(topic.slice(4)))
      card.hidden = !match || !tokens.every((t) => corpus[i].includes(t))
      if (!card.hidden) n++
    })
    $('#result-count').textContent = String(n).padStart(2, '0') + (n === 1 ? ' note' : ' notes')
    all('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === topic)))
    $('.empty').hidden = !!n
    const blank = topic === 'saved' && !q
    $('.empty h3').textContent = blank ? 'Your reading list is empty.' : 'No matching notes.'
    $('.empty p').textContent = blank
      ? 'Use the bookmark on a note to keep it in this browser.'
      : 'Try a different topic or clear the search.'
    $('#term').hidden = !q
    $('#term span').textContent = 'Results for “' + q + '”'
  }
  function reorder() {
    const sorted = cards.slice()
    const sort = {
      new: (a, b) => b.dataset.date - a.dataset.date,
      old: (a, b) => a.dataset.date - b.dataset.date,
      short: (a, b) => a.dataset.minutes - b.dataset.minutes,
      title: (a, b) =>
        a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent, 'en'),
    }[order.value]
    if (typeof sort === 'function') sorted.sort(sort)
    $('.catalog').append(...sorted)
    refresh()
  }
  function remember(push) {
    const u = new URL(location.href)
    u.searchParams.delete('tag')
    u.searchParams.delete('saved')
    if (topic === 'saved') u.searchParams.set('saved', '1')
    if (topic.startsWith('tag-')) u.searchParams.set('tag', topic.slice(4))
    if (order.value !== 'default') u.searchParams.set('sort', order.value)
    else u.searchParams.delete('sort')
    if (push) u.hash = 'library'
    history[push ? 'pushState' : 'replaceState'](null, '', u)
  }
  function restore() {
    const params = new URL(location.href).searchParams,
      t = params.has('saved') ? 'saved' : 'tag-' + params.get('tag')
    topic = all('.filters button').some((b) => b.dataset.show === t) ? t : 'all'
    order.value = params.get('sort') || 'default'
    if (!order.value) order.value = 'default'
    reorder()
  }
  function jump() {
    $('#library').scrollIntoView({ block: 'start' })
    $('.filters [aria-pressed=true]').focus({ preventScroll: true })
  }
  if (input) {
    restore()
    window.addEventListener('popstate', restore)
    order.onchange = () => {
      reorder()
      remember(false)
    }
    all('[data-show]').forEach(
      (b) =>
        (b.onclick = () => {
          topic = b.dataset.show
          if (topic === 'all' || topic === 'saved') input.value = ''
          refresh()
          remember(true)
          if (!b.closest('.filters')) jump()
        }),
    )
    $('.lead .slink').onclick = (e) => {
      e.preventDefault()
      topic = 'all'
      input.value = ''
      refresh()
      remember(true)
      jump()
    }
    input.oninput = () => {
      topic = 'all'
      refresh()
      remember(false)
    }
    $('.finder').onsubmit = (e) => {
      e.preventDefault()
      refresh()
      remember(true)
      jump()
    }
    $('#clear-query').onclick = () => {
      input.value = ''
      refresh()
      jump()
    }
    const slides = all('.slide'),
      cover = $('.cover')
    let index = 0,
      touch
    function rotate(step) {
      index = (index + step + slides.length) % slides.length
      slides.forEach((el, i) => (el.hidden = i !== index))
      $('#position').textContent =
        String(index + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0')
    }
    if (slides.length > 1) {
      all('[data-step]').forEach((b) => (b.onclick = () => rotate(Number(b.dataset.step))))
      cover.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return
        e.preventDefault()
        rotate(e.key === 'ArrowRight' ? 1 : -1)
        if (e.target.closest('.slide')) slides[index].querySelector('a').focus({ preventScroll: true })
      })
      cover.addEventListener('touchstart', (e) => (touch = e.touches[0]), { passive: true })
      cover.addEventListener(
        'touchend',
        (e) => {
          if (!touch) return
          const x = e.changedTouches[0].clientX - touch.clientX,
            y = e.changedTouches[0].clientY - touch.clientY
          if (Math.abs(x) > 50 && Math.abs(x) > 1.5 * Math.abs(y)) rotate(x < 0 ? 1 : -1)
          touch = null
        },
        { passive: true },
      )
    }
    const progress = () =>
      ($('#progress').style.width =
        100 * Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) + '%')
    window.addEventListener('scroll', progress, { passive: true })
    progress()
  }
  if (post) {
    $('#save').hidden = false
    const boxes = all('.check input'),
      checkKey = 'siam-checks-v1:' + post.dataset.article
    if (boxes.length) {
      const count = () => {
        const done = boxes.filter((b) => b.checked).map((b) => b.parentElement.textContent)
        $('.check output').textContent = done.length + ' of ' + boxes.length + ' complete'
        $('#reset').disabled = !done.length
        return done
      }
      const checks = () => {
        const done = read(checkKey)
        boxes.forEach((b) => (b.checked = done.includes(b.parentElement.textContent)))
        count()
      }
      checks()
      $('.check-tools').hidden = false
      $('.check').onchange = () => {
        write(checkKey, count())
        if (transient) toast('Checklist kept for this tab')
      }
      $('#reset').onclick = () => {
        boxes.forEach((b) => (b.checked = false))
        write(checkKey, count())
        boxes[0].focus()
      }
      window.addEventListener('storage', (e) => {
        if (e.key === checkKey) checks()
      })
    }
    $('#copy').hidden = false
    $('#copy').onclick = async () => {
      const url = $('link[rel=canonical]').href
      try {
        await navigator.clipboard.writeText(url)
        toast('Article link copied')
      } catch {
        window.prompt('Copy this article link', url)
      }
    }
    const choices = all('.reading-tabs button'),
      others = all('.cards article')
    if (choices.length) {
      $('.reading-tabs').hidden = false
      choices.forEach(
        (b) =>
          (b.onclick = () => {
            const ids = b.dataset.picks.split(' ')
            const minis = ids.map((k) => {
              const art = others.find((x) => x.dataset.id === k)
              const link = document.createElement('a'),
                span = document.createElement('span'),
                title = document.createElement('strong'),
                mins = document.createElement('small')
              link.href = art.querySelector('a').href
              link.className = 'mini'
              link.dataset.note = k
              title.textContent = art.querySelector('h3').textContent
              mins.textContent = art.querySelector('.details span').textContent
              span.append(title, mins)
              link.append(art.querySelector('img').cloneNode(), span)
              return link
            })
            $('.recommendations').replaceChildren(...minis)
            let n = 0
            others.forEach((a) => (a.hidden = ids.includes(a.dataset.id) || ++n > 3))
            choices.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
          }),
      )
    }
    const narrow = matchMedia('(max-width:900px)'),
      toc = $('.jump details')
    const adapt = () => (toc.open = !narrow.matches)
    adapt()
    narrow.addEventListener('change', adapt)
    const links = all('.line a'),
      sections = links.map((l) => document.getElementById(l.hash.slice(1)))
    links.forEach(
      (l) =>
        (l.onclick = () => {
          if (narrow.matches) toc.open = false
        }),
    )
    const progress = $('#progress'),
      end = $('#checklist') || $('.copy'),
      rail = $('.rail')
    let scheduled = false
    function draw() {
      scheduled = false
      let here = 0
      sections.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < innerHeight * 0.28 + 55) here = i
      })
      links.forEach((l, i) => {
        if (i === here) l.setAttribute('aria-current', 'location')
        else l.removeAttribute('aria-current')
      })
      const total = Math.max(1, scrollY + end.getBoundingClientRect().bottom - innerHeight)
      progress.style.width = Math.min(100, Math.max(0, (100 * scrollY) / total)) + '%'
      $('#backTop').classList.toggle('visible', scrollY > 600)
    }
    function schedule() {
      if (!scheduled) {
        scheduled = true
        requestAnimationFrame(draw)
      }
    }
    function pin() {
      rail.classList.toggle('unpinned', rail.offsetHeight > innerHeight - 112)
      schedule()
    }
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', pin)
    if ('ResizeObserver' in window) new ResizeObserver(pin).observe(rail)
    pin()
  }
  if (dialog && dialog.showModal) {
    let controller
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close()
    }
    dialog.onclose = () => controller?.abort()
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.peek,a.mini')
      if (!btn || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const path = btn.dataset.preview || btn.getAttribute('href')
      const url = new URL(path, location.href)
      if (url.origin !== location.origin) return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      dialog.innerHTML =
        '<div class="quickbar"><button class="dismiss" type="button">← Back</button><a>Full article ↗</a><button class="print">Print</button></div><div class="quickbody">Opening article…</div>'
      $('.quickbar a').href = url.href
      $('.quickbar .dismiss').onclick = () => dialog.close()
      $('.quickbar .print').onclick = () => window.print()
      dialog.showModal()
      dialog.scrollTop = 0
      try {
        const r = await fetch(url, { signal })
        if (!r.ok) throw Error()
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html'),
          title = doc.querySelector('.front h1')
        if (!title || signal.aborted) throw Error()
        const h = document.createElement('h2')
        h.textContent = title.textContent
        const body = $('.quickbody')
        body.replaceChildren(h, doc.querySelector('.by .details'))
        for (const el of doc.querySelectorAll('.copy>.answer, .copy>.chapter')) {
          el.removeAttribute('id')
          el.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'))
          body.append(el)
        }
        const save = doc.querySelector('#save')
        save.removeAttribute('id')
        save.hidden = false
        $('.quickbar').append(save)
        updateSaves()
      } catch {
        if (!signal.aborted) $('.quickbody').textContent = 'Use Full article to read this note.'
      }
    })
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        e.target.classList.toggle('out-of-view', !e.isIntersecting)
        if (e.isIntersecting) e.target.classList.add('arrived')
      }),
    )
    all('#start,.entry,.reveal,#talk,.chapter,.paths article').forEach((el) => observer.observe(el))
  }
  document.documentElement.classList.add('enhanced')
  updateSaves()
})()
