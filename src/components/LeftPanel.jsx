import React, { useLayoutEffect, useRef } from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";
import { SegmentedControl } from "./UI.jsx";
import TemplateBrowser from "./Gallery.jsx";
import MediaPanel from "./MediaPanel.jsx";
import OverlayScrollbar from "./OverlayScrollbar.jsx";

const TABS = ["templates", "media"];

// Left panel: what goes into the showcase. Two tabs, Templates and Media;
// everything about how it looks stays in the Properties panel on the right.
export default function LeftPanel({ tab, onTab, onClose, templates, media }) {
  const panelRef = useRef(null);
  // Each tab keeps its own scroll position.
  const scrolls = useRef({}),
    shown = useRef(tab),
    // Slide direction for the incoming tab: "forward" = moving right; "none"
    // until the first switch, so the panel starts still.
    direction = useRef("none");
  if (shown.current !== tab) direction.current = TABS.indexOf(tab) > TABS.indexOf(shown.current) ? "forward" : "back";
  useLayoutEffect(() => {
    if (shown.current === tab) return;
    shown.current = tab;
    if (panelRef.current) panelRef.current.scrollTop = scrolls.current[tab] ?? 0;
  }, [tab]);
  // The tabs stay pinned while the panel scrolls; sticky rows inside a tab
  // (the template search) sit just below them, at this measured height.
  const tabsRef = useRef(null);
  useLayoutEffect(() => {
    const tabs = tabsRef.current,
      panel = panelRef.current;
    if (!tabs || !panel) return;
    const sync = () => panel.style.setProperty("--panel-tabs-height", `${tabs.offsetHeight}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(tabs);
    return () => observer.disconnect();
  }, []);
  return (
    <aside
      ref={panelRef}
      className={`gallery panel has-overlay-scrollbar gallery--${tab}`}
      aria-label={tab === "media" ? "Media" : "Motion templates"}
      onScroll={(e) => {
        scrolls.current[shown.current] = e.currentTarget.scrollTop;
      }}
    >
      <OverlayScrollbar scrollRef={panelRef} />
      <div ref={tabsRef} className="panel-heading panel-tabs">
        {/* Phones and tablets: the bottom bar picks the tab, so the sheet shows
            a plain title instead of the tab switch. */}
        <span className="panel-sheet-title text-panel-title">{tab === "media" ? "Media" : "Templates"}</span>
        <SegmentedControl
          label="Left panel"
          items={[
            {
              value: "templates",
              label: (
                <>
                  <Icon name="grid" size="var(--icon-size-tab)" />
                  Templates
                </>
              ),
            },
            {
              value: "media",
              label: (
                <>
                  <Icon name="image" size="var(--icon-size-tab)" />
                  Media
                </>
              ),
            },
          ]}
          value={tab}
          onChange={onTab}
        />
        <Button className="panel-close" aria-label="Close panel" onClick={onClose}>
          <Icon name="close" />
        </Button>
      </div>
      {/* Re-keyed per tab so the incoming contents slide in from the side
          being moved towards. */}
      <div key={tab} className={`panel-tab-body panel-tab-body--${direction.current}`}>
        {tab === "media" ? (
          <MediaPanel {...media} scrollRef={panelRef} />
        ) : (
          <TemplateBrowser {...templates} />
        )}
      </div>
    </aside>
  );
}
