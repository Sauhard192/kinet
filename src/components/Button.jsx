import React from "react";

export default function Button({
  variant = "tertiary",
  size = "md",
  className = "",
  type = "button",
  title,
  ...props
}) {
  return (
    <button
      type={type}
      data-tooltip={title || undefined}
      className={`ui-button ui-button--${variant} ui-button--${size} ${className}`}
      {...props}
    />
  );
}
