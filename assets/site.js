'use strict';

const CONTENT_FILE = 'content.md';

const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

const isSafeURL = value => /^(https?:\/\/|mailto:|#|\/?assets\/)/i.test(String(value).trim());

function renderInline(value = '') {
  const links = [];
  let text = String(value).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
    if (!isSafeURL(url)) return label;
    const external = /^https?:\/\//i.test(url);
    const attributes = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    const token = `@@LINK${links.length}@@`;
    links.push(`<a href="${escapeHTML(url)}"${attributes}>${renderInline(label)}</a>`);
    return token;
  });

  text = escapeHTML(text);
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return text.replace(/@@LINK(\d+)@@/g, (match, index) => links[Number(index)]);
}

function parseSections(markdown) {
  const source = markdown.replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n?/g, '\n');
  const sections = {};
  let current = null;

  source.split('\n').forEach(line => {
    const match = line.match(/^# ([^#].*)$/);
    if (match) {
      current = match[1].trim();
      sections[current] = [];
    } else if (current) {
      sections[current].push(line);
    }
  });

  return sections;
}

function parseFields(lines) {
  const fields = {};
  let currentKey = null;

  lines.forEach(line => {
    const match = line.match(/^([A-Za-z][A-Za-z ]*):(?:\s?(.*))$/);
    if (match) {
      currentKey = match[1].trim();
      fields[currentKey] = match[2].trim();
    } else if (currentKey && line.trim()) {
      fields[currentKey] += ` ${line.trim()}`;
    }
  });

  return fields;
}

