/* ════════════════════════════════════════════════
   STATE & STORAGE
   ════════════════════════════════════════════════ */
let STATE = {
  user: null,
  adzuna: { id:'', key:'', country:'in' },
  emailjs: { publicKey:'', serviceId:'', templateId:'' },
  profile: {},
  applications: [],   // [{id,job,date,status,emailSent,details}]
  notifications: [],  // [{id,type,title,desc,time,unread}]
  emailsSent: 0,
  currentJob: null,
  allJobs: [],
};

function save() { localStorage.setItem("jhp_state", JSON.stringify(STATE)); } function save_old() {
  localStorage.setItem('jhp_state', JSON.stringify(STATE));
}
function load() {
  try {
    const s = localStorage.getItem('jhp_state');
    if (s) STATE = JSON.parse(s);
  } catch(e) {}
}

/* ════════════════════════════════════════════════
   LOGIN / LOGOUT
   ════════════════════════════════════════════════ */
function doLogin() {
  const name  = document.getElementById('liName').value.trim();
  const email = document.getElementById('liEmail').value.trim();
  const pass  = document.getElementById('liPass').value.trim();
  let ok = true;
  ['errName','errEmail','errPass'].forEach(id => document.getElementById(id).style.display='none');
  if (!name)  { document.getElementById('errName').style.display='block'; ok=false; }
  if (!email || !/\S+@\S+\.\S+/.test(email)) { document.getElementById('errEmail').style.display='block'; ok=false; }
  if (pass.length < 6) { document.getElementById('errPass').style.display='block'; ok=false; }
  if (!ok) return;

  STATE.user = { name, email };
  if (!STATE.profile.name) {
    STATE.profile.name  = name;
    STATE.profile.email = email;
  }
  save();
  document.getElementById('login').classList.remove('active');
  document.getElementById('app').classList.add('active');
  initApp();
}

function doLogout() {
  if (!confirm('Log out?')) return;
  document.getElementById('app').classList.remove('active');
  document.getElementById('login').classList.add('active');
}

document.getElementById('liPass').addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });

/* ════════════════════════════════════════════════
   APP INIT
   ════════════════════════════════════════════════ */
function initApp() {
  // Avatar & sidebar
  const initials = STATE.user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('sbAvatar').textContent = initials;
  document.getElementById('sbName').textContent   = STATE.user.name;
  document.getElementById('greetSpan').textContent = STATE.user.name.split(' ')[0];

  // Init EmailJS if configured
  if (STATE.emailjs.publicKey) {
    emailjs.init(STATE.emailjs.publicKey);
  }

  // Load saved settings into fields
  loadSettingsFields();
  updateAllBadges();
  renderNotifs();
  renderSetupBanner();

  toast('i','👋 Welcome back!',`Logged in as ${STATE.user.name}`);
}

function loadSettingsFields() {
  if (STATE.adzuna.id)  document.getElementById('adzunaId').value      = STATE.adzuna.id;
  if (STATE.adzuna.key) document.getElementById('adzunaKey').value     = STATE.adzuna.key;
  if (STATE.adzuna.country) document.getElementById('adzunaCountry').value = STATE.adzuna.country;
  if (STATE.emailjs.publicKey) document.getElementById('ejPublicKey').value = STATE.emailjs.publicKey;
  if (STATE.emailjs.serviceId) document.getElementById('ejServiceId').value = STATE.emailjs.serviceId;
  if (STATE.emailjs.templateId) document.getElementById('ejTemplateId').value = STATE.emailjs.templateId;

  const p = STATE.profile;
  if (p.name)     document.getElementById('profName').value     = p.name;
  if (p.email)    document.getElementById('profEmail').value    = p.email;
  if (p.phone)    document.getElementById('profPhone').value    = p.phone;
  if (p.linkedin) document.getElementById('profLinkedin').value = p.linkedin;
  if (p.github)   document.getElementById('profGithub').value   = p.github;
  if (p.salary)   document.getElementById('profSal').value      = p.salary;
  if (p.skills)   document.getElementById('profSkills').value   = p.skills;
  if (p.exp)      document.getElementById('profExp').value      = p.exp;
  if (p.notice)   document.getElementById('profNotice').value   = p.notice;

  // Status indicators
  if (STATE.adzuna.id && STATE.adzuna.key) {
    document.getElementById('adzunaStatus').className = 'api-status ok';
    document.getElementById('adzunaStatus').innerHTML = '<i class="fas fa-circle"></i> Connected — ready to search';
  }
  if (STATE.emailjs.publicKey) {
    document.getElementById('emailjsStatus').className = 'api-status ok';
    document.getElementById('emailjsStatus').innerHTML = '<i class="fas fa-circle"></i> Connected — ready to send emails';
  }
}

