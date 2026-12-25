import { useRef, useState, type DragEvent } from "react";
import {
  findSupportedImages,
  MAX_COMPOSER_IMAGES,
  prepareImage,
  type PreparedImage,
} from "./media.js";

export function useComposerImage(
  canUseMedia: boolean,
  onAuthenticationRequired: () => void,
) {
  const [images, setImages] = useState<PreparedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  async function choose(selection: FileList | File[] | undefined) {
    if (!selection) return;
    const supported = findSupportedImages(selection);
    if (supported.length === 0) {
      setError("Please choose PNG or JPEG chart images.");
      return;
    }
    const available = MAX_COMPOSER_IMAGES - images.length;
    if (available <= 0) {
      setError(`You can attach up to ${MAX_COMPOSER_IMAGES} images.`);
      return;
    }
    setBusy(true);
    setError(supported.length > available
      ? `Only ${available} more image${available === 1 ? "" : "s"} can be added.`
      : "");
    const prepared: PreparedImage[] = [];
    try {
      for (const file of supported.slice(0, available)) {
        try {
          prepared.push(await prepareImage(file));
        } catch (caught) {
          setError(caught instanceof Error
            ? `${file.name}: ${caught.message}`
            : `${file.name} could not be read.`);
        }
      }
      if (prepared.length > 0) {
        setImages((current) =>
          [...current, ...prepared].slice(0, MAX_COMPOSER_IMAGES));
      }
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
    const files = findSupportedImages(event.dataTransfer.files);
    if (files.length > 0) void choose(files);
    else setError("Please drop PNG or JPEG chart images.");
  }

  return {
    images,
    busy,
    error,
    dragging,
    fileRef,
    choose,
    clear: () => setImages([]),
    remove: (index: number) =>
      setImages((current) => current.filter((_, position) => position !== index)),
    dragProps: { onDragEnter, onDragOver, onDragLeave, onDrop },
  };
}
