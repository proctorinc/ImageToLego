const TAB_IDS = ["image-editing", "lego-ifying", "export-inventory"];

export function createTabsFeature({ state, elements, onTabChange = () => {}, persistWorkspace = () => {} }) {
    function isTabUnlocked(tabId) {
        if (tabId === "export-inventory") {
            return Boolean(state.uploadedImageSrc || state.croppedImageCanvas);
        }

        return state.unlockedTabs.has(tabId);
    }

    function syncTabs() {
        elements.tabButtons.forEach((button, index) => {
            const tabId = button.dataset.tab;
            const isActive = state.activeTab === tabId;
            const unlocked = isTabUnlocked(tabId);
            const isComplete = TAB_IDS.slice(0, index).every((priorTabId) => isTabUnlocked(priorTabId));

            button.setAttribute("aria-selected", String(isActive));
            button.setAttribute("tabindex", isActive ? "0" : "-1");
            button.setAttribute("aria-disabled", String(!unlocked));
            button.classList.toggle("tab-active", isActive);
            button.classList.toggle("tab-locked", !unlocked);
            button.classList.toggle("tab-complete", unlocked && !isActive && isComplete);
        });

        elements.tabPanels.forEach((panel) => {
            const isActive = panel.dataset.tabPanel === state.activeTab;
            panel.classList.toggle("hidden", !isActive);
        });
    }

    function activateTab(tabId) {
        if (!TAB_IDS.includes(tabId) || !isTabUnlocked(tabId)) {
            return;
        }

        state.activeTab = tabId;
        syncTabs();
        onTabChange(tabId);
        persistWorkspace();
    }

    function unlockTab(tabId) {
        if (!TAB_IDS.includes(tabId)) {
            return;
        }

        state.unlockedTabs.add(tabId);
        syncTabs();
        persistWorkspace();
    }

    function init() {
        elements.tabButtons.forEach((button) => {
            button.addEventListener("click", () => {
                activateTab(button.dataset.tab);
            });
        });

        syncTabs();
    }

    return {
        init,
        activateTab,
        unlockTab,
        syncTabs
    };
}