function parseBlocks(lines) {
  const blocks = [];
  let current = null;

  lines.forEach(line => {
    const match = line.match(/^## (.+)$/);
    if (match) {
      current = { title: match[1].trim(), lines: [] };
      blocks.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  });

  return blocks;
}

function parseParagraphs(lines) {
  const paragraphs = [];
  let current = [];

  lines.forEach(line => {
    if (!line.trim()) {
      if (current.length) paragraphs.push(current.join(' '));
      current = [];
    } else {
      current.push(line.trim());
    }
  });
  if (current.length) paragraphs.push(current.join(' '));
  return paragraphs;
}

function parsePipedList(lines, parts) {
  return lines.reduce((items, line) => {
    const match = line.match(/^- (.+)$/);
    if (!match) return items;
    const values = match[1].split('|').map(value => value.trim());
    if (values.length >= parts) {
      items.push({
        values: values.slice(0, parts - 1).concat(values.slice(parts - 1).join('|'))
      });
    }
    return items;
  }, []);
}

function parseContent(markdown) {
  const sections = parseSections(markdown);
  return {
    profile: parseFields(sections.Profile || []),
    about: parseParagraphs(sections.About || []),
    news: parsePipedList(sections.News || [], 2),
    publications: parseBlocks(sections.Publications || []).map(block => ({
      title: block.title,
      ...parseFields(block.lines)
    })),
    experience: parseBlocks(sections.Experience || []).map(block => ({
      title: block.title,
      ...parseFields(block.lines)
    })),
    awards: parsePipedList(sections.Awards || [], 3)
  };
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value || '';
}

function setMeta(selector, value) {
  const element = document.querySelector(selector);
  if (element && value) element.setAttribute('content', value);
}

function toggleSection(name, visible) {
  const section = document.querySelector(`[data-section="${name}"]`);
  const nav = document.querySelector(`[data-nav="${name}"]`);
  if (section) section.hidden = !visible;
  if (nav) nav.hidden = !visible;
}

function iconSVG(name) {
  const icons = {
    Location: '<path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.3"/>',
    Email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    GitHub: '<path d="M15 22v-3.9c.04-1-.4-1.9-.8-2.4 3.2-.36 6.55-1.58 6.55-7.1 0-1.57-.56-2.85-1.47-3.85.15-.37.64-1.82-.14-3.79 0 0-1.2-.39-3.94 1.47a13.4 13.4 0 0 0-7.18 0C5.26.58 4.06.97 4.06.97c-.78 1.97-.29 3.42-.14 3.79A5.63 5.63 0 0 0 2.45 8.6c0 5.5 3.35 6.75 6.54 7.11-.39.42-.74 1.1-.8 2.12V22"/><path d="M8 19c-3 .92-3-1.5-4-2"/>',
    'Google Scholar': '<path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 12.2V17c3.1 2.1 6.9 2.1 10 0v-4.8M21 9v6"/>',
    CV: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    Code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
    Project: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
    Education: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v6c3.8 2.7 8.2 2.7 12 0v-6M22 9v7"/>',
    Internship: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12c5 3 13 3 18 0M12 12v4"/>'
  };
  return `<svg class="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.CV}</svg>`;
}

function renderProfile(profile) {
  const fullName = [profile.Name, profile['Chinese Name']].filter(Boolean).join(' ');
  document.title = profile['Site Title'] || `${fullName} · Academic Homepage`;
  setMeta('meta[name="description"]', profile.Description);
  setMeta('meta[property="og:title"]', document.title);
  setMeta('meta[property="og:description"]', profile.Description);
  if (profile.Avatar) {
    setMeta('meta[property="og:image"]', new URL(profile.Avatar, window.location.href).href);
  }

  setText('profile-name', profile.Name);
  setText('profile-name-cn', profile['Chinese Name']);
  setText('header-name', profile.Name);
  setText('brand-mark', `${profile.Name.split(/\s+/).map(part => part[0]).slice(0, 2).join('')}.`);
  setText('profile-role', profile.Role);
  setText('profile-note', profile.Tagline);
  setText('footer-note', profile['Footer Note']);
  setText('copyright', `© ${new Date().getFullYear()} ${profile.Name}`);

  const avatar = document.getElementById('profile-avatar');
  avatar.src = profile.Avatar || '';
  avatar.alt = profile['Avatar Alt'] || `${profile.Name} profile photo`;

  const affiliation = document.getElementById('profile-affiliation');
  if (profile['Affiliation URL'] && isSafeURL(profile['Affiliation URL'])) {
    affiliation.innerHTML = `<a href="${escapeHTML(profile['Affiliation URL'])}" target="_blank" rel="noopener noreferrer">${renderInline(profile.Affiliation)}</a>`;
  } else {
    affiliation.textContent = profile.Affiliation || '';
  }

  const location = document.getElementById('profile-location');
  location.innerHTML = profile.Location ? `${iconSVG('Location')}<span>${renderInline(profile.Location)}</span>` : '';

  const emailURL = profile.Email ? `mailto:${profile.Email}` : '';
  const links = [
    { label: 'Email', icon: 'Email', url: emailURL },
    { label: 'GitHub', icon: 'GitHub', url: profile.GitHub, external: true },
    { label: 'Google Scholar', icon: 'Google Scholar', url: profile['Google Scholar'], external: true },
    { label: 'CV', icon: 'CV', url: profile.CV, external: true }
  ].filter(link => link.url && isSafeURL(link.url));

  document.getElementById('profile-links').innerHTML = links.map(link => (
    `<a href="${escapeHTML(link.url)}"${link.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${iconSVG(link.icon)}<span>${escapeHTML(link.label)}</span></a>`
  )).join('');

  const footerEmail = document.getElementById('footer-email');
  footerEmail.textContent = profile.Email || '';
  footerEmail.href = emailURL || '#about';
}

function renderAbout(about) {
  document.getElementById('about-content').innerHTML = about.map(paragraph => (
    `<p>${renderInline(paragraph)}</p>`
  )).join('');
}

function initEmailContact(email) {
  if (!email) return;
  const dialog = document.getElementById('email-dialog');
  if (typeof dialog.showModal !== 'function') return;
  const address = document.getElementById('contact-email-address');
  const copyButton = document.getElementById('copy-email');
  const gmail = document.getElementById('gmail-compose');
  const mailApp = document.getElementById('mail-app-compose');
  const mailto = `mailto:${email}`;
  address.value = email;
  gmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
  mailApp.href = mailto;

  document.querySelectorAll('a[href^="mailto:"]').forEach(link => {
    if (link.getAttribute('href') !== mailto || dialog.contains(link)) return;
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
    link.addEventListener('click', event => {
      // Keep the browser's standard behavior for opening a link in another tab.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      copyButton.textContent = 'Copy email';
      setText('email-copy-status', '');
      dialog.showModal();
    });
  });
  document.getElementById('email-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      copyButton.textContent = 'Copied';
      setText('email-copy-status', 'Email address copied.');
    } catch {
      address.focus();
      address.select();
      setText('email-copy-status', 'Address selected. Press Ctrl+C or Command+C to copy.');
    }
  });
}