function renderSetupBanner() {
  const haAdzuna  = !!(STATE.adzuna.id && STATE.adzuna.key);
  const haEmailjs = !!STATE.emailjs.publicKey;
  if (haAdzuna && haEmailjs) { document.getElementById('setupBannerDash').innerHTML=''; return; }
  let msgs = [];
  if (!haAdzuna)  msgs.push('Adzuna keys (for live jobs)');
  if (!haEmailjs) msgs.push('EmailJS keys (for real emails)');
  document.getElementById('setupBannerDash').innerHTML = `
    <div class="setup-banner">
      <i class="fas fa-exclamation-triangle"></i>
      <div class="setup-banner-text">
        <div class="setup-banner-title">⚠️ API Setup Required for Full Functionality</div>
        <div class="setup-banner-sub">Missing: ${msgs.join(' and ')}. Without these, jobs won't load and emails won't send.</div>
      </div>
      <button class="btn-setup" onclick="goPage('settings',document.querySelector('.sb-item:nth-child(6)'))">
        <i class="fas fa-cog" style="margin-right:5px"></i>Setup Now
      </button>
    </div>`;
}

/* ════════════════════════════════════════════════
   NAVIGATION
   ════════════════════════════════════════════════ */
function goPage(pg, el) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.sb-item').forEach(n=>n.classList.remove('active'));
  document.getElementById('page-'+pg).classList.add('active');
  if (el) el.classList.add('active');
  if (pg==='applications') renderApps();
  if (pg==='profile')      renderProfile();
  if (pg==='notifications') renderNotifs();
  if (pg==='settings')     loadSettingsFields();
}

/* ════════════════════════════════════════════════
   SETTINGS SAVE
   ════════════════════════════════════════════════ */
function saveAdzuna() {
  const id  = document.getElementById('adzunaId').value.trim();
  const key = document.getElementById('adzunaKey').value.trim();
  const country = document.getElementById('adzunaCountry').value;
  if (!id || !key) { toast('w','Missing Fields','Enter both Adzuna App ID and App Key'); return; }
  STATE.adzuna = { id, key, country };
  save();
  document.getElementById('adzunaSaved').style.display='block';
  document.getElementById('adzunaStatus').className='api-status ok';
  document.getElementById('adzunaStatus').innerHTML='<i class="fas fa-circle"></i> Connected — ready to search';
  toast('s','✅ Adzuna Saved','Live job search is now active!');
  renderSetupBanner();
}

function saveEmailJS() {
  const pk  = document.getElementById('ejPublicKey').value.trim();
  const sid = document.getElementById('ejServiceId').value.trim();
  const tid = document.getElementById('ejTemplateId').value.trim();
  if (!pk || !sid || !tid) { toast('w','Missing Fields','Fill all three EmailJS fields'); return; }
  STATE.emailjs = { publicKey:pk, serviceId:sid, templateId:tid };
  save();
  emailjs.init(pk);
  document.getElementById('ejSaved').style.display='block';
  document.getElementById('emailjsStatus').className='api-status ok';
  document.getElementById('emailjsStatus').innerHTML='<i class="fas fa-circle"></i> Connected — ready to send emails';
  toast('s','✅ EmailJS Saved','Real email sending is now active!');
  renderSetupBanner();
}

function saveProfile() {
  STATE.profile = {
    name:     document.getElementById('profName').value.trim(),
    email:    document.getElementById('profEmail').value.trim(),
    phone:    document.getElementById('profPhone').value.trim(),
    linkedin: document.getElementById('profLinkedin').value.trim(),
    github:   document.getElementById('profGithub').value.trim(),
    salary:   document.getElementById('profSal').value.trim(),
    skills:   document.getElementById('profSkills').value.trim(),
    exp:      document.getElementById('profExp').value.trim(),
    notice:   document.getElementById('profNotice').value,
  };
  save();
  document.getElementById('profileSaved').style.display='block';
  toast('s','✅ Profile Saved','Your details will be pre-filled in applications');
}

/* ════════════════════════════════════════════════
   ADZUNA API — LIVE JOB SEARCH
   ════════════════════════════════════════════════ */
async function searchJobs_old(target) {
  const suffix = target==='dash' ? '1' : '2';
  const kw     = (document.getElementById('kw'+suffix).value.trim() || '') ;
  const dom    = document.getElementById('dom'+suffix).value;
  const loc    = document.getElementById('loc'+suffix).value.trim();
  const sal    = document.getElementById('sal'+suffix).value;

  if (!STATE.adzuna.id || !STATE.adzuna.key) {
    toast('w','API Keys Missing','Please set up your Adzuna API keys in Settings first');
    return;
  }

  const gridId = target==='dash' ? 'dashJobsGrid' : 'allJobsGrid';
  const countId = target==='dash' ? 'dashResultCount' : 'allResultCount';

  document.getElementById(gridId).innerHTML =
    '<div class="loading-row"><i class="fas fa-spinner"></i> Loading real live jobs from Adzuna…</div>';

  // Build query
  const what = [kw, dom].filter(Boolean).join(' ') || 'software developer';
  const country = STATE.adzuna.country || 'in';

  let url = `https://api.adzuna.com/v1/api/jobs/${country}/search/1?app_id=${STATE.adzuna.id}&app_key=${STATE.adzuna.key}&results_per_page=20&what=${encodeURIComponent(what)}&content-type=application/json`;
  if (loc) url += `&where=${encodeURIComponent(loc)}`;
  if (sal) url += `&salary_min=${sal}`;

  try {
    const res  = await fetch(url);
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = await res.json();
    const jobs = data.results || [];

    STATE.allJobs = jobs;
    document.getElementById('st-jobs').textContent = data.count || jobs.length;
    document.getElementById('st-jobs-note').textContent = `Results for "${what}"`;
    document.getElementById(countId).textContent = `(${jobs.length} shown)`;

    if (jobs.length === 0) {
      document.getElementById(gridId).innerHTML =
        '<div class="empty"><i class="fas fa-search"></i><p>No jobs found. Try different keywords or location.</p></div>';
      return;
    }

    renderJobCards(jobs, gridId);
    toast('s','✅ Jobs Loaded', `Found ${jobs.length} real jobs for "${what}"`);
  } catch(e) {
    console.error(e);
    document.getElementById(gridId).innerHTML =
      `<div class="empty"><i class="fas fa-exclamation-triangle" style="color:var(--rose)"></i>
       <p>Could not load jobs. Check your Adzuna API keys or try again.<br/><small style="color:var(--text3)">${e.message}</small></p></div>`;
    toast('e','API Error', e.message);
  }
}

