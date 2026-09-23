import React, { useEffect, useRef, useState } from "react";
import { groups, initialProject, templateDefaults } from "../engine/model.js";
import { registerThumbnail } from "../engine/thumbnailScheduler.js";
import Icon from "./Icon.jsx";
function Thumbnail({ name }) {
  const ref = useRef(null);
  useEffect(() => {
    const p = initialProject();
    Object.assign(p, templateDefaults(name), { template: name, media: [] });
    return registerThumbnail(ref.current, p);
  }, [name]);
  return <canvas ref={ref} width="240" height="240" aria-hidden="true" />;
}
export default function Gallery({ current, onSelect, onClose }) {
  const [closed, setClosed] = useState({});
  return (
    <aside className="gallery panel" aria-label="Motion templates">
      <div className="mobile-panel-heading panel-heading">
        Templates
        <button aria-label="Close templates" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {groups.map((g) => (
        <section key={g.name}>
          <button
            className="group-heading"
            aria-expanded={!closed[g.name]}
            onClick={() => setClosed({ ...closed, [g.name]: !closed[g.name] })}
          >
            <span>
              {g.name.charAt(0) +
                g.name.slice(1).toLowerCase().replace(/^d /, "D ")}{" "}
              <span className="count">· {g.items.length}</span>
            </span>
            <span className={!closed[g.name] ? "rotated" : ""}>
              <Icon name="chevron" size="var(--icon-size-xs)" />
            </span>
          </button>
          {!closed[g.name] && (
            <div className="template-grid">
              {g.items.map(([name]) => (
                <button
                  key={name}
                  className={`template ${current === name ? "selected" : ""}`}
                  title={name}
                  aria-pressed={current === name}
                  onClick={() => onSelect(name)}
                >
                  <Thumbnail name={name} />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
    </aside>
  );
}
