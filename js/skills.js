// ============================================================
// 🎯 НАВЫКИ ИГРОКА (v18)
// ============================================================

async function loadPlayerSkills() {
    const sr = await api({ action: 'getSkills' });
    if (sr.success) allSkills = sr.skills || [];

    const res = await api({ action: 'getPlayerSkills' });
    const f = document.getElementById('skillsForm');
    const am = document.getElementById('skillsApprovedMessage');
    const ss = document.getElementById('skillsStatus');
    const al = document.getElementById('approvedSkillsList');
    const se = document.getElementById('skillsEmpty');
    if (!res.success) return;

    myPlayerSkills = res.data;
    const skills = res.data.skills || [];

    if (res.data.status === 'approved') {
        if (ss) ss.innerHTML = '<span class="status-badge status-approved">Подтверждено</span>';
        if (f) f.classList.add('hidden');
        if (am) { am.classList.remove('hidden'); am.innerHTML = '<button class="btn" onclick="reopenSkillsForm()">✎ Изменить</button>'; }
        renderApprovedSkills(al, se, skills);
    } else {
        if (ss) ss.innerHTML = res.data.status === 'pending' ? '<span class="status-badge status-pending">На проверке</span>' : '<span class="status-badge status-rejected">Отклонено</span>';
        if (f) { f.classList.remove('hidden'); renderSkillsForm(f, skills); }
        if (am) am.classList.add('hidden');
        if (al) { al.innerHTML = ''; al.classList.add('hidden'); }
        if (se) se.classList.remove('hidden');
    }
}

function reopenSkillsForm() {
    const f = document.getElementById('skillsForm');
    const am = document.getElementById('skillsApprovedMessage');
    if (f) { f.classList.remove('hidden'); renderSkillsForm(f, (myPlayerSkills && myPlayerSkills.skills) || []); }
    if (am) am.classList.add('hidden');
}

function renderSkillsForm(f, currentSkills) {
    const current = {};
    for (const s of currentSkills) current[s] = true;
    let html = '<div class="skills-picker">';
    for (const s of allSkills) {
        html += '<div class="checkbox-group"><input type="checkbox" id="skillPick_' + s.id + '" value="' + escapeHtml(s.name) + '"' +
            (current[s.name] ? ' checked' : '') + '><label for="skillPick_' + s.id + '">' +
            getColorEmoji(s.color) + ' ' + escapeHtml(s.name) + '</label></div>';
    }
    html += '</div><div class="form-actions">' +
        '<button type="button" class="btn btn-primary" onclick="submitPlayerSkills(true)">📤 Отправить на проверку</button>' +
        '<button type="button" class="btn" onclick="submitPlayerSkills(false)">💾 Черновик</button></div>';
    f.innerHTML = html;
}

function renderApprovedSkills(al, se, skills) {
    if (!al) return;
    if (!skills.length) { al.classList.add('hidden'); if (se) se.classList.remove('hidden'); return; }
    if (se) se.classList.add('hidden');
    let html = '';
    for (const skillName of skills) {
        const s = allSkills.find(function(x) { return x.name === skillName; }) || { name: skillName, color: 'Белый' };
        html += '<div class="approved-skill-badge" style="border-color:' + getIconBorderColor(s.color) + ';">' +
            '✓ ' + escapeHtml(s.name) +
            '<span class="skill-color-badge skill-color-' + getColorClass(s.color) + '">' + escapeHtml(s.color) + '</span></div>';
    }
    al.innerHTML = html;
    al.classList.remove('hidden');
}

async function submitPlayerSkills(forReview) {
    const picked = [];
    document.querySelectorAll('#skillsForm input[type=checkbox]:checked').forEach(function(cb) {
        picked.push(cb.value);
    });
    const res = await api({ action: 'submitPlayerSkills', skills: picked, submitForReview: !!forReview });
    if (res.success) { showToast(res.message, 'success'); loadPlayerSkills(); }
    else showToast(res.message || 'Ошибка', 'error');
}