function renderJobCards(jobs, gridId) {
  document.getElementById(gridId).innerHTML = jobs.map((j,i) => makeCard(j,i)).join('');
}

function makeCard(j, i) {
  const id       = j.id || i;
  const title    = j.title || 'Job Position';
  const company  = j.company?.display_name || 'Company';
  const loc      = j.location?.display_name || 'Location unknown';
  const type     = j.contract_time || j.contract_type || 'Full time';
  const created  = j.created ? new Date(j.created).toLocaleDateString('en-IN') : 'Recent';
  const salMin   = j.salary_min ? `₹${Math.round(j.salary_min/1000)}k` : '';
  const salMax   = j.salary_max ? `–₹${Math.round(j.salary_max/1000)}k` : '';
  const salStr   = (salMin||salMax) ? `${salMin}${salMax}` : 'Salary not listed';
  const logo     = company.substring(0,2).toUpperCase();
  const colors   = ['#4f7cff','#7c3aed','#00c97a','#ff8c00','#ff4f7c','#06b6d4','#8b5cf6'];
  const bg       = colors[company.length % colors.length];
  const isApp    = STATE.applications.find(a => a.jobId === String(id));
  const isShort  = isApp && isApp.status === 'shortlisted';

  return `
  <div class="job-card${isApp?' applied':''}${isShort?' shortlisted':''}" id="jcard-${id}" style="animation-delay:${Math.min(i*0.04,0.3)}s">
    <div class="jc-head">
      <div class="jc-logo" style="background:${bg};color:#fff">${logo}</div>
      <div class="jc-meta">
        <div class="jc-title" title="${title}">${title}</div>
        <div class="jc-company">${company}</div>
        <span class="jc-source">LIVE · Adzuna</span>
      </div>
    </div>
    <div class="jc-tags">
      <span class="jt jt-loc"><i class="fas fa-map-marker-alt" style="margin-right:3px"></i>${loc.split(',')[0]}</span>
      <span class="jt jt-type">${type}</span>
      <span class="jt jt-date"><i class="fas fa-calendar-alt" style="margin-right:3px"></i>${created}</span>
    </div>
    <div class="jc-foot">
      <div>
        <div class="jc-sal">${salStr}</div>
      </div>
      <div class="jc-actions">
        <button class="btn-view" onclick="viewDetail(${JSON.stringify(j).replace(/"/g,'&quot;')})">Details</button>
        ${isApp
          ? `<span class="btn-applied"><i class="fas fa-check" style="margin-right:4px"></i>${isShort?'Shortlisted':'Applied'}</span>`
          : `<button class="btn-apply" onclick="openApply(${JSON.stringify(j).replace(/"/g,'&quot;')})">Apply</button>`
        }
      </div>
    </div>
  </div>`;
}

function filterCards(type, el, gridId) {
  document.querySelectorAll('.ftab').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  if (!STATE.allJobs.length) return;
  const filtered = type==='all' ? STATE.allJobs
    : STATE.allJobs.filter(j => (j.contract_time||j.contract_type||'').toLowerCase().includes(type));
  renderJobCards(filtered, gridId);
}

/* ════════════════════════════════════════════════
   JOB DETAIL MODAL
   ════════════════════════════════════════════════ */
function viewDetail(j) {
  STATE.currentJob = j;
  const desc = j.description || 'No description available.';
  const redirect = j.redirect_url || '#';
  document.getElementById('detailApplyLink').href = redirect;
  document.getElementById('detailApplyBtn').onclick = () => { closeDetail(); openApply(j); };

  document.getElementById('detailBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;padding:14px;background:var(--ink3);border-radius:10px">
      <div style="width:44px;height:44px;border-radius:10px;background:var(--electric);display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;font-size:16px">${(j.company?.display_name||'?').substring(0,2).toUpperCase()}</div>
      <div>
        <div style="font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:16px">${j.title}</div>
        <div style="font-size:13px;color:var(--text2)">${j.company?.display_name||'—'} · ${j.location?.display_name||'—'}</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:18px">
      <div style="background:var(--ink3);border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px">Type</div>
        <div style="font-weight:700;font-size:13px">${j.contract_time||j.contract_type||'Full time'}</div>
      </div>
      <div style="background:var(--ink3);border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px">Salary</div>
        <div style="font-weight:700;font-size:13px;color:var(--electric)">${j.salary_min?`${j.salary_min}–${j.salary_max}`:'Not listed'}</div>
      </div>
      <div style="background:var(--ink3);border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px">Posted</div>
        <div style="font-weight:700;font-size:13px">${j.created?new Date(j.created).toLocaleDateString('en-IN'):'—'}</div>
      </div>
    </div>
    <div style="font-size:13px;color:var(--text2);line-height:1.7;max-height:220px;overflow-y:auto">${desc.replace(/\n/g,'<br/>')}</div>`;

  document.getElementById('detailOverlay').classList.add('open');
  document.body.style.overflow='hidden';
}
function closeDetail() {
  document.getElementById('detailOverlay').classList.remove('open');
  document.body.style.overflow='';
}

