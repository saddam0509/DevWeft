// Mission catalogue preview (M9, R-J07; website-v2-story task 3.4,
// brief WEB-06; DW-001/DW-003/DW-021/DW-026; ADR-028/035).
// Outcome cards with honest available/planned labels. Learning
// missions have not shipped, so every card is labelled planned and
// links to the roadmap — never to a command or a download. Data
// lives in ./mission-catalogue.ts; styles in ./modules.css.
import './modules.css';
import { MISSION_CATALOGUE } from './mission-catalogue.ts';

export { MISSION_CATALOGUE };
export type { Mission, MissionStatus } from './mission-catalogue.ts';

export function MissionCatalogue() {
  return (
    <figure
      className="mission-catalogue app-frame"
      data-mission-catalogue
      data-module="m9-catalogue"
      aria-label="Mission catalogue preview with available and planned labels"
    >
      <div className="mission-catalogue-bar" aria-hidden="true">
        <span className="mission-catalogue-title">Missions preview — what learning could look like</span>
        <span className="mission-catalogue-swatch" data-illustration-label>
          Illustration
        </span>
      </div>

      <ul className="mission-catalogue-list">
        {MISSION_CATALOGUE.map((mission) => (
          <li key={mission.id} className="mission-card" data-mission-card={mission.id}>
            <h3>{mission.title}</h3>
            <p className="mission-card-problem">{mission.problem}</p>
            <p>
              <strong>Outcome:</strong> {mission.outcome}
            </p>
            <p className="mission-card-meta">
              <span className="mission-card-level">{mission.level}</span>
              <span
                className="mission-status"
                data-mission-status={mission.id}
                data-status={mission.status}
              >
                {mission.status === 'available' ? 'Available' : 'Planned'}
              </span>
            </p>
            {mission.status === 'planned' ? (
              <p className="mission-card-link">
                <a href={mission.href}>See where missions sit on the roadmap</a>
              </p>
            ) : (
              <p className="mission-card-link">
                <a href={mission.href}>Open the mission</a>
              </p>
            )}
          </li>
        ))}
      </ul>

      <figcaption>
        Every mission above is labelled planned: the catalogue previews the
        library the brief describes, and planned missions link to the roadmap —
        never to a command or a download.
      </figcaption>
    </figure>
  );
}
