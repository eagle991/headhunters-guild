// Shared transport. Coalesce only concurrent identical catalog requests.
const pendingCatalogRequests = new Map();
const coalescedCatalogActions = new Set(['getSkills','getSkillsWithRarity','getItems','getItemsWithIcons','getEquipmentSections','getEquipmentSectionsList','getEventIcon','getItemIcon','getSkillIcon','getProfessionIcon','getAllProfessionIcons']);
function apiRequest(payload) {
    const body = JSON.stringify(Object.assign({}, payload, {sessionToken: localStorage.getItem('rf_session_token')}));
    const send = () => fetch(SCRIPT_URL, {method:'POST',body,redirect:'follow'});
    if (!coalescedCatalogActions.has(payload.action)) return send();
    let pending = pendingCatalogRequests.get(body);
    if (!pending) {
        pending = send().finally(() => pendingCatalogRequests.delete(body));
        pendingCatalogRequests.set(body,pending);
    }
    return pending.then(response => response.clone());
}