/* ════════════════════════════════════════════════
   APPLY MODAL
   ════════════════════════════════════════════════ */
let resumeFile = null;

function openApply(j) {
  STATE.currentJob = j;
  const p = STATE.profile;

  // Fill from saved profile
  document.getElementById('mfName').value     = p.name  || STATE.user?.name  || '';
  document.getElementById('mfEmail').value    = p.email || STATE.user?.email || '';
  document.getElementById('mfPhone').value    = p.phone    || '';
  document.getElementById('mfLinkedin').value = p.linkedin || '';
  document.getElementById('mfExpected').value = p.salary   || '';
  document.getElementById('mfExp').value      = p.exp      || '';
  document.getElementById('mfPortfolio').value= p.github   || '';
  if (p.notice) document.getElementById('mfNotice').value = p.notice;
  document.getElementById('mfCover').value='';
  document.getElementById('mfCurrent').value='';

  // Resume reset
  resumeFile = null;
  document.getElementById('uploadBox').classList.remove('done');
  document.getElementById('uploadIcon').className='fas fa-cloud-upload-alt';
  document.getElementById('uploadText').textContent='Click to select your resume (PDF/DOC)';

  // Job summary
  const company = j.company?.display_name || 'Company';
  const logo    = company.substring(0,2).toUpperCase();
  document.getElementById('modalJobSummary').innerHTML = `
    <div style="width:40px;height:40px;border-radius:9px;background:var(--electric);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex-shrink:0">${logo}</div>
    <div>
      <div style="font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:14px">${j.title}</div>
      <div style="font-size:12px;color:var(--text2)">${company} · ${j.location?.display_name||'—'}</div>
    </div>`;

  // Email method info
  const hasEmailJS = !!(STATE.emailjs.publicKey && STATE.emailjs.serviceId && STATE.emailjs.templateId);
  document.getElementById('emailMethodInfo').innerHTML = hasEmailJS
    ? `<div style="background:rgba(0,245,160,0.07);border:1px solid rgba(0,245,160,0.2);border-radius:9px;padding:11px 14px;font-size:12px;color:var(--neon)"><i class="fas fa-envelope-open-text" style="margin-right:7px"></i><strong>EmailJS is active.</strong> Your application will be sent as a real email to the company's HR team and a copy to you.</div>`
    : `<div style="background:rgba(255,181,71,0.07);border:1px solid rgba(255,181,71,0.2);border-radius:9px;padding:11px 14px;font-size:12px;color:var(--amber)"><i class="fas fa-exclamation-triangle" style="margin-right:7px"></i><strong>EmailJS not configured.</strong> Application will be saved locally and open as a mailto: link in your email client. <span style="cursor:pointer;text-decoration:underline" onclick="closeModal();goPage('settings',null)">Set up EmailJS →</span></div>`;

  document.getElementById('applyOverlay').classList.add('open');
  document.body.style.overflow='hidden';
}

function closeModal() {
  document.getElementById('applyOverlay').classList.remove('open');
  document.body.style.overflow='';
}

function pickResume() { document.getElementById('resumeInput').click(); }
function handleResume(input) {
  if (!input.files.length) return;
  resumeFile = input.files[0];
  document.getElementById('uploadBox').classList.add('done');
  document.getElementById('uploadIcon').className='fas fa-check-circle';
  document.getElementById('uploadText').textContent=`✓ ${resumeFile.name} selected`;
}

