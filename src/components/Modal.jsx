import React, { useEffect, useRef } from "react";
import { IconButton } from "./Icon.jsx";
export default function Modal({
  title,
  onClose,
  children,
  className,
  closeDisabled = false,
  hideHeader = false,
  hideClose = false,
}) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current.showModal();
    return () => {
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(e) => {
        if (!closeDisabled && e.target === ref.current) onClose();
      }}
    >
      {!hideHeader && <div className="modal-head">
        <h2 className="text-heading">{title}</h2>
        <IconButton
          name="close"
          label="Close dialog"
          size="lg"
          variant="tertiary"
          iconSize="var(--icon-size-close)"
          type="button"
          className="modal-close"
          aria-label="Close dialog"
          disabled={closeDisabled}
          onClick={onClose}
        />
      </div>}
      {hideHeader && !hideClose && (
        <IconButton name="close" label="Close dialog" size="lg" variant="tertiary" iconSize="var(--icon-size-close)" className="modal-close modal-close-floating" disabled={closeDisabled} onClick={onClose} />
      )}
      {children}
    </dialog>
  );
}
