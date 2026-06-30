import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ModalType =
  | "addProvider"
  | "removeProvider"
  | "move"
  | "copy"
  | "rename"
  | "newFolder"
  | "deleteConfirm"
  | "upload"
  | "preview"
  | null;

interface UIState {
  sidebarCollapsed: boolean;
  jobPanelOpen: boolean;
  /** Global search / command palette (Cmd/Ctrl+K). */
  commandOpen: boolean;
  activeModal: ModalType;
  /** Optional payload passed to the modal (paths, ids, etc.). */
  modalPayload: unknown;

  toggleSidebar: () => void;
  setSidebar: (collapsed: boolean) => void;
  toggleJobPanel: () => void;
  setJobPanel: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  toggleCommand: () => void;
  openModal: (modal: NonNullable<ModalType>, payload?: unknown) => void;
  closeModal: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      jobPanelOpen: true,
      commandOpen: false,
      activeModal: null,
      modalPayload: undefined,

      toggleSidebar: () =>
        set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebar: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleJobPanel: () => set((s) => ({ jobPanelOpen: !s.jobPanelOpen })),
      setJobPanel: (jobPanelOpen) => set({ jobPanelOpen }),
      setCommandOpen: (commandOpen) => set({ commandOpen }),
      toggleCommand: () => set((s) => ({ commandOpen: !s.commandOpen })),
      openModal: (activeModal, modalPayload) =>
        set({ activeModal, modalPayload }),
      closeModal: () => set({ activeModal: null, modalPayload: undefined }),
    }),
    {
      name: "nimbusher-ui",
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        jobPanelOpen: s.jobPanelOpen,
      }),
    },
  ),
);