async function submitApp_old() {
  const name     = document.getElementById('mfName').value.trim();
  const email    = document.getElementById('mfEmail').value.trim();
  const phone    = document.getElementById('mfPhone').value.trim();
  const expected = document.getElementById('mfExpected').value.trim();
  const cover    = document.getElementById('mfCover').value.trim();

  if (!name||!email||!phone||!expected) {
    toast('w','Missing Fields','Fill in Name, Email, Phone, and Expected Salary'); return;
  }
  if (!cover) {
    toast('w','Cover Letter Required','Please write a brief cover letter'); return;
  }
  if (!/\S+@\S+\.\S+/.test(email)) {
    toast('w','Invalid Email','Enter a valid email address'); return;
  }

  const j = STATE.currentJob;
  const company = j.company?.display_name || 'Company';
  const btn = document.getElementById('submitBtn');
  btn.disabled=true; btn.innerHTML='<i class="fas fa-spinner fa-spin" style="margin-right:6px"></i>Sending…';

  const appRecord = {
    id:         Date.now().toString(),
    jobId:      String(j.id),
    jobTitle:   j.title,
    company:    company,
    location:   j.location?.display_name || '—',
    salary:     j.salary_min ? `${j.salary_min}–${j.salary_max}` : 'Not listed',
    jobUrl:     j.redirect_url || '#',
    status:     'applied',
    emailSent:  false,
    date:       new Date().toLocaleDateString('en-IN'),
    dateISO:    new Date().toISOString(),
    details:    { name, email, phone,
                  linkedin: document.getElementById('mfLinkedin').value,
                  current:  document.getElementById('mfCurrent').value,
                  expected, exp: document.getElementById('mfExp').value,
                  notice:   document.getElementById('mfNotice').value,
                  portfolio:document.getElementById('mfPortfolio').value,
                  cover, resumeName: resumeFile?.name || 'Not attached' },
  };

  const hasEmailJS = !!(STATE.emailjs.publicKey && STATE.emailjs.serviceId && STATE.emailjs.templateId);

  if (hasEmailJS) {
    // REAL EMAIL via EmailJS
    try {
      const templateParams = {
        to_email:   email,           // copy to applicant (set Reply-To in template)
        from_name:  name,
        from_email: email,
        job_title:  j.title,
        company:    company,
        location:   j.location?.display_name||'—',
        job_url:    j.redirect_url||'#',
        message:    cover,
        phone:      phone,
        linkedin:   document.getElementById('mfLinkedin').value||'Not provided',
        portfolio:  document.getElementById('mfPortfolio').value||'Not provided',
        expected_salary: expected,
        notice_period:   document.getElementById('mfNotice').value,
        experience:      document.getElementById('mfExp').value||'Not provided',
        resume_name:     resumeFile?.name||'Not attached',
      };

      await emailjs.send(
        STATE.emailjs.serviceId,
        STATE.emailjs.templateId,
        templateParams
      );

      appRecord.emailSent = true;
      STATE.emailsSent++;
      document.getElementById('st-emails').textContent = STATE.emailsSent;
      toast('s','📧 Email Sent!',`Real application email sent for ${j.title} at ${company}`);
      addNotif('apply',`✅ Email sent — ${company}`,`Your application for "${j.title}" was emailed successfully. Check your inbox for a copy.`);
    } catch(err) {
      console.error(err);
      toast('e','Email Failed',`EmailJS error: ${err.text||err.message||'Unknown'}. Application saved locally.`);
      addNotif('warning',`⚠️ Email failed — ${company}`,`Could not send email for "${j.title}". Try again or use mailto link.`);
      // Fallback to mailto
      openMailto(j, name, email, phone, expected, cover, document.getElementById('mfLinkedin').value, document.getElementById('mfPortfolio').value);
    }
  } else {
    // MAILTO FALLBACK — opens user's real email client
    openMailto(j, name, email, phone, expected, cover, document.getElementById('mfLinkedin').value, document.getElementById('mfPortfolio').value);
    toast('i','📧 Email Client Opened',`Your email app opened. Send it to apply to ${company}.`);
    addNotif('apply',`📤 Mailto opened — ${company}`,`Your email client opened for "${j.title}". Complete sending from your email app.`);
  }

  // Save application record
  STATE.applications.unshift(appRecord);
  STATE.applications = STATE.applications.slice(0, 200); // keep max 200
  save();

  // Update stats & badges
  document.getElementById('st-applied').textContent  = STATE.applications.length;
  updateAllBadges();

  // Update card in grid
  const card = document.getElementById(`jcard-${j.id}`);
  if (card) {
    card.classList.add('applied');
    const actions = card.querySelector('.jc-actions');
    if (actions) actions.innerHTML=`<span class="btn-applied"><i class="fas fa-check" style="margin-right:4px"></i>Applied</span>`;
  }

  btn.disabled=false; btn.innerHTML='<i class="fas fa-paper-plane" style="margin-right:6px"></i>Send Application';
  closeModal();
}

function openMailto(j, name, email, phone, expected, cover, linkedin, portfolio) {
  const company = j.company?.display_name || 'Hiring Team';
  const subject = encodeURIComponent(`Application for ${j.title} — ${name}`);
  const body = encodeURIComponent(
`Dear ${company} Hiring Team,

${cover}

--- APPLICATION DETAILS ---
Name: ${name}
Email: ${email}
Phone: ${phone}
LinkedIn: ${linkedin||'N/A'}
Portfolio: ${portfolio||'N/A'}
Expected Salary: ${expected}
Notice Period: ${document.getElementById('mfNotice').value}
Resume: ${resumeFile?.name||'Please see attached'}

Job Applied For: ${j.title}
Job URL: ${j.redirect_url||'N/A'}

Thank you for considering my application.

Best regards,
${name}`);

  window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
}

/* ════════════════════════════════════════════════
   APPLICATIONS TABLE
   ════════════════════════════════════════════════ */
