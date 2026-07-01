import NewFolderModal from "./NewFolderModal";
import RenameModal from "./RenameModal";
import DeleteConfirmModal from "./DeleteConfirmModal";
import MoveCopyModal from "./MoveCopyModal";
import UploadModal from "./UploadModal";
import PreviewModal from "./PreviewModal";
import RemoveProviderModal from "./RemoveProviderModal";
import CommandPalette from "./CommandPalette";

/** Mounts every modal once at the App root; each subscribes to uiStore.activeModal. */
export default function ModalsRoot() {
  return (
    <>
      <NewFolderModal />
      <RenameModal />
      <DeleteConfirmModal />
      <MoveCopyModal mode="move" />
      <MoveCopyModal mode="copy" />
      <UploadModal />
      <PreviewModal />
      <RemoveProviderModal />
      <CommandPalette />
    </>
  );
}
