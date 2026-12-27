/* One navigation bar. Edits NAV_CONFIG (js/router.js) before shell.js first draws it. Old view ids are unchanged. */
(function () {
  'use strict';
  if (!window.PV2 || !PV2.nav) return;
  var by = function (id) { return NAV_CONFIG.primary.filter(function (i) { return i.id === id; })[0]; };
  var dashboard = by('dashboard'), study = by('study-material'), practice = by('practice'), mains = by('mains'), review = by('review');
  if (!dashboard || !study || !practice || !mains || !review) return;       // unknown build: leave the menus alone
  study.label = study.mobileLabel = 'Learning';
  practice.children.push({ id: 'diagnostics', label: 'Diagnostics', view: 'diagnostics' });
  review.label = 'Revision'; review.mobileLabel = 'Revision'; review.drawerGroup = 'Revision';
  review.children = review.children.filter(function (c) { return c.id === 'revision-bank' || c.id === 'flashcards'; });
  var profile = {
    id: 'profile', label: 'Profile', mobileLabel: 'Profile', drawerGroup: 'Profile', type: 'group', utility: true,
    defaultView: PV2.profile ? 'journey' : 'performance', bottomBar: false,
    children: (PV2.profile ? [{ id: 'journey', label: 'My Journey', view: 'journey' }] : [])
      .concat([{ id: 'performance', label: 'Performance', view: 'performance' }, { id: 'next-step', label: 'Next Steps', view: 'next-step' }])
      .concat(PV2.profile ? [{ id: 'achievements', label: 'Achievements', view: 'achievements' }] : [])
  };
  NAV_CONFIG.primary = [dashboard, study, practice, mains, review, profile];
  NAV_CONFIG.brand.title = 'Parishram';
  NAV_CONFIG.v2 = true;

  var brand = document.querySelector('.sk-brand-title'); if (brand) brand.textContent = 'Parishram';
  var home = document.querySelector('.sk-brand-btn'); if (home) home.setAttribute('aria-label', 'Parishram Home');
  var tools = document.getElementById('toolsDropdownWrap'), trigger = document.getElementById('paTrigger');
  if (!tools || !trigger) return;
  var button = function (id, label, icon) {
    var b = document.createElement('button');
    b.type = 'button'; b.id = id; b.className = 'sk-util-btn sk-util-plain pv2-head';
    b.innerHTML = '<span aria-hidden="true">' + icon + '</span><span class="pv2-head-label">' + label + '</span>';
    b.setAttribute('aria-label', label);
    return b;
  };
  var after = tools;
  if (PV2.focus) {
    var focus = button('pv2Focus', 'Focus', '&#9719;');
    focus.addEventListener('click', function () { if (window.ParishramFocus) ParishramFocus.open(focus); });
    after.after(focus); after = focus;
  }
  var me = button('pv2Profile', 'Profile', '&#9679;');
  me.addEventListener('click', function () { switchView(profile.defaultView); });
  after.after(me);
})();