function renderApps() {
  const apps = STATE.applications;
  const el = document.getElementById('appsContent');
  if (!apps.length) {
    el.innerHTML='<div class="empty" style="padding:70px 20px"><i class="fas fa-layer-group"></i><p>No applications yet. Search for jobs and start applying!</p></div>';
    return;
  }
  el.innerHTML = `
    <div style="display:flex;gap:10px;margin-bottom:14px;align-items:center">
      <span style="font-size:13px;color:var(--text2)">${apps.length} application${apps.length>1?'s':''} tracked</span>
      <button onclick="clearApps()" style="margin-left:auto;background:transparent;border:1px solid var(--rose);color:var(--rose);border-radius:6px;padding:5px 12px;font-size:12px;cursor:pointer;font-family:'Instrument Sans',sans-serif">Clear All</button>
    </div>
    <div class="app-table">
      <div class="at-head">
        <div>Company & Role</div><div>Location</div><div>Date</div><div>Email</div><div>Status</div>
      </div>
      ${apps.map(a=>`
        <div class="at-row">
          <div class="at-co">
            <div class="at-logo" style="background:var(--electric);color:#fff">${a.company.substring(0,2).toUpperCase()}</div>
            <div><div class="at-name">${a.jobTitle}</div><div class="at-role">${a.company}</div></div>
          </div>
          <div style="font-size:12px;color:var(--text2)">${a.location}</div>
          <div style="font-size:12px;color:var(--text2)">${a.date}</div>
          <div>
            ${a.emailSent
              ? '<span style="font-size:11px;color:var(--neon);font-weight:700">✓ Sent</span>'
              : '<span style="font-size:11px;color:var(--amber);font-weight:700">Mailto</span>'}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            ${statusBadge(a.status)}
            <select style="background:var(--ink4);border:1px solid var(--border);border-radius:5px;color:var(--text);font-size:10px;padding:3px 5px;cursor:pointer" onchange="updateStatus('${a.id}',this.value)">
              <option value="applied"     ${a.status==='applied'?'selected':''}>Applied</option>
              <option value="review"      ${a.status==='review'?'selected':''}>In Review</option>
              <option value="shortlisted" ${a.status==='shortlisted'?'selected':''}>Shortlisted</option>
              <option value="rejected"    ${a.status==='rejected'?'selected':''}>Rejected</option>
            </select>
          </div>
        </div>`).join('')}
    </div>`;
}

function updateStatus_old(id, status) {
  const app = STATE.applications.find(a=>a.id===id);
  if (!app) return;
  app.status = status;
  save();
  updateAllBadges();
  if (status==='shortlisted') {
    addNotif('shortlist',`⭐ Shortlisted — ${app.company}`,`Marked as shortlisted for "${app.jobTitle}". Update status as you hear back.`);
    toast('s','⭐ Shortlisted!',`${app.company} — ${app.jobTitle}`);
  }
  renderApps();
}

function clearApps_old() {
  if (!confirm('Clear all application records?')) return;
  STATE.applications=[];
  save();
  updateAllBadges();
  renderApps();
}

function statusBadge(s) {
  const m = {
    applied:     `<span class="badge b-applied"><span class="b-dot"></span>Applied</span>`,
    review:      `<span class="badge b-review"><span class="b-dot"></span>In Review</span>`,
    shortlisted: `<span class="badge b-shortlisted"><span class="b-dot"></span>⭐ Shortlisted</span>`,
    rejected:    `<span class="badge b-rejected"><span class="b-dot"></span>Rejected</span>`,
  };
  return m[s]||m.applied;
}

/* ════════════════════════════════════════════════
   NOTIFICATIONS
   ════════════════════════════════════════════════ */
function addNotif(type, title, desc) {
  STATE.notifications.unshift({
    id: Date.now().toString(),
    type, title, desc,
    time: new Date().toLocaleString('en-IN'),
    unread: true,
  });
  STATE.notifications = STATE.notifications.slice(0, 100);
  save();
  updateAllBadges();
}

