// Kleine Helfer für Menüs. Befehle laufen über data-cmd="bereich:befehl:…"
export const row = (ico, title, sub, cmd, label, off) => `<div class="row"><span class="ico">${ico}</span><span class="grow"><b>${title}</b><small>${sub || ''}</small></span>${label ? `<button data-cmd="${cmd}" ${off ? 'disabled' : ''}>${label}</button>` : ''}</div>`;
export const big = (cmd, label, off) => `<button class="big" data-cmd="${cmd}" ${off ? 'disabled' : ''}>${label}</button>`;
export const chip = (cmd, label, on, off) => `<button data-cmd="${cmd}" class="${on ? 'on' : ''}" ${off ? 'disabled' : ''}>${label}</button>`;
export const chips = list => `<div class="tabs">${list.join('')}</div>`;
export const card = html => `<div class="card">${html}</div>`;
export const bar = (label, v, good = '#6ad06a') => `<div class="meter"><span>${label}</span><i><b style="width:${Math.round(v)}%;background:${v < 34 ? '#e8583a' : v < 60 ? '#e8b23a' : good}"></b></i></div>`;
export const euro = v => `${Math.round(v).toLocaleString('de-DE')} €`;
