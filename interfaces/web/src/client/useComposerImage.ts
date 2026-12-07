import { useRef, useState, type DragEvent } from "react";
import { findSupportedImage, prepareImage, type PreparedImage } from "./media.js";

export function useComposerImage(
  canUseMedia: boolean,
  onAuthenticationRequired: () => void,
) {
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setImage(await prepareImage(file));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That image could not be read.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onDragEnter(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    dragDepth.current += 1;
    if (canUseMedia) setDragging(true);
  }

  function onDragOver(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canUseMedia) event.dataTransfer.dropEffect = "copy";
  }

  function onDragLeave(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (!canUseMedia) {
      onAuthenticationRequired();
      return;
    }
    const file = findSupportedImage(event.dataTransfer.files);
    if (file) void choose(file);
    else setError("Please drop a PNG or JPEG chart image.");
  }

  return {
    image,
    busy,
    error,
    dragging,
    fileRef,
    choose,
    clear: () => setImage(null),
    dragProps: { onDragEnter, onDragOver, onDragLeave, onDrop },
  };
}