function renderNotifs() {
  const el = document.getElementById('notifFeed');
  const all = STATE.notifications;
  if (!all.length) {
    el.innerHTML='<div class="empty" style="padding:60px 20px"><i class="fas fa-bell"></i><p>No notifications yet. Apply to jobs to see real activity here.</p></div>';
    return;
  }
  const iconMap = {
    apply:     { cls:'ni-blue', icon:'fa-check-circle' },
    shortlist: { cls:'ni-green', icon:'fa-star' },
    review:    { cls:'ni-amber', icon:'fa-clock' },
    warning:   { cls:'ni-rose',  icon:'fa-exclamation-triangle' },
  };
  el.innerHTML = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:12px">
      <button onclick="markAllRead()" style="background:transparent;border:1px solid var(--border);color:var(--text2);border-radius:6px;padding:5px 12px;font-size:12px;cursor:pointer;font-family:'Instrument Sans',sans-serif">Mark all read</button>
    </div>
    ${all.map(n => {
      const ic = iconMap[n.type]||iconMap.apply;
      return `<div class="nitem${n.unread?' unread':''}">
        <div class="nicon ${ic.cls}"><i class="fas ${ic.icon}"></i></div>
        <div style="flex:1">
          <div class="ntitle">${n.title}</div>
          <div class="ndesc">${n.desc}</div>
          <div class="ntime"><i class="fas fa-clock"></i>${n.time}</div>
        </div>
        ${n.unread?'<div class="unread-pip"></div>':''}
      </div>`;
    }).join('')}`;
}

function markAllRead_old() {
  STATE.notifications.forEach(n=>n.unread=false);
  save(); updateAllBadges(); renderNotifs();
}

/* ════════════════════════════════════════════════
   PROFILE RENDER
   ════════════════════════════════════════════════ */
function renderProfile() {
  const p = STATE.profile;
  const apps = STATE.applications;
  const short = apps.filter(a=>a.status==='shortlisted').length;
  const emails = apps.filter(a=>a.emailSent).length;

  const initials = (p.name||STATE.user?.name||'?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('profAvatar').textContent     = initials;
  document.getElementById('profDispName').textContent   = p.name  || STATE.user?.name  || '—';
  document.getElementById('profDispEmail').textContent  = p.email || STATE.user?.email || '—';
  document.getElementById('pp-applied').textContent = apps.length;
  document.getElementById('pp-short').textContent   = short;
  document.getElementById('pp-emails').textContent  = emails;

  // Skill chips
  const skills = (p.skills||'').split(',').map(s=>s.trim()).filter(Boolean);
  document.getElementById('profSkillChips').innerHTML = skills.length
    ? skills.map(s=>`<span class="skill-chip">${s}</span>`).join('')
    : '<span style="color:var(--text3);font-size:12px">No skills added yet — edit in Settings</span>';

  // Info grid
  const info = [
    {label:'Phone',    val:p.phone    ||'—'},
    {label:'LinkedIn', val:p.linkedin ||'—'},
    {label:'GitHub',   val:p.github   ||'—'},
    {label:'Expected', val:p.salary   ||'—'},
    {label:'Experience',val:p.exp     ||'—'},
    {label:'Notice',   val:p.notice   ||'—'},
  ];
  document.getElementById('profInfoGrid').innerHTML = info.map(i=>`
    <div style="background:var(--ink3);border-radius:8px;padding:12px">
      <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px;font-weight:700">${i.label}</div>
      <div style="font-size:13px;font-weight:600;word-break:break-all">${i.val}</div>
    </div>`).join('');

  // App summary
  const statusCount = {};
  apps.forEach(a => { statusCount[a.status] = (statusCount[a.status]||0)+1; });
  document.getElementById('profAppSummary').innerHTML = Object.keys(statusCount).length
    ? Object.entries(statusCount).map(([s,c])=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--ink3);border-radius:8px;margin-bottom:8px">
          <div>${statusBadge(s)}</div>
          <div style="font-family:'Cabinet Grotesk',sans-serif;font-size:18px;font-weight:800;color:var(--electric)">${c}</div>
        </div>`).join('')
    : '<div style="color:var(--text3);font-size:13px;padding:14px 0">No applications yet.</div>';
}

/* ════════════════════════════════════════════════
   BADGES & STATS
   ════════════════════════════════════════════════ */
function updateAllBadges() {
  const applied  = STATE.applications.length;
  const short    = STATE.applications.filter(a=>a.status==='shortlisted').length;
  const unread   = STATE.notifications.filter(n=>n.unread).length;
  const emails   = STATE.applications.filter(a=>a.emailSent).length;

  document.getElementById('appCountBadge').textContent = applied;
  document.getElementById('notifBadge').textContent    = unread;
  document.getElementById('st-applied').textContent    = applied;
  document.getElementById('st-short').textContent      = short;
  document.getElementById('st-emails').textContent     = emails;
}

/* ════════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════════ */
function toast(type, title, desc) {
  const icons = {s:'🎉',i:'ℹ️',w:'⚠️',e:'❌'};
  const el = document.createElement('div');
  el.className=`toast ${type}`;
  el.innerHTML=`<span class="toast-icon">${icons[type]||'💬'}</span>
    <div class="toast-body"><div class="toast-t">${title}</div><div class="toast-d">${desc}</div></div>`;
  document.getElementById('toastWrap').appendChild(el);
  setTimeout(()=>{el.style.opacity='0';el.style.transform='translateX(110%)';el.style.transition='all .3s ease';setTimeout(()=>el.remove(),300);},4000);
}

/* ════════════════════════════════════════════════
   KEYBOARD SHORTCUTS
   ════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key==='Escape') { closeModal(); closeDetail(); }
});
document.getElementById('applyOverlay').addEventListener('click', e=>{ if(e.target===document.getElementById('applyOverlay')) closeModal(); });
document.getElementById('detailOverlay').addEventListener('click', e=>{ if(e.target===document.getElementById('detailOverlay')) closeDetail(); });

/* ════════════════════════════════════════════════
   BOOT
   ════════════════════════════════════════════════ */
load();

// If already logged in from previous session
if (STATE.user) {
  document.getElementById('login').classList.remove('active');
  document.getElementById('app').classList.add('active');
  initApp();
}

// ==========================================
// NEW BACKEND INTEGRATION FUNCTIONS
// ==========================================

