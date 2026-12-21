/* РаДар · общая шапка платформы: навигация, уведомления, аккаунт */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-opacity=".3"/><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-opacity=".3"/><path d="M20 20L20 2A18 18 0 0 1 35.6 11z" fill="currentColor"/><circle cx="20" cy="20" r="3" fill="currentColor"/></svg>';
  try { const t = localStorage.getItem('ra-theme'); if (t) document.documentElement.dataset.theme = JSON.parse(t); } catch (e) {}
  window.RAShell = function (active) {
    const el = document.getElementById('nav'); if (!el) return;
    const s = RA.session(), u = s && s.user;
    el.className = 'nav'; el.innerHTML = `<div class="wrap"><a class="lg" href="./">${LOGO}РаДар</a>
     <a class="nl ${active === 'tests' ? 'on' : ''}" href="tests.html">Тесты</a><a class="nl opt ${active === 'ra' ? 'on' : ''}" href="ra.html">Александр Ра</a><a class="nl opt" href="./#calc">Матрица</a>
     <span class="sp"></span><span id="bell"></span>
     <a href="account.html" class="${u ? '' : 'btn sm'}" aria-label="Аккаунт">${u ? `<span class="ava" style="width:38px;height:38px;font-size:15px">${u.avatar ? `<img src="${esc(u.avatar)}" alt="">` : esc((u.name || u.login || '?')[0].toUpperCase())}</span>` : 'Войти'}</a></div>`;
    RA.bell(document.getElementById('bell'));
  };
  window.raToast = m => { let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600); };
  window.raEsc = esc;
  /* карточка теста для сетки */
  window.raTestCard = (p, pub) => {
    const n = (pub && pub.packCounts && pub.packCounts[p.id]) || 0, live = pub && pub.state && pub.state.activePack === p.id, tags = [];
    if (live) tags.push(['В эфире', '#FF4B3E']); if (p.st && RA.PST[p.st] && p.st !== 'new') tags.push(RA.PST[p.st]); if (RA.isNew(p)) tags.push(['NEW', '#FF6A55']);
    const qn = (p.id === 'rentgen' && !(p.q || []).length) ? 10 : Math.min(10, (p.q || []).length);
    return `<a class="tc" href="test.html?p=${esc(p.id)}" style="--pc:${esc(p.c || '#E8C27A')}"><div class="tags">${tags.map(t => `<span class="pst" style="--pc:${t[1]}">${t[0]}</span>`).join('')}</div><span class="em">${esc(p.em || '✦')}</span><h3>${esc(p.n)}</h3><p>${esc(p.d || '')}</p>
     <div class="ft">${p.au !== false ? '<span class="by"><span class="ava au" style="width:22px;height:22px"><span style="font-size:8px">Ра</span></span>Создал <b>Александр Ра</b><span class="ck">✓</span></span>' : ''}<span class="sp"></span><span class="mu num" style="font-size:12px">${qn} вопр.${n ? ' · ' + n + ' прошли' : ''}</span></div></a>`;
  };
})();
