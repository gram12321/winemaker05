import { useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";
import { managementSections, navigation, scenes, type Destination, type ManagementSection, type SceneId, type SceneObjectId } from "./experience";
import { Management } from "./components/Management";
import { SceneWorkspace } from "./components/SceneWorkspace";
import { WineDialog } from "./components/WineDialog";
import { GameWorkspace } from "./components/game/GameWorkspace";
import { ActivityList } from "./components/game/common";
import { companyView } from "./game/queries/CompanyView";
import { sceneNavigation } from "./components/game/sceneNavigation";

interface AppProps {
  company?: import('./game/core').CompanyState;
  onCommand?: (command: import('./game/core').GameCommand) => void;
  calendar?: import('./game/calendar/Calendar').CalendarState;
  busy?: boolean;
  canAdvance?: boolean;
  onAdvance?: () => void;
}

export default function App({ company, onCommand, calendar, busy = false, canAdvance = false, onAdvance }: AppProps) {
  const [destination, setDestination] = useState<Destination>("estate");
  const [activeScene, setActiveScene] = useState<SceneId>("estate");
  const [managementSection, setManagementSection] = useState<ManagementSection>("finance");
  const [selected, setSelected] = useState<SceneObjectId | null>(null);
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [wineOpen, setWineOpen] = useState(false);
  const activityToggleRef = useRef<HTMLButtonElement>(null);
  const currentScene = destination === "management" ? null : scenes[destination];
  const currentManagement = managementSections.find((item) => item.id === managementSection);
  const view = useMemo(() => company ? companyView(company) : null, [company]);
  const gameDisabled = busy || !canAdvance || !onCommand;
  const command = onCommand ?? (() => {});

  function navigate(next: Destination) {
    setDestination(next);
    if (next !== "management") setActiveScene(next);
    setSelected(null);
    setSceneMenuOpen(true);
  }

  function selectSceneObject(id: SceneObjectId) {
    const target = sceneNavigation[id];
    setSelected(id);
    setDestination(target.destination);
    setSceneMenuOpen(true);
    if (target.managementSection) setManagementSection(target.managementSection);
  }

  function closeSceneMenu() {
    setSceneMenuOpen(false);
    setSelected(null);
    setDestination(activeScene);
  }

  function closeActivity() {
    setActivityOpen(false);
    activityToggleRef.current?.focus();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand" aria-label="Winemaker">
          <span className="brand-mark"><Icon name="vine" /></span>
          <span className="brand-name">Winemaker<small>THE WINEMAKER'S JOURNAL</small></span>
        </div>
        <div className="topbar-motto"><span>A LIFE IN WINE</span><strong>From the vine to the bottle</strong></div>
        <div className="topbar-controls">
          <div className="calendar-placeholder" aria-label="Calendar">
            <Icon name="calendar" /><span><small>CALENDAR</small><strong>{calendar ? `Year ${calendar.date.year} / Season ${calendar.date.season} / Week ${calendar.date.week}` : "--"}</strong></span>
          </div>
          <button className="advance-button" type="button" disabled={!calendar || busy || !canAdvance} onClick={onAdvance} title={canAdvance ? "Advance one week" : "Resolve any pending command or refresh the company first"}>Advance time <Icon name="arrow" /></button>
          <button
            ref={activityToggleRef}
            className={"activity-toggle" + (activityOpen ? " is-active" : "")}
            type="button"
            aria-label="Activity manager"
            aria-expanded={activityOpen}
            aria-controls={activityOpen ? "activity-manager" : undefined}
            title="Activity manager"
            onClick={() => setActivityOpen((value) => !value)}
          >
            <Icon name="activity" /><span>Activity manager</span>
          </button>
        </div>
      </header>

      <div className="shell-body">
        <aside className="sidebar">
          <div className="sidebar-inner">
            <span className="sidebar-label">YOUR WINERY</span>
            <nav className="primary-nav" aria-label="Primary navigation">
              {navigation.map((item) => (
                <button type="button" key={item.id} className={destination === item.id ? "is-active" : ""} aria-label={item.label} aria-current={destination === item.id ? "page" : undefined} title={item.label} onClick={() => navigate(item.id)}>
                  <Icon name={item.icon} /><span>{item.label}</span><span className="nav-active-mark" aria-hidden="true" />
                </button>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="sidebar-illustration" aria-hidden="true"><span /><span /><span /></div>
              <span className="sidebar-bottom-title">Made with care.</span>
              <span>From the vineyard<br />to the cellar.</span>
            </div>
          </div>
        </aside>

        <main className="workspace">
          <div className="workspace-heading">
            <div>
              <div className="breadcrumb"><span>WINEMAKER</span><span>/</span><span>{currentScene?.label ?? "Management"}</span>{destination === "management" && <><span>/</span><span>{currentManagement?.label}</span></>}</div>
              <h1>{currentScene?.title ?? "Management"}</h1>
              <p>{currentScene?.description ?? "The everyday details behind a thriving winery."}</p>
            </div>
            <div className="heading-ornament" aria-hidden="true"><span />✦<span /></div>
          </div>

          {company && view ? (
            <GameWorkspace company={company} view={view} disabled={gameDisabled} onCommand={command} scene={activeScene} destination={destination} managementSection={managementSection} menuOpen={sceneMenuOpen} onManagementSectionChange={setManagementSection} selectedSceneObject={selected} onSceneObjectSelect={selectSceneObject} onCloseMenu={closeSceneMenu} />
          ) : destination === "management" ? (
            <Management section={managementSection} onSectionChange={setManagementSection} />
          ) : (
            <SceneWorkspace scene={destination} selected={selected} onSelect={setSelected} onCloseDetail={() => setSelected(null)} onOpenWine={() => setWineOpen(true)} />
          )}
        </main>
      </div>

      {activityOpen && (
        <aside id="activity-manager" className="activity-panel" aria-label="Activity manager">
          <div className="activity-panel-heading"><span className="activity-panel-icon"><Icon name="activity" /></span><div><span className="eyebrow">YOUR WINERY</span><h2>Activity manager</h2></div><button className="icon-button" type="button" onClick={closeActivity} aria-label="Close activity manager"><Icon name="close" /></button></div>
          {view ? <div className="game-activity-panel"><ActivityList view={view} disabled={gameDisabled} onCommand={command} /></div> : <div className="activity-empty"><span className="activity-empty-icon"><Icon name="activity" /></span><h3>Work, all in one place.</h3><p>Activities across your estate and winery will appear here.</p></div>}
        </aside>
      )}
      {!company && <WineDialog open={wineOpen} onClose={() => setWineOpen(false)} />}
    </div>
  );
}
