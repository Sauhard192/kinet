import Button from "./Button.jsx";
import React, { useEffect, useRef, useState } from "react";
import { groups, initialProject, templateDefaults } from "../engine/model.js";
import { registerThumbnail } from "../engine/thumbnailScheduler.js";
import { PanelHeading, AccordionHeading, SelectableCard } from "./UI.jsx";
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
      <PanelHeading title="Templates" onClose={onClose} />
      {groups.map((g) => (
        <section key={g.name}>
          <AccordionHeading
            className="group-heading"
            expanded={!closed[g.name]}
            onClick={() => setClosed({ ...closed, [g.name]: !closed[g.name] })}
          >
            <span>
              {g.name.charAt(0) +
                g.name.slice(1).toLowerCase().replace(/^d /, "D ")}{" "}
              <span className="count">· {g.items.length}</span>
            </span>
          </AccordionHeading>
          {!closed[g.name] && (
            <div className="template-grid">
              {g.items.map(([name]) => (
                <SelectableCard
                  as={Button}
                  selected={current === name}
                  key={name}
                  className="template"
                  title={name}
                  aria-pressed={current === name}
                  onClick={() => onSelect(name)}
                >
                  <Thumbnail name={name} />
                  <span>{name}</span>
                </SelectableCard>
              ))}
            </div>
          )}
        </section>
      ))}
    </aside>
  );
}