function renderNews(news) {
  toggleSection('news', news.length > 0);
  document.getElementById('news-list').innerHTML = news.map(({ values }) => {
    const date = /^(\d{4})(?:\.(\d{2}))?$/.exec(values[0]);
    const datetime = date ? ` datetime="${date[1]}${date[2] ? `-${date[2]}` : ''}"` : '';
    return `<li><time${datetime}>${renderInline(values[0])}</time><p>${renderInline(values[1])}</p></li>`;
  }).join('');
}

function publicationLinks(publication) {
  return ['Paper', 'arXiv', 'Code', 'Project'].filter(key => publication[key] && isSafeURL(publication[key])).map(key => (
    `<a class="paper-link" href="${escapeHTML(publication[key])}" target="_blank" rel="noopener noreferrer">${iconSVG(key === 'arXiv' || key === 'Paper' ? 'CV' : key)}${escapeHTML(key)}</a>`
  )).join('');
}

function renderPublications(publications) {
  toggleSection('publications', publications.length > 0);
  setText('publication-count', `${publications.length} papers`);
  document.getElementById('publication-list').innerHTML = publications.map(publication => {
    const preprint = /preprint/i.test(publication.Venue || '');
    const paperURL = [publication.Paper, publication.arXiv, publication.Project].find(url => url && isSafeURL(url));
    const title = paperURL
      ? `<a class="pub-title-link" href="${escapeHTML(paperURL)}" target="_blank" rel="noopener noreferrer">${renderInline(publication.title)}</a>`
      : renderInline(publication.title);
    return `<article class="publication" data-publication-type="${preprint ? 'preprint' : 'conference'}">
      <div class="pub-heading">${publication.Venue ? `<span class="pub-venue${preprint ? ' preprint' : ''}">${renderInline(publication.Venue)}</span>` : ''}<h3>${title}</h3></div>
      ${publication.Authors ? `<p class="pub-authors">${renderInline(publication.Authors)}</p>` : ''}
      ${publication.Proceedings ? `<p class="pub-proceedings"><em>${renderInline(publication.Proceedings)}</em></p>` : ''}
      <div class="paper-links">${publicationLinks(publication)}</div>
    </article>`;
  }).join('');
}

function initPublicationFilters() {
  const buttons = document.querySelectorAll('[data-filter]');
  const papers = Array.from(document.querySelectorAll('[data-publication-type]'));
  buttons.forEach(button => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      let visible = 0;
      papers.forEach(paper => {
        paper.hidden = filter !== 'all' && paper.dataset.publicationType !== filter;
        if (!paper.hidden) visible += 1;
      });
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      setText('publication-count', filter === 'all' ? `${papers.length} papers` : `${visible} of ${papers.length} papers`);
      setText('publication-filter-status', `${visible} ${visible === 1 ? 'paper' : 'papers'} shown`);
    });
  });
}

