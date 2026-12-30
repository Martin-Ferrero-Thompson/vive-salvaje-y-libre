// Practice threads live only in this page, separate from the article and draft APIs.
const examples = {
  'vivir-en-azul': {
    comments: [
      { name: 'Leire', status: 'awaiting', text: 'Hoy he dejado el móvil en casa para ir a pasear. ¡Hacía tiempo que no escuchaba tantos pájaros!' },
      { name: 'Pablo', status: 'awaiting', text: 'Visita mi tienda y consigue un descuento con el código PROMO.' },
      {
        name: 'Ane', status: 'visible',
        text: 'Me quedo con la idea de hacer las cosas con más calma. Hoy he salido a pasear sin mirar el reloj.',
        replies: ['¡Gracias por compartirlo, Ane! ¿Qué has descubierto en ese paseo?'],
      },
    ],
    messages: [
      { name: 'Nerea', email: 'nerea@example.com', text: 'Me ha hecho pensar lo que escribes sobre vivir en comunidad. ¿Cómo podría empezar a conocer gente después de una mudanza?' },
    ],
  },
  cambiar: {
    comments: [
      { name: 'Iñaki', status: 'awaiting', text: 'A mí me ayudó cambiar una sola cosa cada semana. ¿Qué primer paso daríais hoy?' },
    ],
    messages: [
      { name: 'Clara', email: 'clara@example.com', text: 'Me cuesta soltar algunas costumbres. ¿Podríamos trabajar esto en una sesión individual?' },
    ],
  },
}

function element(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

function pending(thread) {
  const comments = thread.comments.filter((item) => item.status === 'awaiting').length
  const messages = thread.messages.filter((item) => !item.replies?.length).length
  return { comments, messages, total: comments + messages }
}

export const practiceSlugs = Object.keys(examples)

export function createResponses(t, selectPost, onSectionChange) {
  const threads = structuredClone(examples)
  const inbox = document.getElementById('inbox')
  const sections = document.getElementById('sections')
  const panel = document.getElementById('responses')
  const title = document.getElementById('response-title')
  const conversations = document.getElementById('conversations')
  const feedback = document.getElementById('feedback')
  const restart = document.getElementById('restart')
  let posts = []
  let current
  let section = 'edit'

  function renderInbox() {
    inbox.replaceChildren()
    for (const post of posts) {
      if (!Object.hasOwn(threads, post.slug)) continue
      const count = pending(threads[post.slug])
      const button = element('button', post.title)
      button.type = 'button'
      button.append(element('span', String(count.total)))
      if (current === post && section !== 'edit') button.setAttribute('aria-current', 'true')
      button.addEventListener('click', () => {
        selectPost(post.slug, count.comments || !count.messages ? 'comments' : 'messages')
      })
      inbox.append(button)
    }
  }

  function record(item, status) {
    render()
    feedback.textContent = item.name + ' · ' + t(status)
    feedback.focus()
  }

  function conversation(item, privateMessage) {
    const card = element('article', '')
    const state = privateMessage ? (item.replies?.length ? 'answered' : 'unanswered') : item.status
    const heading = element('h3', item.name)
    heading.append(element('span', t(state)))
    card.append(heading)
    if (privateMessage) card.append(element('small', item.email))
    card.append(element('p', item.text))
    for (const reply of item.replies ?? []) {
      const line = element('blockquote', reply)
      line.prepend(element('strong', 'Edurne · '))
      card.append(line)
    }

    if (!privateMessage) {
      const actions = element('div', '')
      actions.className = 'decisions'
      function decision(label, status) {
        const button = element('button', t(label))
        button.type = 'button'
        if (status === 'visible') button.className = 'primary'
        button.addEventListener('click', () => {
          item.status = status
          record(item, status)
        })
        actions.append(button)
      }
      if (state !== 'visible') decision(state === 'hiddenComment' ? 'restore' : 'approve', 'visible')
      if (state !== 'hiddenComment') decision('hide', 'hiddenComment')
      card.append(actions)
      if (state !== 'visible') return card
    }

    const form = element('form', '')
    form.autocomplete = 'off'
    const label = element('label', t(privateMessage ? 'messageReply' : 'commentReply') + ' · ' + item.name)
    const field = element('textarea', '')
    field.rows = 2
    field.maxLength = 1000
    field.required = true
    field.value = item.draft ?? ''
    const send = element('button', t(privateMessage ? 'replyPrivate' : 'replyPublic'))
    send.type = 'submit'
    send.className = 'primary'
    send.disabled = !field.value.trim()
    field.addEventListener('input', () => {
      item.draft = field.value
      send.disabled = !field.value.trim()
    })
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const reply = field.value.trim()
      if (!reply) return
      item.replies ??= []
      item.replies.push(reply)
      item.draft = ''
      record(item, 'simulated')
    })
    label.append(field)
    form.append(label, send)
    card.append(form)
    return card
  }

  function render() {
    renderInbox()
    feedback.textContent = ''
    sections.hidden = !current
    const thread = threads[current?.slug]
    const counts = thread ? pending(thread) : { comments: 0, messages: 0 }
    for (const button of sections.querySelectorAll('button')) {
      const key = button.dataset.section
      button.setAttribute('aria-pressed', String(section === key))
      if (key !== 'edit') {
        const badge = button.querySelector('span:last-child')
        badge.textContent = counts[key] ? t('pending') + ' · ' + counts[key] : ''
      }
    }
    panel.hidden = section === 'edit'
    if (panel.hidden) {
      title.textContent = ''
      conversations.replaceChildren()
      return
    }
    const privateMessage = section === 'messages'
    title.textContent = current.title
    restart.hidden = !thread
    conversations.replaceChildren()
    if (!thread) {
      conversations.append(element('p', t(privateMessage ? 'noMessages' : 'noComments')))
      return
    }
    if (privateMessage) conversations.append(element('p', t('privateOnly')))
    for (const item of thread[section]) conversations.append(conversation(item, privateMessage))
  }

  function show(next) {
    section = next
    onSectionChange(next, current)
    render()
    if (next !== 'edit') title.focus()
  }

  for (const button of sections.querySelectorAll('button')) {
    button.addEventListener('click', () => show(button.dataset.section))
  }
  restart.addEventListener('click', () => {
    threads[current.slug] = structuredClone(examples[current.slug])
    render()
    feedback.textContent = t('restarted')
  })

  return {
    setPosts(records) {
      posts = records
      renderInbox()
    },
    open(slug, next = 'edit') {
      current = posts.find((post) => post.slug === slug)
      show(next)
    },
    show,
    render,
  }
}
