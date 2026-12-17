import { useEffect, useRef } from 'react';
import type { Destination, ManagementSection, SceneId, SceneObjectId } from '../../experience';
import { managementSections, scenes } from '../../experience';
import { Cellar } from './Cellar';
import { Company } from './Company';
import { Estate } from './Estate';
import { GameManagement } from './Management';
import { Winery } from './Winery';
import { ContextScene, type GameProps } from './common';
import { sceneNavigation } from './sceneNavigation';
import './game.css';

interface GameWorkspaceProps extends GameProps {
  scene: SceneId;
  destination: Destination;
  managementSection: ManagementSection;
  menuOpen: boolean;
  onManagementSectionChange: (section: ManagementSection) => void;
  onCloseMenu: () => void;
}

export function GameWorkspace({ scene, destination, managementSection, menuOpen, onManagementSectionChange, onCloseMenu, ...props }: GameWorkspaceProps) {
  const selected = props.selectedSceneObject ?? null;
  const target = selected ? sceneNavigation[selected] : null;
  const menuHeadingRef = useRef<HTMLHeadingElement>(null);
  const wasMenuOpenRef = useRef(false);
  const returnFocusIdRef = useRef<SceneObjectId | null>(null);
  const menuLabel = target?.label ?? (destination === 'management'
    ? managementSections.find(section => section.id === managementSection)?.label ?? 'Management'
    : scenes[destination].label);

  useEffect(() => {
    if (menuOpen) {
      const heading = menuHeadingRef.current;
      heading?.focus({ preventScroll: true });
      if (window.innerWidth <= 900) heading?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      wasMenuOpenRef.current = true;
      return;
    }
    if (wasMenuOpenRef.current) {
      const returnId = returnFocusIdRef.current;
      const targetSelector = returnId
        ? `.game-scene-shortcuts [data-scene-shortcut="${returnId}"]`
        : '.primary-nav [aria-current="page"]';
      const returnTarget = document.querySelector<HTMLElement>(targetSelector)
        ?? document.querySelector<HTMLElement>('.game-scene-shortcuts button');
      returnTarget?.focus();
      returnFocusIdRef.current = null;
      wasMenuOpenRef.current = false;
    }
  }, [destination, menuOpen, selected]);

  function closeMenu() {
    returnFocusIdRef.current = selected;
    onCloseMenu();
  }

  function renderDestination() {
    if (destination === 'estate') return <Estate {...props} />;
    if (destination === 'winery') return <Winery {...props} />;
    if (destination === 'cellar') return <Cellar {...props} />;
    if (destination === 'company') return <Company {...props} />;
    return <GameManagement section={managementSection} onSectionChange={onManagementSectionChange} {...props} />;
  }

  return (
    <div className={`game-scene-workspace${menuOpen ? ' has-menu' : ''}`}>
      <section className="game-scene-primary" aria-label={`${scenes[scene].label} scene`}>
        <ContextScene scene={scene} view={props.view} selected={selected} onSelect={props.onSceneObjectSelect ?? (() => {})} />
      </section>
      {menuOpen && (
        <aside
          className="game-scene-menu"
          id="game-scene-menu"
          aria-label={`${menuLabel} options`}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              closeMenu();
            }
          }}
        >
          <header className="game-scene-menu-heading">
            <div>
              <span className="eyebrow">{scenes[scene].label.toUpperCase()} / OPTIONS</span>
              <h2 ref={menuHeadingRef} tabIndex={-1}>{menuLabel}</h2>
            </div>
            <button type="button" className="game-scene-menu-close" onClick={closeMenu} aria-label={`Close ${menuLabel} options`}>
              Close
            </button>
          </header>
          <div className="game-scene-menu-content" data-scene-target={selected ?? undefined}>{renderDestination()}</div>
        </aside>
      )}
    </div>
  );
}