function experienceCard(item) {
  const title = item.URL && isSafeURL(item.URL)
    ? `<a href="${escapeHTML(item.URL)}" target="_blank" rel="noopener noreferrer">${renderInline(item.title)}</a>`
    : renderInline(item.title);
  const fallbackIcon = /^education$/i.test(item.Type || '') ? 'Education' : 'Internship';
  const hasLogo = item.Logo && isSafeURL(item.Logo);
  const marker = hasLogo
    ? `<img class="experience-logo" src="${escapeHTML(item.Logo)}" alt="${escapeHTML(item['Logo Alt'] || `${item.title} logo`)}" width="48" height="48" loading="lazy" decoding="async" data-fallback-icon="${fallbackIcon}">`
    : iconSVG(fallbackIcon);
  return `<article class="experience-card">
    <div class="experience-marker${hasLogo ? ' has-logo' : ''}">${marker}</div>
    <div class="experience-content">
      <div class="experience-heading"><h3>${title}</h3><span>${renderInline(item.Date)}</span></div>
      <p class="experience-role">${renderInline(item.Role)}</p>
      ${item.Description ? `<p class="experience-description">${renderInline(item.Description)}</p>` : ''}
    </div>
  </article>`;
}

function renderExperience(experience) {
  const education = experience.filter(item => /^education$/i.test(item.Type || ''));
  const internships = experience.filter(item => !/^education$/i.test(item.Type || ''));
  toggleSection('education', education.length > 0);
  toggleSection('internships', internships.length > 0);
  document.getElementById('education-list').innerHTML = education.map(experienceCard).join('');
  document.getElementById('internship-list').innerHTML = internships.map(experienceCard).join('');
  document.querySelectorAll('.experience-logo').forEach(image => {
    const showFallback = () => {
      const marker = image.parentElement;
      if (!marker) return;
      marker.classList.remove('has-logo');
      marker.innerHTML = iconSVG(image.dataset.fallbackIcon);
    };
    image.addEventListener('error', showFallback, { once: true });
    if (image.complete && !image.naturalWidth) showFallback();
  });
}

function renderAwards(awards) {
  toggleSection('awards', awards.length > 0);
  document.getElementById('honors-list').innerHTML = awards.map(({ values }) => (
    `<div><span>${renderInline(values[0])}</span><p>${renderInline(values[1])}${values[2] ? `<small>${renderInline(values[2])}</small>` : ''}</p></div>`
  )).join('');
}

function showError(error) {
  const status = document.getElementById('content-status');
  status.classList.add('content-error');
  status.innerHTML = `The homepage could not be loaded. Please refresh the page or try again shortly.<br><small>${escapeHTML(error.message)}</small>`;
}

function initNavigation() {
  const menu = document.getElementById('main-nav');
  const toggle = document.getElementById('menu-toggle');
  const navLinks = Array.from(menu.querySelectorAll('[data-nav]'));
  const sections = Array.from(document.querySelectorAll('[data-section]')).filter(section => !section.hidden);
  const closeMenu = () => {
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  const setActive = id => navLinks.forEach(link => {
    if (link.dataset.nav === id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
  });
  navLinks.forEach(link => link.addEventListener('click', () => {
    setActive(link.dataset.nav);
    closeMenu();
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) {
      closeMenu();
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.header-inner')) closeMenu();
  });
  window.matchMedia('(max-width: 640px)').addEventListener('change', closeMenu);

  let scheduled = false;
  const updateActiveSection = () => {
    const threshold = 140;
    let active = sections[0];
    sections.forEach(section => {
      if (section.getBoundingClientRect().top <= threshold) active = section;
    });
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      active = sections[sections.length - 1];
    }
    if (active) setActive(active.id);
    scheduled = false;
  };
  const scheduleUpdate = () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateActiveSection);
    }
  };
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  updateActiveSection();
}

async function init() {
  try {
    const response = await fetch(CONTENT_FILE, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const content = parseContent(await response.text());
    if (!content.profile.Name) throw new Error('The Profile section must include Name.');

    renderProfile(content.profile);
    renderAbout(content.about);
    renderNews(content.news);
    renderPublications(content.publications);
    renderExperience(content.experience);
    renderAwards(content.awards);
    document.getElementById('content-status').hidden = true;
    initEmailContact(content.profile.Email);
    initPublicationFilters();
    initNavigation();
    // Sections gain their final heights only after the Markdown is rendered.
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) requestAnimationFrame(() => target.scrollIntoView());
  } catch (error) {
    showError(error);
  }
}

init();
