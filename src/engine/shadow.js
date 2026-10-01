// Shadow lengths are percentages of the shorter frame edge, independent of zoom.
export function shadowStyle(project, settings, width, height) {
  const unit = Math.min(width,height)/100;
  const color = /^#[0-9a-f]{6}$/i.test(project.shadowColor || "") ? project.shadowColor : "#000000";
  const opacity = Math.max(0,Math.min(1,(settings.shadowOpacity ?? 25)/100));
  return {
    color,
    rgba: `${color}${Math.round(opacity*255).toString(16).padStart(2,"0")}`,
    opacity,
    blur: (settings.shadowBlur ?? 1.4)*unit,
    x: (settings.shadowX ?? 0)*unit,
    y: (settings.shadowY ?? 1.3)*unit,
  };
}