async function searchJobs(target) {
  const suffix = target==='dash' ? '1' : '2';
  const kw     = (document.getElementById('kw'+suffix).value.trim() || '') ;
  const dom    = document.getElementById('dom'+suffix).value;
  const loc    = document.getElementById('loc'+suffix).value.trim();
  const sal    = document.getElementById('sal'+suffix).value;

  const gridId = target==='dash' ? 'dashJobsGrid' : 'allJobsGrid';
  const countId = target==='dash' ? 'dashResultCount' : 'allResultCount';

  document.getElementById(gridId).innerHTML =
    '<div class="loading-row"><i class="fas fa-spinner"></i> Loading real live jobs from Adzuna...</div>';

  const what = [kw, dom].filter(Boolean).join(' ') || 'software developer';
  
  let url = `/api/search?what=${encodeURIComponent(what)}`;
  if (loc) url += `&where=${encodeURIComponent(loc)}`;
  if (sal) url += `&salary_min=${sal}`;

  try {
    const res  = await fetch(url);
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    
    const jobs = data.results || [];

    STATE.allJobs = jobs;
    document.getElementById('st-jobs').textContent = data.count || jobs.length;
    document.getElementById('st-jobs-note').textContent = `Results for "${what}"`;
    document.getElementById(countId).textContent = `(${jobs.length} shown)`;

    if (jobs.length === 0) {
      document.getElementById(gridId).innerHTML =
        '<div class="empty"><i class="fas fa-search"></i><p>No jobs found. Try different keywords or location.</p></div>';
      return;
    }

    renderJobCards(jobs, gridId);
    toast('s','✅ Jobs Loaded', `Found ${jobs.length} real jobs for "${what}"`);
  } catch(e) {
    console.error(e);
    document.getElementById(gridId).innerHTML =
      `<div class="empty"><i class="fas fa-exclamation-triangle" style="color:var(--rose)"></i>
       <p>Could not load jobs. Check your Adzuna API keys in server .env or try again.<br/><small style="color:var(--text3)">${e.message}</small></p></div>`;
    toast('e','API Error', e.message);
  }
}

async function submitApp() {
  const companyEmail = document.getElementById('mfCompanyEmail').value.trim();
  const name     = document.getElementById('mfName').value.trim();
  const email    = document.getElementById('mfEmail').value.trim();
  const phone    = document.getElementById('mfPhone').value.trim();
  const expected = document.getElementById('mfExpected').value.trim();
  const cover    = document.getElementById('mfCover').value.trim();

  if (!companyEmail||!name||!email||!phone||!expected) {
    toast('w','Missing Fields','Fill in Company HR Email, Name, Email, Phone, and Expected Salary'); return;
  }
  if (!cover) {
    toast('w','Cover Letter Required','Please write a brief cover letter'); return;
  }
  if (!/\\S+@\\S+\\.\\S+/.test(email) || !/\\S+@\\S+\\.\\S+/.test(companyEmail)) {
    toast('w','Invalid Email','Enter a valid email address'); return;
  }

  const j = STATE.currentJob;
  const company = j.company?.display_name || 'Company';
  const btn = document.getElementById('submitBtn');
  btn.disabled=true; btn.innerHTML='<i class="fas fa-spinner fa-spin" style="margin-right:6px"></i>Sending...';

  const appRecord = {
    job_title:   j.title,
    company:     company,
    location:    j.location?.display_name || '—',
    salary:      j.salary_min ? `${j.salary_min}–${j.salary_max}` : 'Not listed',
    job_url:     j.redirect_url || '#',
    candidate_name: name,
    candidate_email: email,
    company_email: companyEmail,
    cover_letter: cover
  };

  try {
    const res = await fetch('/api/apply', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(appRecord)
    });
    const data = await res.json();
    if (data.success) {
        toast('s','📧 Application Processed', data.email_sent ? `Real application email sent for ${j.title} at ${company}` : `Saved locally for ${company}`);
    } else {
        throw new Error("Backend processing failed");
    }
  } catch(err) {
      console.error(err);
      toast('e','Application Failed', 'Check server logs');
  }

  await refreshBackendData();
  
  btn.disabled=false; btn.innerHTML='<i class="fas fa-paper-plane" style="margin-right:6px"></i>Send Application';
  closeModal();
}

function updateStatus(id, status) {
  fetch(`/api/applications/${id}/status`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({status})
  }).then(() => refreshBackendData());
}

function clearApps() {
  if (!confirm('Clear all application records?')) return;
  fetch('/api/applications/clear', {method: 'POST'}).then(() => refreshBackendData());
}

function markAllRead() {
    fetch('/api/notifications/read', {method: 'POST'}).then(() => refreshBackendData());
}

async function refreshBackendData() {
    try {
        const resApps = await fetch('/api/applications');
        STATE.applications = await resApps.json();
        
        const resNotifs = await fetch('/api/notifications');
        STATE.notifications = await resNotifs.json();
        
        updateAllBadges();
        if (document.getElementById('page-applications').classList.contains('active')) renderApps();
        if (document.getElementById('page-notifications').classList.contains('active')) renderNotifs();
    } catch(e) {
        console.error("Failed to sync with backend", e);
    }
}

// Intercept initApp to inject sync
const initApp_orig = initApp;
initApp = function() {
    initApp_orig();
    refreshBackendData();
};

setInterval(refreshBackendData, 15000); // Check every 15s

