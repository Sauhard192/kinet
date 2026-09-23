import React, { useEffect, useRef } from "react";
import Icon from "./Icon.jsx";
export default function Modal({
  title,
  onClose,
  children,
  className,
  closeDisabled = false,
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
      onCancel={(e) => {
        e.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(e) => {
        if (!closeDisabled && e.target === ref.current) onClose();
      }}
    >
      <div className="modal-head">
        <h2 className="text-heading">{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          disabled={closeDisabled}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
